import { GAME } from '../game/config';
import { mysteryOf, revealOrder } from '../game/daily';
import { formatCountdown, formatDate, msUntilLocalMidnight, puzzleDate } from '../game/dates';
import { clear, h } from '../lib/dom';
import { collectable } from '../state/passport';
import { computeStats } from '../state/stats';
import type { Ctx } from './context';
import { devBar } from './dev';
import { road } from './road';

export function renderHome(root: HTMLElement, ctx: Ctx): () => void {
  clear(root);
  const { today } = ctx;
  const timers: number[] = [];
  const st = ctx.store.state;
  const rec = st.daily[today];
  const stamps = Object.keys(st.stamps).length;
  const total = collectable().length;
  const page = h('div', { class: 'home page' });

  if (today < 1) {
    page.append(
      h('h1', { class: 'hero-title' }, 'One country a day, clue by clue'),
      h('p', { class: 'hero-sub' }, `The first daily mystery starts on ${formatDate(puzzleDate(1))}. Warm up in practice.`),
      h('a', { class: 'btn btn-primary btn-block', href: '#/practice' }, 'Practice'),
    );
  } else {
    const streak = computeStats(st, today).streak;
    const answer = rec?.country || mysteryOf(today);
    const guesses = rec?.guesses ?? [];
    const label = rec?.done ? 'See today’s result' : guesses.length ? `Carry on (${GAME.guesses - guesses.length} guesses left)` : 'Start today’s mystery';
    const countdown = h('span', { class: 'countdown num' }, formatCountdown(msUntilLocalMidnight(new Date())));
    timers.push(window.setInterval(() => (countdown.textContent = formatCountdown(msUntilLocalMidnight(new Date()))), 1000));
    const sub = rec?.done
      ? rec.found
        ? h('p', { class: 'hero-sub' }, 'Found in ', h('b', { class: 'num' }, `${guesses.length} of ${GAME.guesses}`), '. A new country tomorrow.')
        : h('p', { class: 'hero-sub' }, 'Not found today. A new country tomorrow.')
      : h('p', { class: 'hero-sub' }, 'Somewhere in the world, one country. You get one roadside clue; every wrong guess tells you how far off you are and opens the next clue.');
    page.append(
      h(
        'section',
        { class: 'today', 'aria-label': 'Today’s mystery' },
        h('div', { class: 'today-head' }, h('span', { class: 'day-no num' }, `#${today}`), h('span', { class: 'day-date' }, formatDate(puzzleDate(today))), streak > 1 ? h('span', { class: 'streak' }, `${streak}-day streak`) : null),
        h('h1', { class: 'hero-title' }, 'Where are we today?'),
        sub,
        road({ guesses, answer, done: !!rec?.done, clues: revealOrder(answer, today).length }),
        h('a', { class: 'btn btn-primary btn-block play-btn', href: '#/play' }, label),
        h('p', { class: 'fineprint' }, 'Next mystery in ', countdown),
        devBar(ctx),
      ),
    );
  }
  page.append(
    h(
      'div',
      { class: 'home-cards' },
      h('a', { class: 'home-card', href: '#/passport' }, h('b', {}, 'Passport'), h('span', {}, stamps ? `${stamps} of ${total} countries found.` : `Every country you find gets a stamp. ${total} to collect.`)),
      h('a', { class: 'home-card', href: '#/practice' }, h('b', {}, 'Practice'), h('span', {}, 'Drill single clues as long as you like. The ones you missed come back first.')),
    ),
    h(
      'p',
      { class: 'fineprint' },
      'Tips written for Unmapped; each country links to its guide on ',
      h('a', { href: 'https://www.plonkit.net/', target: '_blank', rel: 'noopener' }, 'Plonk It'),
      '. Map: Natural Earth. Flags: flag-icons. Country data: ',
      h('a', { href: 'https://github.com/mledoze/countries', target: '_blank', rel: 'noopener' }, 'world-countries'),
      ' (ODbL). ',
      h('a', { href: 'https://github.com/LaurenzThiele/Unmapped', target: '_blank', rel: 'noopener' }, 'Source'),
    ),
  );
  root.append(page);
  return () => timers.forEach((t) => window.clearInterval(t));
}
