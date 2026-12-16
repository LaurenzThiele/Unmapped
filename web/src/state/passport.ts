/**
 * Passport stamps: a country is stamped once every one of its clues has been answered right
 * (its latest answer in the clue book is right). A stamp, once earned, stays.
 */
import { CONTENT, type Clue } from '../game/content';
import type { State } from './storage';

export interface Progress {
  code: string;
  learned: number;
  total: number;
}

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

export const learned = (state: State, clue: Clue): boolean => {
  const e = state.book[clue.id];
  return !!e && e.seen > 0 && !e.due;
};

export function progress(state: State, code: string): Progress {
  const clues = cluesOf(code);
  return { code, learned: clues.filter((c) => learned(state, c)).length, total: clues.length };
}

export function allProgress(state: State): Progress[] {
  return Object.keys(CONTENT.countries).map((code) => progress(state, code));
}

/** Award stamps for every country now fully learned; returns the newly stamped codes. */
export function awardStamps(state: State, date: string): string[] {
  const fresh: string[] = [];
  for (const p of allProgress(state)) {
    if (p.total > 0 && p.learned === p.total && !state.stamps[p.code]) {
      state.stamps[p.code] = date;
      fresh.push(p.code);
    }
  }
  return fresh;
}

/** Local calendar date as YYYY-MM-DD. */
export function isoDay(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
