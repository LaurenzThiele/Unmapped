/**
 * Everything the game remembers lives in one localStorage key, with an explicit schema
 * version and forward migrations. No cookies, no server, no tracking.
 */
import type { Palette } from '../game/share';

export const STORAGE_KEY = 'unmapped';
export const CURRENT_VERSION = 5;

export interface Settings {
  sound: boolean;
  theme: 'auto' | 'light' | 'dark';
  palette: Palette;
}

export interface Answer {
  clue: string;
  /** country codes typed, in order: one, or two when the first was wrong */
  guesses: string[];
  correct: boolean;
  points: number;
}

export interface DayRecord {
  n: number;
  /** the day's mystery country (empty for a day played before the mystery format) */
  country: string;
  /** country codes guessed, in order */
  guesses: string[];
  done: boolean;
  found: boolean;
  /** a day from the five-stop format: counts for the streak only */
  legacy?: boolean;
}

export interface BookEntry {
  seen: number;
  correct: number;
  /** puzzle number or practice game counter when last seen, for spaced repetition */
  last: string;
  /** true when the latest answer was wrong */
  due: boolean;
}

/** A passport stamp: the local date (YYYY-MM-DD) the country was first found, and the fewest guesses it took. */
export interface Stamp {
  date: string;
  guesses: number;
}

export interface State {
  version: number;
  settings: Settings;
  daily: Record<string, DayRecord>;
  practice: { played: number; correct: number };
  book: Record<string, BookEntry>;
  /** passport stamps: country code -> when it was first found and its best rank */
  stamps: Record<string, Stamp>;
  tutorialSeen: boolean;
}

export const DEFAULT_SETTINGS: Settings = { sound: false, theme: 'auto', palette: 'standard' };

export function emptyState(): State {
  return {
    version: CURRENT_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    daily: {},
    practice: { played: 0, correct: 0 },
    book: {},
    stamps: {},
    tutorialSeen: false,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;
export type Migration = (s: Raw) => Raw;

/**
 * MIGRATIONS[v] upgrades a version-v object to version v+1.
 * v1 → v2 (district game): settings.miles became settings.units.
 * v2 → v3 (clue trainer): the district game's progress cannot carry over; settings and the
 * colour palette are kept, and the new tutorial is shown once.
 * v3 → v4 (typed answers): an answer's pick becomes its one guess, a right answer after a
 * hint counts as a right second guess (same points), and the pending hint is dropped.
 * Stamps start empty and are awarded from the clue book on the next load.
 * v4 → v5 (mystery country): finished five-stop days are kept for the streak only, unfinished
 * ones are dropped, and stamps start again (a stamp now means the country was found).
 */
export const MIGRATIONS: Record<number, Migration> = {
  1: (s) => {
    const { miles, ...settings } = s.settings ?? {};
    return { ...s, version: 2, settings: { ...settings, units: miles ? 'mi' : 'km' } };
  },
  2: (s) => {
    const { theme, sound, palette } = s.settings ?? {};
    const settings = { ...DEFAULT_SETTINGS, ...(theme && { theme }), ...(sound !== undefined && { sound }), ...(palette && { palette }) };
    return { ...emptyState(), settings };
  },
  3: (s) => {
    const daily: Record<string, Raw> = {};
    for (const [k, d] of Object.entries<Raw>(s.daily ?? {})) {
      const answers = (d.answers ?? []).map((a: Raw) => ({
        clue: a.clue,
        guesses: a.correct && a.hint ? ['', a.pick] : [a.pick],
        correct: !!a.correct,
        points: a.points,
      }));
      daily[k] = { n: d.n, answers, first: null, done: !!d.done };
    }
    return { ...s, version: 4, daily, stamps: {} };
  },
  4: (s) => {
    const daily: Record<string, Raw> = {};
    for (const [k, d] of Object.entries<Raw>(s.daily ?? {})) {
      if (d?.done) daily[k] = { n: d.n, country: '', guesses: [], done: true, found: false, legacy: true };
    }
    return { ...s, version: 5, daily, stamps: {} };
  },
};

export function migrate(raw: Raw, migrations: Record<number, Migration> = MIGRATIONS, target = CURRENT_VERSION): State {
  let s = raw;
  let v = Number(s?.version ?? 0);
  if (!s || typeof s !== 'object' || v < 1) return emptyState();
  while (v < target) {
    const step = migrations[v];
    if (!step) throw new Error(`no migration from version ${v}`);
    s = step(s);
    v = Number(s.version);
  }
  const base = emptyState();
  return {
    ...base,
    ...s,
    settings: { ...base.settings, ...s.settings },
    practice: { ...base.practice, ...s.practice },
  };
}

export interface Store {
  state: State;
  save(): void;
  readOnly: boolean;
}

/** Load state; a newer-than-known version (an old tab after an update) is used read-only. */
export function openStore(storage: Storage = window.localStorage): Store {
  let state = emptyState();
  let readOnly = false;
  try {
    const text = storage.getItem(STORAGE_KEY);
    if (text) {
      const raw = JSON.parse(text);
      if (Number(raw?.version) > CURRENT_VERSION) {
        readOnly = true;
        state = { ...emptyState(), ...raw };
      } else {
        state = migrate(raw);
      }
    }
  } catch (err) {
    // Corrupt JSON: keep a copy for debugging and start fresh rather than crash the game.
    console.warn('unmapped: could not read saved state, starting fresh', err);
    try {
      const text = storage.getItem(STORAGE_KEY);
      if (text) storage.setItem(`${STORAGE_KEY}:corrupt`, text);
    } catch (copyErr) {
      console.warn('unmapped: could not back up corrupt state', copyErr);
    }
  }
  const store: Store = {
    state,
    readOnly,
    save() {
      if (store.readOnly) return;
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(store.state));
      } catch (err) {
        console.warn('unmapped: could not save state (storage full or blocked)', err);
      }
    },
  };
  return store;
}

/** Record an answer in the clue book (spaced repetition: a wrong answer makes the clue due). */
export function recordInBook(state: State, a: Answer, when: string): void {
  const e = state.book[a.clue] ?? { seen: 0, correct: 0, last: when, due: false };
  e.seen++;
  if (a.correct) e.correct++;
  e.last = when;
  e.due = !a.correct;
  state.book[a.clue] = e;
}
