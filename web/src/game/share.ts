import { GAME, MAX_DAY_SCORE } from './config';

export type Palette = 'standard' | 'colourblind';

const SQUARES: Record<Palette, { correct: string; hint: string; wrong: string }> = {
  standard: { correct: '🟩', hint: '🟨', wrong: '🟥' },
  colourblind: { correct: '🟦', hint: '🟨', wrong: '⬛' },
};

export function square(a: { correct: boolean; hint: boolean }, palette: Palette = 'standard'): string {
  const s = SQUARES[palette];
  if (!a.correct) return s.wrong;
  return a.hint ? s.hint : s.correct;
}

export function shareText(n: number, answers: { correct: boolean; hint: boolean; points: number }[], palette: Palette = 'standard'): string {
  const total = answers.reduce((t, a) => t + a.points, 0);
  return [`🌍 Unmapped #${n} · ${total}/${MAX_DAY_SCORE}`, answers.map((a) => square(a, palette)).join(''), GAME.share_url].join('\n');
}
