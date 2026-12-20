import { describe, expect, it } from 'vitest';
import { GAME } from '../../src/game/config';
import { candidates } from '../../src/game/daily';
import { collectable, isoDay, RANKS, rankOf, stampFound } from '../../src/state/passport';
import { emptyState } from '../../src/state/storage';

const rec = (n: number, guesses: string[], found = true) => ({ n, country: 'DK', guesses, done: true, found });

describe('passport', () => {
  it('has one rank per number of guesses, best first', () => {
    expect(RANKS).toHaveLength(GAME.guesses);
    expect(rankOf(1).name).toBe('Local');
    expect(rankOf(GAME.guesses).level).toBe(GAME.guesses);
    expect(new Set(RANKS.map((r) => r.ink)).size).toBe(RANKS.length);
  });
  it('stamps a country the first time it is found, with the rank of that find', () => {
    const st = emptyState();
    expect(stampFound(st, rec(3, ['SE', 'NO', 'DK']), '2026-12-18')).toEqual({ kind: 'new', rank: rankOf(3) });
    expect(st.stamps).toEqual({ DK: { date: '2026-12-18', guesses: 3 } });
  });
  it('upgrades the rank after a quicker find and keeps the first date', () => {
    const st = emptyState();
    stampFound(st, rec(3, ['SE', 'NO', 'DK']), '2026-12-18');
    expect(stampFound(st, rec(90, ['SE', 'NO', 'FI', 'DK']), '2027-03-15')).toEqual({ kind: 'kept', rank: rankOf(3) });
    expect(stampFound(st, rec(180, ['DK']), '2027-06-13')).toEqual({ kind: 'upgrade', rank: rankOf(1), from: rankOf(3) });
    expect(st.stamps).toEqual({ DK: { date: '2026-12-18', guesses: 1 } });
  });
  it('does not stamp a mystery that was not found', () => {
    const st = emptyState();
    expect(stampFound(st, rec(3, ['SE'], false), '2026-12-18')).toBeNull();
    expect(st.stamps).toEqual({});
  });
  it('collects exactly the countries that can be a mystery', () => {
    expect(collectable()).toEqual(candidates());
  });
  it('formats local dates', () => {
    expect(isoDay(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
