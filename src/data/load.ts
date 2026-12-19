import programmeIndexes from '../../sources/official-indexes.json';
import venuesBase from '../../data/venues.json';
import venuesExtra from '../../data/venues-extra.json';
import venuesMajor from '../../data/venues-major.json';
import venuesCurrent from '../../data/venues-current.json';
import eventsBase from '../../data/events.json';
import eventsExtra from '../../data/events-extra.json';
import eventsMajor from '../../data/events-major.json';
import eventsCurrent from '../../data/events-current.json';
import eventsCurrentCoverage from '../../data/events-current-coverage.json';
import programmeEventsBase from '../../data/programme-events.json';
import resourcesBase from '../../data/make-resources.json';
import resourcesExtra from '../../data/make-resources-extra.json';
import resourcesCurrent from '../../data/make-resources-current.json';
import coordinateOverlay from '../../data/venue-coordinates.json';
import knownPlacesBase from '../../data/known-art-places.json';
import studioVacanciesBase from '../../data/studio-vacancies.json';

import { eventFreshness, programmeEventIsFresh, resourceFreshness, venueHoursAreFresh } from '../freshness';
import type {
  CoordinateOverlay,
  Dataset,
  Exhibition,
  KnownArtPlace,
  MakeResource,
  ProgrammeEvent,
  StudioPremise,
  StudioVacancy,
  Venue,
} from '../types';

function mergeById<T extends { id: string }>(...layers: T[][]): T[] {
  const byId = new Map<string, T>();
  for (const layer of layers) {
    for (const item of layer) byId.set(item.id, item);
  }
  return [...byId.values()];
}

function validated<T>(value: unknown): T {
  // Repository Python validators gate canonical JSON before build/deploy.
  // This is the single boundary where validated/static data enters the typed UI.
  return value as T;
}

export function loadDataset(): Dataset {
  const venues = mergeById(
    validated<Venue[]>(venuesBase),
    validated<Venue[]>(venuesExtra),
    validated<Venue[]>(venuesMajor),
    validated<Venue[]>(venuesCurrent),
  );

  const overlays = new Map(
    validated<CoordinateOverlay[]>(coordinateOverlay).map(item => [item.venueId, item]),
  );

  const canonicalVenues = venues.map(venue => {
    const overlay = overlays.get(venue.id);
    const withCoordinates = overlay
      ? {
          ...venue,
          lat: overlay.lat,
          lng: overlay.lng,
          coordinatePrecision: overlay.precision,
          coordinateSourceName: overlay.sourceName,
        } satisfies Venue
      : venue;

    // Keep historical hours as evidence, but stop using them for live open/closed
    // claims once the venue's verification deadline has passed.
    if (withCoordinates.hoursVerified && !venueHoursAreFresh(withCoordinates)) {
      return { ...withCoordinates, hoursVerified: false, hoursStale: true } satisfies Venue;
    }
    return withCoordinates;
  });

  // The existing events*.json files are date-range shows. The current layers are
  // deliberately small, first-party-verified programmes that can be refreshed without
  // rewriting the historical catalogue. The coverage layer closes known monitored gaps.
  const exhibitions = mergeById(
    validated<Exhibition[]>(eventsBase),
    validated<Exhibition[]>(eventsExtra),
    validated<Exhibition[]>(eventsMajor),
    validated<Exhibition[]>(eventsCurrent),
    validated<Exhibition[]>(eventsCurrentCoverage),
  );

  const programmeEvents = mergeById(
    validated<ProgrammeEvent[]>(programmeEventsBase),
  );

  const rawResources = mergeById(
    validated<MakeResource[]>(resourcesBase),
    validated<MakeResource[]>(resourcesExtra),
    validated<MakeResource[]>(resourcesCurrent),
  );

  const studioVacancies = validated<StudioVacancy[]>(studioVacanciesBase);
  const vacancyByPremise = new Map<string, StudioVacancy>();
  for (const vacancy of studioVacancies) {
    const current = vacancyByPremise.get(vacancy.premisesId);
    if (!current || vacancy.lastVerified > current.lastVerified) vacancyByPremise.set(vacancy.premisesId, vacancy);
  }

  // A studio premise is durable; a vacancy is an independently refreshed listing.
  // Project the latest known vacancy onto the existing resource shape so the signed-off
  // cards and deep links remain stable while callers can use the structured fields.
  const projectedResources = rawResources.map(resource => {
    if (resource.resourceType !== 'studio') return resource;
    const vacancy = vacancyByPremise.get(resource.id);
    // A mixed-use studio may advertise an hourly rate without confirming an
    // ongoing rental vacancy. Keep the premises and send artists to the source.
    const casualQuote = vacancy?.pricePeriod === 'hour' || vacancy?.pricePeriod === 'day';
    const features = Object.fromEntries([
      ['24/7', resource.tags?.includes('24/7')],
      ['wash-up', resource.tags?.includes('wash-up')],
      ['sink', resource.tags?.includes('wash-up')],
      ['natural-light', resource.tags?.includes('natural-light')],
      ['accessible', resource.tags?.includes('accessible')],
    ].filter(([, value]) => value)) as MakeResource['features'];
    return {
      ...resource,
      premisesId: resource.id,
      vacancyId: vacancy?.id,
      lastVerified: vacancy?.lastVerified ?? resource.lastVerified,
      availability: casualQuote ? 'enquire about long-term rental' : vacancy?.availability ?? resource.availability,
      price: casualQuote ? undefined : vacancy?.price ?? resource.price,
      size: vacancy?.size ?? resource.size,
      availabilityStatus: casualQuote ? 'unknown' : vacancy?.availabilityStatus ?? resource.availabilityStatus ?? 'unknown',
      availableFrom: casualQuote ? undefined : vacancy?.availableFrom,
      priceAmount: casualQuote ? undefined : vacancy?.priceAmount,
      pricePeriod: casualQuote ? undefined : vacancy?.pricePeriod,
      premisesStatus: 'active',
      coordinatePrecision: resource.coordinatePrecision ?? (resource.lat != null && resource.lng != null ? 'building' : 'locality'),
      practiceTypes: resource.practiceTypes ?? resource.tags?.filter(tag => !['available-now', '24/7', 'wash-up', 'natural-light', 'accessible'].includes(tag)),
      features,
    } satisfies MakeResource;
  });

  // A durable studio/workspace can remain useful after its availability claim goes
  // stale, but a dated opportunity cannot safely remain in a live opportunity feed.
  // Also demote stale "available now" copy before the card adds its historical prefix;
  // "previously listed: available now" is internally contradictory.
  const resources = projectedResources
    .filter(resource => resource.resourceType !== 'opportunity' || resourceFreshness(resource).state !== 'stale')
    .map(resource => {
      const availability = resource.availability?.trim();
      if (resourceFreshness(resource).state !== 'stale' || !availability || !/^available now\b/i.test(availability)) {
        return resource;
      }
      return {
        ...resource,
        availability: availability.replace(/^available now\b/i, 'advertised as available'),
      } satisfies MakeResource;
    });

  const knownPlaces = mergeById(
    validated<KnownArtPlace[]>(knownPlacesBase),
  );

  const venueIds = new Set(canonicalVenues.map(v => v.id));
  const usableExhibitions = exhibitions.filter(exhibition => venueIds.has(exhibition.venueId));
  const liveExhibitions = usableExhibitions.filter(exhibition => eventFreshness(exhibition).state !== 'stale');
  const usableProgrammeEvents = programmeEvents.filter(event => {
    if (!venueIds.has(event.venueId)) return false;
    if (!programmeEventIsFresh(event)) return false;
    if (!event.exhibitionId) return true;
    return usableExhibitions.some(exhibition => exhibition.id === event.exhibitionId);
  });

  const studioPremises: StudioPremise[] = resources
    .filter(resource => resource.resourceType === 'studio')
    .map(resource => ({
      id: resource.premisesId ?? resource.id,
      name: resource.name,
      suburb: resource.suburb,
      address: resource.address,
      website: resource.website,
      sourceName: resource.sourceName,
      sourceType: resource.sourceType,
      lastVerified: resource.lastVerified,
      premisesStatus: resource.premisesStatus ?? 'active',
      studioType: resource.studioType ?? 'unknown',
      practiceTypes: resource.practiceTypes,
      features: resource.features,
      coordinatePrecision: resource.coordinatePrecision,
      lat: resource.lat,
      lng: resource.lng,
    }));

  const localityPoints = new Map(knownPlaces.filter(place => place.precision === 'locality')
    .map(place => [place.id, [place.lat, place.lng] as [number, number]]));
  const programmeUrls = new Map(programmeIndexes.map(index => [index.venueId, index.indexUrl]));
  return {
    venues: canonicalVenues.map(venue => ({
      ...venue,
      localityPoint: localityPoints.get(venue.id),
      programmeUrl: venue.programmeUrl ?? programmeUrls.get(venue.id),
    })),
    // The archive remains complete; the legacy `events` compatibility surface is the
    // live discovery catalogue and therefore excludes programme records older than the
    // stale threshold until they are reverified.
    exhibitions: usableExhibitions,
    programmeEvents: usableProgrammeEvents,
    events: liveExhibitions,
    resources,
    knownPlaces,
    studioPremises,
    studioVacancies,
  };
}
