import { describe, expect, it } from 'vitest';
import { shareText, square } from '../../src/game/share';

const A = (correct: boolean, guesses: string[], points: number) => ({ correct, guesses, points });

describe('share', () => {
  it('maps answers to squares', () => {
    expect(square({ correct: true, guesses: ['DK'] })).toBe('🟩');
    expect(square({ correct: true, guesses: ['SE', 'DK'] })).toBe('🟨');
    expect(square({ correct: false, guesses: ['SE', 'NO'] })).toBe('🟥');
    expect(square({ correct: false, guesses: [] })).toBe('🟥');
    expect(square({ correct: true, guesses: ['DK'] }, 'colourblind')).toBe('🟦');
    expect(square({ correct: false, guesses: ['SE'] }, 'colourblind')).toBe('⬛');
  });
  it('builds the share text with total, squares and link, and nothing that spoils the answers', () => {
    const text = shareText(7, [A(true, ['a'], 2), A(true, ['a', 'b'], 1), A(false, ['a', 'b'], 0), A(true, ['a'], 2), A(false, [], 0)]);
    expect(text).toBe('Unmapped #7: 5/10\n🟩🟨🟥🟩🟥\nlaurenzthiele.github.io/Unmapped');
  });
});
