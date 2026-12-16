import { describe, expect, it } from 'vitest';
import { GAME } from '../../src/game/config';
import type { Puzzle, Round } from '../../src/game/puzzle';
import { canReveal, guess, newGame, nextClueCost, reveal } from '../../src/game/session';

function round(lon: number, lat: number): Round {
  const d = 0.5;
  return {
    tier: 1,
    par: 2,
    clues: Array.from({ length: 7 }, (_, i) => `${String(lon * 100 + i).padStart(20, '0')}.webp`),
    answer: { rings: [[[lon - d, lat - d, lon + d, lat - d, lon + d, lat + d, lon - d, lat + d]]], bbox: [lon - d, lat - d, lon + d, lat + d], centre: [lon, lat] },
    card: { name: `D${lon}`, country: 'X' } as Round['card'],
  };
}
const puzzle: Puzzle = { n: 1, rounds: [round(0, 0), round(20, 10), round(40, 20), round(60, 30), round(80, 40)] };

describe('game session', () => {
  it('starts with the free clue and caps revealing at seven', () => {
    let g = newGame('daily', 1);
    expect(g.revealed).toBe(1);
    expect(nextClueCost(g)).toBe(GAME.clue_caps[0] - GAME.clue_caps[1]);
    for (let i = 0; i < 10; i++) g = reveal(g);
    expect(g.revealed).toBe(7);
    expect(canReveal(g)).toBe(false);
    expect(nextClueCost(g)).toBe(0);
  });

  it('plays a perfect day for 1000 points', () => {
    let g = newGame('daily', 1);
    for (const r of puzzle.rounds) g = guess(g, puzzle, r.answer.centre).game;
    expect(g.done).toBe(true);
    expect(g.total).toBe(1000);
    expect(g.rounds.map((r) => r.points)).toEqual([100, 100, 200, 300, 300]);
  });

  it('applies the clue cap and resets clues for the next round', () => {
    let g = reveal(reveal(newGame('daily', 1)));
    const res = guess(g, puzzle, [0, 0]);
    expect(res.outcome.record.base).toBe(GAME.clue_caps[2]);
    expect(res.outcome.cap).toBe(GAME.clue_caps[2]);
    g = res.game;
    expect(g.revealed).toBe(1);
    expect(g.rounds).toHaveLength(1);
  });

  it('scores a far miss low and refuses guesses after the end', () => {
    let g = newGame('daily', 1);
    const far = guess(g, puzzle, [180, -60]);
    expect(far.outcome.record.base).toBeLessThan(5);
    g = far.game;
    for (let i = 1; i < 5; i++) g = guess(g, puzzle, [0, 0]).game;
    expect(() => guess(g, puzzle, [0, 0])).toThrow();
  });
});
