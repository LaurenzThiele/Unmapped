/**
 * Scoring rules. Mirrors pipeline/src/unmapped/scoring.py; both are checked
 * against pipeline/tests/data/scoring_cases.json.
 */
import type { GameConfig } from './config';

export const EARTH_RADIUS_KM = 6371.0088;
const toRad = (d: number): number => (d * Math.PI) / 180;
const toDeg = (r: number): number => (r * 180) / Math.PI;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = toRad(lat1);
  const p2 = toRad(lat2);
  const dp = p2 - p1;
  const dl = toRad(lon2 - lon1);
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function initialBearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = toRad(lat1);
  const p2 = toRad(lat2);
  const dl = toRad(lon2 - lon1);
  const x = Math.sin(dl) * Math.cos(p2);
  const y = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (toDeg(Math.atan2(x, y)) + 360) % 360;
}

export function distanceFraction(distanceKm: number, cfg: GameConfig): number {
  const d = Math.max(0, distanceKm - cfg.distance.full_km);
  return 2 ** -((d / cfg.distance.half_km) ** cfg.distance.power);
}

export function roundCap(cluesRevealed: number, cfg: GameConfig): number {
  if (cluesRevealed < 1 || cluesRevealed > cfg.clue_caps.length) {
    throw new RangeError(`cluesRevealed must be in 1..${cfg.clue_caps.length}`);
  }
  return cfg.clue_caps[cluesRevealed - 1];
}

/** Python's round() is banker's rounding; match it so both sides agree exactly. */
export function roundHalfEven(x: number): number {
  const f = Math.floor(x);
  const diff = x - f;
  if (Math.abs(diff - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
  return Math.round(x);
}

export function roundScore(distanceKm: number, cluesRevealed: number, cfg: GameConfig): number {
  return roundHalfEven(roundCap(cluesRevealed, cfg) * distanceFraction(distanceKm, cfg));
}

export function totalScore(baseScores: number[], cfg: GameConfig): number {
  if (baseScores.length !== cfg.rounds) throw new RangeError('one score per round expected');
  return baseScores.reduce((sum, s, i) => sum + s * cfg.round_multipliers[i], 0);
}
