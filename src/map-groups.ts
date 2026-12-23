import { haversine, type Point } from './geo';
import type { Venue } from './types';

/** Pins closer than this on screen cannot be read or tapped separately on a phone. */
const MERGE_PX = 36;
const PIN_RADIUS = 18;
/** A group sits at an average position, so its name may shift this far to find clear map. */
const LABEL_SHIFTS_PX = [0, -20, 20, -40, 40];
export const LABEL_HEIGHT = 38;
/** Groups wider than this are named for their city, not a suburb. */
const SUBURB_SPAN_KM = 6;

export interface VenuePin {
  venue: Venue;
  point: Point;
  shows: number;
}

export interface PinGroup {
  key: string;
  pins: VenuePin[];
  shows: number;
  point: Point;
  name: string;
  /** Null when a named label would cover a neighbour; the group then shows its number only. */
  label: { text: string; width: number; anchorX: number; anchorY: number } | null;
}

interface Placed { pins: VenuePin[]; x: number; y: number }
interface Box { left: number; right: number; top: number; bottom: number }

/** Merge pins that would collide at the current zoom. Merged centres are rechecked until none collide. */
export function groupPins(
  pins: VenuePin[],
  project: (point: Point) => { x: number; y: number },
  unproject: (x: number, y: number) => Point,
): PinGroup[] {
  const placed: Placed[] = pins.map(pin => ({ pins: [pin], ...project(pin.point) }));
  for (;;) {
    let closest: { first: Placed; second: Placed; distance: number } | null = null;
    for (const [index, first] of placed.entries()) {
      for (const second of placed.slice(index + 1)) {
        const distance = Math.hypot(first.x - second.x, first.y - second.y);
        if (distance < MERGE_PX && (!closest || distance < closest.distance)) closest = { first, second, distance };
      }
    }
    if (!closest) break;
    const { first, second } = closest;
    const total = first.pins.length + second.pins.length;
    first.x = (first.x * first.pins.length + second.x * second.pins.length) / total;
    first.y = (first.y * first.pins.length + second.y * second.pins.length) / total;
    first.pins.push(...second.pins);
    placed.splice(placed.indexOf(second), 1);
  }

  const groups = placed.map(item => {
    const sorted = [...item.pins].sort((a, b) => b.shows - a.shows || a.venue.name.localeCompare(b.venue.name));
    const only = sorted.length === 1 ? sorted[0] : undefined;
    return {
      item,
      group: {
        key: sorted.map(pin => pin.venue.id).sort().join('|'),
        pins: sorted,
        shows: sorted.reduce((sum, pin) => sum + pin.shows, 0),
        point: only?.point ?? unproject(item.x, item.y),
        name: only?.venue.name ?? groupName(sorted),
        label: null,
      } as PinGroup,
    };
  }).sort((a, b) => b.group.shows - a.group.shows);

  // Busiest groups claim space for their name first.
  const boxes = new Map<Placed, Box>(placed.map(item => [item, around(item.x, item.y, PIN_RADIUS * 2, PIN_RADIUS, PIN_RADIUS)]));
  for (const { item, group } of groups) {
    if (group.pins.length === 1) continue;
    const text = group.name.replace(/ area$/, '');
    const width = Math.round(text.length * 8.4 + String(group.shows).length * 9 + 42);
    const others = [...boxes].filter(([other]) => other !== item).map(([, box]) => box);
    const anchors = LABEL_SHIFTS_PX.flatMap(shift =>
      [width / 2, PIN_RADIUS, width - PIN_RADIUS].map(anchorX => ({ anchorX, anchorY: LABEL_HEIGHT / 2 - shift })));
    const clear = anchors.find(({ anchorX, anchorY }) => {
      const box = around(item.x, item.y, width, anchorX, anchorY);
      return !others.some(other => overlaps(box, other));
    });
    if (!clear) continue;
    group.label = { text, width, ...clear };
    boxes.set(item, around(item.x, item.y, width, clear.anchorX, clear.anchorY));
  }
  return groups.map(({ group }) => group);
}

function around(x: number, y: number, width: number, anchorX: number, anchorY: number): Box {
  return { left: x - anchorX, right: x - anchorX + width, top: y - anchorY, bottom: y - anchorY + PIN_RADIUS * 2 };
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function groupName(pins: VenuePin[]): string {
  const suburbs = new Set(pins.map(pin => pin.venue.suburb));
  const suburb = commonest(pins.map(pin => pin.venue.suburb));
  if (suburbs.size === 1) return suburb;
  const span = Math.max(...pins.flatMap(a => pins.map(b => haversine(a.point, b.point))));
  if (span <= SUBURB_SPAN_KM) return `${suburb} area`;
  // Records without a region predate the national contract and are all in Melbourne.
  const region = commonest(pins.map(pin => pin.venue.region ?? 'Melbourne'));
  // "Regional VIC" does not say where on the map a group is; its main town does.
  return `${region.startsWith('Regional') ? suburb : region} area`;
}

function commonest(values: string[]): string {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}
