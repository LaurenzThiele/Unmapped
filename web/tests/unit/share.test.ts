import { describe, expect, it } from 'vitest';
import { shareText, square } from '../../src/game/share';

const A = (correct: boolean, hint: boolean, points: number) => ({ correct, hint, points });

describe('share', () => {
  it('maps answers to squares', () => {
    expect(square({ correct: true, hint: false })).toBe('🟩');
    expect(square({ correct: true, hint: true })).toBe('🟨');
    expect(square({ correct: false, hint: true })).toBe('🟥');
    expect(square({ correct: true, hint: false }, 'colourblind')).toBe('🟦');
    expect(square({ correct: false, hint: false }, 'colourblind')).toBe('⬛');
  });
  it('builds the share text with total, squares and link, and nothing that spoils the answers', () => {
    const text = shareText(7, [A(true, false, 2), A(true, true, 1), A(false, false, 0), A(true, false, 2), A(false, true, 0)]);
    expect(text).toBe('🌍 Unmapped #7 · 5/10\n🟩🟨🟥🟩🟥\nlaurenzthiele.github.io/Unmapped');
  });
});
