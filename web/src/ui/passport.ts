/**
 * The passport: the achievements page. A country's stamp is earned by answering every one
 * of its clues right. Below the stamps, every country with its clues: the ones you have met
 * open their tip card.
 */
import { CLUE_TYPE_LABEL, CONTENT, country } from '../game/content';
import { rng } from '../game/rng';
import { clear, h } from '../lib/dom';
import { allProgress, cluesOf, learned, type Progress } from '../state/passport';
import type { State } from '../state/storage';
import type { Ctx } from './context';
import { flagImg } from './flag';
import { loadWorld } from './minimap';
import { openModal } from './modal';
import { tipCard } from './round';
import { renderVisual } from './visuals';

const INKS = ['red', 'blue', 'green', 'violet', 'orange'] as const;
const SHAPES = ['circle', 'rect', 'oval', 'oct'] as const;
const NS = 'http://www.w3.org/2000/svg';

/** Each country always gets the same ink, shape and tilt. */
export function stampStyle(code: string): { ink: (typeof INKS)[number]; shape: (typeof SHAPES)[number]; tilt: number } {
  const r = rng(`stamp:${code}`);
  return { ink: INKS[Math.floor(r() * INKS.length)], shape: SHAPES[Math.floor(r() * SHAPES.length)], tilt: Math.round(r() * 16 - 8) };
}

function stampDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();
}

export function stamp(code: string, date: string): HTMLElement {
  const s = stampStyle(code);
  return h(
    'div',
    { class: `stamp s-${s.shape} ink-${s.ink}`, style: `--tilt:${s.tilt}deg`, role: 'img', 'aria-label': `${country(code).name} stamp, ${stampDate(date)}` },
    h('b', {}, code),
    h('span', {}, country(code).name),
    h('small', {}, stampDate(date)),
  );
}

function worldMap(state: State, progress: Progress[]): HTMLElement {
  const box = h('div', { class: 'pass-map', role: 'img', 'aria-label': `World map: ${Object.keys(state.stamps).length} countries stamped` });
  const started = new Set(progress.filter((p) => p.learned > 0).map((p) => p.code));
  loadWorld()
    .then((wd) => {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', `0 10 ${wd.w} ${wd.h - 10}`);
      svg.setAttribute('aria-hidden', 'true');
      for (const [code, c] of Object.entries(wd.countries)) {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', c.d);
        p.setAttribute('class', state.stamps[code] ? `pm-stamped ink-${stampStyle(code).ink}` : started.has(code) ? 'pm-started' : code in CONTENT.countries ? 'pm-open' : 'pm-land');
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
  const clues = cluesOf(code);
  const body = h(
    'div',
    { class: 'country-clues' },
    h('p', { class: 'fineprint' }, state.stamps[code] ? `Stamped on ${stampDate(state.stamps[code])}.` : `${clues.filter((c) => learned(state, c)).length} of ${clues.length} clues learned. Get every one right to earn the stamp.`),
    h(
      'ul',
      { class: 'book-grid' },
      ...clues.map((c) => {
        const e = state.book[c.id];
        if (!e)
          return h(
            'li',
            { class: 'book-item locked' },
            h('span', { class: 'book-art book-lock', 'aria-hidden': 'true' }, '?'),
            h('span', { class: 'book-name' }, CLUE_TYPE_LABEL[c.type]),
            h('span', { class: 'book-score' }, 'Not met yet'),
          );
        const btn = h(
          'button',
          { class: `book-item${e.due ? ' due' : ''}` },
          h('span', { class: 'book-art', html: renderVisual(c.visual, '') }),
          h('span', { class: 'book-name' }, CLUE_TYPE_LABEL[c.type]),
          h('span', { class: 'book-score' }, e.due ? 'Missed last time' : 'Learned'),
        );
        btn.addEventListener('click', () => openModal(country(code).name, h('div', { class: 'book-detail' }, h('div', { class: 'clue-art', html: renderVisual(c.visual, `Clue for ${country(code).name}`) }), tipCard(c, null))));
        return h('li', {}, btn);
      }),
    ),
  );
  openModal(country(code).name, body);
}

function countryRow(state: State, p: Progress): HTMLElement {
  const btn = h(
    'button',
    { class: `c-row${state.stamps[p.code] ? ' is-stamped' : ''}` },
    flagImg(p.code, 'flag flag-md'),
    h('span', { class: 'c-name' }, country(p.code).name),
    h('span', { class: 'c-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.round((p.learned / Math.max(1, p.total)) * 100)}%` })),
    h('span', { class: 'c-count num' }, state.stamps[p.code] ? 'Stamped' : `${p.learned} of ${p.total}`),
  );
  btn.addEventListener('click', () => showCountry(state, p.code));
  return h('li', {}, btn);
}

export function renderPassport(root: HTMLElement, ctx: Ctx): () => void {
  clear(root);
  const state = ctx.store.state;
  const progress = allProgress(state).filter((p) => p.total > 0).sort((a, b) => country(a.code).name.localeCompare(country(b.code).name));
  const stamped = Object.entries(state.stamps)
    .filter(([code]) => code in CONTENT.countries)
    .sort((a, b) => b[1].localeCompare(a[1]));
  const close = progress.filter((p) => !state.stamps[p.code] && p.learned > 0).sort((a, b) => b.learned / b.total - a.learned / a.total || b.learned - a.learned);
  const continents = [...new Set(progress.map((p) => country(p.code).continent))].sort();
  const page = h(
    'div',
    { class: 'page passport' },
    h('h1', {}, 'Passport'),
    h('p', { class: 'book-sub' }, h('b', { class: 'num' }, `${stamped.length} of ${progress.length}`), ' countries stamped. A stamp means you got every clue of that country right.'),
    worldMap(state, progress),
    h('h2', {}, 'Stamps'),
    stamped.length
      ? h('div', { class: 'stamp-page' }, ...stamped.map(([code, date]) => stamp(code, date)))
      : h('p', { class: 'empty' }, 'No stamps yet. Your first one comes when you have answered every clue of a country right.'),
    close.length ? [h('h2', {}, 'Almost there'), h('ul', { class: 'c-list' }, ...close.slice(0, 5).map((p) => countryRow(state, p)))] : null,
    h('h2', {}, 'All countries'),
    ...continents.map((cont) => [h('h3', { class: 'c-cont' }, cont), h('ul', { class: 'c-list' }, ...progress.filter((p) => country(p.code).continent === cont).map((p) => countryRow(state, p)))]).flat(),
  );
  root.append(page);
  return () => undefined;
}
