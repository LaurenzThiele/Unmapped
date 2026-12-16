import { describe, expect, it } from 'vitest';
import cases from '../../../pipeline/tests/data/scoring_cases.json';
import { GAME } from '../../src/game/config';
import {
  distanceFraction,
  haversineKm,
  initialBearingDeg,
  roundScore,
  totalScore,
} from '../../src/game/scoring';

describe('scoring', () => {
  it('computes great-circle distances', () => {
    expect(haversineKm(48.8566, 2.3522, 51.5074, -0.1278)).toBeCloseTo(343.5, -1);
    expect(haversineKm(0, 179.5, 0, -179.5)).toBeCloseTo(111.2, 0);
  });
  it('computes bearings', () => {
    expect(initialBearingDeg(0, 0, 0, 10)).toBeCloseTo(90);
  });
  it('gives full points near the district', () => {
    expect(distanceFraction(0, GAME)).toBe(1);
  });
  it('sums to 1000 at most', () => {
    expect(totalScore([100, 100, 100, 100, 100], GAME)).toBe(1000);
  });
  it('matches the shared reference cases from the Python pipeline', () => {
    for (const c of cases as { distance_km: number; clues: number; score: number }[]) {
      expect(roundScore(c.distance_km, c.clues, GAME)).toBe(c.score);
    }
  });
});
