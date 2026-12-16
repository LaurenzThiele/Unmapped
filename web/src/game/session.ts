/** Round state machine, independent of the DOM so it can be unit-tested. */
import { GAME, type GameConfig } from './config';
import { scoreGuess, type GuessResult, type LonLat } from './geo';
import { roundId, type Puzzle } from './puzzle';
import { roundCap, roundScore } from './scoring';
import type { GameRecord, Mode, RoundRecord } from '../state/storage';

export function newGame(mode: Mode, n: number | null, now: Date = new Date()): GameRecord {
  return { mode, n, rounds: [], revealed: 1, done: false, total: 0, startedAt: now.toISOString() };
}

export const roundIndex = (g: GameRecord): number => g.rounds.length;

export function canReveal(g: GameRecord, cfg: GameConfig = GAME): boolean {
  return !g.done && g.revealed < cfg.clue_order.length;
}

/** Points lost by revealing the next clue (for the button label). */
export function nextClueCost(g: GameRecord, cfg: GameConfig = GAME): number {
  if (!canReveal(g, cfg)) return 0;
  return roundCap(g.revealed, cfg) - roundCap(g.revealed + 1, cfg);
}

export function reveal(g: GameRecord, cfg: GameConfig = GAME): GameRecord {
  if (!canReveal(g, cfg)) return g;
  return { ...g, revealed: g.revealed + 1 };
}

export interface Outcome {
  record: RoundRecord;
  result: GuessResult;
  cap: number;
}

export function guess(g: GameRecord, puzzle: Puzzle, at: LonLat, cfg: GameConfig = GAME): { game: GameRecord; outcome: Outcome } {
  if (g.done) throw new Error('game already finished');
  const i = roundIndex(g);
  const round = puzzle.rounds[i];
  const result = scoreGuess(round.answer.rings, at, round.answer.centre);
  const base = roundScore(result.km, g.revealed, cfg);
  const record: RoundRecord = {
    id: roundId(round),
    clues: g.revealed,
    guess: [Math.round(at[0] * 1e4) / 1e4, Math.round(at[1] * 1e4) / 1e4],
    km: Math.round(result.km * 10) / 10,
    base,
    points: base * cfg.round_multipliers[i],
    centre: round.answer.centre,
    name: round.card.name,
    country: round.card.country,
  };
  const rounds = [...g.rounds, record];
  const done = rounds.length >= cfg.rounds;
  const game: GameRecord = {
    ...g,
    rounds,
    revealed: 1,
    done,
    total: rounds.reduce((s, r) => s + r.points, 0),
  };
  return { game, outcome: { record, result, cap: roundCap(record.clues, cfg) } };
}
