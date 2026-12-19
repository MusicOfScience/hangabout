import type { Event, Venue } from './types';

export const MELBOURNE_TZ = 'Australia/Melbourne';
export const DEFAULT_TIME_ZONE = MELBOURNE_TZ;

export function datePartsInTimeZone(date = new Date(), timeZone = DEFAULT_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find(part => part.type === type)?.value ?? '';

  return {
    iso: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    weekday: get('weekday'),
  };
}

const weekdayIndex: Record<string, number> = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
};

export function todayMelbourne(): string {
  return todayInTimeZone(MELBOURNE_TZ);
}

export function todayInTimeZone(timeZone = DEFAULT_TIME_ZONE, date = new Date()): string {
  return datePartsInTimeZone(date, timeZone).iso;
}

export function melbourneLabel(): string {
  return new Intl.DateTimeFormat('en-AU', {
    timeZone: MELBOURNE_TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date()).toLowerCase();
}

function isMonthPrecision(value: string): boolean {
  return /^\d{4}-\d{2}$/.test(value);
}

/** Convert a source-supported YYYY-MM closing boundary to the last day of that month for comparisons only. */
export function exhibitionEndBoundary(value: string): string {
  if (!isMonthPrecision(value)) return value;
  const [year, month] = value.split('-').map(Number);
  const last = new Date(Date.UTC(year!, month!, 0));
  return last.toISOString().slice(0, 10);
}

export function isEventCurrent(event: Event, iso = todayMelbourne()): boolean {
  return event.startDate <= iso && exhibitionEndBoundary(event.endDate) >= iso;
}

export function isEventUpcoming(event: Event, iso = todayMelbourne()): boolean {
  return exhibitionEndBoundary(event.endDate) >= iso;
}

function weekdayOfIso(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
}

/** Gregorian Easter Sunday (anonymous Gregorian algorithm). */
function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const holidayCache = new Map<number, Set<string>>();

/**
 * Days on which regular weekly hours cannot answer "open now/today".
 *
 * Weekly hours in the catalogue never describe public-holiday trading, so on these
 * days an open claim would be inferred rather than sourced. The set is deliberately
 * broad: holidays observed nationally or in most jurisdictions, the Easter weekend and
 * the Monday/Tuesday substitute days some jurisdictions add when a fixed holiday falls
 * on a weekend. Over-inclusion degrades a claim to unknown; under-inclusion would
 * invent one, so the asymmetry is intentional.
 */
export function australianHolidayDates(year: number): Set<string> {
  const cached = holidayCache.get(year);
  if (cached) return cached;
  const days = new Set<string>();
  const fixed = [`${year}-01-01`, `${year}-01-26`, `${year}-04-25`, `${year}-12-25`, `${year}-12-26`];
  for (const iso of fixed) days.add(iso);
  for (const iso of [`${year}-01-01`, `${year}-01-26`]) {
    const weekday = weekdayOfIso(iso);
    if (weekday === 6) days.add(addDays(iso, 2));
    if (weekday === 0) days.add(addDays(iso, 1));
  }
  // Christmas and Boxing Day substitutes: whichever of the two lands on a weekend
  // moves to the next free weekday (Mon and/or Tue).
  const christmasWeekday = weekdayOfIso(`${year}-12-25`);
  if (christmasWeekday === 5) days.add(`${year}-12-28`); // Boxing Day on Saturday
  if (christmasWeekday === 6) { days.add(`${year}-12-27`); days.add(`${year}-12-28`); }
  if (christmasWeekday === 0) days.add(`${year}-12-27`);
  const easter = easterSunday(year);
  for (const offset of [-2, -1, 0, 1]) days.add(addDays(easter, offset));
  holidayCache.set(year, days);
  return days;
}

export function isAustralianPublicHoliday(iso: string): boolean {
  return australianHolidayDates(Number(iso.slice(0, 4))).has(iso);
}

/** True when a published temporary closure covers this local date. */
export function isVenueClosedForBreak(venue: Pick<Venue, 'closures'>, iso: string): boolean {
  return Boolean(venue.closures?.some(closure => closure.start <= iso && iso <= closure.end));
}

export function isVenueOpenNow(venue: Venue, nowDate = new Date()): boolean {
  if (!venue.hoursVerified || !venue.hours) return false;
  const now = datePartsInTimeZone(nowDate, venue.timeZone ?? DEFAULT_TIME_ZONE);
  if (isAustralianPublicHoliday(now.iso) || isVenueClosedForBreak(venue, now.iso)) return false;
  const day = weekdayIndex[now.weekday];
  if (day == null) return false;
  const hours = venue.hours[String(day)];
  if (!hours) return false;
  const minutes = now.hour * 60 + now.minute;
  return minutes >= hours[0] && minutes < hours[1];
}

export function isVenueOpenToday(venue: Venue, nowDate = new Date()): boolean {
  if (!venue.hoursVerified || !venue.hours) return false;
  const local = datePartsInTimeZone(nowDate, venue.timeZone ?? DEFAULT_TIME_ZONE);
  if (isAustralianPublicHoliday(local.iso) || isVenueClosedForBreak(venue, local.iso)) return false;
  const day = weekdayIndex[local.weekday];
  return day != null && Boolean(venue.hours[String(day)]);
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, d! + days));
  return date.toISOString().slice(0, 10);
}

export function closesWithin(event: Event, days: number, timeZone = DEFAULT_TIME_ZONE): boolean {
  // A source that says only "until February" does not support a closing-soon claim
  // for any particular February date.
  if (isMonthPrecision(event.endDate)) return false;
  const today = todayInTimeZone(timeZone);
  return event.endDate >= today && event.endDate <= addDays(today, days);
}

export function openingWithin(event: Event, days: number, timeZone = DEFAULT_TIME_ZONE): boolean {
  if (!event.opening?.date) return false;
  const today = todayInTimeZone(timeZone);
  return event.opening.date >= today && event.opening.date <= addDays(today, days);
}

export function intersectsThisWeekend(event: Event, timeZone = DEFAULT_TIME_ZONE): boolean {
  const now = datePartsInTimeZone(new Date(), timeZone);
  const day = weekdayIndex[now.weekday] ?? 1;
  const today = now.iso;
  const untilSaturday = day === 0 ? -1 : 6 - day;
  const saturday = day === 0 ? addDays(today, -1) : addDays(today, untilSaturday);
  const sunday = addDays(saturday, 1);
  return event.startDate <= sunday && exhibitionEndBoundary(event.endDate) >= saturday;
}

export function formatDateRange(
  start: string,
  end: string,
  includeYear = false,
  today = todayMelbourne(),
): string {
  const parse = (iso: string) => {
    const [year, month, day = 1] = iso.split('-').map(Number);
    return new Date(Date.UTC(year!, month! - 1, day!));
  };
  const crossesYear = start.slice(0, 4) !== end.slice(0, 4);
  // "5 Feb — 27 Feb" read in December is ambiguous; name the year whenever the
  // range is not wholly in the reader's current year.
  const outsideCurrentYear = start.slice(0, 4) !== today.slice(0, 4);
  const fmt = new Intl.DateTimeFormat('en-AU', {
    day: 'numeric',
    month: 'short',
    year: includeYear || crossesYear || outsideCurrentYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  });
  if (isMonthPrecision(end)) {
    const endFmt = new Intl.DateTimeFormat('en-AU', { month: 'short', year: 'numeric', timeZone: 'UTC' });
    return `${fmt.format(parse(start))} — ${endFmt.format(parse(end))}`;
  }
  return start === end ? fmt.format(parse(start)) : `${fmt.format(parse(start))} — ${fmt.format(parse(end))}`;
}
