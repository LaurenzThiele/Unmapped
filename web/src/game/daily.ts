import { GAME } from './config';
import { CONTENT, type Clue } from './content';
import { rng, shuffle } from './rng';

const SEED = 'unmapped-v2';

/** A clue is never asked again within this many days. */
const MIN_GAP = 14;
/** A country is not asked again within this many days, when the pool allows. */
const COUNTRY_GAP = 3;

const SIGN_LIKE = new Set(['script', 'sign']);

/**
 * The daily schedule, planned day by day from day 1.
 *
 * Each difficulty level keeps one seeded queue per clue type, so every type cycles through its
 * own clues: a clue comes back only once the rest of its level and type has been used, and never
 * within MIN_GAP days. A type with many clues (text on signs) cycles more slowly than one with
 * few (roads), which is what lets every day mix types.
 *
 * A day holds at most GAME.max_per_type clues of one type, at most GAME.max_signs that look like
 * signs, never one country twice, and rests a country for COUNTRY_GAP days when it can. Each
 * round tries types in a day-seeded order weighted by how many unused clues each type has, and the
 * search steps back to an earlier round when a later one has nothing that fits.
 */
interface Schedule {
  days: Clue[][];
  /** key `${level}:${type}` */
  pools: Map<string, Clue[]>;
  queues: Map<string, Clue[]>;
  cycles: Map<string, number>;
  lastDay: Map<string, number>;
  lastCountry: Map<string, number>;
}

const schedules = new WeakMap<readonly Clue[], Schedule>();

function schedule(clues: readonly Clue[]): Schedule {
  let s = schedules.get(clues);
  if (!s) {
    const pools = new Map<string, Clue[]>();
    for (const level of new Set(GAME.ramp)) {
      const pool = clues.filter((c) => c.difficulty === level).sort((a, b) => a.id.localeCompare(b.id));
      if (!pool.length) throw new Error(`no clues of difficulty ${level}`);
      for (const c of pool) {
        const key = `${level}:${c.type}`;
        pools.set(key, [...(pools.get(key) ?? []), c]);
      }
    }
    s = { days: [], pools, queues: new Map(), cycles: new Map(), lastDay: new Map(), lastCountry: new Map() };
    schedules.set(clues, s);
  }
  return s;
}

/** The queue of one level and type, topped up with its next seeded cycle when it runs low. */
function queue(s: Schedule, key: string): Clue[] {
  const q = s.queues.get(key) ?? [];
  s.queues.set(key, q);
  const pool = s.pools.get(key)!;
  // keep at least half a cycle (and up to 8 clues) ahead, so there is room to choose
  if (q.length < Math.min(8, Math.ceil(pool.length / 2))) {
    const cycle = s.cycles.get(key) ?? 0;
    s.cycles.set(key, cycle + 1);
    q.push(...shuffle(pool, rng(`${SEED}:${key}:${cycle}`)));
  }
  return q;
}

/** Whether adding ``c`` keeps the day's mix of clue types within the limits. */
function mixes(picked: readonly Clue[], c: Clue): boolean {
  if (picked.filter((p) => p.type === c.type).length >= GAME.max_per_type) return false;
  if (SIGN_LIKE.has(c.type) && picked.filter((p) => SIGN_LIKE.has(p.type)).length >= GAME.max_signs) return false;
  return true;
}

type Rule = (s: Schedule, d: number, picked: readonly Clue[], c: Clue) => boolean;

const apart = (picked: readonly Clue[], c: Clue): boolean => !picked.some((p) => p.country === c.country || p.id === c.id);
const fresh = (s: Schedule, d: number, c: Clue): boolean => d - (s.lastDay.get(c.id) ?? -Infinity) > MIN_GAP;
const rested = (s: Schedule, d: number, c: Clue): boolean => d - (s.lastCountry.get(c.country) ?? -Infinity) > COUNTRY_GAP;

/** The rules, strictest first; a day uses the first one it can be filled under. */
const RULES: Rule[] = [
  (s, d, p, c) => apart(p, c) && fresh(s, d, c) && mixes(p, c) && rested(s, d, c),
  (s, d, p, c) => apart(p, c) && fresh(s, d, c) && mixes(p, c),
  (s, d, p, c) => apart(p, c) && fresh(s, d, c),
  (_s, _d, p, c) => apart(p, c),
];

/** Clues of a level and type not yet asked in its current cycle (at least 1). */
function unused(s: Schedule, key: string, pool: readonly Clue[]): number {
  const q = s.queues.get(key);
  return Math.max(1, q ? Math.min(q.length, pool.length) : pool.length);
}

/** Types of a level in a day-seeded order, each drawn with weight = its clues not yet used this cycle. */
function typeOrder(s: Schedule, level: number, d: number, slot: number): string[] {
  const random = rng(`${SEED}:day:${d}:${slot}`);
  return [...s.pools.entries()]
    .filter(([key]) => key.startsWith(`${level}:`))
    .map(([key, pool]) => ({ key, k: -Math.log(1 - random()) / unused(s, key, pool) }))
    .sort((a, b) => a.k - b.k)
    .map((t) => t.key);
}

function planDay(s: Schedule, d: number): Clue[] {
  const orders = GAME.ramp.map((level, slot) => typeOrder(s, level, d, slot));
  const search = (rule: Rule, i: number, picked: Clue[]): Clue[] | null => {
    if (i === GAME.ramp.length) return picked;
    for (const key of orders[i]) {
      const c = queue(s, key).find((x) => rule(s, d, picked, x));
      if (!c) continue;
      const done = search(rule, i + 1, [...picked, c]);
      if (done) return done;
    }
    return null;
  };
  let day: Clue[] | null = null;
  for (const rule of RULES) if ((day = search(rule, 0, []))) break;
  if (!day) throw new Error(`could not plan day ${d}`);
  for (const c of day) {
    const q = queue(s, `${c.difficulty}:${c.type}`);
    q.splice(q.indexOf(c), 1);
    s.lastDay.set(c.id, d);
    s.lastCountry.set(c.country, d);
  }
  return day;
}

/** The clues of daily puzzle ``n`` (see Schedule for the rules). */
export function dailyClues(n: number, clues: readonly Clue[] = CONTENT.clues): Clue[] {
  const s = schedule(clues);
  const day = Math.max(1, Math.floor(n));
  while (s.days.length < day) s.days.push(planDay(s, s.days.length + 1));
  return s.days[day - 1];
}

/** Points for an answer: 2 on the first guess, 1 on the second, 0 for a miss. */
export function points(correct: boolean, guesses: number): number {
  if (!correct) return GAME.points.wrong;
  return guesses > 1 ? GAME.points.second : GAME.points.first;
}
