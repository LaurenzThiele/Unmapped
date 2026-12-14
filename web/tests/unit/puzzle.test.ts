import { describe, expect, it } from 'vitest';
import fixture from '../../../pipeline/tests/data/encoded_fixture.json';
import { decodePayload, encodePayload, pickPractice, type Round } from '../../src/game/puzzle';

describe('puzzle encoding', () => {
  it('decodes what the Python pipeline encodes', async () => {
    expect(await decodePayload(fixture.blob, fixture.label)).toEqual(fixture.payload);
  });
  it('round-trips and matches the Python bytes', async () => {
    expect(await encodePayload(fixture.payload, fixture.label)).toBe(fixture.blob);
  });
  it('does not expose names in the blob', () => {
    expect(fixture.blob).not.toContain('Switzerland');
  });
});

function fakeRound(id: number, tier: number): Round {
  return { tier, par: 3, clues: [`${String(id).padStart(20, '0')}.svg`], answer: { rings: [], bbox: [0, 0, 0, 0], centre: [0, 0] }, card: {} as Round['card'] };
}

describe('practice picks', () => {
  const pool = Array.from({ length: 40 }, (_, i) => fakeRound(i, (i % 5) + 1));
  it('returns five distinct rounds sorted by tier', () => {
    let seed = 1;
    const rand = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const picks = pickPractice(pool, rand);
    expect(picks).toHaveLength(5);
    expect(new Set(picks).size).toBe(5);
    const tiers = picks.map((p) => p.tier);
    expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
  });
  it('avoids recently seen rounds when possible', () => {
    const seen = new Set(pool.slice(0, 30).map((r) => r.clues[0]));
    const picks = pickPractice(pool, Math.random, seen);
    for (const p of picks) expect(seen.has(p.clues[0])).toBe(false);
  });
});
