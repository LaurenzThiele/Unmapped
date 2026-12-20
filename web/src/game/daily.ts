import { GAME } from './config';
import { CONTENT, type Clue } from './content';
import { rng, shuffle } from './rng';

const SEED = 'unmapped-v2';

/**
 * The clues of daily puzzle ``n``. Each difficulty level has its own seeded order, and day n
 * takes the next clues from it, so a clue only repeats once its whole level has been used.
 * A day never asks about the same country twice, holds at most GAME.max_per_type clues of one
 * type and at most GAME.max_signs that look like signs, so a trip mixes plates, signs and roads.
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
    const idx = ((n - 1) * (perLevel.get(level) ?? 1) + k) % pool.length;
    // Take the first clue from idx on that fits every rule; if none does, drop the type rules
    // before the country rule.
    const fits = (c: Clue, mixed: boolean): boolean =>
      !picked.some((p) => p.country === c.country || p.id === c.id) && (!mixed || mixes(picked, c));
    const choice =
      find(pool, idx, (c) => fits(c, true)) ?? find(pool, idx, (c) => fits(c, false)) ?? pool[idx];
    picked.push(choice);
  }
  return picked;
}

const SIGN_LIKE = new Set(['script', 'sign']);

/** Whether adding ``c`` keeps the day's mix of clue types within the limits. */
function mixes(picked: readonly Clue[], c: Clue): boolean {
  if (picked.filter((p) => p.type === c.type).length >= GAME.max_per_type) return false;
  if (SIGN_LIKE.has(c.type) && picked.filter((p) => SIGN_LIKE.has(p.type)).length >= GAME.max_signs) return false;
  return true;
}

function find(pool: readonly Clue[], from: number, ok: (c: Clue) => boolean): Clue | undefined {
  for (let i = 0; i < pool.length; i++) {
    const c = pool[(from + i) % pool.length];
    if (ok(c)) return c;
  }
  return undefined;
}

/** Points for an answer: 2 on the first guess, 1 on the second, 0 for a miss. */
export function points(correct: boolean, guesses: number): number {
  if (!correct) return GAME.points.wrong;
  return guesses > 1 ? GAME.points.second : GAME.points.first;
}
