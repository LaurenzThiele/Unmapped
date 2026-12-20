import { describe, expect, it } from 'vitest';
import { CURRENT_VERSION, emptyState, migrate, MIGRATIONS, openStore, recordInBook, STORAGE_KEY } from '../../src/state/storage';
import { computeStats, streaks } from '../../src/state/stats';

function memory(init: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(init));
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

describe('storage', () => {
  it('starts empty', () => {
    const s = openStore(memory());
    expect(s.state).toEqual(emptyState());
    expect(s.readOnly).toBe(false);
  });
  it('migrates a v1 district-game save to the current version, keeping settings only', () => {
    const v1 = { version: 1, settings: { theme: 'dark', sound: true, miles: true, palette: 'colourblind' }, daily: { 3: { total: 400 } }, tutorialSeen: true };
    const s = migrate(v1);
    expect(s.version).toBe(CURRENT_VERSION);
    expect(s.settings).toEqual({ theme: 'dark', sound: true, palette: 'colourblind' });
    expect(s.daily).toEqual({});
    expect(s.tutorialSeen).toBe(false); // the new game gets its tutorial
  });
  it('migrates v2 to v3', () => {
    const s = migrate({ version: 2, settings: { theme: 'light', units: 'mi' }, discovered: { x: 1 } });
    expect(s.settings.theme).toBe('light');
    expect((s as unknown as Record<string, unknown>).discovered).toBeUndefined();
  });
  it('migrates v3 answers to guesses, keeping points and squares', () => {
    const v3 = {
      version: 3,
      settings: { theme: 'dark', sound: false, palette: 'standard' },
      daily: { 4: { n: 4, done: true, hintFor: null, answers: [{ clue: 'a', pick: 'DK', hint: false, correct: true, points: 2 }, { clue: 'b', pick: 'SE', hint: true, correct: true, points: 1 }, { clue: 'c', pick: 'NO', hint: true, correct: false, points: 0 }] } },
      practice: { played: 3, correct: 2 },
      book: { a: { seen: 1, correct: 1, last: 'd4', due: false } },
      tutorialSeen: true,
    };
    const s = migrate(v3, MIGRATIONS, 4);
    expect(s.version).toBe(4);
    const d = s.daily[4] as unknown as { first: unknown; answers: { guesses: string[]; correct: boolean; points: number }[] };
    expect(d.first).toBeNull();
    expect(d.answers.map((x) => [x.guesses.length, x.correct, x.points])).toEqual([[1, true, 2], [2, true, 1], [1, false, 0]]);
    expect(s.stamps).toEqual({});
    expect(s.book).toEqual(v3.book);
    expect(s.tutorialSeen).toBe(true);
  });
  it('migrates v4 five-stop days to streak-only days and starts the stamps again', () => {
    const v4 = {
      version: 4,
      settings: { theme: 'dark', sound: false, palette: 'standard' },
      daily: { 4: { n: 4, done: true, first: null, answers: [] }, 5: { n: 5, done: false, first: null, answers: [] } },
      practice: { played: 3, correct: 2 },
      book: { a: { seen: 1, correct: 1, last: 'd4', due: false } },
      stamps: { DK: '2026-12-18' },
      tutorialSeen: true,
    };
    const s = migrate(v4);
    expect(s.version).toBe(5);
    expect(s.daily).toEqual({ 4: { n: 4, country: '', guesses: [], done: true, found: false, legacy: true } });
    expect(s.stamps).toEqual({});
    expect(s.book).toEqual(v4.book);
    expect(s.practice).toEqual(v4.practice);
  });
  it('keeps corrupt saves aside and starts fresh', () => {
    const mem = memory({ [STORAGE_KEY]: '{oops' });
    const s = openStore(mem);
    expect(s.state).toEqual(emptyState());
    expect(mem.getItem(`${STORAGE_KEY}:corrupt`)).toBe('{oops');
  });
  it('opens a newer save read-only', () => {
    const mem = memory({ [STORAGE_KEY]: JSON.stringify({ version: 99, settings: {} }) });
    const s = openStore(mem);
    expect(s.readOnly).toBe(true);
    s.save();
    expect(JSON.parse(mem.getItem(STORAGE_KEY)!).version).toBe(99);
  });
  it('round-trips through save', () => {
    const mem = memory();
    const s = openStore(mem);
    s.state.settings.sound = true;
    s.save();
    expect(openStore(mem).state.settings.sound).toBe(true);
  });
});

describe('clue book', () => {
  it('counts answers and marks misses for review', () => {
    const st = emptyState();
    recordInBook(st, { clue: 'script-kr', guesses: ['JP', 'CN'], correct: false, points: 0 }, 'd1');
    expect(st.book['script-kr']).toEqual({ seen: 1, correct: 0, last: 'd1', due: true });
    recordInBook(st, { clue: 'script-kr', guesses: ['KR'], correct: true, points: 2 }, 'p4');
    expect(st.book['script-kr']).toEqual({ seen: 2, correct: 1, last: 'p4', due: false });
  });
});

describe('stats', () => {
  it('counts streaks that survive until midnight', () => {
    expect(streaks([1, 2, 3, 5, 6], 7)).toEqual({ streak: 2, maxStreak: 3 });
    expect(streaks([1, 2, 3, 5, 6], 6)).toEqual({ streak: 2, maxStreak: 3 });
    expect(streaks([1, 2], 5)).toEqual({ streak: 0, maxStreak: 2 });
  });
  it('summarises found mysteries, guesses needed, and practice accuracy by clue type', () => {
    const st = emptyState();
    st.daily[1] = { n: 1, country: '', guesses: [], done: true, found: false, legacy: true };
    st.daily[2] = { n: 2, country: 'DK', guesses: ['SE', 'NO', 'DK'], done: true, found: true };
    st.daily[3] = { n: 3, country: 'JP', guesses: ['CN', 'KR', 'TW', 'VN', 'TH', 'PH'], done: true, found: false };
    st.daily[4] = { n: 4, country: 'FR', guesses: ['FR'], done: true, found: true };
    st.daily[5] = { n: 5, country: 'DE', guesses: [], done: false, found: false };
    recordInBook(st, { clue: 'script-kr', guesses: ['KR'], correct: true, points: 2 }, 'p1');
    recordInBook(st, { clue: 'plate-nl', guesses: ['BE', 'LU'], correct: false, points: 0 }, 'p2');
    const s = computeStats(st, 5);
    expect(s.played).toBe(3);
    expect(s.found).toBe(2);
    expect(s.distribution).toEqual([1, 0, 1, 0, 0]);
    expect(s.missed).toBe(1);
    expect(s.streak).toBe(4); // the legacy day counts for the streak
    expect(s.byType.script).toEqual({ seen: 1, correct: 1 });
    expect(s.byType.plate).toEqual({ seen: 1, correct: 0 });
  });
});
