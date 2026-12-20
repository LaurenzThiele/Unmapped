import { GAME } from '../game/config';
import { clueById, type ClueType } from '../game/content';
import type { DayRecord, State } from './storage';

export interface Stats {
  played: number;
  found: number;
  streak: number;
  maxStreak: number;
  /** days found in 1..GAME.guesses guesses (index 0 = 1 guess), then not found */
  distribution: number[];
  missed: number;
  /** share of correct answers per clue type, in practice */
  byType: Partial<Record<ClueType, { seen: number; correct: number }>>;
}

export function finishedDaily(state: State): DayRecord[] {
  return Object.values(state.daily)
    .filter((g) => g.done)
    .sort((a, b) => a.n - b.n);
}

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
  const mysteries = games.filter((g) => !g.legacy);
  const distribution = Array.from({ length: GAME.guesses }, () => 0);
  for (const g of mysteries) if (g.found) distribution[Math.min(GAME.guesses, g.guesses.length) - 1]++;
  const byType: Stats['byType'] = {};
  for (const [id, e] of Object.entries(state.book)) {
    const clue = clueById(id);
    if (!clue) continue;
    const t = (byType[clue.type] ??= { seen: 0, correct: 0 });
    t.seen += e.seen;
    t.correct += e.correct;
  }
  return {
    played: mysteries.length,
    found: mysteries.filter((g) => g.found).length,
    ...streaks(
      games.map((g) => g.n),
      today,
    ),
    distribution,
    missed: mysteries.filter((g) => !g.found).length,
    byType,
  };
}
