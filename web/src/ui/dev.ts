/**
 * Development tools: skip to the next daily trip without waiting for midnight.
 * Shown in `npm run dev`, or on any build after opening it once with `?dev` in the address
 * (`?dev=off` hides them again). The skipped days live in their own localStorage key, apart
 * from the game's saved state.
 */
import { h } from '../lib/dom';
import type { Ctx } from './context';

const KEY = 'unmapped:dev';

function read(): { offset: number } | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { offset: Number(JSON.parse(raw).offset) || 0 } : null;
  } catch {
    return null;
  }
}

function write(offset: number): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ offset }));
  } catch (err) {
    console.warn('unmapped: could not save dev settings', err);
  }
}

/** Turn dev tools on or off from the address (?dev / ?dev=off). */
export function initDev(): void {
  const q = new URLSearchParams(location.search).get('dev');
  if (q === null) return;
  if (q === 'off' || q === '0') localStorage.removeItem(KEY);
  else if (!read()) write(0);
}

export const devEnabled = (): boolean => import.meta.env.DEV || read() !== null;

/** Days skipped ahead of the real calendar. */
export const dayOffset = (): number => (devEnabled() ? (read()?.offset ?? 0) : 0);

export function devBar(ctx: Ctx): HTMLElement | null {
  if (!devEnabled()) return null;
  const offset = dayOffset();
  const skip = h('button', { class: 'btn btn-ghost dev-btn', type: 'button' }, 'Skip to next trip');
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
