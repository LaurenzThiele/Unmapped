import { describe, expect, it } from 'vitest';
import { shareText, square } from '../../src/game/share';

const g = (code: string, hit: boolean, km: number, deg: number) => ({ code, hit, km, deg });

describe('share', () => {
  it('maps guesses to squares by closeness', () => {
    expect(square(g('DK', true, 0, 0))).toBe('🟩');
    expect(square(g('SE', false, 500, 0))).toBe('🟨');
    expect(square(g('BR', false, 9000, 0))).toBe('🟥');
    expect(square(g('DK', true, 0, 0), 'colourblind')).toBe('🟦');
    expect(square(g('BR', false, 9000, 0), 'colourblind')).toBe('⬛');
  });
  it('builds the share text with direction and distance, and never names a country', () => {
    const text = shareText(7, [g('BR', false, 10480, 40), g('DE', false, 2620, 135), g('CY', true, 0, 0)], true);
    expect(text).toBe('Unmapped #7 🚐 3/5\n🟥 ↗ 10,500 km\n🟨 ↘ 2,600 km\n🟩\nlaurenzthiele.github.io/Unmapped');
    expect(text).not.toMatch(/BR|DE|CY|Brazil|Cyprus/);
  });
  it('marks a day not found with X', () => {
    expect(shareText(8, [g('BR', false, 10480, 40)], false).split('\n')[0]).toBe('Unmapped #8 🚐 X/5');
  });
});
