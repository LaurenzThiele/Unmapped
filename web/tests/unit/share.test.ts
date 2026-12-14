import { describe, expect, it } from 'vitest';
import { shareText, square } from '../../src/game/share';

describe('share string', () => {
  it('matches the documented format', () => {
    const text = shareText({ n: 42, total: 812, bases: [95, 88, 61, 10, 81], clues: [2, 3, 4, 6, 5] });
    expect(text).toBe('🌍 Unmapped #42 · 812/1000\n🟩🟩🟨🟥🟩\n🔎 2·3·4·6·5 clues\nlaurenzthiele.github.io/Unmapped');
  });
  it('labels practice and archive games', () => {
    expect(shareText({ n: null, total: 1, bases: [1, 1, 1, 1, 1], clues: [1, 1, 1, 1, 1] })).toContain('Unmapped practice ·');
    expect(shareText({ n: 3, total: 1, bases: [1, 1, 1, 1, 1], clues: [1, 1, 1, 1, 1], archive: true })).toContain('#3 (practice)');
  });
  it('never contains place names or distances', () => {
    const text = shareText({ n: 1, total: 500, bases: [100, 50, 20, 19, 0], clues: [1, 2, 3, 4, 7] });
    expect(text).not.toMatch(/km|mi\b/);
    expect(text.split('\n')[1]).toBe('🟩🟨🟧🟥🟥');
  });
  it('has a colour-blind palette', () => {
    expect([80, 50, 20, 0].map((b) => square(b, 'colourblind')).join('')).toBe('🟦🟨🟧⬛');
  });
});
