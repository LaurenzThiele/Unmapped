import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/game/content';
import { awardStamps, cluesOf, isoDay, progress } from '../../src/state/passport';
import { emptyState, recordInBook } from '../../src/state/storage';

describe('passport', () => {
  const code = CONTENT.clues[0].country;
  const clues = cluesOf(code);
  const right = (id: string) => ({ clue: id, guesses: [code], correct: true, points: 2 });
  it('stamps a country only when every one of its clues has been answered right', () => {
    const st = emptyState();
    for (const c of clues.slice(0, -1)) recordInBook(st, right(c.id), 'd1');
    expect(awardStamps(st, '2026-12-16')).not.toContain(code);
    recordInBook(st, right(clues[clues.length - 1].id), 'd2');
    expect(awardStamps(st, '2026-12-17')).toContain(code);
    expect(st.stamps[code]).toBe('2026-12-17');
    expect(progress(st, code)).toEqual({ code, learned: clues.length, total: clues.length });
  });
  it('counts a clue as learned only while its latest answer is right; a stamp stays', () => {
    const st = emptyState();
    for (const c of clues) recordInBook(st, right(c.id), 'd1');
    awardStamps(st, '2026-12-16');
    recordInBook(st, { clue: clues[0].id, guesses: ['XX', 'YY'], correct: false, points: 0 }, 'd2');
    expect(progress(st, code).learned).toBe(clues.length - 1);
    expect(st.stamps[code]).toBe('2026-12-16');
  });
  it('formats local dates', () => {
    expect(isoDay(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
