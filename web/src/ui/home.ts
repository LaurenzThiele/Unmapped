import { GAME } from '../game/config';
import { formatCountdown, formatDate, msUntilLocalMidnight, puzzleDate } from '../game/dates';
import { clear, h } from '../lib/dom';
import type { Ctx } from './context';

const TIER_NAMES = ['famous', 'known', 'tricky', 'hard', 'obscure'];

export function renderHome(root: HTMLElement, ctx: Ctx): () => void {
  clear(root);
  const { today, index } = ctx;
  const timers: number[] = [];
  const rec = ctx.store.state.daily[today];
  const page = h('div', { class: 'home' });
  page.append(
    h('h1', { class: 'hero-title' }, 'Un', h('span', { style: 'color:var(--accent)' }, 'mapped')),
    h('p', { class: 'hero-sub' }, 'Five mystery places a day. No map, only clues. Where on Earth are you?'),
  );
  if (today < 1) {
    page.append(
      h(
        'div',
        { class: 'folder' },
        h('span', { class: 'folder-tab' }, 'Coming soon'),
        h('p', {}, `The first daily puzzle unlocks on ${formatDate(puzzleDate(1))}. Warm up with a practice game.`),
        h('a', { class: 'btn btn-primary btn-block', href: '#/practice' }, 'Practice'),
      ),
    );
  } else if (today > index.days) {
    page.append(
      h(
        'div',
        { class: 'folder' },
        h('span', { class: 'folder-tab' }, 'Season over'),
        h('p', {}, `All ${index.days} daily puzzles have been published. Replay any of them from the archive while the next season is prepared.`),
        h('a', { class: 'btn btn-primary btn-block', href: '#/archive' }, 'Open the archive'),
      ),
    );
  } else {
    const started = rec && !rec.done && (rec.rounds.length > 0 || rec.revealed > 1);
    const label = rec?.done ? 'See today’s result' : started ? `Continue · round ${rec.rounds.length + 1} of 5` : 'Play today’s puzzle';
    const countdown = h('span', { class: 'countdown' }, formatCountdown(msUntilLocalMidnight(new Date())));
    timers.push(window.setInterval(() => (countdown.textContent = formatCountdown(msUntilLocalMidnight(new Date()))), 1000));
    page.append(
      h(
        'div',
        { class: 'folder' },
        h('span', { class: 'folder-tab' }, `Case #${today}`),
        h('div', { class: 'case-meta' }, h('span', {}, formatDate(puzzleDate(today))), h('span', {}, rec?.done ? `Your score: ${rec.total}` : `${GAME.rounds} districts`)),
        h(
          'div',
          { class: 'case-dots', 'aria-label': 'Difficulty of the five rounds' },
          ...[1, 2, 3, 4, 5].map((t, i) => h('div', { class: `case-dot t${t}` }, h('b', {}), `×${GAME.round_multipliers[i]}`)),
        ),
        h('a', { class: 'btn btn-primary btn-block play-btn', href: '#/play' }, label),
        h('p', { class: 'fineprint' }, 'New puzzle in ', countdown, ' · rounds go from ', TIER_NAMES[0], ' to ', TIER_NAMES[4]),
      ),
    );
  }
  page.append(
    h('div', { class: 'home-links' }, h('a', { class: 'btn btn-ghost', href: '#/practice' }, 'Practice'), h('a', { class: 'btn btn-ghost', href: '#/archive' }, 'Archive')),
    h('a', { class: 'btn btn-ghost', href: '#/discovered' }, 'Your discovered world'),
    h(
      'p',
      { class: 'fineprint' },
      'Built from open data: geoBoundaries, ERA5, ESA WorldCover, Copernicus DEM, VIIRS, OpenStreetMap. ',
      h('a', { href: 'https://github.com/LaurenzThiele/Unmapped', target: '_blank', rel: 'noopener' }, 'Source & credits'),
    ),
  );
  root.append(page);
  return () => timers.forEach((t) => window.clearInterval(t));
}
