import { GAME } from './config';
import { CONTENT, type Clue } from './content';
import { rng, shuffle } from './rng';

const SEED = 'unmapped-v2';

/**
 * The clues of daily puzzle ``n``. Each difficulty level has its own seeded order, and day n
 * takes the next clues from it, so a clue only repeats once its whole level has been used.
 * A day never asks about the same country twice.
 */
export function dailyClues(n: number, clues: readonly Clue[] = CONTENT.clues): Clue[] {
  const byLevel = new Map<number, Clue[]>();
  for (const level of new Set(GAME.ramp)) {
    byLevel.set(level, shuffle(clues.filter((c) => c.difficulty === level).sort((a, b) => a.id.localeCompare(b.id)), rng(`${SEED}:${level}`)));
  }
  const perLevel = new Map<number, number>();
  for (const level of GAME.ramp) perLevel.set(level, (perLevel.get(level) ?? 0) + 1);
  const picked: Clue[] = [];
  const used = new Map<number, number>();
  for (const level of GAME.ramp) {
    const pool = byLevel.get(level) ?? [];
    if (!pool.length) throw new Error(`no clues of difficulty ${level}`);
    const k = used.get(level) ?? 0;
    used.set(level, k + 1);
    let idx = ((n - 1) * (perLevel.get(level) ?? 1) + k) % pool.length;
    for (let tries = 0; tries < pool.length; tries++) {
      const c = pool[(idx + tries) % pool.length];
      if (!picked.some((p) => p.country === c.country || p.id === c.id)) {
        picked.push(c);
        idx = -1;
        break;
      }
    }
    if (idx !== -1) picked.push(pool[idx]);
  }
  return picked;
}

/** The four answer options for a clue, in a stable order for this puzzle. */
export function options(clue: Clue, seed: string): string[] {
  return shuffle([clue.country, ...clue.distractors], rng(`${seed}:${clue.id}:options`));
}

/** The two options a hint removes: always wrong ones, stable for this puzzle. */
export function hintRemoves(clue: Clue, seed: string): string[] {
  return shuffle(clue.distractors, rng(`${seed}:${clue.id}:hint`)).slice(0, 2);
}

export function points(correct: boolean, hint: boolean): number {
  if (!correct) return GAME.points.wrong;
  return hint ? GAME.points.hint : GAME.points.correct;
}
