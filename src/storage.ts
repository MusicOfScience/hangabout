export function readIds(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const value = JSON.parse(raw);
    return Array.isArray(value) ? new Set(value.filter(v => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function writeIds(key: string, ids: Set<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    // Local storage is an enhancement, not a boot dependency.
  }
}

export interface RememberedLocation {
  point: [number, number];
  at: number;
}

const LOCATION_KEY = 'hangabout.location';
const PROMPT_KEY = 'hangabout.locationPrompt';

/**
 * Keep a coarse (about 100 m) copy of the last position the person shared, on this
 * device only, so a return visit can sort by distance without asking again.
 */
export function rememberLocation(point: [number, number], at = Date.now()): void {
  try {
    const rounded: [number, number] = [Number(point[0].toFixed(3)), Number(point[1].toFixed(3))];
    localStorage.setItem(LOCATION_KEY, JSON.stringify({ point: rounded, at }));
    localStorage.setItem(PROMPT_KEY, 'used');
  } catch {
    // Remembering is an enhancement; the session still has the position.
  }
}

export function readRememberedLocation(): RememberedLocation | null {
  try {
    const value = JSON.parse(localStorage.getItem(LOCATION_KEY) ?? 'null');
    if (!value || !Array.isArray(value.point) || value.point.length !== 2) return null;
    const [lat, lng] = value.point.map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(Number(value.at))) return null;
    return { point: [lat!, lng!], at: Number(value.at) };
  } catch {
    return null;
  }
}

export function forgetLocation(): void {
  try {
    localStorage.removeItem(LOCATION_KEY);
  } catch {
    // Nothing stored.
  }
}

export function locationPromptAnswered(): boolean {
  try {
    return localStorage.getItem(PROMPT_KEY) != null;
  } catch {
    return false;
  }
}

export function dismissLocationPrompt(): void {
  try {
    localStorage.setItem(PROMPT_KEY, 'dismissed');
  } catch {
    // The prompt still closes for this visit.
  }
}
