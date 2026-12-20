// Prototype (design mock-up): "mystery country of the day". One country, its clues shown one at a
// time; a wrong guess tells the distance and direction to the answer and reveals the next clue.
// Served at /Unmapped/mystery.html. Not wired into the main game yet.
import './styles/main.css';
import './styles/mystery.css';
import { CLUE_TYPE_LABEL, CONTENT, country, type Clue } from './game/content';
import { exactPlace, placeName, suggest, type Place } from './game/countries';
import { puzzleNumber } from './game/dates';
import { rng, shuffle } from './game/rng';
import geoRaw from './generated/geo.json';
import { h } from './lib/dom';
import { flagImg } from './ui/flag';
import { loadWorld } from './ui/minimap';
import { tipCard } from './ui/round';
import { renderVisual } from './ui/visuals';

interface Geo {
  lat: number;
  lon: number;
  region?: string;
  subregion?: string;
  drive?: 'left' | 'right';
}
const GEO = geoRaw as Record<string, Geo>;

const MAX_GUESSES = 6;
const NS = 'http://www.w3.org/2000/svg';

// ------------------------------------------------------------------ the day's mystery

/** Countries that can be a mystery: at least 4 clues and a known position. */
const CANDIDATES = Object.keys(CONTENT.countries)
  .filter((cc) => CONTENT.clues.filter((c) => c.country === cc).length >= 4 && GEO[cc])
  .sort();

function mysteryOf(n: number): string {
  const order = shuffle(CANDIDATES, rng('mystery-v1'));
  return order[(n - 1 + order.length * 100) % order.length];
}

/** The clues in reveal order: hardest first, and no two of the same type in a row when it can help. */
function revealOrder(cc: string, n: number): Clue[] {
  const own = shuffle(
    CONTENT.clues.filter((c) => c.country === cc),
    rng(`mystery-v1:${n}`),
  ).sort((a, b) => b.difficulty - a.difficulty);
  const out: Clue[] = [];
  while (own.length) {
    const i = own.findIndex((c) => c.type !== out[out.length - 1]?.type);
    out.push(...own.splice(i < 0 ? 0 : i, 1));
  }
  return out.slice(0, MAX_GUESSES);
}

/** Extra hints once the clues run out (text only). */
function extraHints(cc: string): string[] {
  const g = GEO[cc];
  const out: string[] = [];
  if (g.subregion || g.region) out.push(`It’s in ${g.subregion ?? g.region}.`);
  if (g.drive) out.push(`Traffic keeps to the ${g.drive}.`);
  return out;
}

// ------------------------------------------------------------------ distance and direction

const rad = (d: number): number => (d * Math.PI) / 180;

function distanceKm(a: Geo, b: Geo): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
}

/** Initial bearing from a to b, degrees clockwise from north. */
function bearing(a: Geo, b: Geo): number {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const octant = (deg: number): number => Math.round(deg / 45) % 8;

/** 0 (other side of the world) to 1 (right there). */
const warmth = (km: number): number => Math.max(0, 1 - km / 12000) ** 1.6;

interface Guess {
  code: string;
  km: number;
  deg: number;
}

function judge(code: string, answer: string): Guess {
  const a = GEO[code];
  const b = GEO[answer];
  if (code === answer || !a || !b) return { code, km: 0, deg: 0 };
  return { code, km: distanceKm(a, b), deg: bearing(a, b) };
}

const fmtKm = (km: number): string => `${Math.round(km / 10) * 10 < 1000 ? Math.round(km / 10) * 10 : (Math.round(km / 100) * 100).toLocaleString('en-GB')} km`;

// ------------------------------------------------------------------ page

const root = document.getElementById('app')!;
const params = new URLSearchParams(location.search);
const today = puzzleNumber(new Date());
let n = today + Number(params.get('skip') ?? 0);

function render(): void {
  const answer = mysteryOf(n);
  const clues = revealOrder(answer, n);
  const hints = extraHints(answer);
  const guesses: Guess[] = [];
  let shown = 0; // index of the clue on screen
  let over = false;

  const stopsEl = h('ol', { class: 'm-road', 'aria-label': 'Clues' });
  const art = h('div', { class: 'clue-art' });
  const meta = h('p', { class: 'clue-meta' });
  const card = h('div', { class: 'clue-card m-card' }, art, meta);
  const hintEl = h('p', { class: 'm-hint', hidden: true });
  const log = h('ol', { class: 'm-log', 'aria-label': 'Your guesses' });
  const mapBox = h('div', { class: 'm-map', 'aria-hidden': 'true' });
  const after = h('div', { class: 'm-after' });

  const input = h('input', {
    class: 'guess-input',
    type: 'text',
    role: 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': 'false',
    'aria-controls': 'm-list',
    'aria-label': 'Your guess: a country',
    autocomplete: 'off',
    spellcheck: 'false',
    placeholder: 'Guess the country',
  });
  const list = h('ul', { id: 'm-list', class: 'sugg', role: 'listbox', hidden: true });
  const status = h('p', { class: 'guess-status', role: 'status' });
  const left = h('p', { class: 'tries' });
  const giveUp = h('button', { class: 'btn-link skip', type: 'button' }, 'Show me');
  const form = h('form', { class: 'guess', autocomplete: 'off' }, h('div', { class: 'guess-box' }, input, list), status, h('div', { class: 'guess-foot' }, left, giveUp));

  const another = h('button', { class: 'btn btn-ghost dev-btn', type: 'button' }, 'Another mystery');
  another.addEventListener('click', () => {
    n += 1;
    render();
  });

  root.replaceChildren(
    h(
      'div',
      { class: 'm-page' },
      h(
        'header',
        { class: 'm-top' },
        h('div', {}, h('span', { class: 'game-title' }, `Mystery #${n}`), h('span', { class: 'game-date' }, ' · one country, up to six clues')),
        h('span', { class: 'm-proto' }, 'Prototype'),
      ),
      stopsEl,
      h('div', { class: 'm-grid' }, h('div', { class: 'm-left' }, card, hintEl, mapBox), h('div', { class: 'm-right' }, h('h1', { class: 'clue-prompt' }, 'Where are we?'), form, log)),
      after,
      h('div', { class: 'dev-bar' }, h('span', { class: 'dev-label' }, 'Prototype tools'), another),
      h(
        'p',
        { class: 'fineprint' },
        'Country data from ',
        h('a', { href: 'https://github.com/mledoze/countries' }, 'world-countries'),
        ' by Mohammed Le Doze (ODbL 1.0); driving side from ',
        h('a', { href: 'https://github.com/samayo/country-json' }, 'country-json'),
        ' by Samson Daniel (MIT). Flags: flag-icons (MIT).',
      ),
    ),
  );

  // --- the road of clues
  const drawStops = (): void => {
    stopsEl.replaceChildren(
      ...Array.from({ length: MAX_GUESSES }, (_, i) => {
        const g = guesses[i];
        const cls = g ? (g.code === answer ? 'is-found' : 'is-miss') : i === guesses.length && !over ? 'is-now' : '';
        const b = h('button', { class: `m-stop ${cls}`, type: 'button', disabled: i > Math.max(shown, guesses.length) || (i >= clues.length && !g), 'aria-label': `Clue ${i + 1}` }, String(i + 1));
        if (g) b.append(flagImg(g.code, 'm-stop-flag'));
        b.addEventListener('click', () => {
          if (i < clues.length) show(i);
        });
        return h('li', {}, b);
      }),
    );
  };

  const show = (i: number): void => {
    shown = i;
    const c = clues[Math.min(i, clues.length - 1)];
    art.innerHTML = renderVisual(c.visual, `Clue ${i + 1}: ${CLUE_TYPE_LABEL[c.type].toLowerCase()}`);
    meta.textContent = `Clue ${Math.min(i, clues.length - 1) + 1} of ${clues.length} · ${CLUE_TYPE_LABEL[c.type].toLowerCase()}`;
    card.classList.remove('m-flip');
    void card.offsetWidth;
    card.classList.add('m-flip');
    drawStops();
  };

  // --- the map of guesses
  const mapPaths = new Map<string, SVGPathElement>();
  loadWorld()
    .then((wd) => {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', `0 10 ${wd.w} ${wd.h - 10}`);
      for (const [code, c] of Object.entries(wd.countries)) {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', c.d);
        p.setAttribute('class', 'm-land');
        svg.append(p);
        mapPaths.set(code, p);
      }
      mapBox.append(svg);
      paintMap();
    })
    .catch((err) => console.warn('unmapped: world map', err));

  const paintMap = (): void => {
    for (const g of guesses) {
      const p = mapPaths.get(g.code);
      if (!p) continue;
      p.setAttribute('class', g.code === answer ? 'm-land m-hit' : 'm-land m-guess');
      p.style.setProperty('--w', String(warmth(g.km)));
    }
    if (over) mapPaths.get(answer)?.setAttribute('class', 'm-land m-hit');
  };

  // --- guesses
  const row = (g: Guess): HTMLElement => {
    const hit = g.code === answer;
    const w = warmth(g.km);
    return h(
      'li',
      { class: `m-row${hit ? ' is-hit' : ''}`, style: `--w:${w.toFixed(3)}` },
      flagImg(g.code),
      h('span', { class: 'm-name' }, placeName(g.code)),
      hit ? h('b', { class: 'm-km' }, 'Found it') : h('span', { class: 'm-km num' }, fmtKm(g.km)),
      hit ? h('span', { class: 'm-dir' }, '🎯') : h('span', { class: 'm-dir', title: COMPASS[octant(g.deg)], style: `--deg:${g.deg}deg` }, h('i', { 'aria-hidden': 'true' }, '↑'), h('span', { class: 'sr-only' }, COMPASS[octant(g.deg)])),
      h('span', { class: 'm-heat', 'aria-hidden': 'true' }, h('i', {})),
    );
  };

  const showLeft = (): void => {
    const l = MAX_GUESSES - guesses.length;
    left.textContent = `${l} guess${l === 1 ? '' : 'es'} left`;
  };

  const finish = (found: boolean): void => {
    over = true;
    form.remove();
    drawStops();
    paintMap();
    const c = country(answer);
    const squares = guesses.map((g) => (g.code === answer ? '🟩' : warmth(g.km) > 0.6 ? '🟨' : '🟥'));
    const share = [`Unmapped mystery #${n} 🚐 ${found ? guesses.length : 'X'}/${MAX_GUESSES}`, ...guesses.map((g, i) => `${squares[i]} ${g.code === answer ? '' : `${ARROWS[octant(g.deg)]} ${fmtKm(g.km)}`}`.trimEnd())].join('\n');
    const shareBtn = h('button', { class: 'btn btn-primary' }, 'Share');
    shareBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(share);
        shareBtn.textContent = 'Copied';
      } catch {
        shareBtn.textContent = 'Could not copy';
      }
    });
    after.append(
      h(
        'section',
        { class: `m-result${found ? ' is-found' : ''}` },
        h('div', { class: 'm-result-stamp' }, flagImg(answer, 'flag flag-lg'), h('b', {}, c.name)),
        h('h2', {}, found ? (guesses.length === 1 ? 'First clue. Show-off.' : `Found it in ${guesses.length}`) : 'Not this time'),
        h('p', {}, found ? `${guesses.length} of ${MAX_GUESSES} guesses, ${Math.min(guesses.length, clues.length)} clue${guesses.length > 1 ? 's' : ''} seen.` : `It was ${c.name}. Here’s what gave it away:`),
        h('pre', { class: 'm-share' }, share),
        h('div', { class: 'm-actions' }, shareBtn),
      ),
      h('h3', { class: 'm-sub' }, `The ${clues.length} clues, and how to spot them`),
      ...clues.map((cl) => h('div', { class: 'm-tip' }, h('div', { class: 'clue-art', html: renderVisual(cl.visual, '') }), tipCard(cl, null))),
    );
    after.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const guess = (code: string): void => {
    if (over || guesses.some((g) => g.code === code)) {
      status.textContent = 'Already tried that one.';
      return;
    }
    status.textContent = '';
    const g = judge(code, answer);
    guesses.push(g);
    log.prepend(row(g));
    paintMap();
    if (code === answer) return finish(true);
    if (guesses.length >= MAX_GUESSES) return finish(false);
    showLeft();
    const k = guesses.length;
    if (k < clues.length) show(k);
    else {
      const hint = hints[k - clues.length];
      hintEl.hidden = !hint;
      hintEl.textContent = hint ? `Extra hint: ${hint}` : '';
      drawStops();
    }
    input.focus();
  };

  // --- combobox (same behaviour as the daily round)
  let items: Place[] = [];
  let active = -1;
  const close = (): void => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    active = -1;
  };
  const highlight = (i: number): void => {
    active = i;
    [...list.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === i)));
  };
  input.addEventListener('input', () => {
    items = suggest(input.value).filter((p) => !guesses.some((g) => g.code === p.code));
    list.replaceChildren(
      ...items.map((p) => {
        const li = h('li', { role: 'option', 'aria-selected': 'false', class: 'sugg-item' }, flagImg(p.code), h('span', {}, p.name));
        li.addEventListener('mousedown', (e) => {
          e.preventDefault();
          close();
          input.value = '';
          guess(p.code);
        });
        return li;
      }),
    );
    list.hidden = !items.length;
    input.setAttribute('aria-expanded', String(!list.hidden));
    highlight(items.length ? 0 : -1);
  });
  input.addEventListener('blur', () => window.setTimeout(close, 0));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && items.length) {
      e.preventDefault();
      highlight((active + 1) % items.length);
    } else if (e.key === 'ArrowUp' && items.length) {
      e.preventDefault();
      highlight((active - 1 + items.length) % items.length);
    } else if (e.key === 'Escape') close();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const pick = active >= 0 && !list.hidden ? items[active] : exactPlace(input.value);
    close();
    if (!pick) {
      if (input.value.trim()) status.textContent = 'Pick a country from the list.';
      return;
    }
    input.value = '';
    guess(pick.code);
  });
  giveUp.addEventListener('click', () => finish(false));

  show(0);
  showLeft();
}

render();
