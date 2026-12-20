/**
 * Passport stamps: a country is stamped the first time it is found as the daily mystery.
 * The stamp's rank comes from how many guesses it took (one guess is the top rank); finding
 * the country again in fewer guesses upgrades it. A stamp, once earned, stays.
 */
import { CONTENT, type Clue } from '../game/content';
import { GAME } from '../game/config';
import { candidates } from '../game/daily';
import type { DayRecord, Stamp, State } from './storage';

let byCountry: Map<string, Clue[]> | null = null;
export function cluesOf(code: string): Clue[] {
  if (!byCountry) {
    byCountry = new Map();
    for (const c of CONTENT.clues) {
      const list = byCountry.get(c.country) ?? [];
      list.push(c);
      byCountry.set(c.country, list);
    }
  }
  return byCountry.get(code) ?? [];
}

/** Every country that can be a daily mystery, so every stamp there is to collect. */
export const collectable = (): string[] => candidates();

/** Days on which ``code`` was the mystery, oldest first. */
export function daysOf(state: State, code: string): DayRecord[] {
  return Object.values(state.daily)
    .filter((d) => d.country === code && d.done)
    .sort((a, b) => a.n - b.n);
}

export interface Rank {
  /** 1 (found with the first guess) to GAME.guesses */
  level: number;
  name: string;
  /** stamp ink, a CSS colour token suffix */
  ink: string;
}

/** One rank per number of guesses needed (GAME.guesses of them): index 0 is a find with the first guess. */
export const RANKS: readonly Rank[] = [
  { level: 1, name: 'Local', ink: 'gold' },
  { level: 2, name: 'Insider', ink: 'red' },
  { level: 3, name: 'Explorer', ink: 'violet' },
  { level: 4, name: 'Traveller', ink: 'blue' },
  { level: 5, name: 'Tourist', ink: 'green' },
];

export const rankOf = (guesses: number): Rank => RANKS[Math.min(GAME.guesses, RANKS.length, Math.max(1, guesses)) - 1];

export type StampResult = { kind: 'new'; rank: Rank } | { kind: 'upgrade'; rank: Rank; from: Rank } | { kind: 'kept'; rank: Rank } | null;

/** Stamp a found mystery, or upgrade its stamp when this find took fewer guesses. */
export function stampFound(state: State, rec: DayRecord, date: string): StampResult {
  if (!rec.found || !rec.country) return null;
  const k = rec.guesses.length;
  const old: Stamp | undefined = state.stamps[rec.country];
  if (!old) {
    state.stamps[rec.country] = { date, guesses: k };
    return { kind: 'new', rank: rankOf(k) };
  }
  if (k < old.guesses) {
    state.stamps[rec.country] = { date: old.date, guesses: k };
    return { kind: 'upgrade', rank: rankOf(k), from: rankOf(old.guesses) };
  }
  return { kind: 'kept', rank: rankOf(old.guesses) };
}

/** Local calendar date as YYYY-MM-DD. */
export function isoDay(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
