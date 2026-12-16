import { GAME } from '../game/config';
import { formatCountdown, formatDate, msUntilLocalMidnight, puzzleDate } from '../game/dates';
import { clear, h } from '../lib/dom';
import type { RoundRecord } from '../state/storage';
import { CLUES } from './clues';
import type { Ctx } from './context';

/** A row of seven small cells: the clues opened in one round, in their clue colours. */
export function miniStrip(clues: number, label?: string): HTMLElement {
  return h(
    'span',
    { class: 'strip-mini', role: 'img', 'aria-label': label ?? `${clues} of ${CLUES.length} clues opened` },
    ...CLUES.map((_, k) => h('i', { class: k < clues ? `k${k + 1}` : '' })),
  );
}

/** The seven clue cells with their names: the game's legend. */
export function clueKey(): HTMLElement {
  return h(
    'div',
    { class: 'strip', role: 'list' },
    ...CLUES.map((c, k) =>
      h(
        'span',
        { class: `cell on k${k + 1}`, role: 'listitem' },
        h('span', { class: 'cell-name' }, c.title),
        h('span', { class: 'cell-cost num' }, k === 0 ? 'free' : `−${GAME.clue_caps[k - 1] - GAME.clue_caps[k]} pts`),
      ),
    ),
  );
}

function dayGrid(rounds: RoundRecord[]): HTMLElement {
  return h('div', { class: 'day-grid', 'aria-label': 'Clues you opened in each round' }, ...rounds.map((r, i) => miniStrip(r.clues, `Round ${i + 1}: ${r.clues} clues`)));
}

export function renderHome(root: HTMLElement, ctx: Ctx): () => void {
  clear(root);
  const { today, index } = ctx;
  const timers: number[] = [];
  const rec = ctx.store.state.daily[today];
  const page = h('div', { class: 'home' });
  page.append(
    h(
      'div',
      { class: 'hero' },
      h('h1', { class: 'hero-title' }, 'Five places.', h('br', {}), 'Seven clues.', h('br', {}), 'No map.'),
      h('p', { class: 'hero-sub' }, 'Read the evidence and tap the globe where you think each place is. Every clue you open lowers what the round is worth.'),
    ),
  );
  if (today < 1) {
    page.append(
      h(
        'div',
        { class: 'notice' },
        h('h2', {}, 'Coming soon'),
        h('p', {}, `The first daily puzzle unlocks on ${formatDate(puzzleDate(1))}. Warm up with a practice game.`),
        h('a', { class: 'btn btn-primary btn-block', href: '#/practice' }, 'Practice'),
      ),
    );
  } else if (today > index.days) {
    page.append(
      h(
        'div',
        { class: 'notice' },
        h('h2', {}, 'Season over'),
        h('p', {}, `All ${index.days} daily puzzles have been published. Replay any of them from the archive while the next season is prepared.`),
        h('a', { class: 'btn btn-primary btn-block', href: '#/archive' }, 'Open the archive'),
      ),
    );
  } else {
    const started = rec && !rec.done && (rec.rounds.length > 0 || rec.revealed > 1);
    const label = rec?.done ? 'See today’s result' : started ? `Continue with round ${rec.rounds.length + 1} of 5` : 'Play today’s puzzle';
    const countdown = h('span', { class: 'countdown' }, formatCountdown(msUntilLocalMidnight(new Date())));
    timers.push(window.setInterval(() => (countdown.textContent = formatCountdown(msUntilLocalMidnight(new Date()))), 1000));
    const mults = GAME.round_multipliers.map((m) => `×${m}`).join(' ');
    page.append(
      h(
        'section',
        { class: 'today', 'aria-label': 'Today’s puzzle' },
        h('div', { class: 'today-head' }, h('span', { class: 'day-no' }, `#${today}`), h('span', { class: 'day-date' }, formatDate(puzzleDate(today)))),
        rec?.done
          ? [h('p', { class: 'today-note' }, 'You scored ', h('b', { class: 'num' }, String(rec.total)), '. Your clues, round by round:'), dayGrid(rec.rounds)]
          : h('p', { class: 'today-note' }, `${GAME.rounds} districts, from famous to obscure. Rounds count ${mults}.`),
        h('a', { class: 'btn btn-primary btn-block play-btn', href: '#/play' }, label),
        h('p', { class: 'fineprint' }, 'Next puzzle in ', countdown),
      ),
    );
  }
  page.append(
    h('section', { class: 'key', 'aria-label': 'The seven clues' }, h('h2', {}, 'The seven clues, in order'), clueKey(), h('p', {}, 'Climate is free. Each one after it costs points, and the shape comes last.')),
    h(
      'div',
      { class: 'home-links' },
      h('a', { class: 'btn btn-ghost', href: '#/practice' }, 'Practice'),
      h('a', { class: 'btn btn-ghost', href: '#/archive' }, 'Archive'),
      h('a', { class: 'btn btn-ghost', href: '#/discovered' }, 'Your discovered world'),
    ),
    h(
      'p',
      { class: 'fineprint' },
      'Built from open data: geoBoundaries, ERA5, ESA WorldCover, Copernicus DEM, VIIRS, OpenStreetMap. ',
      h('a', { href: 'https://github.com/LaurenzThiele/Unmapped', target: '_blank', rel: 'noopener' }, 'Source and credits'),
    ),
  );
  root.append(page);
  return () => timers.forEach((t) => window.clearInterval(t));
}
