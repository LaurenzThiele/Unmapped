/**
 * Spherical geometry for scoring a guess against a district polygon.
 *
 * Rings are flat [lon, lat, lon, lat, ...] arrays (no closing vertex). Districts that cross
 * the antimeridian are stored with unwrapped longitudes (> 180), so a guess is tested at
 * both its longitude and longitude + 360.
 */
import { EARTH_RADIUS_KM, haversineKm, initialBearingDeg } from './scoring';

export type Ring = number[];
export type Polygon = Ring[]; // exterior first, then holes
export type LonLat = [number, number];
type Vec = [number, number, number];

const toRad = (d: number): number => (d * Math.PI) / 180;
const toDeg = (r: number): number => (r * 180) / Math.PI;

function vec(lon: number, lat: number): Vec {
  const la = toRad(lat);
  const lo = toRad(lon);
  return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
}
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
function norm(a: Vec): Vec {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l === 0 ? a : [a[0] / l, a[1] / l, a[2] / l];
}
const angle = (a: Vec, b: Vec): number => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
function toLonLat(v: Vec): LonLat {
  return [toDeg(Math.atan2(v[1], v[0])), toDeg(Math.asin(Math.max(-1, Math.min(1, v[2]))))];
}

/** Nearest point on the great-circle segment a-b to p, and its distance in km. */
export function nearestOnSegment(p: LonLat, a: LonLat, b: LonLat): { km: number; at: LonLat } {
  const P = vec(...p);
  const A = vec(...a);
  const B = vec(...b);
  const n = norm(cross(A, B));
  if (Math.hypot(...cross(A, B)) > 1e-12) {
    const C = norm([P[0] - dot(P, n) * n[0], P[1] - dot(P, n) * n[1], P[2] - dot(P, n) * n[2]]);
    if (dot(cross(A, C), n) >= 0 && dot(cross(C, B), n) >= 0) {
      return { km: angle(P, C) * EARTH_RADIUS_KM, at: toLonLat(C) };
    }
  }
  const da = angle(P, A);
  const db = angle(P, B);
  return da <= db ? { km: da * EARTH_RADIUS_KM, at: a } : { km: db * EARTH_RADIUS_KM, at: b };
}

function ringContains(ring: Ring, lon: number, lat: number): boolean {
  let inside = false;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[2 * i];
    const yi = ring[2 * i + 1];
    const xj = ring[2 * j];
    const yj = ring[2 * j + 1];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function polygonContains(polys: Polygon[], p: LonLat): boolean {
  for (const lon of [p[0], p[0] + 360]) {
    for (const poly of polys) {
      if (!ringContains(poly[0], lon, p[1])) continue;
      if (poly.slice(1).some((hole) => ringContains(hole, lon, p[1]))) continue;
      return true;
    }
  }
  return false;
}

export interface GuessResult {
  /** Great-circle km from the guess to the nearest boundary point (0 if inside). */
  km: number;
  /** Nearest point of the district (the guess itself if inside). */
  nearest: LonLat;
  /** Compass bearing from the guess towards the district, degrees clockwise from north. */
  bearing: number;
  inside: boolean;
}

export function scoreGuess(polys: Polygon[], guess: LonLat, centre: LonLat): GuessResult {
  if (polygonContains(polys, guess)) {
    return { km: 0, nearest: guess, bearing: 0, inside: true };
  }
  let best = { km: Infinity, at: guess as LonLat };
  for (const poly of polys) {
    for (const ring of poly) {
      const n = ring.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const r = nearestOnSegment(
          guess,
          [ring[2 * i], ring[2 * i + 1]],
          [ring[2 * j], ring[2 * j + 1]],
        );
        if (r.km < best.km) best = r;
      }
    }
  }
  const bearing = initialBearingDeg(guess[1], guess[0], centre[1], centre[0]);
  return { km: best.km, nearest: wrapLonLat(best.at), bearing, inside: false };
}

export function wrapLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}
export const wrapLonLat = (p: LonLat): LonLat => [wrapLon(p[0]), p[1]];

const ARROWS = ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'];
const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export function compass(bearing: number): { arrow: string; label: string } {
  const i = Math.round((((bearing % 360) + 360) % 360) / 45) % 8;
  return { arrow: ARROWS[i], label: POINTS[i] };
}

/** Points along the great circle from a to b, for drawing the miss line. */
export function greatCircle(a: LonLat, b: LonLat, steps = 64): LonLat[] {
  const A = vec(...a);
  const B = vec(...b);
  const w = angle(A, B);
  if (w < 1e-9) return [a, b];
  const out: LonLat[] = [];
  let prevLon = a[0];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s1 = Math.sin((1 - t) * w) / Math.sin(w);
    const s2 = Math.sin(t * w) / Math.sin(w);
    const pt = toLonLat([s1 * A[0] + s2 * B[0], s1 * A[1] + s2 * B[1], s1 * A[2] + s2 * B[2]]);
    let lon = pt[0];
    const lat = pt[1];
    // keep the line continuous across the antimeridian for the map renderer
    while (lon - prevLon > 180) lon -= 360;
    while (lon - prevLon < -180) lon += 360;
    prevLon = lon;
    out.push([lon, lat]);
  }
  return out;
}

export { haversineKm };
