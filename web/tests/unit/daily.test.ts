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
  it('never repeats a clue within two weeks', () => {
    const last = new Map<string, number>();
    for (let n = 1; n <= 1500; n++) {
      for (const c of dailyClues(n)) {
        const prev = last.get(c.id);
        if (prev !== undefined) expect(n - prev, `${c.id} on days ${prev} and ${n}`).toBeGreaterThan(14);
        last.set(c.id, n);
      }
    }
  });
  it('differs from day to day and uses every clue within 300 days', () => {
    expect(dailyClues(1).map((c) => c.id)).not.toEqual(dailyClues(2).map((c) => c.id));
    const seen = new Set<string>();
    for (let n = 1; n <= 300; n++) dailyClues(n).forEach((c) => seen.add(c.id));
    expect(CONTENT.clues.filter((c) => !seen.has(c.id)).map((c) => c.id)).toEqual([]);
  });
  it('never asks about a country two days running', () => {
    for (let n = 2; n <= 730; n++) {
      const before = new Set(dailyClues(n - 1).map((c) => c.country));
      expect(dailyClues(n).filter((c) => before.has(c.country)).map((c) => `${n}: ${c.id}`)).toEqual([]);
    }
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
