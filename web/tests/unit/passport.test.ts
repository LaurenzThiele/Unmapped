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

describe('practice badges', () => {
  it('count a clue as learned when its latest answer was right, and award a badge per type', async () => {
    const { practiceProgress, BADGES } = await import('../../src/state/passport');
    const { CONTENT } = await import('../../src/game/content');
    const st = emptyState();
    expect(practiceProgress(st).every((r) => r.learned === 0 && r.badge === null)).toBe(true);
    const plates = CONTENT.clues.filter((c) => c.type === 'plate');
    st.book[plates[0].id] = { seen: 1, correct: 1, last: 'p1', due: false };
    st.book[plates[1].id] = { seen: 2, correct: 1, last: 'p2', due: true };
    const row = practiceProgress(st).find((r) => r.type === 'plate')!;
    expect(row).toMatchObject({ learned: 1, total: plates.length, badge: BADGES[0] });
    for (const c of plates) st.book[c.id] = { seen: 1, correct: 1, last: 'p3', due: false };
    expect(practiceProgress(st).find((r) => r.type === 'plate')!.badge!.name).toBe('Master');
  });
});
