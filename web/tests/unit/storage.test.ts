import { describe, expect, it } from 'vitest';
import { computeStats, streaks } from '../../src/state/stats';
import { CURRENT_VERSION, emptyState, migrate, openStore, STORAGE_KEY, type GameRecord } from '../../src/state/storage';

class MemStorage implements Storage {
  private m = new Map<string, string>();
  get length(): number {
    return this.m.size;
  }
  clear(): void {
    this.m.clear();
  }
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  key(i: number): string | null {
    return [...this.m.keys()][i] ?? null;
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
  setItem(k: string, v: string): void {
    this.m.set(k, v);
  }
}

const game = (n: number, total: number, clues = 2): GameRecord => ({
  mode: 'daily',
  n,
  rounds: Array.from({ length: 5 }, (_, i) => ({ id: `r${n}-${i}`, clues, guess: [0, 0], km: 1, base: 50, points: 50, centre: [n, i], name: 'A', country: 'B' })),
  revealed: 1,
  done: true,
  total,
  startedAt: '2026-12-14T10:00:00.000Z',
});

describe('storage', () => {
  it('starts empty and persists', () => {
    const mem = new MemStorage();
    const a = openStore(mem);
    expect(a.state.version).toBe(CURRENT_VERSION);
    a.state.daily[1] = game(1, 500);
    a.save();
    const b = openStore(mem);
    expect(b.state.daily[1].total).toBe(500);
  });

  it('migrates v1 (miles flag, no discovered map) to the current version', () => {
    const v1 = { version: 1, settings: { sound: true, theme: 'dark', palette: 'standard', miles: true }, daily: { 3: game(3, 700) }, archive: {}, practice: { played: 2, best: 400, seen: [], current: null }, tutorialSeen: true };
    const s = migrate(v1);
    expect(s.version).toBe(CURRENT_VERSION);
    expect(s.settings.units).toBe('mi');
    expect('miles' in s.settings).toBe(false);
    expect(s.settings.sound).toBe(true);
    expect(Object.keys(s.discovered)).toHaveLength(5);
    expect(s.daily[3].total).toBe(700);
  });

  it('runs custom migration chains in order and fails loudly on gaps', () => {
    const steps = { 1: (x: { version: number; log?: string[] }) => ({ ...x, version: 2, log: ['1to2'] }), 2: (x: { version: number; log: string[] }) => ({ ...x, version: 3, log: [...x.log, '2to3'] }) };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const out = migrate({ version: 1 }, steps as any, 3) as unknown as { log: string[] };
    expect(out.log).toEqual(['1to2', '2to3']);
    expect(() => migrate({ version: 1 }, {}, 2)).toThrow(/no migration/);
  });

  it('survives corrupt JSON and keeps a backup', () => {
    const mem = new MemStorage();
    mem.setItem(STORAGE_KEY, '{not json');
    const s = openStore(mem);
    expect(s.state).toEqual(emptyState());
    expect(mem.getItem(`${STORAGE_KEY}:corrupt`)).toBe('{not json');
  });

  it('never overwrites data from a newer version', () => {
    const mem = new MemStorage();
    mem.setItem(STORAGE_KEY, JSON.stringify({ version: CURRENT_VERSION + 1, daily: {} }));
    const s = openStore(mem);
    expect(s.readOnly).toBe(true);
    s.save();
    expect(JSON.parse(mem.getItem(STORAGE_KEY) as string).version).toBe(CURRENT_VERSION + 1);
  });
});

describe('stats', () => {
  it('streak counts consecutive days ending today or yesterday', () => {
    expect(streaks([1, 2, 3], 3)).toEqual({ streak: 3, maxStreak: 3 });
    expect(streaks([1, 2, 3], 4)).toEqual({ streak: 3, maxStreak: 3 });
    expect(streaks([1, 2, 3], 5)).toEqual({ streak: 0, maxStreak: 3 });
    expect(streaks([1, 2, 4, 5, 6, 9], 9)).toEqual({ streak: 1, maxStreak: 3 });
    expect(streaks([], 1)).toEqual({ streak: 0, maxStreak: 0 });
  });
  it('computes averages and the histogram', () => {
    const s = emptyState();
    s.daily[1] = game(1, 1000, 1);
    s.daily[2] = game(2, 450, 3);
    s.daily[3] = { ...game(3, 300), done: false };
    const st = computeStats(s, 2);
    expect(st.played).toBe(2);
    expect(st.average).toBe(725);
    expect(st.best).toBe(1000);
    expect(st.histogram[9]).toBe(1);
    expect(st.histogram[4]).toBe(1);
    expect(st.avgClues).toBe(2);
    expect(st.streak).toBe(2);
  });
});
