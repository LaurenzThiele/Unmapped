import { describe, expect, it } from 'vitest';
import { calendarDaysBetween, formatCountdown, msUntilLocalMidnight, puzzleDate, puzzleNumber } from '../../src/game/dates';

describe('puzzle numbering', () => {
  it('is 1 on the launch date at any time of day', () => {
    expect(puzzleNumber(new Date(2026, 11, 14, 0, 0, 1), '2026-12-14')).toBe(1);
    expect(puzzleNumber(new Date(2026, 11, 14, 23, 59, 59), '2026-12-14')).toBe(1);
  });
  it('advances at local midnight', () => {
    expect(puzzleNumber(new Date(2026, 11, 15, 0, 0, 0), '2026-12-14')).toBe(2);
    expect(puzzleNumber(new Date(2027, 11, 14, 12), '2026-12-14')).toBe(366);
  });
  it('is below 1 before launch', () => {
    expect(puzzleNumber(new Date(2026, 11, 13, 12), '2026-12-14')).toBe(0);
  });
  it('ignores DST shifts', () => {
    // 2027-03-28 is the EU DST change: a 23-hour day must still count as one day
    expect(calendarDaysBetween(new Date(2027, 2, 27, 12), new Date(2027, 2, 29, 12))).toBe(2);
    expect(calendarDaysBetween(new Date(2027, 9, 30), new Date(2027, 10, 1))).toBe(2);
  });
  it('round-trips puzzle number and date', () => {
    for (const n of [1, 2, 31, 80, 365]) {
      expect(puzzleNumber(puzzleDate(n, '2026-12-14'), '2026-12-14')).toBe(n);
    }
  });
});

describe('countdown', () => {
  it('counts to the next local midnight', () => {
    expect(msUntilLocalMidnight(new Date(2026, 11, 14, 23, 59, 0))).toBe(60_000);
    expect(formatCountdown(3_723_000)).toBe('01:02:03');
    expect(formatCountdown(-5)).toBe('00:00:00');
  });
});
