import { describe, expect, it } from 'vitest';
import { GAME } from '../../src/game/config';
import { CONTENT } from '../../src/game/content';
import { bearing, candidates, distanceKm, formatKm, GEO, judge, mysteryOf, octant, revealRank, revealOrder } from '../../src/game/daily';

describe('daily mystery schedule', () => {
  it('never opens a day with a narrowing clue', () => {
    const narrowed = [...new Set(CONTENT.clues.filter((c) => c.narrow).map((c) => c.country))];
    expect(narrowed.length).toBeGreaterThan(0);
    for (const cc of narrowed) for (let n = 1; n <= 30; n++) expect(revealOrder(cc, n)[0].narrow).toBeFalsy();
  });

  it('never opens Costa Rica with the plate that says COSTA RICA', () => {
    for (let n = 1; n <= 400; n++) if (mysteryOf(n) === 'CR') {
      const order = revealOrder('CR', n);
      expect(order[0].id).not.toBe('plate-cr');
      if (order.some((c) => c.id === 'plate-cr')) expect(order[order.length - 1].id).toBe('plate-cr');
    }
  });

  it('opens Iceland with its bollards and ends with the giveaways', () => {
    const types = revealOrder('IS', 1).map((c) => c.type);
    expect(types[0]).toBe('bollard');
    expect(types.slice(-2)).toEqual(['phone', 'domain']);
  });
  it('needs a clue for every guess', () => {
    expect(GAME.min_clues).toBeGreaterThanOrEqual(GAME.guesses);
  });
  const pool = candidates();
  it('only picks countries with enough clues and a known position', () => {
    expect(pool.length).toBeGreaterThan(50);
    for (const cc of pool) {
      expect(new Set(CONTENT.clues.filter((c) => c.country === cc).map((c) => c.type)).size).toBeGreaterThanOrEqual(GAME.min_clues);
      expect(GEO[cc]).toBeDefined();
    }
  });
  it('is deterministic and uses every country once before any repeats', () => {
    expect(mysteryOf(12)).toBe(mysteryOf(12));
    const first = Array.from({ length: pool.length }, (_, i) => mysteryOf(i + 1));
    expect(new Set(first).size).toBe(pool.length);
  });
  it('never repeats a country within 30 days, across cycle seams too', () => {
    const last = new Map<string, number>();
    for (let n = 1; n <= pool.length * 5; n++) {
      const cc = mysteryOf(n);
      const prev = last.get(cc);
      if (prev !== undefined) expect(n - prev, `${cc} on days ${prev} and ${n}`).toBeGreaterThan(30);
      last.set(cc, n);
    }
  });
});

describe('reveal order', () => {
  it('shows one clue per type, opening with what gives least away', () => {
    for (let n = 1; n <= 200; n++) {
      const cc = mysteryOf(n);
      const order = revealOrder(cc, n);
      expect(order.length).toBe(GAME.guesses);
      expect(order.every((c) => c.country === cc)).toBe(true);
      expect(new Set(order.map((c) => c.type)).size, `${cc} day ${n}`).toBe(order.length);
      const plain = order.filter((c) => !c.narrow);
      expect(order[0].narrow).toBeFalsy();
      expect(order[0].names, `${cc} day ${n} opens with its own name`).toBeFalsy();
      const unnamed = plain.filter((c) => !c.names);
      if (unnamed.length) expect(revealRank(order[0])).toBe(Math.min(...unnamed.map(revealRank)));
      // after the opener, a phone code, web ending or price never comes before a roadside meta,
      // and a clue that prints the name comes last
      const rest = order.slice(1).map(revealRank);
      expect(rest).toEqual([...rest].sort((a, b) => a - b));
    }
  });

  it('shows something new when a country comes round again', () => {
    const pool = candidates();
    const last = new Map<string, string>();
    let varied = 0, checked = 0;
    for (let n = 1; n <= pool.length * 3; n++) {
      const cc = mysteryOf(n);
      const ids = revealOrder(cc, n).map((c) => c.id).sort().join();
      const own = CONTENT.clues.filter((c) => c.country === cc);
      const spare = own.length > GAME.guesses;
      if (last.has(cc) && spare) {
        checked++;
        if (last.get(cc) !== ids) varied++;
      }
      last.set(cc, ids);
    }
    expect(checked).toBeGreaterThan(0);
    // alternates take turns, so a country with spare clues never shows the same set twice running
    expect(varied).toBe(checked);
  });
});

describe('distance and direction', () => {
  it('measures great-circle distances', () => {
    expect(distanceKm({ lat: 48.86, lon: 2.35 }, { lat: 52.52, lon: 13.4 })).toBeGreaterThan(850);
    expect(distanceKm({ lat: 48.86, lon: 2.35 }, { lat: 52.52, lon: 13.4 })).toBeLessThan(900);
    // across the 180° line: Fiji to Samoa is about 1,100 km, not most of the way round
    expect(distanceKm({ lat: -18, lon: 178 }, { lat: -13.8, lon: -172 })).toBeLessThan(1300);
  });
  it('points the arrow from the guess towards the answer', () => {
    expect(octant(bearing(GEO.DE, GEO.IT))).toBe(4); // south
    expect(octant(bearing(GEO.PT, GEO.ES))).toBe(2); // east
    expect(octant(bearing(GEO.BR, GEO.CY))).toBe(1); // north-east
  });
  it('judges a hit, and a miss with distance', () => {
    expect(judge('DK', 'DK')).toEqual({ code: 'DK', hit: true, km: 0, deg: 0 });
    const miss = judge('SE', 'DK');
    expect(miss.hit).toBe(false);
    expect(miss.km).toBeGreaterThan(200);
  });
  it('formats distances', () => {
    expect(formatKm(487)).toBe('490 km');
    expect(formatKm(10480)).toBe('10,500 km');
  });
});

