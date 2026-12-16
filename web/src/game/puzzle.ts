/**
 * Puzzle files (written by `unmapped export`). The payload is XOR-obfuscated with
 * sha256("unmapped:" + label) and base64-encoded: a guard against accidental spoilers,
 * not a security boundary (see docs/GAME_DESIGN.md).
 */
import type { LonLat, Polygon } from './geo';

export interface Card {
  name: string;
  region: string | null;
  country: string;
  level: string;
  population: number;
  area_km2: number;
  koppen: string;
  climate: string;
  warmest: { month: number; tas: number };
  coldest: { month: number; tas: number };
  precip_mm: number;
  elevation: [number, number];
  landcover: [string, number][];
  main_place: string | null;
  why: string;
  links: { wikipedia: string; osm: string; main_place?: string };
}

export interface Round {
  tier: number;
  par: number;
  clues: string[];
  answer: { rings: Polygon[]; bbox: [number, number, number, number]; centre: LonLat };
  card: Card;
}

export interface Puzzle {
  /** Daily puzzle number, or null for practice games. */
  n: number | null;
  rounds: Round[];
}

export interface PuzzleIndex {
  v: number;
  launch: string;
  days: number;
  practice_chunks: number;
  clues: string[];
}

const BASE = import.meta.env.BASE_URL;

export async function sha256(text: string): Promise<Uint8Array> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return new Uint8Array(buf);
}

export async function decodePayload<T>(blob: string, label: string): Promise<T> {
  const key = await sha256(`unmapped:${label}`);
  const bin = atob(blob);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) ^ key[i % key.length];
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

export async function encodePayload(payload: unknown, label: string): Promise<string> {
  const key = await sha256(`unmapped:${label}`);
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let bin = '';
  bytes.forEach((b, i) => {
    bin += String.fromCharCode(b ^ key[i % key.length]);
  });
  return btoa(bin);
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

let indexPromise: Promise<PuzzleIndex> | null = null;
export function loadIndex(): Promise<PuzzleIndex> {
  indexPromise ??= getJson<PuzzleIndex>('puzzles/index.json');
  return indexPromise;
}

export async function loadDay(n: number): Promise<Puzzle> {
  const file = await getJson<{ n: number; v: number; p: string }>(`puzzles/d/${n}.json`);
  const { rounds } = await decodePayload<{ rounds: Round[] }>(file.p, `d${n}`);
  return { n, rounds };
}

export async function loadPracticeChunk(k: number): Promise<Round[]> {
  const file = await getJson<{ k: number; v: number; p: string }>(`puzzles/p/${k}.json`);
  const { rounds } = await decodePayload<{ rounds: Round[] }>(file.p, `p${k}`);
  return rounds;
}

/**
 * A practice game: five districts from one practice chunk, chosen to follow the daily
 * difficulty ramp (round r prefers tiers in ``ROUND_TIERS[r]``), excluding recently seen ones.
 */
export const ROUND_TIERS = [[1, 2], [1, 2, 3], [2, 3], [3, 4], [4, 5]];
export function pickPractice(pool: Round[], rand: () => number, seen: Set<string> = new Set()): Round[] {
  const key = (r: Round): string => r.clues[0];
  const fresh = pool.filter((r) => !seen.has(key(r)));
  const source = fresh.length >= 5 ? fresh : pool;
  const used = new Set<Round>();
  const picks: Round[] = [];
  for (const tiers of ROUND_TIERS) {
    let cands = source.filter((r) => !used.has(r) && tiers.includes(r.tier));
    if (!cands.length) cands = source.filter((r) => !used.has(r));
    const r = cands[Math.floor(rand() * cands.length)];
    used.add(r);
    picks.push(r);
  }
  return picks.sort((a, b) => a.tier - b.tier);
}

export function clueUrl(file: string): string {
  return `${BASE}clues/${file}`;
}

/** Stable id of a round (its first clue's hash name), used for history and the discovered map. */
export const roundId = (r: Round): string => r.clues[0].slice(0, 20);
