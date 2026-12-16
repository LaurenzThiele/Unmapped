import { MAX_DAY_SCORE } from '../game/config';
import { clueById, type ClueType } from '../game/content';
import type { DayRecord, State } from './storage';

export interface Stats {
  played: number;
  average: number;
  best: number;
  streak: number;
  maxStreak: number;
  /** count of days per total score 0..MAX_DAY_SCORE */
  histogram: number[];
  /** share of correct answers per clue type, over daily and practice */
  byType: Partial<Record<ClueType, { seen: number; correct: number }>>;
}

export function finishedDaily(state: State): DayRecord[] {
  return Object.values(state.daily)
    .filter((g) => g.done)
    .sort((a, b) => a.n - b.n);
}

export const dayTotal = (d: DayRecord): number => d.answers.reduce((t, a) => t + a.points, 0);

/**
 * Current streak: consecutive daily puzzles finished, ending today, or yesterday if today's
 * puzzle has not been played yet (so the streak survives until midnight).
 */
export function streaks(played: number[], today: number): { streak: number; maxStreak: number } {
  const set = new Set(played);
  let maxStreak = 0;
  let run = 0;
  let prev = -Infinity;
  for (const n of [...set].sort((a, b) => a - b)) {
    run = n === prev + 1 ? run + 1 : 1;
    maxStreak = Math.max(maxStreak, run);
    prev = n;
  }
  let streak = 0;
  let d = set.has(today) ? today : today - 1;
  while (set.has(d)) {
    streak++;
    d--;
  }
  return { streak, maxStreak };
}

export function computeStats(state: State, today: number): Stats {
  const games = finishedDaily(state);
  const totals = games.map(dayTotal);
  const histogram = Array.from({ length: MAX_DAY_SCORE + 1 }, () => 0);
  for (const t of totals) histogram[Math.max(0, Math.min(MAX_DAY_SCORE, t))]++;
  const byType: Stats['byType'] = {};
  for (const [id, e] of Object.entries(state.book)) {
    const clue = clueById(id);
    if (!clue) continue;
    const t = (byType[clue.type] ??= { seen: 0, correct: 0 });
    t.seen += e.seen;
    t.correct += e.correct;
  }
  return {
    played: games.length,
    average: totals.length ? Math.round((totals.reduce((a, b) => a + b, 0) / totals.length) * 10) / 10 : 0,
    best: totals.length ? Math.max(...totals) : 0,
    ...streaks(
      games.map((g) => g.n),
      today,
    ),
    histogram,
    byType,
  };
}
