import { describe, expect, it } from 'vitest';
import { compass, greatCircle, nearestOnSegment, polygonContains, scoreGuess, type Polygon } from '../../src/game/geo';
import { haversineKm } from '../../src/game/scoring';

const square: Polygon = [[10, 40, 12, 40, 12, 42, 10, 42]];
const withHole: Polygon = [
  [0, 0, 4, 0, 4, 4, 0, 4],
  [1, 1, 3, 1, 3, 3, 1, 3],
];

describe('point in polygon', () => {
  it('detects inside and outside', () => {
    expect(polygonContains([square], [11, 41])).toBe(true);
    expect(polygonContains([square], [13, 41])).toBe(false);
  });
  it('respects holes', () => {
    expect(polygonContains([withHole], [0.5, 0.5])).toBe(true);
    expect(polygonContains([withHole], [2, 2])).toBe(false);
  });
  it('handles districts stored with unwrapped longitudes across 180°', () => {
    const fiji: Polygon = [[179, -18, 181, -18, 181, -16, 179, -16]];
    expect(polygonContains([fiji], [-179.5, -17])).toBe(true);
    expect(polygonContains([fiji], [179.5, -17])).toBe(true);
    expect(polygonContains([fiji], [-178, -17])).toBe(false);
  });
});

describe('distance to boundary', () => {
  it('is zero inside', () => {
    const r = scoreGuess([square], [11, 41], [11, 41]);
    expect(r.km).toBe(0);
    expect(r.inside).toBe(true);
  });
  it('measures to the nearest edge, not the centre', () => {
    // 1° of longitude east of the edge at 41°N is about 84 km
    const r = scoreGuess([square], [13, 41], [11, 41]);
    expect(r.km).toBeGreaterThan(80);
    expect(r.km).toBeLessThan(88);
    expect(compass(r.bearing).label).toBe('W');
  });
  it('measures to a vertex when that is nearest', () => {
    const r = scoreGuess([square], [13, 43], [11, 41]);
    expect(r.km).toBeCloseTo(haversineKm(43, 13, 42, 12), 3);
  });
  it('works across the antimeridian', () => {
    const fiji: Polygon = [[179, -18, 181, -18, 181, -16, 179, -16]];
    const r = scoreGuess([fiji], [-178, -17], [180, -17]);
    expect(r.km).toBeGreaterThan(100);
    expect(r.km).toBeLessThan(110);
  });
  it('agrees with haversine for a point on a meridian segment', () => {
    const { km } = nearestOnSegment([1, 0], [0, -10], [0, 10]);
    expect(km).toBeCloseTo(haversineKm(0, 1, 0, 0), 3);
  });
});

describe('helpers', () => {
  it('compass points', () => {
    expect(compass(0).label).toBe('N');
    expect(compass(44).label).toBe('NE');
    expect(compass(359).label).toBe('N');
    expect(compass(225).label).toBe('SW');
  });
  it('great circle is continuous across 180°', () => {
    const pts = greatCircle([170, 0], [-170, 0], 10);
    for (let i = 1; i < pts.length; i++) expect(Math.abs(pts[i][0] - pts[i - 1][0])).toBeLessThan(5);
    expect(pts[pts.length - 1][0]).toBeCloseTo(190, 6);
  });
});
