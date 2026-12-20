/** The day's mystery as a road trip: one stop per clue, a camper van at the current one, the flag of each wrong guess. */
import { GAME } from '../game/config';
import { placeName } from '../game/countries';
import { SKIP } from '../game/daily';
import { h } from '../lib/dom';
import { flagImg } from './flag';

const VAN = `<svg viewBox="0 0 48 30" aria-hidden="true" focusable="false">
<path d="M4 23V11c0-4 3-7 7-7h20c3 0 5 1 7 4l5 7c1 1 1 2 1 3v5z" fill="var(--van-body)"/>
<path d="M4 11c0-4 3-7 7-7h20c3 0 5 1 7 4l2 3H4z" fill="var(--van-top)"/>
<path d="M4 11h36v1.6H4z" fill="var(--ink)"/>
<rect x="8" y="6" width="8" height="4.4" rx="1.2" fill="var(--ink)"/><rect x="18" y="6" width="8" height="4.4" rx="1.2" fill="var(--ink)"/>
<path d="M28 6h3.5c1.6 0 2.8.8 3.7 2.1l1.6 2.3H28z" fill="var(--ink)"/>
<rect x="12" y="2" width="16" height="2" rx="1" fill="var(--ink)"/>
<path d="M2 21h3v3H2zM42 19h3v4h-3z" fill="var(--ink)"/>
<circle cx="13" cy="24" r="4.6" fill="var(--ink)"/><circle cx="13" cy="24" r="1.8" fill="var(--van-top)"/>
<circle cx="35" cy="24" r="4.6" fill="var(--ink)"/><circle cx="35" cy="24" r="1.8" fill="var(--van-top)"/></svg>`;

/**
 * ``guesses`` are the countries guessed so far; ``answer`` is the mystery; the van stands at
 * the clue being shown. ``onPick`` makes the stops with a clue clickable (to look at it again).
 */
export function road(o: {
  guesses: readonly string[];
  answer: string;
  done: boolean;
  /** clues available (the guesses after them get no new clue) */
  clues: number;
  current?: number;
  onPick?: (i: number) => void;
}): HTMLElement {
  const now = o.current ?? (o.done ? -1 : o.guesses.length);
  const stops = Array.from({ length: GAME.guesses }, (_, i) => {
    const g = o.guesses[i];
    const hit = g === o.answer;
    const label = g === SKIP ? `Clue ${i + 1}: skipped` : g ? `Clue ${i + 1}: you said ${placeName(g)}${hit ? ', right' : ''}` : `Clue ${i + 1}${i === now ? ', you are here' : ''}`;
    const cls = g ? `stop done ${hit ? 's-good' : 's-bad'}` : `stop${i === now ? ' now' : ''}`;
    const inner = g === SKIP ? h('span', {}, '–') : g ? flagImg(g, 'stop-flag') : h('span', {}, i < o.clues ? String(i + 1) : '?');
    const open = o.onPick && i < o.clues && (g || i === now || o.done) ? o.onPick : null;
    const body = open ? h('button', { class: 'stop-btn', type: 'button', 'aria-label': `Show clue ${i + 1}` }, inner) : inner;
    if (open) body.addEventListener('click', () => open(i));
    const stop = h('li', { class: cls, 'aria-label': label }, body);
    if (i === now) stop.append(h('span', { class: 'van', html: VAN }));
    return stop;
  });
  return h('ol', { class: 'road', 'aria-label': 'Today’s mystery' }, ...stops);
}
