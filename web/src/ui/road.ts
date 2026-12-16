/** The day as a road trip: five stops, a camper van at the current one, flags where you have been. */
import { GAME } from '../game/config';
import { clueById, type Clue } from '../game/content';
import { h } from '../lib/dom';
import type { Answer } from '../state/storage';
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
 * ``answers`` are the stops already played; ``current`` is the stop the van is at (or
 * ``GAME.rounds`` when the trip is over).
 */
export function road(answers: readonly Answer[], clues: readonly Clue[], current: number): HTMLElement {
  const stops = Array.from({ length: GAME.rounds }, (_, i) => {
    const a = answers[i];
    // a played stop shows the clue saved with its answer, even if the content has changed since
    const clue = a ? (clueById(a.clue) ?? clues[i]) : clues[i];
    let stop: HTMLElement;
    if (a && clue) {
      const cls = a.correct ? (a.guesses.length > 1 ? 's-second' : 's-good') : 's-bad';
      const how = a.correct ? (a.guesses.length > 1 ? 'right on the second try' : 'right') : 'missed';
      stop = h('li', { class: `stop done ${cls}`, 'aria-label': `Stop ${i + 1}: ${how}` }, flagImg(clue.country, 'stop-flag'));
    } else {
      stop = h('li', { class: `stop${i === current ? ' now' : ''}`, 'aria-label': `Stop ${i + 1}${i === current ? ', you are here' : ''}` }, h('span', {}, String(i + 1)));
    }
    if (i === current) stop.append(h('span', { class: 'van', html: VAN }));
    return stop;
  });
  return h('ol', { class: 'road', 'aria-label': 'Today’s trip' }, ...stops);
}
