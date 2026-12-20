import { describe, expect, it } from 'vitest';
import { GAME } from '../../src/game/config';
import { CONTENT } from '../../src/game/content';
import { dailyClues, points } from '../../src/game/daily';

describe('daily selection', () => {
  it('is deterministic', () => {
    expect(dailyClues(12).map((c) => c.id)).toEqual(dailyClues(12).map((c) => c.id));
  });
  it('follows the difficulty ramp and never repeats a country within a day', () => {
    for (let n = 1; n <= 200; n++) {
      const day = dailyClues(n);
      expect(day).toHaveLength(GAME.rounds);
      expect(day.map((c) => c.difficulty)).toEqual([...GAME.ramp]);
      expect(new Set(day.map((c) => c.country)).size).toBe(GAME.rounds);
    }
  });
  it('mixes clue types: at most two of a type, at most three that look like signs', () => {
    for (let n = 1; n <= 730; n++) {
      const types = dailyClues(n).map((c) => c.type);
      for (const t of new Set(types)) expect(types.filter((x) => x === t).length, `day ${n}: ${types}`).toBeLessThanOrEqual(GAME.max_per_type);
      expect(types.filter((t) => t === 'script' || t === 'sign').length, `day ${n}: ${types}`).toBeLessThanOrEqual(GAME.max_signs);
    }
  });
  it('differs from day to day and uses the whole pool before repeating', () => {
    expect(dailyClues(1).map((c) => c.id)).not.toEqual(dailyClues(2).map((c) => c.id));
    const levelOne = CONTENT.clues.filter((c) => c.difficulty === 1).length;
    const seen = new Set<string>();
    // two level-1 rounds a day: the pool is covered in about half as many days (country clashes can shift a few)
    for (let n = 1; n <= Math.ceil(levelOne / 2); n++) dailyClues(n).filter((c) => c.difficulty === 1).forEach((c) => seen.add(c.id));
    expect(seen.size).toBeGreaterThanOrEqual(levelOne - 3);
  });
});

describe('points', () => {
  it('scores 2 first time, 1 on the second try, 0 for a miss', () => {
    expect(points(true, 1)).toBe(2);
    expect(points(true, 2)).toBe(1);
    expect(points(false, 2)).toBe(0);
    expect(points(false, 0)).toBe(0);
  });
});
