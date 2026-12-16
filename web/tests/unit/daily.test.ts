import { describe, expect, it } from 'vitest';
import { GAME } from '../../src/game/config';
import { CONTENT } from '../../src/game/content';
import { dailyClues, hintRemoves, options, points } from '../../src/game/daily';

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
  it('differs from day to day and uses the whole pool before repeating', () => {
    expect(dailyClues(1).map((c) => c.id)).not.toEqual(dailyClues(2).map((c) => c.id));
    const levelOne = CONTENT.clues.filter((c) => c.difficulty === 1).length;
    const seen = new Set<string>();
    // two level-1 rounds a day: the pool is covered in about half as many days (country clashes can shift a few)
    for (let n = 1; n <= Math.ceil(levelOne / 2); n++) dailyClues(n).filter((c) => c.difficulty === 1).forEach((c) => seen.add(c.id));
    expect(seen.size).toBeGreaterThanOrEqual(levelOne - 3);
  });
});

describe('options and hints', () => {
  const clue = CONTENT.clues[0];
  it('offers the answer and its three distractors in a stable order', () => {
    const o = options(clue, 'day:3');
    expect(o).toEqual(options(clue, 'day:3'));
    expect([...o].sort()).toEqual([clue.country, ...clue.distractors].sort());
  });
  it('removes two wrong options, never the answer', () => {
    for (let n = 1; n < 50; n++) {
      const r = hintRemoves(clue, `day:${n}`);
      expect(r).toHaveLength(2);
      expect(r).not.toContain(clue.country);
    }
  });
  it('scores 2, 1 or 0', () => {
    expect(points(true, false)).toBe(2);
    expect(points(true, true)).toBe(1);
    expect(points(false, false)).toBe(0);
    expect(points(false, true)).toBe(0);
  });
});
