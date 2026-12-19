import { test, expect } from '@playwright/test';
import { matchesStudioQuery, studioMonthlyAmount } from '../../src/studio-search';
import { datePartsInTimeZone, formatDateRange, isAustralianPublicHoliday, isVenueClosedForBreak, isVenueOpenNow, isVenueOpenToday } from '../../src/time';
import { venuePoint } from '../../src/geo';
import { hasCurrentAvailability } from '../../src/freshness';
import type { MakeResource, Venue } from '../../src/types';

test.describe('national and studio data contracts', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'pure contract checks run once');
  });

  test('structured studio queries do not treat unknown facts as matches', () => {
    const studio: MakeResource = {
      id: 'fixture-studio', name: 'Brunswick Print Studio', resourceType: 'studio', suburb: 'Brunswick',
      address: '1 Fixture Street', summary: 'A quiet shared printmaking room', website: 'https://fixture.example.org',
      sourceName: 'Fixture', sourceType: 'official', lastVerified: '2026-09-01', priceAmount: 450, pricePeriod: 'month',
      practiceTypes: ['printmaking'], features: { quiet: true, sink: true, 'natural-light': true },
    };
    expect(matchesStudioQuery(studio, 'Brunswick printmaking')).toBe(true);
    expect(matchesStudioQuery(studio, 'quiet studio natural light')).toBe(true);
    expect(matchesStudioQuery(studio, 'under $500 month')).toBe(true);
    expect(matchesStudioQuery(studio, '24/7')).toBe(false);
    expect(studioMonthlyAmount(studio)).toBe(450);
  });

  test('venue local time handles half-hour offsets and national coordinates', () => {
    const adelaide = datePartsInTimeZone(new Date('2026-01-01T14:00:00Z'), 'Australia/Adelaide');
    const perth = datePartsInTimeZone(new Date('2026-01-01T14:00:00Z'), 'Australia/Perth');
    expect(adelaide.iso).toBe('2026-01-02');
    expect(perth.iso).toBe('2026-01-01');

    const venue: Venue = {
      id: 'fixture-adelaide', name: 'Fixture Adelaide', kind: 'independent', suburb: 'Adelaide', address: '1 Test Street',
      stateCode: 'SA', countryCode: 'AU', timeZone: 'Australia/Adelaide', hoursVerified: true, hours: { '5': [0, 1440] },
      website: 'https://fixture.example.org', lat: -34.9285, lng: 138.6007,
    };
    expect(isVenueOpenNow(venue, new Date('2026-01-02T00:30:00Z'))).toBe(true);
    expect(venuePoint(venue)).toEqual([-34.9285, 138.6007]);
  });

  test('a published summer closure overrides weekly hours on both edges', () => {
    const venue: Venue = {
      id: 'fixture-break', name: 'Fixture Break', kind: 'independent', suburb: 'Melbourne', address: '1 Test Street',
      stateCode: 'VIC', countryCode: 'AU', timeZone: 'Australia/Melbourne', hoursVerified: true,
      hours: { '2': [600, 1020], '3': [600, 1020] },
      website: 'https://fixture.example.org',
      closures: [{ start: '2026-12-23', end: '2027-01-12', sourceUrl: 'https://fixture.example.org/hours', quote: 'Closed 23 December to 12 January' }],
    };
    expect(isVenueClosedForBreak(venue, '2026-12-22')).toBe(false);
    expect(isVenueClosedForBreak(venue, '2026-12-23')).toBe(true);
    expect(isVenueClosedForBreak(venue, '2027-01-12')).toBe(true);
    expect(isVenueClosedForBreak(venue, '2027-01-13')).toBe(false);
    // Wednesday 23 December 2026 at 11:00 is inside the break.
    expect(isVenueOpenNow(venue, new Date('2026-12-23T00:00:00Z'))).toBe(false);
    expect(isVenueOpenToday(venue, new Date('2026-12-23T00:00:00Z'))).toBe(false);
    // Wednesday 13 January 2027 at 11:00 is the first day back.
    expect(isVenueOpenNow(venue, new Date('2027-01-13T00:00:00Z'))).toBe(true);
  });

  test('weekly hours never claim a venue is open on a public holiday', () => {
    const venue: Venue = {
      id: 'fixture-melbourne', name: 'Fixture Melbourne', kind: 'independent', suburb: 'Melbourne', address: '1 Test Street',
      stateCode: 'VIC', countryCode: 'AU', timeZone: 'Australia/Melbourne', hoursVerified: true,
      hours: { '0': [600, 1020], '1': [600, 1020], '2': [600, 1020], '3': [600, 1020], '4': [600, 1020], '5': [600, 1020], '6': [600, 1020] },
      website: 'https://fixture.example.org',
    };
    // Friday 25 December 2026, 11:00 in Melbourne.
    expect(isVenueOpenNow(venue, new Date('2026-12-25T00:00:00Z'))).toBe(false);
    expect(isVenueOpenToday(venue, new Date('2026-12-25T00:00:00Z'))).toBe(false);
    // Boxing Day falls on Saturday, so Monday 28 December is a substitute holiday.
    expect(isAustralianPublicHoliday('2026-12-28')).toBe(true);
    // Good Friday 2027 is 26 March.
    expect(isAustralianPublicHoliday('2027-03-26')).toBe(true);
    expect(isAustralianPublicHoliday('2027-03-29')).toBe(true);
    // An ordinary Tuesday keeps answering from verified weekly hours.
    expect(isAustralianPublicHoliday('2026-12-22')).toBe(false);
    expect(isVenueOpenNow(venue, new Date('2026-12-22T00:00:00Z'))).toBe(true);
  });

  test('date ranges outside the current year name their year', () => {
    expect(formatDateRange('2027-02-05', '2027-02-27', false, '2026-12-19')).toBe('5 Feb 2027 — 27 Feb 2027');
    expect(formatDateRange('2026-12-03', '2026-12-19', false, '2026-12-19')).toBe('3 Dec — 19 Dec');
    expect(formatDateRange('2026-11-06', '2027-02', false, '2026-12-19')).toBe('6 Nov 2026 — Feb 2027');
  });

  test('studio vacancies follow the structured status, not one phrase', () => {
    const base: MakeResource = {
      id: 'fixture-vacancy', name: 'Fixture Studios', resourceType: 'studio', suburb: 'Brunswick', address: '1 Fixture Street',
      summary: 'Studios', website: 'https://fixture.example.org', sourceName: 'Fixture', sourceType: 'official', lastVerified: '2026-12-17',
    };
    const today = '2026-12-19';
    expect(hasCurrentAvailability({ ...base, availabilityStatus: 'advertised', availability: 'available' }, today)).toBe(true);
    expect(hasCurrentAvailability({ ...base, availabilityStatus: 'advertised', availability: 'advertised as available immediately; confirm with operator' }, today)).toBe(true);
    expect(hasCurrentAvailability({ ...base, availabilityStatus: 'advertised', availability: 'join the vacancy waitlist' }, today)).toBe(false);
    expect(hasCurrentAvailability({ ...base, availabilityStatus: 'advertised', availability: 'available from 1 Feb 2027', availableFrom: '2027-02-01' }, today)).toBe(false);
    expect(hasCurrentAvailability({ ...base, availabilityStatus: 'occupied', availability: 'available now' }, today)).toBe(false);
    expect(hasCurrentAvailability({ ...base, availability: 'available now' }, today)).toBe(true);
    expect(hasCurrentAvailability({ ...base, availabilityStatus: 'advertised', availability: 'available', lastVerified: '2026-11-01' }, today)).toBe(false);
  });

  test('studio price limits compare weekly and monthly rents on one basis', () => {
    const studio = (priceAmount: number, pricePeriod: string): MakeResource => ({
      id: `fixture-${priceAmount}-${pricePeriod}`, name: 'Fixture', resourceType: 'studio', suburb: 'Brunswick', address: '1 Fixture Street',
      summary: 'Studio', website: 'https://fixture.example.org', sourceName: 'Fixture', sourceType: 'official', lastVerified: '2026-12-17',
      priceAmount, pricePeriod,
    });
    expect(matchesStudioQuery(studio(400, 'month'), 'under $150 a week')).toBe(true);
    expect(matchesStudioQuery(studio(900, 'month'), 'under $150 per week')).toBe(false);
    expect(matchesStudioQuery(studio(105, 'week'), 'under $500/month')).toBe(true);
    expect(matchesStudioQuery(studio(20, 'hour'), 'under $500 month')).toBe(false);
  });
});
