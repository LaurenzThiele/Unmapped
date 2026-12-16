import { GAME, MAX_DAY_SCORE } from '../game/config';
import { dailyClues } from '../game/daily';
import { formatCountdown, formatDate, msUntilLocalMidnight, puzzleDate } from '../game/dates';
import { square } from '../game/share';
import { clear, h } from '../lib/dom';
import { allProgress } from '../state/passport';
import { computeStats, dayTotal } from '../state/stats';
import type { Ctx } from './context';
import { devBar } from './dev';
import { road } from './road';

export function renderHome(root: HTMLElement, ctx: Ctx): () => void {
  clear(root);
  const { today } = ctx;
  const timers: number[] = [];
  const st = ctx.store.state;
  const rec = st.daily[today];
  const pal = st.settings.palette;
  const stamps = Object.keys(st.stamps).length;
  const countries = allProgress(st).filter((p) => p.total > 0).length;
  const page = h('div', { class: 'home page' });

  if (today < 1) {
    page.append(
      h('h1', { class: 'hero-title' }, 'Spot the clue, name the country'),
      h('p', { class: 'hero-sub' }, `The first daily trip starts on ${formatDate(puzzleDate(1))}. Warm up in practice.`),
      h('a', { class: 'btn btn-primary btn-block', href: '#/practice' }, 'Practice'),
    );
  } else {
    const streak = computeStats(st, today).streak;
    const label = rec?.done ? 'See today’s trip' : rec?.answers.length ? `Carry on from stop ${rec.answers.length + 1}` : 'Start today’s trip';
    const countdown = h('span', { class: 'countdown num' }, formatCountdown(msUntilLocalMidnight(new Date())));
    timers.push(window.setInterval(() => (countdown.textContent = formatCountdown(msUntilLocalMidnight(new Date()))), 1000));
    page.append(
      h(
        'section',
        { class: 'today', 'aria-label': 'Today’s trip' },
        h('div', { class: 'today-head' }, h('span', { class: 'day-no num' }, `#${today}`), h('span', { class: 'day-date' }, formatDate(puzzleDate(today))), streak > 1 ? h('span', { class: 'streak' }, `${streak}-day streak`) : null),
        h('h1', { class: 'hero-title' }, 'Today’s trip'),
        rec?.done
          ? h('p', { class: 'hero-sub' }, 'You scored ', h('b', { class: 'num' }, `${dayTotal(rec)} out of ${MAX_DAY_SCORE}`), '. ', h('span', { class: 'today-squares' }, rec.answers.map((a) => square(a, pal)).join('')))
          : h('p', { class: 'hero-sub' }, `${GAME.rounds} stops, from easy to hard. Look at the roadside clue and type the country.`),
        road(rec?.answers ?? [], dailyClues(today), rec?.done ? GAME.rounds : (rec?.answers.length ?? 0)),
        h('a', { class: 'btn btn-primary btn-block play-btn', href: '#/play' }, label),
        h('p', { class: 'fineprint' }, 'Next trip in ', countdown),
        devBar(ctx),
      ),
    );
  }
  page.append(
    h(
      'div',
      { class: 'home-cards' },
      h('a', { class: 'home-card', href: '#/practice' }, h('b', {}, 'Practice'), h('span', {}, 'As many clues as you like. The ones you missed come back first.')),
      h('a', { class: 'home-card', href: '#/passport' }, h('b', {}, 'Passport'), h('span', {}, stamps ? `${stamps} of ${countries} countries stamped.` : `Answer every clue of a country right to earn its stamp. ${countries} to collect.`)),
    ),
    h(
      'p',
      { class: 'fineprint' },
      'Tips written for Unmapped; each country links to its guide on ',
      h('a', { href: 'https://www.plonkit.net/', target: '_blank', rel: 'noopener' }, 'Plonk It'),
      '. Map: Natural Earth. Flags: flag-icons. ',
      h('a', { href: 'https://github.com/LaurenzThiele/Unmapped', target: '_blank', rel: 'noopener' }, 'Source'),
    ),
  );
  root.append(page);
  return () => timers.forEach((t) => window.clearInterval(t));
}
