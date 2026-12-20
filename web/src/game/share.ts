import { GAME } from './config';
import { ARROWS, SKIP, formatKm, octant, warmth, type Judged } from './daily';

export type Palette = 'standard' | 'colourblind';

const SQUARES: Record<Palette, { hit: string; warm: string; cold: string }> = {
  standard: { hit: '🟩', warm: '🟨', cold: '🟥' },
  colourblind: { hit: '🟦', warm: '🟨', cold: '⬛' },
};

/** Green for the answer, yellow for a guess within about 2,000 km, red for one further away. */
export function square(g: Judged, palette: Palette = 'standard'): string {
  const s = SQUARES[palette];
  if (g.hit) return s.hit;
  return warmth(g.km) >= 0.6 ? s.warm : s.cold;
}

/** The share text: guesses, each with direction and distance, never the answer. */
export function shareText(n: number, guesses: readonly Judged[], found: boolean, palette: Palette = 'standard'): string {
  const head = `Unmapped #${n} 🚐 ${found ? guesses.length : 'X'}/${GAME.guesses}`;
  const rows = guesses.map((g) => (g.code === SKIP ? '⬜ skipped' : g.hit ? square(g, palette) : `${square(g, palette)} ${ARROWS[octant(g.deg)]} ${formatKm(g.km)}`));
  return [head, ...rows, GAME.share_url].join('\n');
}
