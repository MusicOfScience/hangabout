import L, { Map as LeafletMap, LayerGroup, Marker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Dataset, Event, KnownArtPlace, MakeResource, Venue } from './types';
import { groupPins, LABEL_HEIGHT, type PinGroup, type VenuePin } from './map-groups';
import { mappedVenuePoint, venuePoint, haversine, MELBOURNE, resourcePoint, type Point } from './geo';

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export interface DiscoveredPlace {
  id: string;
  name: string;
  point: Point;
  category: string;
  website?: string;
  address?: string;
}

/** A gallery hangabout knows about but has no matching shows to list for. */
const UNLISTED_PLACE = { radius: 7, weight: 3, color: '#5f5d57', fillColor: '#f2efe7', fillOpacity: 1 };

function divIcon(label: string, className: string) {
  return L.divIcon({
    className: '',
    html: `<span class="${className}">${label}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

/**
 * Leaflet focuses the map on the first press. Safari then scrolls a partly visible map
 * into view mid-tap, so the tap misses its pin. Focus first, without the scroll.
 */
function focusWithoutScrolling(container: HTMLElement) {
  container.addEventListener('mousedown', () => container.focus({ preventScroll: true }), { capture: true });
}

export class SeeMap {
  private map: LeafletMap;
  private knownLayer: LayerGroup;
  private layer: LayerGroup;
  private discoveryLayer: LayerGroup;
  private locationMarker: Marker | null = null;
  private onMoved: () => void;
  private canonicalVenues: Array<{ name: string; point: Point }> = [];
  private pins: VenuePin[] = [];
  private popups = new Map<string, string>();
  private pinMarkers = new Map<string, { marker: Marker; look: string }>();
  private selectedKey: string | null = null;

  constructor(
    element: HTMLElement, onMoved: () => void,
    private readonly onGroupSelected: (group: PinGroup | null) => void,
  ) {
    this.onMoved = onMoved;
    this.map = L.map(element, { scrollWheelZoom: false, zoomControl: true }).setView(MELBOURNE, 11);
    focusWithoutScrolling(element);
    L.tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(this.map);
    this.map.attributionControl.addAttribution(
      '<a href="https://www.arcgis.com/home/item.html?id=41473f0c760842a38cb3bcf6a3f91935">Geoscience Australia / G-NAF</a>',
    );
    this.knownLayer = L.layerGroup().addTo(this.map);
    this.layer = L.layerGroup().addTo(this.map);
    this.discoveryLayer = L.layerGroup().addTo(this.map);
    this.map.on('zoomend', () => this.layoutPins());
    this.map.on('click', () => this.clearSelection());
    this.map.on('moveend', () => {
      this.onMoved();
      window.dispatchEvent(new CustomEvent('hangabout:see-map-moved', {
        detail: { bounds: this.bounds(), center: this.center() },
      }));
    });
    window.hangaboutSeeMap = this;
  }

  render(
    events: Event[], allVenues: Venue[], directoryVenues: Venue[], knownPlaces: KnownArtPlace[],
    options: { focus: boolean; fallbackBounds?: { south: number; west: number; north: number; east: number } },
  ) {
    this.layer.clearLayers();
    this.knownLayer.clearLayers();
    this.map.closePopup();
    this.pins = [];
    this.popups.clear();
    this.pinMarkers.clear();
    this.clearSelection();
    const venueById = new Map(allVenues.map(v => [v.id, v]));
    const venues = new Map<string, Venue>();
    const eventsByVenue = new Map<string, Event[]>();
    for (const event of events) {
      const venue = venueById.get(event.venueId);
      if (!venue) continue;
      venues.set(venue.id, venue);
      const venueEvents = eventsByVenue.get(venue.id);
      if (venueEvents) venueEvents.push(event);
      else eventsByVenue.set(venue.id, [event]);
    }

    this.canonicalVenues = allVenues
      .map(venue => ({ venue, point: mappedVenuePoint(venue) }))
      .filter((item): item is { venue: Venue; point: Point } => Boolean(item.point))
      .map(item => ({ name: item.venue.name, point: item.point }));

    this.renderKnownPlaces(knownPlaces, venueById);

    const points: Point[] = [];
    for (const venue of venues.values()) {
      const point = mappedVenuePoint(venue);
      if (!point) continue;
      const venueEvents = eventsByVenue.get(venue.id) ?? [];
      const count = venueEvents.length;
      const addressPin = venue.coordinatePrecision === 'address';
      const listings = venueEvents.map(event => {
        const source = safeExternalUrl(event.sourceUrl);
        return [
          '<li>',
          `<strong>${escapeHtml(event.title)}</strong>`,
          '<span class="popup-links">',
          `<a href="#event-${escapeHtml(event.id)}">show in list ↓</a>`,
          source ? `<a href="${escapeHtml(source)}" target="_blank" rel="noopener">exhibition page ↗</a>` : '',
          '</span>',
          '</li>',
        ].join('');
      }).join('');
      this.popups.set(venue.id, [
        `<strong>${escapeHtml(venue.name)}</strong>`,
        `<span>${escapeHtml(venue.suburb)} · ${count} ${count === 1 ? 'show' : 'shows'}</span>`,
        addressPin ? '<small>Street address pin · location within the property may vary</small>' : '',
        `<ul class="popup-listings">${listings}</ul>`,
      ].filter(Boolean).join('<br>'));
      this.pins.push({ venue, point, shows: count });
      points.push(point);
    }
    this.layoutPins();

    for (const venue of directoryVenues) {
      const point = venuePoint(venue);
      if (!point) continue;
      points.push(point);
      if (venues.has(venue.id) || !mappedVenuePoint(venue)) continue;
      const url = safeExternalUrl(venue.programmeUrl ?? venue.website);
      const addressPin = venue.coordinatePrecision === 'address';
      L.circleMarker(point, UNLISTED_PLACE)
        .addTo(this.layer)
        .bindPopup(`<strong>${escapeHtml(venue.name)}</strong><br>${escapeHtml(venue.suburb)}<br>` +
          (addressPin ? '<small>Street address pin</small><br>' : '') +
          (url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${venue.programmeUrl ? 'exhibition programme' : 'gallery website'} ↗</a>` : ''));
    }

    if (!options.focus) return;
    if (points.length) {
      const bounds = L.latLngBounds(points);
      if (bounds.isValid()) {
        // Nearby precinct buildings need more room to keep their separate pins tappable.
        const maxZoom = bounds.getSouthWest().equals(bounds.getNorthEast()) ? 15 : 17;
        this.map.fitBounds(bounds.pad(.12), { maxZoom, animate: false });
      }
    } else if (options.fallbackBounds) {
      const { south, west, north, east } = options.fallbackBounds;
      this.map.fitBounds([[south, west], [north, east]], { padding: [16, 16], animate: false });
    }
  }

  /** Redraw only the pins whose grouping or label changed, so an open popup survives a zoom. */
  private layoutPins() {
    const groups = groupPins(
      this.pins,
      point => this.map.project(point),
      (x, y) => {
        const { lat, lng } = this.map.unproject([x, y]);
        return [lat, lng];
      },
    );
    const keys = new Set(groups.map(group => group.key));
    for (const [key, { marker }] of this.pinMarkers) {
      if (keys.has(key)) continue;
      marker.remove();
      this.layer.removeLayer(marker);
      this.pinMarkers.delete(key);
    }
    if (this.selectedKey && !keys.has(this.selectedKey)) this.clearSelection();

    for (const group of groups) {
      const look = JSON.stringify([group.label, group.key === this.selectedKey]);
      const existing = this.pinMarkers.get(group.key);
      if (existing) {
        existing.marker.setLatLng(group.point);
        if (existing.look !== look) existing.marker.setIcon(pinIcon(group, group.key === this.selectedKey));
        existing.look = look;
        continue;
      }
      const only = group.pins.length === 1 ? group.pins[0] : undefined;
      const marker = L.marker(group.point, {
        icon: pinIcon(group, group.key === this.selectedKey),
        title: only ? group.name : `${group.name}: ${group.pins.length} galleries, ${group.shows} shows`,
      }).addTo(this.layer);
      if (only) marker.bindPopup(this.popups.get(only.venue.id) ?? '', this.popupOptions()).on('click', () => this.clearSelection());
      else marker.on('click', () => this.selectGroup(group));
      this.pinMarkers.set(group.key, { marker, look });
    }
  }

  /** Keep a popup inside a phone-width map and clear of the zoom buttons. */
  private popupOptions(): L.PopupOptions {
    const room = this.map.getSize().x - 110;
    return { maxWidth: Math.max(200, Math.min(330, room)), minWidth: Math.max(200, Math.min(240, room)), autoPanPaddingTopLeft: [50, 10], autoPanPaddingBottomRight: [10, 10] };
  }

  private selectGroup(group: PinGroup) {
    this.map.closePopup();
    this.selectedKey = group.key;
    this.layoutPins();
    this.onGroupSelected(group);
  }

  clearSelection() {
    if (!this.selectedKey) return;
    this.selectedKey = null;
    this.layoutPins();
    this.onGroupSelected(null);
  }

  /** Move in on one gallery from a group and open its details, even if it shares a building. */
  showVenue(venueId: string) {
    const pin = this.pins.find(item => item.venue.id === venueId);
    if (!pin) return;
    this.map.setView(pin.point, Math.max(this.map.getZoom(), 17), { animate: false });
    this.clearSelection();
    const own = this.pinMarkers.get(venueId);
    if (own) own.marker.openPopup();
    else L.popup(this.popupOptions()).setLatLng(pin.point).setContent(this.popups.get(venueId) ?? '').openOn(this.map);
  }

  private renderKnownPlaces(places: KnownArtPlace[], venues: ReadonlyMap<string, Venue>) {
    for (const place of places) {
      const point: Point = [place.lat, place.lng];
      if (this.matchesCanonicalNameOrPoint(place.name, point)) continue;

      const marker = L.circleMarker(point, { ...UNLISTED_PLACE, className: 'known-place-marker' }).addTo(this.knownLayer);

      const programme = safeExternalUrl(venues.get(place.id)?.programmeUrl ?? '');
      const source = safeExternalUrl(place.sourceUrl);
      marker.bindPopup([
        `<strong>${escapeHtml(place.name)}</strong>`,
        `<span>${escapeHtml(place.locality)} · known public gallery</span>`,
        programme ? `<a href="${escapeHtml(programme)}" target="_blank" rel="noopener">exhibition programme ↗</a>` : '<span>current exhibition programme not yet ingested by hangabout</span>',
        `<small>${escapeHtml(place.sourceName)} · ${escapeHtml(place.precision)}-level location</small>`,
        source ? `<a href="${escapeHtml(source)}" target="_blank" rel="noopener">source directory ↗</a>` : '',
      ].filter(Boolean).join('<br>'));
    }
  }

  setDiscoveries(places: DiscoveredPlace[]): number {
    this.discoveryLayer.clearLayers();
    const rendered = places.filter(place => !this.matchesCanonicalNameOrPoint(place.name, place.point));

    for (const place of rendered) {
      const marker = L.marker(place.point, {
        icon: divIcon('?', 'discovery-marker'),
        title: `${place.name}: unchecked`,
        zIndexOffset: -1000,
      }).addTo(this.discoveryLayer);

      const website = safeExternalUrl(place.website);
      marker.bindPopup([
        `<strong>${escapeHtml(place.name)}</strong>`,
        `<span>possible art place · ${escapeHtml(place.category)}</span>`,
        place.address ? `<span>${escapeHtml(place.address)}</span>` : '',
        website ? `<a href="${escapeHtml(website)}" target="_blank" rel="noopener">website ↗</a>` : '',
        '<small>OpenStreetMap discovery · not yet a verified hangabout listing</small>',
      ].filter(Boolean).join('<br>'));
    }

    return rendered.length;
  }

  clearDiscoveries() {
    this.discoveryLayer.clearLayers();
  }

  private matchesCanonicalNameOrPoint(nameValue: string, point: Point): boolean {
    const name = normaliseName(nameValue);
    return this.canonicalVenues.some(venue =>
      normaliseName(venue.name) === name || haversine(venue.point, point) < 0.06
    );
  }

  bounds() {
    const b = this.map.getBounds();
    return { north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() };
  }

  center(): Point {
    const c = this.map.getCenter();
    return [c.lat, c.lng];
  }

  /**
   * Fit the pins that are useful from where the person is: every mapped venue and
   * known place within `radiusKm` of `center`, or the nearest few when none are that
   * close. A continent-wide fit stacks dozens of pins on one city and helps nobody.
   */
  fitAround(center: Point, dataset: Dataset, radiusKm = 60, minimum = 6) {
    const points = [
      ...dataset.venues.map(mappedVenuePoint).filter((p): p is Point => Boolean(p)),
      ...dataset.knownPlaces.map(place => [place.lat, place.lng] as Point),
    ].map(point => ({ point, km: haversine(center, point) }))
      .sort((a, b) => a.km - b.km);
    if (!points.length) return;
    const near = points.filter(item => item.km <= radiusKm);
    const chosen = (near.length >= minimum ? near : points.slice(0, minimum)).map(item => item.point);
    this.map.fitBounds(L.latLngBounds([center, ...chosen]), { padding: [20, 20], maxZoom: 14, animate: false });
  }

  fitAll(dataset: Dataset) {
    const points = [
      ...dataset.venues.map(mappedVenuePoint).filter((p): p is Point => Boolean(p)),
      ...dataset.knownPlaces.map(place => [place.lat, place.lng] as Point),
    ];
    if (!points.length) return;
    this.map.fitBounds(L.latLngBounds(points), { padding: [20, 20], maxZoom: 13, animate: false });
  }

  setUserLocation(point: Point) {
    if (this.locationMarker) this.locationMarker.remove();
    this.locationMarker = L.marker(point, {
      icon: divIcon('•', 'you-pin'),
      title: 'you are here',
    }).addTo(this.map);
    this.map.setView(point, 13);
  }

  invalidate() {
    requestAnimationFrame(() => this.map.invalidateSize());
  }
}

export class MakeMap {
  private map: LeafletMap;
  private layer: LayerGroup;
  private locationMarker: Marker | null = null;
  private markerSignature = '';

  constructor(element: HTMLElement, private readonly onSuburb: (suburb: string) => void) {
    this.map = L.map(element, { scrollWheelZoom: false, zoomControl: true }).setView(MELBOURNE, 11);
    focusWithoutScrolling(element);
    L.tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(this.map);
    this.layer = L.layerGroup().addTo(this.map);
    window.hangaboutMakeMap = this;
  }

  render(resources: MakeResource[]) {
    this.layer.clearLayers();
    const groups = new Map<string, { suburb: string; point: Point; resources: MakeResource[] }>();
    for (const resource of resources) {
      const point = resourcePoint(resource);
      if (!point) continue;
      const key = resource.suburb.toLowerCase();
      const existing = groups.get(key);
      if (existing) existing.resources.push(resource);
      else groups.set(key, { suburb: resource.suburb, point, resources: [resource] });
    }
    const markers: Marker[] = [];
    for (const group of groups.values()) {
      const count = group.resources.length;
      const marker = L.marker(group.point, {
        icon: divIcon(String(count), 'resource-pin'),
        title: `${group.suburb}: ${count} studios`,
      }).addTo(this.layer);
      const resourceRows = group.resources.map(resource => {
        const source = safeExternalUrl(resource.website);
        return [
          '<li>',
          `<strong>${escapeHtml(resource.name)}</strong>`,
          `<small>${escapeHtml(resource.resourceType)}${resource.price ? ` · ${escapeHtml(resource.price)}` : ''}</small>`,
          '<span class="popup-links">',
          `<a href="#resource-${escapeHtml(resource.id)}">show in list ↓</a>`,
          source ? `<a href="${escapeHtml(source)}" target="_blank" rel="noopener">availability ↗</a>` : '',
          '</span>',
          '</li>',
        ].join('');
      });
      marker.bindPopup([
        `<strong>${escapeHtml(group.suburb)}</strong>`,
        `<span>${count} ${count === 1 ? 'studio' : 'studios'} in this view</span>`,
        `<ul class="popup-listings">${resourceRows.join('')}</ul>`,
        `<button type="button" class="popup-filter">show only ${escapeHtml(group.suburb)} ↓</button>`,
      ].join('<br>'), { maxWidth: 350, minWidth: 260 });
      marker.on('popupopen', () => {
        marker.getPopup()?.getElement()?.querySelector<HTMLButtonElement>('.popup-filter')
          ?.addEventListener('click', () => this.onSuburb(group.suburb), { once: true });
      });
      markers.push(marker);
    }

    const signature = [...groups.entries()].map(([key, group]) =>
      `${key}:${group.resources.map(resource => resource.id).join(',')}`
    ).sort().join('|');
    if (markers.length && signature !== this.markerSignature) this.fitCurrentMarkers();
    this.markerSignature = signature;
  }

  setUserLocation(point: Point) {
    if (this.locationMarker) this.locationMarker.remove();
    this.locationMarker = L.marker(point, {
      icon: divIcon('•', 'you-pin'),
      title: 'you are here',
    }).addTo(this.map);
    this.map.setView(point, 13);
  }

  center(): Point {
    const c = this.map.getCenter();
    return [c.lat, c.lng];
  }

  invalidate() {
    requestAnimationFrame(() => this.map.invalidateSize());
  }

  show() {
    // The make-art panel is rendered while hidden on first load. Leaflet cannot
    // calculate a useful fit until the panel has a real size. If the user has already
    // shared a location, preserve that near-me context instead of snapping back to the
    // full Melbourne resource extent when the panel becomes visible again.
    requestAnimationFrame(() => {
      this.map.invalidateSize({ animate: false });
      requestAnimationFrame(() => {
        if (this.locationMarker) this.map.setView(this.locationMarker.getLatLng(), 13, { animate: false });
        else this.fitCurrentMarkers();
      });
    });
  }

  private fitCurrentMarkers() {
    const container = this.map.getContainer();
    if (!container.clientWidth || !container.clientHeight) return;
    const layers = this.layer.getLayers();
    if (!layers.length) return;
    const bounds = L.featureGroup(layers).getBounds();
    if (bounds.isValid()) this.map.fitBounds(bounds.pad(.15), { maxZoom: 12, animate: false });
  }
}

function pinIcon(group: PinGroup, selected: boolean) {
  const state = selected ? ' is-selected' : '';
  if (group.label) {
    return L.divIcon({
      className: '',
      html: `<span class="venue-group${state}"><span>${escapeHtml(group.label.text)}</span><b>${group.shows}</b></span>`,
      iconSize: [group.label.width, LABEL_HEIGHT],
      iconAnchor: [group.label.anchorX, group.label.anchorY],
    });
  }
  const kind = group.pins.length > 1 ? ' venue-pin--group'
    : group.pins[0]?.venue.coordinatePrecision === 'address' ? ' venue-pin--address' : '';
  return L.divIcon({
    className: 'venue-pin-target',
    html: `<span class="venue-pin${kind}${state}">${group.shows}</span>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

function normaliseName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function safeExternalUrl(value?: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
  };
  return value.replace(/[&<>"']/g, char => entities[char] ?? char);
}

declare global {
  interface Window {
    hangaboutSeeMap?: SeeMap;
    hangaboutMakeMap?: MakeMap;
  }
}
