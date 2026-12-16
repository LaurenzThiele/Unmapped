/**
 * Puzzle numbering. Puzzle 1 unlocks at local midnight on the launch date; every later
 * local calendar day adds one. Using the player's local calendar (not UTC) means everyone
 * gets the new puzzle at their own midnight, like a newspaper puzzle.
 */
import { GAME } from './config';

const MS_PER_DAY = 86_400_000;

/** Days between two calendar dates, ignoring time of day and DST shifts. */
export function calendarDaysBetween(a: Date, b: Date): number {
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ub - ua) / MS_PER_DAY);
}

export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Puzzle number for a local date (< 1 before launch). */
export function puzzleNumber(now: Date, launch: string = GAME.launch_date): number {
  return calendarDaysBetween(parseLocalDate(launch), now) + 1;
}

/** Local calendar date on which puzzle ``n`` is the daily puzzle. */
export function puzzleDate(n: number, launch: string = GAME.launch_date): Date {
  const d = parseLocalDate(launch);
  d.setDate(d.getDate() + n - 1);
  return d;
}

export function msUntilLocalMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
