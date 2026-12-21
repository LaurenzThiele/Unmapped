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
const pools = new WeakMap<readonly Clue[], string[]>();

export function candidates(clues: readonly Clue[] = CONTENT.clues): string[] {
  const hit = pools.get(clues);
  if (hit) return hit;
  // a day shows one clue per type, so a country needs enough different types, not just clues
  const types = new Map<string, Set<Clue['type']>>();
  for (const c of clues) types.set(c.country, (types.get(c.country) ?? new Set()).add(c.type));
  const plain = new Set(clues.filter((c) => !c.narrow).map((c) => c.country));
  const pool = [...types.entries()]
    .filter(([cc, t]) => t.size >= GAME.min_clues && GEO[cc] && plain.has(cc))
    .map(([cc]) => cc)
    .sort();
  pools.set(clues, pool);
  return pool;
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

/** A clue that prints the country's name gives the most away of all: it comes last. */
export function revealRank(c: Clue): number {
  return c.names ? 99 : REVEAL_RANK[c.type];
}

/** How many times ``code`` was the mystery before day ``n``. */
function visitsBefore(code: string, n: number, clues: readonly Clue[]): number {
  if (n <= 1) return 0;
  mysteryOf(n - 1, clues); // fills the schedule up to the day before
  let k = 0;
  const days = schedules.get(clues)!;
  for (let d = 0; d < n - 1; d++) if (days[d] === code) k++;
  return k;
}

/**
 * The clues of a country on day ``n``, in the order they are shown.
 * - One clue per type. A type with alternates (two plates, several language clues) takes
 *   them in turn, so a country that comes round again shows a different one.
 * - A country with more types than guesses shows a different set of types each visit.
 * - What gives least away comes first (by type, then the clue's own difficulty).
 * - A narrowing clue never opens the day.
 */
export function revealOrder(code: string, n: number, clues: readonly Clue[] = CONTENT.clues): Clue[] {
  const byType = new Map<Clue['type'], Clue[]>();
  for (const c of clues) if (c.country === code) byType.set(c.type, [...(byType.get(c.type) ?? []), c]);
  const visit = visitsBefore(code, n, clues);
  // alternates in a fixed shuffled order per country, one step further on each visit
  const picks = [...byType.values()].map((alts) => {
    const order = shuffle(alts, rng(`${SEED}:alts:${code}:${alts[0].type}`));
    return order[visit % order.length];
  });
  // with more types than guesses, the window of types moves on by a full day's worth each visit
  const types = shuffle(picks, rng(`${SEED}:types:${code}`));
  const from = (visit * GAME.guesses) % types.length;
  let shown = [...types.slice(from), ...types.slice(0, from)].slice(0, GAME.guesses);
  if (!shown.some((c) => !c.narrow)) {
    const plain = picks.find((c) => !c.narrow);
    if (plain) shown = [plain, ...shown.slice(0, GAME.guesses - 1)];
  }
  const out = shown.sort((a, b) => revealRank(a) - revealRank(b) || b.difficulty - a.difficulty);
  // a narrowing clue fits several countries, so it never opens the day; nor does one that
  // prints the name, unless nothing else is left
  let lead = out.findIndex((c) => !c.narrow && !c.names);
  if (lead < 0) lead = out.findIndex((c) => !c.narrow);
  if (lead > 0) out.unshift(...out.splice(lead, 1));
  return out;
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
