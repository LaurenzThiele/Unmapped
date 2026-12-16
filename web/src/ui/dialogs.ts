import { GAME } from '../game/config';
import { square } from '../game/share';
import { h } from '../lib/dom';
import { computeStats } from '../state/stats';
import type { Settings } from '../state/storage';
import type { Ctx } from './context';
import { openModal } from './modal';

export function showHelp(ctx: Ctx, firstTime = false): void {
  const pal = ctx.store.state.settings.palette;
  const caps = GAME.clue_caps;
  const body = h(
    'div',
    { class: 'howto' },
    h('p', {}, 'Every day there are ', h('b', {}, 'five mystery districts'), ', from well known to obscure. There is no map of the place, only clues. Work out where on Earth it is.'),
    h(
      'ol',
      {},
      h('li', {}, h('b', {}, 'Read the clue. '), 'You start with a free climate chart: temperature and rainfall through the year.'),
      h('li', {}, h('b', {}, 'Need more? '), 'Reveal the next clue: land cover, terrain, night lights, roads, place names, and finally the shape. Each one lowers the most you can score this round.'),
      h('li', {}, h('b', {}, 'Guess. '), 'Tap the globe at any time and confirm. One guess per round.'),
      h('li', {}, h('b', {}, 'Learn. '), 'See where it was, how far off you were, and a short card about the place.'),
    ),
    h('p', {}, h('b', {}, 'Maximum points by clues revealed:')),
    h(
      'table',
      { class: 'cap-table' },
      h('tr', {}, h('th', { scope: 'row' }, 'Clues'), ...caps.map((_, i) => h('th', { scope: 'col' }, String(i + 1)))),
      h('tr', {}, h('th', { scope: 'row' }, 'Max'), ...caps.map((c) => h('td', {}, String(c)))),
    ),
    h('p', {}, 'Guesses inside the district or within 25 km score the full maximum. Points fade smoothly with distance: about 97 % at 500 km, half at 2,500 km, almost nothing on the wrong continent.'),
    h('p', {}, `Rounds count ×${GAME.round_multipliers.join(', ×')}: the hard ones matter most. The best possible day is 1,000.`),
    h('p', {}, 'Each district has a ', h('b', {}, 'par'), ': the number of clues a strong player would probably use.'),
    h('p', {}, `Share squares, before multipliers: ${square(90, pal)} 80 or more, ${square(60, pal)} 50 or more, ${square(30, pal)} 20 or more, ${square(0, pal)} below 20.`),
    h('p', { class: 'fineprint' }, 'A new puzzle unlocks at your local midnight. No account, no ads, no tracking: your progress stays in this browser.'),
    firstTime
      ? h('button', { class: 'btn btn-primary btn-block', onclick: () => document.querySelector<HTMLDialogElement>('dialog.modal')?.close() }, 'Let’s play')
      : null,
  );
  openModal('How to play', body);
  if (!ctx.store.state.tutorialSeen) {
    // Seen once is enough: closing the tab mid-tutorial should not nag on every visit.
    ctx.store.state.tutorialSeen = true;
    ctx.store.save();
  }
}

export function showStats(ctx: Ctx): void {
  const s = computeStats(ctx.store.state, ctx.today);
  const max = Math.max(1, ...s.histogram);
  const cell = (v: string | number, label: string): HTMLElement => h('div', {}, h('b', {}, String(v)), h('span', {}, label));
  const histo = h(
    'div',
    { class: 'histo', 'aria-label': 'Score distribution' },
    ...s.histogram
      .map((count, i) =>
        h(
          'div',
          { class: 'histo-row' },
          h('span', {}, i === 9 ? '900–1000' : `${i * 100}–${i * 100 + 99}`),
          h('div', { class: `histo-bar${count ? '' : ' empty'}`, style: `width:${Math.max(8, (count / max) * 100)}%` }, String(count)),
        ),
      )
      .reverse(),
  );
  const body = h(
    'div',
    {},
    h(
      'div',
      { class: 'stat-grid' },
      cell(s.played, 'Played'),
      cell(s.average, 'Average'),
      cell(s.best, 'Best'),
      cell(s.streak, 'Streak'),
      cell(s.maxStreak, 'Max streak'),
    ),
    h('h3', {}, 'Daily scores'),
    histo,
    s.played ? h('p', { class: 'fineprint' }, `On average you use ${s.avgClues.toFixed(1)} clues per round.`) : h('p', { class: 'fineprint' }, 'Finish a daily puzzle to start your stats.'),
    h('p', { class: 'fineprint' }, `Practice games played: ${ctx.store.state.practice.played}. Best score: ${ctx.store.state.practice.best}.`),
  );
  openModal('Statistics', body);
}

function choice<T extends string>(value: T, options: [T, string][], onPick: (v: T) => void): HTMLElement {
  const wrap = h('div', { class: 'choice', role: 'group' });
  for (const [v, label] of options) {
    const b = h('button', { 'aria-pressed': String(v === value) }, label);
    b.addEventListener('click', () => {
      wrap.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', 'true');
      onPick(v);
    });
    wrap.append(b);
  }
  return wrap;
}

export function showSettings(ctx: Ctx): void {
  const st = ctx.store.state.settings;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]): void => {
    st[k] = v;
    ctx.store.save();
    ctx.applySettings();
  };
  const row = (label: string, sub: string, control: HTMLElement): HTMLElement =>
    h('div', { class: 'setting' }, h('div', {}, label, h('small', {}, sub)), control);
  const body = h(
    'div',
    {},
    row('Theme', 'Follows your device on Auto', choice(st.theme, [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], (v) => set('theme', v))),
    row('Colours', 'Colour-blind friendly squares and scores', choice(st.palette, [['standard', 'Standard'], ['colourblind', 'Colour-blind']], (v) => set('palette', v))),
    row('Distance', 'Units for distances', choice(st.units, [['km', 'km'], ['mi', 'miles']], (v) => set('units', v))),
    row('Sound', 'Soft sound effects', choice(st.sound ? 'on' : 'off', [['off', 'Off'], ['on', 'On']], (v) => set('sound', v === 'on'))),
    h('p', { class: 'fineprint' }, 'Settings and progress are stored only in this browser.'),
  );
  openModal('Settings', body);
}
