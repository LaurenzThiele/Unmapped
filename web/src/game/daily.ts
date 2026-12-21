/**
 * The daily mystery: one country a day, its clues shown one at a time. A wrong guess tells the
 * distance and direction from the guess to the answer and reveals the next clue.
 */
import { GAME } from './config';
import geoRaw from '../generated/geo.json';
import { CONTENT, type Clue } from './content';
import { rng, shuffle } from './rng';

export interface Geo {
  lat: number;
  lon: number;
}
export const GEO = geoRaw as Record<string, Geo>;

const SEED = 'mystery-v1';
/** A country is not the mystery again within this many days, even across the end of a cycle. */
const REST = 30;

// ------------------------------------------------------------------ schedule

/** Countries that can be the mystery: enough clues and a known position. */
export function candidates(clues: readonly Clue[] = CONTENT.clues): string[] {
  const count = new Map<string, number>();
  for (const c of clues) count.set(c.country, (count.get(c.country) ?? 0) + 1);
  return [...count.entries()]
    .filter(([cc, k]) => k >= GAME.min_clues && GEO[cc])
    .map(([cc]) => cc)
    .sort();
}

const schedules = new WeakMap<readonly Clue[], string[]>();

/**
 * The mystery country of day ``n``. Each cycle is a seeded shuffle of all candidates, so every
 * country comes up once before any repeats; at the seam between cycles a country that was the
 * mystery in the last REST days is moved further back.
 */
export function mysteryOf(n: number, clues: readonly Clue[] = CONTENT.clues): string {
  const pool = candidates(clues);
  if (!pool.length) throw new Error('no country has enough clues for a daily mystery');
  let days = schedules.get(clues);
  if (!days) schedules.set(clues, (days = []));
  const day = Math.max(1, Math.floor(n));
  while (days.length < day) {
    const cycle = Math.floor(days.length / pool.length);
    const order = shuffle(pool, rng(`${SEED}:${cycle}`));
    const recent = new Set(days.slice(-Math.min(REST, pool.length - 1)));
    const fresh = order.filter((cc) => !recent.has(cc));
    days.push(...fresh, ...order.filter((cc) => recent.has(cc)));
  }
  return days[day - 1];
}

/**
 * How much a clue type gives away, least first. Roadside metas (bollards, poles, the camera
 * car, scenery, road lines) take a trained eye; signs and plates carry some text; a language
 * can be read; a phone code, a web ending or a price names the country outright.
 */
export const REVEAL_RANK: Record<Clue['type'], number> = {
  bollard: 0, pole: 0, car: 0, scene: 0, road: 0, drive: 0,
  sign: 1, plate: 2, script: 3, currency: 4, phone: 5, domain: 6,
};

/**
 * The clues of a country in the order they are shown: what gives least away first (by type,
 * then the clue's own difficulty), never the same type twice in a row when it can be helped,
 * at most GAME.guesses of them. Fixed per day.
 */
export function revealOrder(code: string, n: number, clues: readonly Clue[] = CONTENT.clues): Clue[] {
  const own = shuffle(
    clues.filter((c) => c.country === code),
    rng(`${SEED}:clues:${n}`),
  ).sort((a, b) => REVEAL_RANK[a.type] - REVEAL_RANK[b.type] || b.difficulty - a.difficulty);
  const out: Clue[] = [];
  while (own.length) {
    const i = own.findIndex((c) => c.type !== out[out.length - 1]?.type);
    out.push(...own.splice(Math.max(0, i), 1));
  }
  // a narrowing clue fits several countries, so it never opens the day
  const lead = out.findIndex((c) => !c.narrow);
  if (lead > 0) out.unshift(...out.splice(lead, 1));
  return out.slice(0, GAME.guesses);
}

// ------------------------------------------------------------------ distance and direction

const rad = (d: number): number => (d * Math.PI) / 180;

export function distanceKm(a: Geo, b: Geo): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(x)));
}

/** Initial great-circle bearing from a to b, degrees clockwise from north. */
export function bearing(a: Geo, b: Geo): number {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
export const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const octant = (deg: number): number => Math.round(deg / 45) % 8;

/** How close a guess is: 1 right there, 0 on the other side of the world. */
export const warmth = (km: number): number => Math.max(0, 1 - km / 12000) ** 1.6;

export interface Judged {
  code: string;
  hit: boolean;
  km: number;
  deg: number;
}

/** A guess that was passed to see the next clue; it uses up a guess. */
export const SKIP = '-';

export function judge(code: string, answer: string): Judged {
  const a = GEO[code];
  const b = GEO[answer];
  if (code === answer) return { code, hit: true, km: 0, deg: 0 };
  // neighbours share a border, so a distance between their middles of under 50 km is not shown as 0
  if (!a || !b) return { code, hit: false, km: NaN, deg: NaN };
  return { code, hit: false, km: Math.max(50, distanceKm(a, b)), deg: bearing(a, b) };
}

export function formatKm(km: number): string {
  if (!Number.isFinite(km)) return '?';
  const r = km < 1000 ? Math.round(km / 10) * 10 : Math.round(km / 100) * 100;
  return `${r.toLocaleString('en-GB')} km`;
}

/** Practice: points for an answer, 2 on the first guess, 1 on the second, 0 for a miss. */
export function points(correct: boolean, guesses: number): number {
  if (!correct) return GAME.points.wrong;
  return guesses > 1 ? GAME.points.second : GAME.points.first;
}
