/**
 * Development tools: skip to the next daily mystery without waiting for midnight.
 * Shown on every build while GAME.dev_tools is on (turn it off for launch), and in `npm run dev`.
 * `?dev=off` in the address hides them in that browser, `?dev` shows them again. The skipped
 * days live in their own localStorage key, apart from the game's saved state.
 */
import { GAME } from '../game/config';
import { h } from '../lib/dom';
import type { Ctx } from './context';

const KEY = 'unmapped:dev';

interface DevState {
  offset: number;
  /** hidden with ?dev=off */
  off?: boolean;
}

function read(): DevState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return { offset: Number(v.offset) || 0, off: v.off === true };
  } catch {
    return null;
  }
}

function write(offset: number, off = false): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(off ? { offset, off } : { offset }));
  } catch (err) {
    console.warn('unmapped: could not save dev settings', err);
  }
}

/** Turn dev tools on or off from the address (?dev / ?dev=off). */
export function initDev(): void {
  const q = new URLSearchParams(location.search).get('dev');
  if (q === null) return;
  if (q === 'off' || q === '0') write(0, true);
  else write(read()?.offset ?? 0);
}

export function devEnabled(): boolean {
  const s = read();
  if (s?.off) return false;
  return import.meta.env.DEV || GAME.dev_tools || s !== null;
}

/** Days skipped ahead of the real calendar. */
export const dayOffset = (): number => (devEnabled() ? (read()?.offset ?? 0) : 0);

export function devBar(ctx: Ctx): HTMLElement | null {
  if (!devEnabled()) return null;
  const offset = dayOffset();
  const skip = h('button', { class: 'btn btn-ghost dev-btn', type: 'button' }, 'Skip to next mystery');
  skip.addEventListener('click', () => {
    write(offset + 1);
    ctx.navigate('#/');
  });
  const back = offset
    ? h('button', { class: 'btn btn-ghost dev-btn', type: 'button' }, 'Back to today')
    : null;
  back?.addEventListener('click', () => {
    write(0);
    ctx.navigate('#/');
  });
  return h(
    'div',
    { class: 'dev-bar', role: 'group', 'aria-label': 'Developer tools' },
    h('span', { class: 'dev-label' }, offset ? `Dev: ${offset} day${offset > 1 ? 's' : ''} ahead` : 'Dev'),
    skip,
    back,
  );
}
