/**
 * Everything the game remembers lives in one localStorage key, with an explicit schema
 * version and forward migrations. No cookies, no server, no tracking.
 */
import type { LonLat } from '../game/geo';
import type { Palette } from '../game/share';

export const STORAGE_KEY = 'unmapped';
export const CURRENT_VERSION = 2;

export interface Settings {
  sound: boolean;
  theme: 'auto' | 'light' | 'dark';
  palette: Palette;
  units: 'km' | 'mi';
}

export interface RoundRecord {
  id: string;
  clues: number;
  guess: LonLat;
  km: number;
  base: number;
  points: number;
  centre: LonLat;
  name: string;
  country: string;
}

export type Mode = 'daily' | 'archive' | 'practice';

export interface GameRecord {
  mode: Mode;
  n: number | null;
  rounds: RoundRecord[];
  /** clues revealed in the round in progress */
  revealed: number;
  done: boolean;
  total: number;
  startedAt: string;
}

export interface Discovery {
  centre: LonLat;
  name: string;
  country: string;
  base: number;
  when: string;
}

export interface State {
  version: number;
  settings: Settings;
  daily: Record<string, GameRecord>;
  archive: Record<string, GameRecord>;
  practice: { played: number; best: number; seen: string[]; current: GameRecord | null };
  discovered: Record<string, Discovery>;
  tutorialSeen: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: false,
  theme: 'auto',
  palette: 'standard',
  units: 'km',
};

export function emptyState(): State {
  return {
    version: CURRENT_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    daily: {},
    archive: {},
    practice: { played: 0, best: 0, seen: [], current: null },
    discovered: {},
    tutorialSeen: false,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;
export type Migration = (s: Raw) => Raw;

/**
 * MIGRATIONS[v] upgrades a version-v object to version v+1.
 * v1 (first beta) stored settings.miles: boolean and no discovered map; v2 replaced it with
 * settings.units and rebuilds the discovered map from finished games.
 */
export const MIGRATIONS: Record<number, Migration> = {
  1: (s) => {
    const { miles, ...settings } = s.settings ?? {};
    const discovered: Record<string, Discovery> = {};
    for (const g of [...Object.values(s.daily ?? {}), ...Object.values(s.archive ?? {})] as GameRecord[]) {
      for (const r of g.rounds ?? []) {
        discovered[r.id] = { centre: r.centre, name: r.name, country: r.country, base: r.base, when: g.startedAt };
      }
    }
    return { ...s, version: 2, settings: { ...settings, units: miles ? 'mi' : 'km' }, discovered };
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
