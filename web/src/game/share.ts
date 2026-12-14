import { GAME } from './config';

export type Palette = 'standard' | 'colourblind';

const SQUARES: Record<Palette, [string, string, string, string]> = {
  standard: ['🟩', '🟨', '🟧', '🟥'],
  colourblind: ['🟦', '🟨', '🟧', '⬛'],
};

/** Square for a round's base score (0-100): ≥80, ≥50, ≥20, else. */
export function square(base: number, palette: Palette = 'standard'): string {
  const s = SQUARES[palette];
  if (base >= 80) return s[0];
  if (base >= 50) return s[1];
  if (base >= 20) return s[2];
  return s[3];
}

export interface ShareInput {
  n: number | null; // null = practice
  total: number;
  bases: number[];
  clues: number[];
  palette?: Palette;
  archive?: boolean;
}

export function shareText(x: ShareInput): string {
  const label = x.n === null ? 'practice' : `#${x.n}${x.archive ? ' (practice)' : ''}`;
  const max = GAME.round_multipliers.reduce((a, b) => a + b, 0) * GAME.clue_caps[0];
  return [
    `🌍 Unmapped ${label} · ${x.total}/${max}`,
    x.bases.map((b) => square(b, x.palette)).join(''),
    `🔎 ${x.clues.join('·')} clues`,
    GAME.share_url,
  ].join('\n');
}
