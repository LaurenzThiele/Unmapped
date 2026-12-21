import { GAME } from '../game/config';
import { CLUE_TYPE_LABEL, type ClueType } from '../game/content';
import { square } from '../game/share';
import { h } from '../lib/dom';
import { RANKS } from '../state/passport';
import { computeStats } from '../state/stats';
import { STORAGE_KEY, type Settings } from '../state/storage';
import type { Ctx } from './context';
import { openModal } from './modal';

export function showHelp(ctx: Ctx, firstTime = false): void {
  const pal = ctx.store.state.settings.palette;
  const sq = (hit: boolean, km: number): string => square({ code: '', hit, km, deg: 0 }, pal);
  const body = h(
    'div',
    { class: 'howto' },
    h('p', {}, 'Every day there is ', h('b', {}, 'one mystery country'), '. You find it from the clues GeoGuessr players use: the Street View car, utility poles, bollards, number plates, road signs, the lines on the road and the script on a sign.'),
    h(
      'ol',
      {},
      h('li', {}, h('b', {}, 'Look. '), 'You start with one clue, the one that gives least away.'),
      h('li', {}, h('b', {}, 'Guess. '), 'Type a country and pick it from the list.'),
      h('li', {}, h('b', {}, 'Get closer. '), `A wrong guess shows how far away and in which direction the mystery country is, and opens the next clue. You have ${GAME.guesses} guesses. Stuck? Show next clue (or Enter in the empty box) uses up a guess.`),
    ),
    h(
      'p',
      {},
      'Each country you find gets a stamp in your ',
      h('b', {}, 'passport'),
      `. Its rank depends on how many guesses you needed: ${RANKS.map((r) => `${r.name} (${r.level})`).join(', ')}. Afterwards every clue of the day is explained: how to spot it and what it gets confused with.`,
    ),
    h('p', {}, `Share squares: ${sq(true, 0)} found it, ${sq(false, 500)} within about 2,000 km, ${sq(false, 8000)} further away.`),
    h('p', { class: 'fineprint' }, 'A new mystery starts at your local midnight. Practice drills single clues as long as you like. No account, no ads, no tracking: your progress stays in this browser.'),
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
  const rows: [string, number][] = [...s.distribution.map((v, i): [string, number] => [String(i + 1), v]), ['X', s.missed]];
  const max = Math.max(1, ...rows.map(([, v]) => v));
  const cell = (v: string | number, label: string): HTMLElement => h('div', {}, h('b', {}, String(v)), h('span', {}, label));
  const histo = h(
    'div',
    { class: 'histo', 'aria-label': 'Guesses needed' },
    ...rows.map(([label, count]) => h('div', { class: `histo-row${label === 'X' ? ' is-x' : ''}` }, h('span', { class: 'num' }, label), h('div', { class: `histo-bar${count ? '' : ' empty'}`, style: `width:${Math.max(8, (count / max) * 100)}%` }, String(count)))),
  );
  const types = Object.entries(s.byType) as [ClueType, { seen: number; correct: number }][];
  const pr = ctx.store.state.practice;
  const body = h(
    'div',
    { class: 'stats-body' },
    h('div', { class: 'stat-grid' }, cell(s.played, 'Played'), cell(s.played ? `${Math.round((s.found / s.played) * 100)}%` : '0%', 'Found'), cell(s.streak, 'Streak'), cell(s.maxStreak, 'Max streak')),
    h('h3', {}, 'Guesses needed'),
    s.played ? histo : h('p', { class: 'fineprint' }, 'Play a daily mystery to start your stats.'),
    types.length
      ? [
          h('h3', {}, 'Practice by clue type'),
          h('p', { class: 'fineprint' }, `${pr.correct} of ${pr.played} practice clues right.`),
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
  const note = h('small', { 'aria-live': 'polite' }, 'Played days, statistics, passport stamps, practice and settings. This cannot be undone.');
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
