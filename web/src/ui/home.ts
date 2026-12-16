import { GAME, MAX_DAY_SCORE } from '../game/config';
import { CONTENT } from '../game/content';
import { formatCountdown, formatDate, msUntilLocalMidnight, puzzleDate } from '../game/dates';
import { square } from '../game/share';
import { clear, h } from '../lib/dom';
import { dayTotal } from '../state/stats';
import type { Ctx } from './context';

export function renderHome(root: HTMLElement, ctx: Ctx): () => void {
  clear(root);
  const { today } = ctx;
  const timers: number[] = [];
  const st = ctx.store.state;
  const rec = st.daily[today];
  const pal = st.settings.palette;
  const met = Object.keys(st.book).length;
  const page = h('div', { class: 'home' });
  page.append(
    h(
      'div',
      { class: 'hero' },
      h('h1', { class: 'hero-title' }, 'Spot the clue.', h('br', {}), 'Name the country.'),
      h('p', { class: 'hero-sub' }, 'Five clues a day from the roadside: scripts, number plates, road signs, road lines. Pick the country from four. Every answer teaches you something for your next GeoGuessr round.'),
    ),
  );
  if (today < 1) {
    page.append(
      h(
        'div',
        { class: 'notice' },
        h('h2', {}, 'Coming soon'),
        h('p', {}, `The first daily puzzle unlocks on ${formatDate(puzzleDate(1))}. Warm up in practice.`),
        h('a', { class: 'btn btn-primary btn-block', href: '#/practice' }, 'Practice'),
      ),
    );
  } else {
    const label = rec?.done ? 'See today’s result' : rec?.answers.length ? `Continue with round ${rec.answers.length + 1} of ${GAME.rounds}` : 'Play today’s clues';
    const countdown = h('span', { class: 'countdown num' }, formatCountdown(msUntilLocalMidnight(new Date())));
    timers.push(window.setInterval(() => (countdown.textContent = formatCountdown(msUntilLocalMidnight(new Date()))), 1000));
    page.append(
      h(
        'section',
        { class: 'today', 'aria-label': 'Today’s puzzle' },
        h('div', { class: 'today-head' }, h('span', { class: 'day-no' }, `#${today}`), h('span', { class: 'day-date' }, formatDate(puzzleDate(today)))),
        rec?.done
          ? h('p', { class: 'today-note' }, 'You scored ', h('b', { class: 'num' }, `${dayTotal(rec)}/${MAX_DAY_SCORE}`), '  ', h('span', { class: 'today-squares' }, rec.answers.map((a) => square(a, pal)).join('')))
          : h('p', { class: 'today-note' }, `${GAME.rounds} rounds, easy to hard. 2 points for a clean answer, 1 with a hint.`),
        h('a', { class: 'btn btn-primary btn-block play-btn', href: '#/play' }, label),
        h('p', { class: 'fineprint' }, 'Next puzzle in ', countdown),
      ),
    );
  }
  page.append(
    h(
      'div',
      { class: 'home-cards' },
      h('a', { class: 'home-card', href: '#/practice' }, h('b', {}, 'Practice'), h('span', {}, 'Endless rounds. Filter by plates, signs or scripts. Clues you missed come back first.')),
      h('a', { class: 'home-card', href: '#/book' }, h('b', {}, 'Clue book'), h('span', {}, `${met} of ${CONTENT.clues.length} clues met. Every tip you have unlocked, in one place.`)),
    ),
    h(
      'p',
      { class: 'fineprint' },
      'Tips written for Unmapped; each country links to its guide on ',
      h('a', { href: 'https://www.plonkit.net/', target: '_blank', rel: 'noopener' }, 'Plonk It'),
      '. Map: Natural Earth. ',
      h('a', { href: 'https://github.com/LaurenzThiele/Unmapped', target: '_blank', rel: 'noopener' }, 'Source'),
    ),
  );
  root.append(page);
  return () => timers.forEach((t) => window.clearInterval(t));
}
