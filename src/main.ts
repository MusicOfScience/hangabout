import './styles.css';
import './opportunities.css';

import regions from '../data/australian-regions.json';
import { esc } from './html';
import { initialiseOpportunities, opportunitiesPanel } from './opportunity-view';

import { loadDataset } from './data/load';
import { state } from './state';
import type { Dataset, Event, MakeResource, Mode, QuickFilter, Venue } from './types';
import { closesWithin, DEFAULT_TIME_ZONE, formatDateRange, intersectsThisWeekend, isAustralianPublicHoliday, isEventCurrent, isVenueClosedForBreak, isEventUpcoming, isVenueOpenNow, isVenueOpenToday, melbourneLabel, openingWithin, todayInTimeZone } from './time';
import { haversine, MELBOURNE, nearestSuburb, venueGeography, resourcePoint, venuePoint, mappedVenuePoint, type Point } from './geo';
import { googleCrawlUrl, googleDirectionsUrl, googleSearchUrl, mapsUrl, pointInsideBounds, type WebDiscoveryKind } from './discovery';
import { MakeMap, SeeMap } from './map';
import type { PinGroup } from './map-groups';
import { dismissLocationPrompt, forgetLocation, locationPromptAnswered, readRememberedLocation, rememberLocation, writeIds } from './storage';
import { eventFreshness, hasCurrentAvailability, resourceFreshness } from './freshness';
import { matchesStudioQuery, studioMonthlyAmount, studioRelevance } from './studio-search';
import { groupEventsByVenue, type VenueEventGroup } from './venue-cards';

const dataset = loadDataset();
const venueById = new Map(dataset.venues.map(venue => [venue.id, venue]));
const regionByCode = new Map(regions.map(region => [region.stateCode, region]));

document.querySelector<HTMLDivElement>('#app')!.innerHTML = shell(dataset);

const els = {
  linkedExhibition: q<HTMLElement>('#linkedExhibition'),
  skipLink: q<HTMLAnchorElement>('.skip-link'),
  modeTabs: document.querySelectorAll<HTMLButtonElement>('[data-mode]'),
  seeHero: q<HTMLElement>('#seeHero'),
  opportunitiesPanel: q<HTMLElement>('#opportunitiesPanel'),
  seePanel: q<HTMLElement>('#seePanel'),
  makePanel: q<HTMLElement>('#makePanel'),
  search: q<HTMLInputElement>('#searchInput'),
  quick: q<HTMLElement>('#quickFilters'),
  kind: q<HTMLSelectElement>('#venueKind'),
  sort: q<HTMLSelectElement>('#sortMode'),
  status: q<HTMLElement>('#status'),
  results: q<HTMLElement>('#resultsList'),
  resultCount: q<HTMLElement>('#resultCount'),
  mappedCount: q<HTMLElement>('#mappedCount'),
  searchArea: q<HTMLButtonElement>('#searchArea'),
  clearArea: q<HTMLButtonElement>('#clearArea'),
  fitMap: q<HTMLButtonElement>('#fitMap'),
  locate: q<HTMLButtonElement>('#locate'),
  locationPrompt: q<HTMLElement>('#locationPrompt'),
  locationUse: q<HTMLButtonElement>('#locationUse'),
  locationDismiss: q<HTMLButtonElement>('#locationDismiss'),
  webSuburb: q<HTMLElement>('#webSuburb'),
  areaDiscovery: q<HTMLElement>('#areaDiscovery'),
  areaDiscoverySummary: q<HTMLElement>('#areaDiscoverySummary'),
  cachedAreaResults: q<HTMLElement>('#cachedAreaResults'),
  liveAreaResults: q<HTMLElement>('#liveAreaResults'),
  crawlBar: q<HTMLElement>('#crawlBar'),
  crawlCount: q<HTMLElement>('#crawlCount'),
  crawlMode: q<HTMLSelectElement>('#crawlMode'),
  crawlOpen: q<HTMLAnchorElement>('#crawlOpen'),
  crawlClear: q<HTMLButtonElement>('#crawlClear'),
  makeSearch: q<HTMLInputElement>('#makeSearch'),
  makeSort: q<HTMLSelectElement>('#makeSort'),
  makeFeatures: q<HTMLElement>('#makeFeatures'),
  makeCount: q<HTMLElement>('#makeCount'),
  makeStatus: q<HTMLElement>('#makeStatus'),
  makeResults: q<HTMLElement>('#makeResults'),
  makeReset: q<HTMLButtonElement>('#makeReset'),
  makeLocate: q<HTMLButtonElement>('#makeLocate'),
  dialog: q<HTMLDialogElement>('#detailDialog'),
  dialogContent: q<HTMLElement>('#dialogContent'),
  dialogClose: q<HTMLButtonElement>('#dialogClose'),
};

const seeMap = new SeeMap(q<HTMLElement>('#map'), () => {
  els.searchArea.hidden = false;
  els.webSuburb.textContent = nearestSuburb(seeMap.center(), dataset);
}, renderMapGroup);
const makeMap = new MakeMap(q<HTMLElement>('#makeMap'), suburb => {
  state.makeSuburb = suburb;
  renderMake();
});

const opportunities = initialiseOpportunities(els.opportunitiesPanel);

wire();
renderSee();
renderMake();
applyLocation();
restoreLocation();

function q<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing required element: ${selector}`);
  return element;
}

function shell(data: Dataset): string {
  const kinds = [...new Set(data.venues.map(v => v.kind))].sort();
  return `
    <a class="skip-link" href="#resultsList">skip to listings</a>
    <header class="site-header">
      <div>
        <a class="brand" href="./">hangabout</a>
        <span class="tagline">art around you</span>
      </div>
      <div class="date">${melbourneLabel()}</div>
    </header>

    <main>
      <section id="seeHero" class="hero">
        <div class="hero-title">
          <p class="eyebrow">Across Australia</p>
          <h1>what's hanging, <br>where.</h1>
        </div>
        <p class="lede">Find exhibitions and openings at artist-run spaces, public galleries and commercial galleries.</p>
      </section>

      <nav class="mode-switch" aria-label="choose mode">
        <button data-mode="see" class="mode is-active" aria-pressed="true">see art</button>
        <button data-mode="make" class="mode" aria-pressed="false">make art</button>
        <button data-mode="opportunities" class="mode" aria-pressed="false">Opportunities</button>
      </nav>

      <section id="seePanel">
        <section id="linkedExhibition" class="linked-exhibition" aria-labelledby="linkedTitle" tabindex="-1" hidden></section>
        <aside id="locationPrompt" class="location-prompt">
          <div>
            <strong>Want the nearby stuff first?</strong>
            <span>Use your location on this device to sort by distance.</span>
          </div>
          <div class="button-row">
            <button id="locationUse" class="button solid">use my location</button>
            <button id="locationDismiss" class="button">not now</button>
          </div>
        </aside>

        <section class="filters" aria-label="find exhibitions">
          <input id="searchInput" class="search" type="search" aria-label="search exhibitions and galleries" placeholder="artist, gallery, town, state…" autocomplete="off">
          <div id="quickFilters" class="chips">
            ${[
              ['all','everything'], ['open','open now'], ['today','open today'],
              ['weekend','this weekend'], ['openings','opening ≤7d'], ['closing','closing ≤7d'],
              ['free','free'], ['nearby','within 5 km'], ['saved','saved']
            ].map(([value,label]) => `<button class="chip${value === 'all' ? ' is-active' : ''}" data-quick="${value}" aria-pressed="${value === 'all'}">${label}</button>`).join('')}
          </div>
          <div class="select-row">
            <label>state or territory
              <select id="venueState"><option value="">all Australia</option>${regions.map(region => `<option value="${esc(region.stateCode)}">${esc(region.name)}</option>`).join('')}</select>
            </label>
            <label>space
              <select id="venueKind"><option value="all">all spaces</option>${kinds.map(kind => `<option value="${esc(kind)}">${esc(kind.replaceAll('-', ' '))}</option>`).join('')}</select>
            </label>
            <label>sort
              <select id="sortMode">
                <option value="closing">closing soon</option>
                <option value="newest">recent / upcoming</option>
                <option value="distance">nearest</option>
                <option value="az">a–z</option>
              </select>
            </label>
          </div>
        </section>

        <section class="explorer">
          <div class="map-shell">
            <div id="map" role="region" aria-label="map of exhibition venues"></div>
            <ul class="map-key" aria-label="map key">
              <li><span class="key-shows" aria-hidden="true"></span>number = shows</li>
              <li><span class="key-unlisted" aria-hidden="true"></span>no shows listed</li>
              <li><span class="key-unchecked" aria-hidden="true">?</span>unchecked</li>
            </ul>
            <section id="mapGroup" class="map-group" aria-live="polite" hidden></section>
            <div class="map-actions">
              <button id="searchArea" class="map-button" hidden>search this area</button>
              <button id="clearArea" class="map-button" hidden>show all areas</button>
              <button id="fitMap" class="map-button">show all pins</button>
              <button id="locate" class="map-button">locate me</button>
            </div>
            <div class="web-discovery">
              <span>find more around <strong id="webSuburb">Melbourne</strong></span>
              <div class="web-links">
                ${(['galleries','exhibitions','openings','everything'] as WebDiscoveryKind[])
                  .map(kind => `<button data-web="${kind}" class="text-link">${kind} ↗</button>`).join('')}
              </div>
              <section id="areaDiscovery" class="area-discovery" hidden aria-live="polite">
                <div class="area-discovery-head">
                  <strong>places in this map area</strong>
                  <span id="areaDiscoverySummary"></span>
                </div>
                <div id="cachedAreaResults" class="area-place-list"></div>
                <div id="liveAreaResults" class="area-place-list"></div>
              </section>
            </div>
          </div>

          <div class="results" id="results">
            <div class="results-head">
              <div><strong id="resultCount">0</strong> shows <span id="mappedCount"></span></div>
              <div id="status" class="status" role="status"></div>
            </div>
            <details id="galleryDirectory" class="gallery-directory">
              <summary>Gallery directory <span id="galleryCount"></span></summary>
              <ul id="galleryList"></ul>
            </details>
            <div id="resultsList" tabindex="-1"></div>
          </div>
        </section>
      </section>

      <section id="makePanel" hidden>
        <div class="make-intro">
          <p class="eyebrow">for artists</p>
          <h2>rent an artist studio.</h2>
          <p>Long-term artist studio rentals in Melbourne.</p>
          <p class="freshness-note"><strong>Availability changes quickly.</strong> Checked dates are shown on every listing; confirm with the source before travelling, applying or paying.</p>
        </div>

        <div class="make-grid">
          <div class="map-shell">
            <div id="makeMap" role="region" aria-label="map of Melbourne artist studios"></div>
            <div class="map-actions">
              <button id="makeReset" class="map-button" hidden>show all studios</button>
              <button id="makeLocate" class="map-button">sort near me</button>
            </div>
            <p class="make-map-note">pins are grouped by suburb · open one for studio names, prices and links</p>
          </div>
          <div>
            <div class="make-controls">
              <input id="makeSearch" class="search" type="search" aria-label="search artist studios" placeholder="studio, suburb, printmaking, 24/7…" autocomplete="off">
              <div class="make-selects">
                <label>sort
                  <select id="makeSort">
                    <option value="relevance">recommended</option>
                    <option value="price">lowest monthly equivalent</option>
                    <option value="distance">nearest</option>
                    <option value="az">a–z</option>
                  </select>
                </label>
              </div>
              <div id="makeFeatures" class="chips" aria-label="studio features">
                ${[
                  ['available-now', 'advertised vacancies'],
                  ['24/7', '24/7 access'],
                  ['wash-up', 'wash-up space'],
                  ['natural-light', 'natural light'],
                  ['accessible', 'accessible'],
                ].map(([value, label]) => `<button class="chip" data-make-feature="${value}" aria-pressed="false">${label}</button>`).join('')}
              </div>
            </div>
            <div class="results-head"><strong id="makeCount">0 studios</strong><span id="makeStatus" class="status" role="status"></span></div>
            <div id="makeResults"></div>
          </div>
        </div>
      </section>
      ${opportunitiesPanel()}
    </main>

    <aside id="crawlBar" class="crawl-bar" hidden>
      <div><strong>your crawl</strong> · <span id="crawlCount">0 stops</span></div>
      <div class="crawl-actions">
        <select id="crawlMode" aria-label="travel mode">
          <option value="walking">walk</option>
          <option value="bicycling">bike</option>
          <option value="driving">drive</option>
        </select>
        <button id="crawlClear" class="text-link">clear</button>
        <a id="crawlOpen" class="button solid" target="_blank" rel="noopener">route in google maps ↗</a>
      </div>
    </aside>

    <dialog id="detailDialog" class="detail-dialog">
      <button id="dialogClose" class="dialog-close" aria-label="close">×</button>
      <div id="dialogContent"></div>
    </dialog>

    <footer>
      <strong>hangabout</strong>
      <span>${data.events.filter(isListingLive).length} listings · ${data.venues.length} spaces · ${data.venues.filter(mappedVenuePoint).length} map pins · ${data.resources.filter(resource => resource.resourceType === 'studio').length} artist studios</span>
    </footer>
  `;
}

function wire() {
  els.modeTabs.forEach(button => button.addEventListener('click', () => {
    const mode = button.dataset.mode as Mode;
    if (state.mode !== mode) setMode(mode, 'push');
  }));
  window.addEventListener('popstate', applyLocation);
  window.addEventListener('hashchange', applyLocation);

  els.search.addEventListener('input', () => {
    state.query = els.search.value;
    const searching = Boolean(state.query.trim());
    q<HTMLDetailsElement>('#galleryDirectory').open = Boolean(state.venueState) || searching;
    renderSee(searching && !state.areaBounds);
  });
  els.kind.addEventListener('change', () => { state.venueKind = els.kind.value; renderSee(); });
  q<HTMLSelectElement>('#venueState').addEventListener('change', event => {
    state.venueState = (event.currentTarget as HTMLSelectElement).value;
    q<HTMLDetailsElement>('#galleryDirectory').open = Boolean(state.venueState || state.query.trim());
    resetSeeArea(state.venueState ? 'none' : 'national');
  });
  els.sort.addEventListener('change', () => {
    state.sort = els.sort.value as typeof state.sort;
    if (state.sort === 'distance' && !state.userLocation) {
      locate();
      return;
    }
    renderSee();
  });

  els.quick.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-quick]');
    if (!target) return;
    state.quick = target.dataset.quick as typeof state.quick;
    els.quick.querySelectorAll<HTMLButtonElement>('.chip').forEach(chip => {
      const active = chip === target;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    if (state.quick === 'nearby' && !state.userLocation) {
      locate();
      return;
    }
    renderSee();
  });

  els.searchArea.addEventListener('click', () => {
    state.areaBounds = seeMap.bounds();
    els.searchArea.hidden = true;
    els.clearArea.hidden = false;
    renderAreaDiscovery();
    renderSee();
  });

  els.clearArea.addEventListener('click', () => resetSeeArea());
  els.fitMap.addEventListener('click', () => resetSeeArea(state.venueState ? 'none' : 'local'));

  els.locate.addEventListener('click', () => locate());
  els.locationUse.addEventListener('click', () => locate());
  els.locationDismiss.addEventListener('click', () => {
    els.locationPrompt.hidden = true;
    dismissLocationPrompt();
  });

  document.querySelector('.web-links')?.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-web]');
    if (!target) return;
    const area = regionByCode.get(state.venueState)?.name ?? nearestSuburb(seeMap.center(), dataset);
    window.open(googleSearchUrl(target.dataset.web as WebDiscoveryKind, area), '_blank', 'noopener');
  });

  els.results.addEventListener('click', event => {
    const target = event.target as HTMLElement;
    const detail = target.closest<HTMLButtonElement>('[data-detail]');
    if (detail) return openDetail(detail.dataset.detail!);

    const save = target.closest<HTMLButtonElement>('[data-save]');
    if (save) {
      toggleId(state.saved, save.dataset.save!);
      writeIds('hangabout.saved', state.saved);
      renderSee();
      return;
    }

    const crawl = target.closest<HTMLButtonElement>('[data-crawl]');
    if (crawl) {
      toggleId(state.crawl, crawl.dataset.crawl!);
      writeIds('hangabout.crawl', state.crawl);
      renderSee();
      updateCrawl();
    }
  });

  els.crawlClear.addEventListener('click', () => {
    state.crawl.clear();
    writeIds('hangabout.crawl', state.crawl);
    renderSee();
    updateCrawl();
  });
  els.crawlMode.addEventListener('change', updateCrawl);

  els.makeSearch.addEventListener('input', () => {
    state.makeQuery = els.makeSearch.value;
    state.makeSuburb = null;
    renderMake();
  });
  els.makeSort.addEventListener('change', () => {
    state.makeSort = els.makeSort.value as typeof state.makeSort;
    if (state.makeSort === 'distance' && !state.userLocation) {
      locate();
      return;
    }
    renderMake();
  });
  els.makeFeatures.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-make-feature]');
    if (!target) return;
    const feature = target.dataset.makeFeature!;
    if (state.makeFeatures.has(feature)) state.makeFeatures.delete(feature);
    else state.makeFeatures.add(feature);
    target.classList.toggle('is-active', state.makeFeatures.has(feature));
    target.setAttribute('aria-pressed', String(state.makeFeatures.has(feature)));
    state.makeSuburb = null;
    renderMake();
  });
  els.makeReset.addEventListener('click', () => { state.makeSuburb = null; renderMake(); });
  els.makeLocate.addEventListener('click', () => locate());

  els.dialogClose.addEventListener('click', () => els.dialog.close());
  els.dialog.addEventListener('click', event => {
    if (event.target === els.dialog) els.dialog.close();
  });
}

type HistoryAction = 'none' | 'push' | 'replace';

function setMode(mode: Mode, historyAction: HistoryAction = 'none') {
  state.mode = mode;
  for (const button of els.modeTabs) {
    const active = button.dataset.mode === mode;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
  els.seeHero.hidden = mode === 'opportunities';
  els.seePanel.hidden = mode !== 'see';
  els.makePanel.hidden = mode !== 'make';
  els.opportunitiesPanel.hidden = mode !== 'opportunities';
  els.skipLink.href = { see: '#resultsList', make: '#makeResults', opportunities: '#opportunityResults' }[mode];
  if (historyAction !== 'none') writeModeToLocation(mode, historyAction);
  opportunities.update(locationTarget(), mode === 'opportunities');
  updateCrawl();
  renderLinkedExhibition();
  if (mode === 'see') seeMap.invalidate();
  if (mode === 'make') makeMap.show();
}

function applyLocation() {
  setMode(modeFromLocation());
  revealLocationTarget();
}

function locationTarget(): string {
  const fragment = window.location.hash.slice(1);
  try {
    return decodeURIComponent(fragment);
  } catch {
    return fragment;
  }
}

function modeForTarget(target: string): Mode | null {
  if (target.startsWith('resource-') || target.startsWith('pathway-') || target === 'makeResults') return 'make';
  if (target === 'resultsList' || target.startsWith('event-')) return 'see';
  if (target === 'opportunityResults' || target.startsWith('opportunity-')) return 'opportunities';
  return null;
}

function modeFromLocation(): Mode {
  const mode = new URLSearchParams(window.location.search).get('mode');
  return modeForTarget(locationTarget()) ?? (mode === 'make' || mode === 'opportunities' ? mode : 'see');
}

function writeModeToLocation(mode: Mode, action: Exclude<HistoryAction, 'none'>) {
  const url = new URL(window.location.href);
  if (mode === 'see') url.searchParams.delete('mode');
  else url.searchParams.set('mode', mode);

  const targetMode = modeForTarget(locationTarget());
  if (targetMode && targetMode !== mode) url.hash = '';

  window.history[action === 'push' ? 'pushState' : 'replaceState'](
    { hangaboutMode: mode },
    '',
    `${url.pathname}${url.search}${url.hash}`,
  );
}

function revealLocationTarget() {
  const id = locationTarget();
  if (!/^(event|resource|pathway|opportunity)-/.test(id) && id !== 'opportunityResults') return;
  requestAnimationFrame(() => {
    if (locationTarget() !== id) return;
    const target = document.getElementById(id) ?? (id.startsWith('event-') ? els.linkedExhibition
      : id.startsWith('opportunity-') ? q<HTMLElement>('#opportunityDetail') : null);
    if (!target || target.closest('[hidden]')) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center' });
  });
}

function renderLinkedExhibition() {
  const id = locationTarget();
  const panel = els.linkedExhibition;
  panel.hidden = state.mode !== 'see' || !id.startsWith('event-') || Boolean(document.getElementById(id));
  if (panel.hidden) return;

  const event = dataset.exhibitions.find(item => item.id === id.slice('event-'.length));
  const venue = event && venueById.get(event.venueId);
  let content = '<h2 id="linkedTitle">Exhibition link unavailable</h2><p>Browse the listings below to find another show.</p>';
  if (event && venue) {
    const ended = !isEventUpcoming(event, todayInTimeZone(venue.timeZone ?? DEFAULT_TIME_ZONE));
    const status = ended ? 'Past exhibition' : eventFreshness(event).state === 'stale'
      ? 'Programme needs rechecking' : 'Outside your current filters';
    content = `
      <p class="eyebrow">${status}</p>
      <h2 id="linkedTitle">${esc(event.title)}</h2>
      ${event.artists.length ? `<p>${esc(event.artists.join(', '))}</p>` : ''}
      <p><strong>${esc(venue.name)}</strong> · ${esc(venue.suburb)}</p>
      <p>${esc(formatDateRange(event.startDate, event.endDate, true))}</p>
      <p><a href="${safeUrl(event.sourceUrl)}" target="_blank" rel="noopener">${esc(event.sourceName)} ↗</a> · checked ${esc(event.lastVerified)}</p>`;
  }
  panel.innerHTML = `${content}<a class="text-link" href="#resultsList">Browse exhibition listings ↓</a>`;
}

/**
 * `national` fits the whole catalogue (choosing "all Australia"); `local` fits the
 * pins around the person, or around Melbourne when no location is shared ("show all
 * pins" with no state chosen); `none` fits the current results.
 */
function resetSeeArea(fit: 'none' | 'national' | 'local' = 'none') {
  state.areaBounds = null;
  els.clearArea.hidden = true;
  els.searchArea.hidden = true;
  clearAreaDiscovery();
  if (fit === 'national') seeMap.fitAll(dataset);
  if (fit === 'local') seeMap.fitAround(state.userLocation ?? MELBOURNE, dataset);
  renderSee(fit === 'none');

  const localArea = state.userLocation ? 'near you' : 'Melbourne';
  const area = regionByCode.get(state.venueState)?.name
    ?? (fit === 'national' ? 'Australia' : fit === 'local' ? localArea : null);
  els.webSuburb.textContent = area ?? 'this map area';
  window.dispatchEvent(new CustomEvent('hangabout:see-area-reset', { detail: area }));
}

function knownPlacesForState() {
  // The original known-place layer is a Victorian directory snapshot.
  return dataset.knownPlaces.filter(place => !state.venueState || (place.stateCode ?? 'VIC') === state.venueState);
}

function venueMatchesFilters(venue: Venue): boolean {
  return (state.venueKind === 'all' || venue.kind === state.venueKind)
    && (!state.venueState || (venue.stateCode ?? 'VIC') === state.venueState);
}

/** A listing counts as live while it is current or upcoming in its venue's time zone. */
function isListingLive(event: Event): boolean {
  const venue = venueById.get(event.venueId);
  return Boolean(venue && isEventUpcoming(event, todayInTimeZone(venue.timeZone ?? DEFAULT_TIME_ZONE)));
}

/**
 * Explain why "open now/today" left current shows out, so an empty or short list
 * reads as unconfirmed hours rather than as closed galleries.
 */
function openHoursNote(): string {
  if (state.quick !== 'open' && state.quick !== 'today') return '';
  let holiday = 0;
  let onBreak = 0;
  let staleHours = 0;
  let unknownHours = 0;
  // Same search, state, space and area filters as the list, without the hours test.
  for (const event of filteredEvents('all')) {
    const venue = venueById.get(event.venueId);
    if (!venue) continue;
    const localToday = todayInTimeZone(venue.timeZone ?? DEFAULT_TIME_ZONE);
    if (!isEventCurrent(event, localToday)) continue;
    if (venue.hoursStale) staleHours += 1;
    else if (!venue.hoursVerified || !venue.hours) unknownHours += 1;
    else if (isVenueClosedForBreak(venue, localToday)) onBreak += 1;
    else if (isAustralianPublicHoliday(localToday)) holiday += 1;
  }
  const parts: string[] = [];
  if (onBreak) parts.push(`${onBreak} current ${onBreak === 1 ? 'show is' : 'shows are'} at venues closed for a published break`);
  if (holiday) parts.push('public holiday: regular hours may not apply, so check with the venue');
  if (staleHours) parts.push(`${staleHours} current ${staleHours === 1 ? 'show is' : 'shows are'} left out until ${staleHours === 1 ? 'its venue’s' : 'their venues’'} hours are rechecked`);
  if (unknownHours) parts.push(`${unknownHours} more ${unknownHours === 1 ? 'has' : 'have'} no published hours on record`);
  return parts.join(' · ');
}

function filteredEvents(quick: QuickFilter = state.quick): Event[] {
  const query = norm(state.query);
  let rows = dataset.events.filter(isListingLive);

  rows = rows.filter(event => {
    const venue = venueById.get(event.venueId);
    if (!venue) return false;
    if (!venueMatchesFilters(venue)) return false;
    if (query && !norm([
      event.title, event.artists.join(' '), event.tags?.join(' ') ?? '',
      venue.name, venueGeography(venue), venue.kind,
    ].join(' ')).includes(query)) return false;

    const timeZone = venue.timeZone ?? DEFAULT_TIME_ZONE;
    const localToday = todayInTimeZone(timeZone);
    if (quick === 'open' && (!isEventCurrent(event, localToday) || !isVenueOpenNow(venue))) return false;
    if (quick === 'today' && (!isEventCurrent(event, localToday) || !isVenueOpenToday(venue))) return false;
    if (quick === 'weekend' && !intersectsThisWeekend(event, timeZone)) return false;
    if (quick === 'openings' && !openingWithin(event, 7, timeZone)) return false;
    if (quick === 'closing' && !closesWithin(event, 7, timeZone)) return false;
    if (quick === 'free' && event.admission !== 'free') return false;
    if (quick === 'saved' && !state.saved.has(event.id)) return false;

    const point = venuePoint(venue);
    if (quick === 'nearby') {
      if (!state.userLocation || !point || haversine(state.userLocation, point) > 5) return false;
    }
    if (state.areaBounds && (!point || !pointInsideBounds(point, state.areaBounds))) return false;
    return true;
  });

  rows.sort((a, b) => {
    if (state.sort === 'az') return a.title.localeCompare(b.title);
    if (state.sort === 'newest') return b.startDate.localeCompare(a.startDate) || a.title.localeCompare(b.title);
    if (state.sort === 'distance' && state.userLocation) {
      const ap = venuePoint(venueById.get(a.venueId)!);
      const bp = venuePoint(venueById.get(b.venueId)!);
      const ad = ap ? haversine(state.userLocation, ap) : Infinity;
      const bd = bp ? haversine(state.userLocation, bp) : Infinity;
      return ad - bd || a.title.localeCompare(b.title);
    }
    return a.endDate.localeCompare(b.endDate) || a.title.localeCompare(b.title);
  });

  return rows;
}

function renderGalleryDirectory() {
  const directory = q<HTMLDetailsElement>('#galleryDirectory');
  const query = norm(state.query);
  const galleries = dataset.venues.filter(venue => {
    if (!venueMatchesFilters(venue)) return false;
    const point = venuePoint(venue);
    if (state.areaBounds && (!point || !pointInsideBounds(point, state.areaBounds))) return false;
    return norm([venue.name, venueGeography(venue), venue.kind].join(' ')).includes(query);
  }).sort((a, b) => a.name.localeCompare(b.name));
  directory.hidden = !galleries.length || state.quick !== 'all';
  if (directory.hidden) return [];
  q<HTMLElement>('#galleryCount').textContent = `(${galleries.length})`;
  q<HTMLElement>('#galleryList').innerHTML = galleries.map(venue => `
    <li><strong>${esc(venue.name)}</strong>
      <a href="${safeUrl(venue.programmeUrl ?? venue.website)}" target="_blank" rel="noopener">${venue.programmeUrl ? 'Exhibition programme' : 'Gallery website'} ↗</a>
      <a href="${mapsUrl(venue.address, 'google')}" target="_blank" rel="noopener">${esc(venue.address)} ↗</a>
      ${venue.lastVerified ? `<small>Venue checked ${esc(venue.lastVerified)}</small>` : ''}
    </li>`).join('');
  return galleries;
}

function renderSee(focusMap = false) {
  const rows = filteredEvents();
  const groups = groupEventsByVenue(rows, venueById);
  const directoryVenues = renderGalleryDirectory();
  els.resultCount.textContent = String(rows.length);

  const mapped = groups.filter(({ venue }) => mappedVenuePoint(venue));
  const addressPins = mapped.filter(({ venue }) => venue.coordinatePrecision === 'address').length;
  const buildingPins = mapped.length - addressPins;
  const approximate = groups.filter(({ venue }) => !mappedVenuePoint(venue) && venuePoint(venue)).length;
  els.mappedCount.textContent = `· ${groups.length} ${groups.length === 1 ? 'venue' : 'venues'} · ${buildingPins} building ${buildingPins === 1 ? 'pin' : 'pins'}${addressPins ? ` · ${addressPins} address ${addressPins === 1 ? 'pin' : 'pins'}` : ''}${approximate ? ` · ${approximate} area-matched spaces` : ''}`;

  els.fitMap.textContent = state.venueState ? 'show all pins' : state.userLocation ? 'pins near me' : 'Melbourne pins';
  const hoursNote = openHoursNote();
  if (state.quick === 'nearby' && !state.userLocation) {
    els.status.textContent = 'location needed for within 5 km';
  } else if (hoursNote) {
    els.status.textContent = hoursNote;
  } else if (state.areaBounds) {
    els.status.textContent = 'showing venues with a map location in this area';
  } else if (state.venueState && directoryVenues.some(venue => !venuePoint(venue))) {
    els.status.textContent = 'some galleries are listed by street address while their map pins are being verified';
  } else {
    els.status.textContent = '';
  }

  els.results.innerHTML = groups.map(venueCard).join('') ||
    `<div class="empty"><strong>No matching exhibition listings.</strong><span>Try another search or filter.</span></div>`;

  renderLinkedExhibition();
  seeMap.render(rows, dataset.venues, directoryVenues, knownPlacesForState(), {
    focus: focusMap, fallbackBounds: regionByCode.get(state.venueState)?.mapBounds,
  });
}

function renderMapGroup(group: PinGroup | null) {
  const panel = q<HTMLElement>('#mapGroup');
  panel.hidden = !group;
  if (!group) {
    panel.innerHTML = '';
    return;
  }
  panel.innerHTML = `
    <h3>${esc(group.name)}</h3>
    <p>${group.pins.length} galleries · ${group.shows} shows</p>
    <ul>${group.pins.map(({ venue, shows }) => `
      <li><button type="button" data-map-venue="${esc(venue.id)}"><span>${esc(venue.name)}</span><span>${shows} ${shows === 1 ? 'show' : 'shows'}</span></button></li>`).join('')}
    </ul>`;
  for (const button of panel.querySelectorAll<HTMLButtonElement>('[data-map-venue]')) {
    button.addEventListener('click', () => {
      seeMap.showVenue(button.dataset.mapVenue!);
      q<HTMLElement>('#map').scrollIntoView({ block: 'nearest' });
    });
  }
  panel.scrollIntoView({ block: 'nearest' });
}

function renderAreaDiscovery() {
  if (!state.areaBounds) return clearAreaDiscovery();
  const areaEvents = filteredEvents();
  const places = knownPlacesForState().filter(place =>
    pointInsideBounds([place.lat, place.lng], state.areaBounds!)
  );

  els.areaDiscovery.hidden = false;
  els.areaDiscoverySummary.textContent = `${areaEvents.length} exhibition ${areaEvents.length === 1 ? 'listing' : 'listings'} · ${places.length} known ${places.length === 1 ? 'place' : 'places'} in this area`;
  els.cachedAreaResults.innerHTML = `
    <a class="area-results-jump" href="#resultsList">${areaEvents.length ? `view ${areaEvents.length} exhibition ${areaEvents.length === 1 ? 'listing' : 'listings'}` : 'no current hangabout exhibition listings here yet'} ↓</a>
  ` + places.map(place => `
    <article class="area-place">
      <div><strong>${esc(place.name)}</strong><span>${esc(place.locality)} · known public gallery</span></div>
      <a href="${safeUrl(venueById.get(place.id)?.programmeUrl ?? place.sourceUrl)}" target="_blank" rel="noopener">${venueById.get(place.id)?.programmeUrl ? 'exhibition programme' : 'directory source'} ↗</a>
    </article>
  `).join('');
  els.liveAreaResults.innerHTML = '<p class="area-place-message">checking OpenStreetMap for additional art places…</p>';
}

function clearAreaDiscovery() {
  els.areaDiscovery.hidden = true;
  els.areaDiscoverySummary.textContent = '';
  els.cachedAreaResults.innerHTML = '';
  els.liveAreaResults.innerHTML = '';
}

/** A published break that is on now or starts within a fortnight, as one plain line. */
function closureLine(venue: Venue, today: string): string {
  const soon = new Date(`${today}T00:00:00Z`);
  soon.setUTCDate(soon.getUTCDate() + 14);
  const horizon = soon.toISOString().slice(0, 10);
  const closure = venue.closures?.find(item => item.end >= today && item.start <= horizon);
  if (!closure) return '';
  const fmt = (iso: string) => new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${iso}T00:00:00Z`));
  const reopen = new Date(`${closure.end}T00:00:00Z`);
  reopen.setUTCDate(reopen.getUTCDate() + 1);
  const text = closure.start <= today
    ? `closed for a break · reopens ${fmt(reopen.toISOString().slice(0, 10))}`
    : `closed ${fmt(closure.start)} – ${fmt(closure.end)}`;
  return `<p class="venue-closure"><a href="${safeUrl(closure.sourceUrl)}" target="_blank" rel="noopener">${esc(text)} ↗</a></p>`;
}

function venueCard(group: VenueEventGroup): string {
  const { venue, events } = group;
  const today = todayInTimeZone(venue.timeZone ?? DEFAULT_TIME_ZONE);
  const distance = state.userLocation && venuePoint(venue)
    ? `${haversine(state.userLocation, venuePoint(venue)!).toFixed(1)} km`
    : '';
  return `
    <article class="event-card venue-card" data-venue="${esc(venue.id)}">
      <header class="venue-card-header">
        <div>
          <h3>${esc(venue.name)}</h3>
          <p class="venue-line">${esc(venue.suburb)}${distance ? ` · ${distance}` : ''}</p>
          ${closureLine(venue, today)}
        </div>
        <span class="venue-show-count">${events.length} ${events.length === 1 ? 'exhibition' : 'exhibitions'}</span>
      </header>
      <ul class="venue-exhibitions" aria-label="Exhibitions at ${esc(venue.name)}" role="list">
        ${events.map(event => exhibitionEntry(event, today)).join('')}
      </ul>
    </article>
  `;
}

function exhibitionEntry(event: Event, today: string): string {
  const freshness = eventFreshness(event);
  const saved = state.saved.has(event.id);
  const inCrawl = state.crawl.has(event.id);
  return `
    <li class="exhibition-entry" id="event-${esc(event.id)}" tabindex="-1">
      <h4>${esc(event.title)}</h4>
      ${event.artists.length ? `<p class="artists">${esc(event.artists.join(', '))}</p>` : ''}
      <p class="exhibition-date">
        ${isEventCurrent(event, today) ? '<strong>On now</strong> · ' : isEventUpcoming(event, today) ? '<strong>Upcoming</strong> · ' : ''}
        ${esc(formatDateRange(event.startDate, event.endDate))}${event.admission === 'free' ? ' · Free' : ''}
      </p>
      ${freshness.state === 'current' ? '' : `<p class="freshness freshness-${freshness.state}">Programme needs rechecking. Confirm with the venue.</p>`}
      <div class="card-actions">
        <button class="text-link" data-detail="${esc(event.id)}" aria-label="details for ${esc(event.title)}">details</button>
        <button class="text-link" data-save="${esc(event.id)}" aria-label="${saved ? 'remove saved' : 'save'} ${esc(event.title)}">${saved ? 'saved ✓' : 'save'}</button>
        <button class="text-link" data-crawl="${esc(event.id)}" aria-label="${inCrawl ? 'remove from crawl' : 'add to crawl'} ${esc(event.title)}">${inCrawl ? 'in crawl ✓' : 'add to crawl'}</button>
      </div>
    </li>
  `;
}

function openDetail(eventId: string) {
  const event = dataset.events.find(item => item.id === eventId);
  if (!event) return;
  const venue = venueById.get(event.venueId);
  if (!venue) return;
  const opening = event.opening?.date
    ? `<p><strong>opening:</strong> ${esc(event.opening.date)} ${esc(event.opening.start ?? '')}${event.opening.end ? `–${esc(event.opening.end)}` : ''}</p>`
    : '';
  els.dialogContent.innerHTML = `
    <p class="eyebrow">${esc(venue.kind.replaceAll('-', ' '))}</p>
    <h2>${esc(event.title)}</h2>
    ${event.artists.length ? `<p class="artists">${esc(event.artists.join(', '))}</p>` : ''}
    <p><strong>${esc(venue.name)}</strong><br>${esc(venue.address)}</p>
    <p>${esc(formatDateRange(event.startDate, event.endDate))}</p>
    ${opening}
    <p><strong>source:</strong> ${esc(event.sourceName)} · checked ${esc(event.lastVerified)}</p>
    <div class="dialog-links">
      <a href="${safeUrl(googleDirectionsUrl(venue.address))}" target="_blank" rel="noopener">get directions ↗</a>
      <a href="${safeUrl(event.sourceUrl)}" target="_blank" rel="noopener">event source ↗</a>
      <a href="${safeUrl(venue.website)}" target="_blank" rel="noopener">venue website ↗</a>
      <a href="${safeUrl(mapsUrl(venue.address,'apple'))}" target="_blank" rel="noopener">apple maps ↗</a>
      <a href="${safeUrl(mapsUrl(venue.address,'waze'))}" target="_blank" rel="noopener">waze ↗</a>
    </div>
  `;
  els.dialog.showModal();
}

function renderMake() {
  const query = norm(state.makeQuery);
  const rentals = dataset.resources.filter(resource =>
    resource.resourceType === 'studio'
    && (!query || matchesStudioQuery(resource, query))
    && [...state.makeFeatures].every(feature => resourceMatchesFeature(resource, feature))
  );
  sortMakeResults(rentals);

  const results = state.makeSuburb
    ? rentals.filter(resource => norm(resource.suburb) === norm(state.makeSuburb!))
    : rentals;
  els.makeCount.textContent = `${results.length} ${results.length === 1 ? 'studio' : 'studios'}`;
  els.makeStatus.textContent = [
    state.makeSuburb ? `showing ${state.makeSuburb}` : '',
    state.makeSort === 'distance' && state.userLocation ? 'nearest first · map positions may be suburb-level' : '',
  ].filter(Boolean).join(' · ');
  els.makeReset.hidden = !state.makeSuburb;

  els.makeResults.innerHTML = results.map(resourceCard).join('') ||
    `<div class="empty"><strong>no studios match.</strong><span>${state.makeFeatures.has('available-now') ? 'No recently checked vacancies match. Turn off “advertised vacancies” to see other studios.' : 'Try another search or remove a feature filter.'}</span></div>`;

  makeMap.render(rentals);
}

function resourceCard(resource: MakeResource): string {
  const point = resourcePoint(resource);
  const distance = state.userLocation && point ? `${haversine(state.userLocation, point).toFixed(1)} km approx.` : '';
  const freshness = resourceFreshness(resource);
  const freshnessAdvice = freshness.state === 'current'
    ? 'confirm current availability'
    : freshness.state === 'recheck'
      ? 'recheck recommended'
      : 'availability may have changed';
  return `
    <article class="resource-card" id="resource-${esc(resource.id)}" tabindex="-1">
      <div class="card-top"><span class="kind">${esc(resource.resourceType)}</span><span>${esc(resource.sourceType)} source</span></div>
      <h3>${esc(resource.name)}</h3>
      <p class="venue-line">${esc(resource.suburb)} · ${esc(resource.address)}</p>
      <p>${esc(resource.summary)}</p>
      <div class="resource-facts">
        ${resource.price ? `<span>${esc(resource.price)}</span>` : ''}
        ${resource.size ? `<span>${esc(resource.size)}</span>` : ''}
        ${resource.availability ? `<span>${freshness.state === 'stale' ? 'previously listed: ' : ''}${esc(resource.availability.replace(/^available now\b/i, 'advertised as available'))}</span>` : ''}
        ${distance ? `<span>${esc(distance)}</span>` : ''}
      </div>
      ${resource.tags?.length ? `<div class="resource-tags">${resource.tags.slice(0, 7).map(tag => `<span>${esc(tag)}</span>`).join('')}</div>` : ''}
      <div class="resource-source">
        <a href="${safeUrl(resource.website)}" target="_blank" rel="noopener">rental details ↗</a>
        <span class="freshness freshness-${freshness.state}">${esc(resource.sourceName)} · last checked ${esc(formatChecked(resource.lastVerified))} (${esc(freshness.relativeLabel)}) · ${freshnessAdvice}</span>
      </div>
    </article>
  `;
}

/** How long a remembered position is trusted for distance sorting on a return visit. */
const REMEMBERED_LOCATION_MS = 12 * 60 * 60 * 1000;

function applyUserLocation(point: Point) {
  state.userLocation = point;
  els.locationPrompt.hidden = true;
  seeMap.setUserLocation(point);
  makeMap.setUserLocation(point);
}

/**
 * Browsers (Safari above all) can forget a site's location permission between visits.
 * Ask only from a button press, remember the answer on this device, and reuse a recent
 * position instead of prompting again on every open.
 */
function restoreLocation() {
  if (locationPromptAnswered()) els.locationPrompt.hidden = true;
  const remembered = readRememberedLocation();
  if (!remembered) return;
  if (Date.now() - remembered.at > REMEMBERED_LOCATION_MS) {
    forgetLocation();
    // Refresh silently only where the browser says no prompt would appear.
    navigator.permissions?.query({ name: 'geolocation' })
      .then(status => { if (status.state === 'granted') locate({ quiet: true }); })
      .catch(() => undefined);
    return;
  }
  applyUserLocation(remembered.point);
  if (state.mode === 'see' && !locationTarget()) {
    state.sort = 'distance';
    els.sort.value = 'distance';
    renderSee();
    els.status.textContent = 'sorted by your location from earlier · locate me to update';
  } else {
    renderSee();
    renderMake();
  }
}

function locate(options: { quiet?: boolean } = {}) {
  const setStatus = (message: string) => {
    if (state.mode === 'make') els.makeStatus.textContent = message;
    else els.status.textContent = message;
  };
  if (!navigator.geolocation) {
    setStatus('location is not available in this browser');
    return;
  }
  if (!options.quiet) setStatus('finding you…');
  navigator.geolocation.getCurrentPosition(
    position => {
      const point: Point = [position.coords.latitude, position.coords.longitude];
      applyUserLocation(point);
      rememberLocation(point);
      if (state.mode === 'make') {
        state.makeSort = 'distance';
        els.makeSort.value = 'distance';
        renderMake();
        setStatus('nearest studios first · map positions may be suburb-level');
      } else {
        state.sort = 'distance';
        els.sort.value = 'distance';
        renderSee();
        setStatus('nearby sorting is on');
      }
    },
    () => {
      if (options.quiet) return;
      if (state.mode === 'make' && state.makeSort === 'distance') {
        state.makeSort = 'relevance';
        els.makeSort.value = 'relevance';
        renderMake();
      } else if (state.sort === 'distance') {
        state.sort = 'closing';
        els.sort.value = 'closing';
        renderSee();
      }
      setStatus('location permission was not granted');
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
  );
}

function resourceMatchesFeature(resource: MakeResource, feature: string): boolean {
  const tags = norm(resource.tags?.join(' ') ?? '');
  if (feature === 'available-now') return hasCurrentAvailability(resource);
  if (feature === '24/7') return resource.features?.['24/7'] === true || tags.includes('24/7') || tags.includes('24-hour');
  if (feature === 'wash-up') return resource.features?.['wash-up'] === true || tags.includes('wash-up') || tags.includes('washout');
  if (feature === 'natural-light') return resource.features?.['natural-light'] === true || tags.includes('natural light');
  if (feature === 'accessible') return resource.features?.accessible === true || tags.includes('accessible') || tags.includes('wheelchair');
  return true;
}

function sortMakeResults(resources: MakeResource[]) {
  if (state.makeSort === 'az') {
    resources.sort((a, b) => a.name.localeCompare(b.name));
    return;
  }
  if (state.makeSort === 'price') {
    resources.sort((a, b) => comparePrice(studioMonthlyAmount(a), studioMonthlyAmount(b)) || a.name.localeCompare(b.name));
    return;
  }
  if (state.makeSort === 'distance' && state.userLocation) {
    const origin = state.userLocation;
    resources.sort((a, b) => pointDistance(origin, resourcePoint(a)) - pointDistance(origin, resourcePoint(b)));
    return;
  }
  if (state.makeSort === 'relevance') {
    resources.sort((a, b) => studioRelevance(b, state.makeQuery) - studioRelevance(a, state.makeQuery)
      || availabilityRank(a) - availabilityRank(b)
      || comparePrice(studioMonthlyAmount(a), studioMonthlyAmount(b))
      || a.name.localeCompare(b.name));
  }
}

function availabilityRank(resource: MakeResource): number {
  if (resourceFreshness(resource).state === 'stale') return 3;
  const availability = norm(resource.availability ?? '');
  if (hasCurrentAvailability(resource)) return 0;
  if (availability.includes('available from')) return 1;
  if (availability.includes('enquir') || availability.includes('waitlist') || availability.includes('mailing list')) return 2;
  if (availability.includes('occupied')) return 4;
  return 3;
}

function pointDistance(origin: Point, point: Point | null): number {
  return point ? haversine(origin, point) : Number.POSITIVE_INFINITY;
}

function comparePrice(a: number, b: number): number {
  if (a === b) return 0;
  if (!Number.isFinite(a)) return 1;
  if (!Number.isFinite(b)) return -1;
  return a - b;
}

function formatChecked(iso: string): string {
  const date = new Date(`${iso}T12:00:00+10:00`);
  return new Intl.DateTimeFormat('en-AU', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Australia/Melbourne',
  }).format(date);
}

function updateCrawl() {
  const events = dataset.events.filter(event => state.crawl.has(event.id));
  const unique = new Map<string, Venue>();
  for (const event of events) {
    const venue = venueById.get(event.venueId);
    if (venue) unique.set(venue.id, venue);
  }

  let venues = [...unique.values()];
  if (state.userLocation) {
    venues = venues.sort((a, b) => {
      const ap = venuePoint(a);
      const bp = venuePoint(b);
      return (ap ? haversine(state.userLocation!, ap) : Infinity) - (bp ? haversine(state.userLocation!, bp) : Infinity);
    });
  }
  els.crawlBar.hidden = state.mode === 'opportunities' || venues.length === 0;
  els.crawlCount.textContent = `${venues.length} ${venues.length === 1 ? 'stop' : 'stops'}`;
  const url = googleCrawlUrl(venues.map(v => v.address), els.crawlMode.value as 'walking'|'bicycling'|'driving');
  if (url) els.crawlOpen.href = url;
}

function toggleId(set: Set<string>, id: string) {
  if (set.has(id)) set.delete(id);
  else set.add(id);
}

function norm(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/\p{Diacritic}/gu, '').trim();
}

function safeUrl(value: string): string {
  try {
    const url = new URL(value, window.location.href);
    if (!['http:', 'https:'].includes(url.protocol)) return '#';
    return esc(url.toString());
  } catch {
    return '#';
  }
}
