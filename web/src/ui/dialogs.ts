import { MAX_DAY_SCORE } from '../game/config';
import { CLUE_TYPE_LABEL, type ClueType } from '../game/content';
import { square } from '../game/share';
import { h } from '../lib/dom';
import { computeStats } from '../state/stats';
import { STORAGE_KEY, type Settings } from '../state/storage';
import type { Ctx } from './context';
import { openModal } from './modal';

export function showHelp(ctx: Ctx, firstTime = false): void {
  const pal = ctx.store.state.settings.palette;
  const body = h(
    'div',
    { class: 'howto' },
    h('p', {}, 'Each day is a road trip of ', h('b', {}, 'five stops'), '. At each one you see a roadside clue of the kind GeoGuessr players use: the script on a sign, a number plate, a road sign, the lines on the road.'),
    h(
      'ol',
      {},
      h('li', {}, h('b', {}, 'Look. '), 'Each stop shows one clue and asks a question about it.'),
      h('li', {}, h('b', {}, 'Type. '), 'Start typing a country and pick it from the list. You have two tries.'),
      h('li', {}, h('b', {}, 'Learn. '), 'The tip card tells you how to spot the clue, what it gets confused with, and links to the country’s guide.'),
    ),
    h('p', {}, `Right first time scores 2, right on the second try 1. The best day is ${MAX_DAY_SCORE}. Stops get harder as the day goes on.`),
    h('p', {}, `Share squares: ${square({ correct: true, guesses: ['x'] }, pal)} right first time, ${square({ correct: true, guesses: ['x', 'y'] }, pal)} right on the second try, ${square({ correct: false, guesses: [] }, pal)} missed.`),
    h('p', {}, 'Your ', h('b', {}, 'passport'), ' collects a stamp for every country whose clues you have all answered right. Practice brings back the ones you missed.'),
    h('p', { class: 'fineprint' }, 'A new trip starts at your local midnight. No account, no ads, no tracking: your progress stays in this browser.'),
    firstTime ? h('button', { class: 'btn btn-primary btn-block', onclick: () => document.querySelector<HTMLDialogElement>('dialog.modal')?.close() }, 'Let’s play') : null,
  );
  openModal('How to play', body);
  if (!ctx.store.state.tutorialSeen) {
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
    { class: 'histo', 'aria-label': 'Daily scores' },
    ...s.histogram
      .map((count, i) =>
        h('div', { class: 'histo-row' }, h('span', { class: 'num' }, String(i)), h('div', { class: `histo-bar${count ? '' : ' empty'}`, style: `width:${Math.max(8, (count / max) * 100)}%` }, String(count))),
      )
      .reverse(),
  );
  const types = Object.entries(s.byType) as [ClueType, { seen: number; correct: number }][];
  const pr = ctx.store.state.practice;
  const body = h(
    'div',
    {},
    h('div', { class: 'stat-grid' }, cell(s.played, 'Played'), cell(s.average, 'Average'), cell(s.best, 'Best'), cell(s.streak, 'Streak'), cell(s.maxStreak, 'Max streak')),
    h('h3', {}, `Daily scores (out of ${MAX_DAY_SCORE})`),
    s.played ? histo : h('p', { class: 'fineprint' }, 'Finish a daily puzzle to start your stats.'),
    types.length
      ? [
          h('h3', {}, 'By clue type'),
          h(
            'div',
            { class: 'type-stats' },
            ...types.map(([t, v]) =>
              h(
                'div',
                { class: 'type-row' },
                h('span', {}, CLUE_TYPE_LABEL[t]),
                h('span', { class: 'type-bar' }, h('i', { style: `width:${Math.round((v.correct / v.seen) * 100)}%` })),
                h('span', { class: 'num' }, `${Math.round((v.correct / v.seen) * 100)}%`),
              ),
            ),
          ),
        ]
      : null,
    h('p', { class: 'fineprint' }, `Practice: ${pr.correct} right out of ${pr.played}.`),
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
  const row = (label: string, sub: string, control: HTMLElement): HTMLElement => h('div', { class: 'setting' }, h('div', {}, label, h('small', {}, sub)), control);
  const body = h(
    'div',
    {},
    row('Theme', 'Follows your device on Auto', choice(st.theme, [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], (v) => set('theme', v))),
    row('Colours', 'Colour-blind friendly squares', choice(st.palette, [['standard', 'Standard'], ['colourblind', 'Colour-blind']], (v) => set('palette', v))),
    row('Sound', 'Soft sound effects', choice(st.sound ? 'on' : 'off', [['off', 'Off'], ['on', 'On']], (v) => set('sound', v === 'on'))),
    h('p', { class: 'fineprint' }, 'Settings and progress are stored only in this browser.'),
    resetRow(),
  );
  openModal('Settings', body);
}

/** Erase everything this browser has saved and start again, after a second tap to confirm. */
function resetRow(): HTMLElement {
  const btn = h('button', { class: 'btn btn-ghost reset-btn', type: 'button' }, 'Reset all progress');
  const note = h('small', { 'aria-live': 'polite' }, 'Trips, stats, passport stamps and settings. This cannot be undone.');
  let armed = false;
  btn.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      btn.textContent = 'Tap again to erase everything';
      btn.classList.add('is-armed');
      return;
    }
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(`${STORAGE_KEY}:corrupt`);
      // dev tools stay on, but go back to the real date
      if (localStorage.getItem(`${STORAGE_KEY}:dev`)) localStorage.setItem(`${STORAGE_KEY}:dev`, JSON.stringify({ offset: 0 }));
    } catch (err) {
      console.warn('unmapped: could not reset saved progress', err);
      note.textContent = 'Could not erase the saved progress: this browser blocks storage.';
      return;
    }
    location.hash = '#/';
    location.reload();
  });
  return h('div', { class: 'setting reset' }, h('div', {}, 'Start over', note), btn);
}
