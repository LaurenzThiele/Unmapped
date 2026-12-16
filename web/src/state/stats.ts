import type { GameRecord, State } from './storage';

export interface Stats {
  played: number;
  average: number;
  best: number;
  streak: number;
  maxStreak: number;
  histogram: number[]; // 10 buckets of 100 points
  avgClues: number;
}

export function finishedDaily(state: State): GameRecord[] {
  return Object.values(state.daily)
    .filter((g) => g.done && g.n !== null)
    .sort((a, b) => (a.n ?? 0) - (b.n ?? 0));
}

/**
 * Current streak: consecutive daily puzzles finished on their own day, ending today, or
 * yesterday if today's puzzle has not been played yet (so the streak survives until midnight).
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
  const totals = games.map((g) => g.total);
  const histogram = Array.from({ length: 10 }, () => 0);
  for (const t of totals) histogram[Math.min(9, Math.floor(t / 100))]++;
  const clueCounts = games.flatMap((g) => g.rounds.map((r) => r.clues));
  return {
    played: games.length,
    average: totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0,
    best: totals.length ? Math.max(...totals) : 0,
    ...streaks(
      games.map((g) => g.n as number),
      today,
    ),
    histogram,
    avgClues: clueCounts.length ? clueCounts.reduce((a, b) => a + b, 0) / clueCounts.length : 0,
  };
}
