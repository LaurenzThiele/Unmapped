/**
 * The passport: a stamp for every country found as the daily mystery, inked in the colour of
 * its rank (how few guesses it took), a map of them, and the countries still to find. A stamp
 * opens that country's clues and their tips.
 */
import { CLUE_TYPE_LABEL, CONTENT, country } from '../game/content';
import { formatDate, puzzleDate } from '../game/dates';
import { rng } from '../game/rng';
import { clear, h } from '../lib/dom';
import { BADGES, cluesOf, collectable, daysOf, practiceProgress, RANKS, rankOf } from '../state/passport';
import type { Stamp, State } from '../state/storage';
import type { Ctx } from './context';
import { flagImg } from './flag';
import { loadWorld } from './minimap';
import { openModal } from './modal';
import { tipCard } from './round';
import { renderVisual } from './visuals';

const SHAPES = ['circle', 'rect', 'oval', 'oct'] as const;
const NS = 'http://www.w3.org/2000/svg';

/** Each country always gets the same shape and tilt; the ink comes from the stamp's rank. */
export function stampStyle(code: string): { shape: (typeof SHAPES)[number]; tilt: number } {
  const r = rng(`stamp:${code}`);
  return { shape: SHAPES[Math.floor(r() * SHAPES.length)], tilt: Math.round(r() * 16 - 8) };
}

function stampDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();
}

export function stamp(code: string, st: Stamp): HTMLElement {
  const s = stampStyle(code);
  const rank = rankOf(st.guesses);
  return h(
    'div',
    { class: `stamp s-${s.shape} ink-${rank.ink}`, style: `--tilt:${s.tilt}deg`, role: 'img', 'aria-label': `${country(code).name} stamp, rank ${rank.name}, ${stampDate(st.date)}` },
    h('b', {}, code),
    h('span', {}, country(code).name),
    h('em', {}, rank.name),
    h('small', {}, stampDate(st.date)),
  );
}

/** How many stamps hold each rank. */
function rankTally(state: State): HTMLElement {
  const count = RANKS.map((r) => Object.values(state.stamps).filter((s) => rankOf(s.guesses).level === r.level).length);
  return h(
    'ul',
    { class: 'rank-list', 'aria-label': 'Stamps by rank' },
    ...RANKS.map((r, i) =>
      h('li', { class: `rank-chip ink-${r.ink}${count[i] ? '' : ' is-empty'}` }, h('b', {}, r.name), h('span', {}, `found in ${r.level}`), h('strong', { class: 'num' }, String(count[i]))),
    ),
  );
}

/** Practice badges: one per clue type, earned by learning that type's clues in practice. */
function practiceBadges(state: State): HTMLElement[] {
  const rows = practiceProgress(state);
  const total = rows.reduce((t, r) => t + r.learned, 0);
  return [
    h('h2', {}, 'Practice badges'),
    h(
      'p',
      { class: 'book-sub' },
      h('b', { class: 'num' }, String(total)),
      ` clues learned in practice. Practice never stamps the passport; it earns a badge per clue type instead: ${BADGES.map((b) => `${b.name} (${b.min ? `${Math.round(b.min * 100)}%` : 'first clue'})`).join(', ')}.`,
    ),
    h(
      'ul',
      { class: 'rank-list badge-list', 'aria-label': 'Practice badges by clue type' },
      ...rows.map((r) =>
        h(
          'li',
          { class: `rank-chip ink-${r.badge?.ink ?? 'blue'}${r.badge ? '' : ' is-empty'}` },
          h('b', {}, CLUE_TYPE_LABEL[r.type]),
          h('span', {}, `${r.badge ? `${r.badge.name}, ` : ''}${r.learned} of ${r.total} learned`),
          h('a', { class: 'badge-go', href: `#/practice/${r.type}`, 'aria-label': `Practise ${CLUE_TYPE_LABEL[r.type].toLowerCase()}` }, '→'),
        ),
      ),
    ),
  ];
}

function worldMap(state: State, open: ReadonlySet<string>): HTMLElement {
  const box = h('div', { class: 'pass-map', role: 'img', 'aria-label': `World map: ${Object.keys(state.stamps).length} countries found` });
  loadWorld()
    .then((wd) => {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', `0 10 ${wd.w} ${wd.h - 10}`);
      svg.setAttribute('aria-hidden', 'true');
      for (const [code, c] of Object.entries(wd.countries)) {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', c.d);
        p.setAttribute('class', state.stamps[code] ? `pm-stamped ink-${rankOf(state.stamps[code].guesses).ink}` : open.has(code) ? 'pm-open' : 'pm-land');
        svg.append(p);
      }
      box.append(svg);
    })
    .catch((err) => {
      console.warn('unmapped: world map failed to load', err);
      box.remove();
    });
  return box;
}

function showCountry(state: State, code: string): void {
  const days = daysOf(state, code);
  const found = days.filter((d) => d.found);
  const body = h(
    'div',
    { class: 'country-clues' },
    h(
      'p',
      { class: 'fineprint' },
      `Stamped on ${stampDate(state.stamps[code].date)}, rank ${rankOf(state.stamps[code].guesses).name}. `,
      found.length ? `Found ${found.map((d) => `on ${formatDate(puzzleDate(d.n))} in ${d.guesses.length}`).join(', ')}.` : '',
    ),
    ...cluesOf(code).map((c) => h('div', { class: 'tip-pair' }, h('div', { class: 'clue-art', html: renderVisual(c.visual, `Clue for ${country(code).name}`) }), tipCard(c, false))),
  );
  openModal(country(code).name, body);
}

export function renderPassport(root: HTMLElement, ctx: Ctx): () => void {
  clear(root);
  const state = ctx.store.state;
  const all = collectable();
  const open = new Set(all);
  const stamped = Object.entries(state.stamps)
    .filter(([code]) => code in CONTENT.countries)
    .sort((a, b) => a[1].guesses - b[1].guesses || b[1].date.localeCompare(a[1].date));
  const todo = all.filter((cc) => !state.stamps[cc]).sort((a, b) => country(a).name.localeCompare(country(b).name));
  const continents = [...new Set(todo.map((cc) => country(cc).continent))].sort();
  const stampBtn = (code: string, st: Stamp): HTMLElement => {
    const b = h('button', { class: 'stamp-btn', type: 'button', 'aria-label': `${country(code).name}, ${rankOf(st.guesses).name}: show its clues` }, stamp(code, st));
    b.addEventListener('click', () => showCountry(state, code));
    return b;
  };
  const page = h(
    'div',
    { class: 'page passport' },
    h('h1', {}, 'Passport'),
    h('p', { class: 'book-sub' }, h('b', { class: 'num' }, `${stamped.length} of ${all.length}`), ' countries found. The fewer guesses you need, the higher the stamp’s rank; find a country again in fewer to raise it.'),
    worldMap(state, open),
    h('h2', {}, 'Stamps'),
    rankTally(state),
    stamped.length
      ? h('div', { class: 'stamp-page' }, ...stamped.map(([code, st]) => stampBtn(code, st)))
      : h('p', { class: 'empty' }, 'No stamps yet. Find today’s mystery country to get your first one.'),
    todo.length ? h('h2', {}, `Still to find (${todo.length})`) : null,
    ...continents
      .map((cont) => [
        h('h3', { class: 'c-cont' }, cont),
        h('ul', { class: 'todo-list' }, ...todo.filter((cc) => country(cc).continent === cont).map((cc) => h('li', { class: 'todo' }, flagImg(cc), h('span', {}, country(cc).name)))),
      ])
      .flat(),
    ...practiceBadges(state),
  );
  root.append(page);
  return () => undefined;
}
