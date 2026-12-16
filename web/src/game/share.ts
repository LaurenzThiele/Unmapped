import { GAME, MAX_DAY_SCORE } from './config';

export type Palette = 'standard' | 'colourblind';

const SQUARES: Record<Palette, { first: string; second: string; wrong: string }> = {
  standard: { first: '🟩', second: '🟨', wrong: '🟥' },
  colourblind: { first: '🟦', second: '🟨', wrong: '⬛' },
};

/** Green for a right first guess, yellow for a right second guess, red for a miss. */
export function square(a: { correct: boolean; guesses: readonly string[] }, palette: Palette = 'standard'): string {
  const s = SQUARES[palette];
  if (!a.correct) return s.wrong;
  return a.guesses.length > 1 ? s.second : s.first;
}

export function shareText(n: number, answers: { correct: boolean; guesses: readonly string[]; points: number }[], palette: Palette = 'standard'): string {
  const total = answers.reduce((t, a) => t + a.points, 0);
  return [`Unmapped #${n}: ${total}/${MAX_DAY_SCORE}`, answers.map((a) => square(a, palette)).join(''), GAME.share_url].join('\n');
}
