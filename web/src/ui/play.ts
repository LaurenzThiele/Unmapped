/** The game screen: clues, guess map, round result, and the end-of-game summary. */
import { GAME } from '../game/config';
import { formatCountdown, msUntilLocalMidnight } from '../game/dates';
import { compass, type LonLat } from '../game/geo';
import {
  clueUrl,
  loadDay,
  loadPracticeChunk,
  pickPractice,
  roundId,
  type Puzzle,
  type Round,
} from '../game/puzzle';
import { canReveal, guess, newGame, nextClueCost, reveal, type Outcome } from '../game/session';
import { roundCap } from '../game/scoring';
import { shareText, square } from '../game/share';
import { clear, countUp, h } from '../lib/dom';
import type { GameRecord, Mode } from '../state/storage';
import { CLUES } from './clues';
import { miniStrip } from './home';
import type { Ctx } from './context';
import { showStats } from './dialogs';
import { formatDistance, formatNumber, formatTemp, MONTHS } from './format';
import { GameMap } from './map';
import { play } from './sound';
import { toast } from './toast';

type Cleanup = () => void;

const DIRECTIONS: Record<string, string> = {
  N: 'north',
  NE: 'north-east',
  E: 'east',
  SE: 'south-east',
  S: 'south',
  SW: 'south-west',
  W: 'west',
  NW: 'north-west',
};

function scoreClass(base: number): string {
  if (base >= 80) return 's-good';
  if (base >= 50) return 's-ok';
  if (base >= 20) return 's-meh';
  return 's-bad';
}

async function loadPuzzle(ctx: Ctx, mode: Mode, n: number | null): Promise<Puzzle> {
  if (mode !== 'practice' && n !== null) return loadDay(n);
  const k = Math.floor(Math.random() * ctx.index.practice_chunks);
  const pool = await loadPracticeChunk(k);
  const seen = new Set(ctx.store.state.practice.seen);
  return { n: null, rounds: pickPractice(pool, Math.random, seen) };
}

function getRecord(ctx: Ctx, mode: Mode, n: number | null): GameRecord {
  const s = ctx.store.state;
  if (mode === 'daily' && n !== null) return s.daily[n] ?? newGame('daily', n);
  if (mode === 'archive' && n !== null) return s.archive[n] ?? newGame('archive', n);
  return newGame('practice', null);
}

function saveRecord(ctx: Ctx, g: GameRecord): void {
  const s = ctx.store.state;
  if (g.mode === 'daily' && g.n !== null) s.daily[g.n] = g;
  else if (g.mode === 'archive' && g.n !== null) s.archive[g.n] = g;
  else s.practice.current = null; // practice games are not resumable
  ctx.store.save();
}

export async function renderGame(root: HTMLElement, ctx: Ctx, mode: Mode, n: number | null): Promise<Cleanup> {
  clear(root);
  root.append(h('div', { class: 'loading', role: 'status' }, 'Loading the puzzle…'));
  let puzzle: Puzzle;
  try {
    puzzle = await loadPuzzle(ctx, mode, n);
  } catch (err) {
    console.error(err);
    clear(root);
    root.append(
      h(
        'div',
        { class: 'page' },
        h('div', { class: 'error-box' }, h('h2', {}, 'This puzzle could not be loaded'), h('p', {}, 'Check your connection and try again.'), h('a', { class: 'btn', href: '#/' }, 'Back')),
      ),
    );
    return () => undefined;
  }
  let game = getRecord(ctx, mode, n);
  const timers: number[] = [];
  let map: GameMap | null = null;
  const cleanup: Cleanup = () => {
    timers.forEach((t) => window.clearInterval(t));
    timers.length = 0;
    map?.destroy();
    map = null;
  };

  if (game.done) {
    renderSummary(root, ctx, puzzle, game, timers);
    return cleanup;
  }

  clear(root);
  const pips = h('div', { class: 'round-pips', 'aria-hidden': 'true' });
  const roundLabel = h('span', { class: 'round-label' });
  const roundMult = h('span', { class: 'round-mult' });
  const capEl = h('span', { class: 'cap', 'aria-live': 'polite' });
  const roundbar = h('div', { class: 'roundbar' }, pips, roundLabel, roundMult, capEl);
  const tabClues = h('button', { role: 'tab', 'aria-selected': 'true', id: 'tab-clues' }, 'Clues');
  const tabMap = h('button', { role: 'tab', 'aria-selected': 'false', id: 'tab-map' }, 'Map');
  const seg = h('div', { class: 'seg', role: 'tablist' }, tabClues, tabMap);
  const paneClues = h('section', { class: 'pane pane-clues', 'aria-label': 'Clues' });
  const mapBox = h('div', { class: 'map-box' });
  const mapHint = h('div', { class: 'map-hint' }, 'Loading map…');
  const thumb = h('button', { class: 'map-thumb', 'aria-label': 'Back to the clues' }, h('img', { alt: '' }));
  const confirmBtn = h('button', { class: 'btn btn-primary map-confirm', disabled: true }, 'Confirm guess');
  const centreBtn = h('button', { class: 'sr-only', type: 'button' }, 'Place the guess at the centre of the map');
  mapBox.append(mapHint, thumb, confirmBtn, centreBtn);
  const paneMap = h('section', { class: 'pane pane-map', 'aria-label': 'Guess map' }, mapBox);
  const panes = h('div', { class: 'panes', 'data-tab': 'clues' }, paneClues, paneMap);
  const wrap = h('div', { class: 'game' }, h('div', {}, roundbar, seg), panes);
  root.append(wrap);

  map = new GameMap(mapBox);
  const gm = map;
  void gm.whenReady().then(() => (mapHint.textContent = 'Tap the map to place your guess'));
  const setTab = (tab: 'clues' | 'map' | 'result'): void => {
    panes.dataset.tab = tab;
    tabClues.setAttribute('aria-selected', String(tab === 'clues'));
    tabMap.setAttribute('aria-selected', String(tab === 'map'));
    seg.style.display = tab === 'result' ? 'none' : '';
    requestAnimationFrame(() => gm.resize());
  };
  tabClues.addEventListener('click', () => setTab('clues'));
  tabMap.addEventListener('click', () => setTab('map'));
  thumb.addEventListener('click', () => setTab('clues'));

  let pending: LonLat | null = null;
  let viewing = 0;
  let fresh = -1; // index of a clue revealed just now, for the fill animation

  const startRound = (): void => {
    const i = game.rounds.length;
    const round = puzzle.rounds[i];
    pending = null;
    viewing = game.revealed - 1;
    confirmBtn.disabled = true;
    confirmBtn.hidden = false;
    mapHint.hidden = false;
    thumb.hidden = false;
    clear(pips);
    for (let k = 0; k < GAME.rounds; k++) pips.append(h('span', { class: `pip${k < i ? ' done' : k === i ? ' now' : ''}` }));
    roundLabel.textContent = `Round ${i + 1} of ${GAME.rounds}`;
    roundMult.textContent = `×${GAME.round_multipliers[i]}`;
    void gm.reset();
    gm.enableGuessing((p) => {
      pending = p;
      confirmBtn.disabled = false;
      mapHint.hidden = true;
      play('pin');
    });
    renderClues(round);
    setTab('clues');
  };

  const updateCap = (): void => {
    capEl.innerHTML = '';
    capEl.append(h('small', {}, 'max '), String(roundCap(game.revealed, GAME)), h('small', {}, ' pts'));
  };

  const renderClues = (round: Round): void => {
    clear(paneClues);
    updateCap();
    const meta = CLUES[viewing];
    const img = h('img', {
      class: 'enter',
      src: clueUrl(round.clues[viewing]),
      alt: `Clue ${viewing + 1} of ${CLUES.length}: ${meta.title.toLowerCase()}. ${meta.hint}`,
      width: 480,
      height: 480,
      decoding: 'async',
    });
    (thumb.querySelector('img') as HTMLImageElement).src = clueUrl(round.clues[viewing]);
    const card = h(
      'div',
      { class: 'clue-card' },
      h(
        'div',
        { class: 'clue-head' },
        h('span', { class: `chip k${viewing + 1}`, 'aria-hidden': 'true' }),
        h('h2', {}, meta.title),
        h('span', { class: 'clue-no' }, `clue ${viewing + 1} of ${CLUES.length}`),
      ),
      h('div', { class: 'clue-img-wrap' }, img),
      h('p', { class: 'clue-hint' }, meta.hint),
      meta.legend
        ? h('div', { class: 'legend' }, ...meta.legend.map((l) => h('span', {}, h('i', { style: `background:${l.colour}` }), l.label)))
        : null,
      meta.ramp
        ? h('div', { class: 'ramp' }, h('div', { class: 'ramp-bar', style: `background:${meta.ramp.gradient}` }), h('div', { class: 'ramp-ends' }, h('span', {}, meta.ramp.low), h('span', {}, meta.ramp.high)))
        : null,
    );
    const tabs = h('div', { class: 'clue-tabs strip', 'aria-label': 'Revealed clues' });
    CLUES.forEach((c, k) => {
      if (k < game.revealed) {
        const b = h(
          'button',
          { class: `clue-tab cell on k${k + 1}${k === fresh ? ' fresh' : ''}`, 'aria-label': `Show clue ${k + 1}: ${c.title}`, 'aria-current': String(k === viewing) },
          h('span', { class: 'full' }, c.title),
          h('span', { class: 'short', 'aria-hidden': 'true' }, String(k + 1)),
        );
        b.addEventListener('click', () => {
          viewing = k;
          renderClues(round);
        });
        tabs.append(b);
      } else {
        tabs.append(h('div', { class: 'clue-tab cell locked', 'aria-hidden': 'true' }, `−${GAME.clue_caps[k - 1] - GAME.clue_caps[k]}`));
      }
    });
    const cost = nextClueCost(game);
    const revealBtn = h(
      'button',
      { class: 'btn btn-block', disabled: !canReveal(game) },
      canReveal(game) ? [`Reveal ${CLUES[game.revealed].title.toLowerCase()}`, h('small', {}, `−${cost}`, h('span', { class: 'pts-word' }, ' pts'))] : 'All clues revealed',
    );
    revealBtn.addEventListener('click', () => {
      game = reveal(game);
      viewing = game.revealed - 1;
      fresh = viewing;
      saveRecord(ctx, game);
      play('reveal');
      renderClues(round);
      fresh = -1;
    });
    const toMap = h('button', { class: 'btn btn-primary btn-block guess-btn' }, 'Guess on the map');
    toMap.addEventListener('click', () => setTab('map'));
    const actions = h('div', { class: 'actions' }, revealBtn, h('div', { class: 'mobile-only' }, toMap));
    paneClues.append(card, tabs, actions);
    // preload the next clue so revealing it feels instant
    if (game.revealed < round.clues.length) {
      const pre = new Image();
      pre.src = clueUrl(round.clues[game.revealed]);
    }
  };

  centreBtn.addEventListener('click', () => {
    const c = gm.map.getCenter().wrap();
    pending = [c.lng, c.lat];
    gm.setGuess(pending);
    confirmBtn.disabled = false;
    confirmBtn.focus();
  });

  confirmBtn.addEventListener('click', () => {
    if (!pending) return;
    const i = game.rounds.length;
    const round = puzzle.rounds[i];
    const res = guess(game, puzzle, pending);
    game = res.game;
    recordDiscovery(ctx, round, res.outcome);
    saveRecord(ctx, game);
    confirmBtn.hidden = true;
    mapHint.hidden = true;
    thumb.hidden = true;
    const b = res.outcome.record.base;
    play(b >= 80 ? 'good' : b >= 50 ? 'ok' : 'bad');
    void gm.showResult(res.outcome.record.guess, round.answer.rings, round.answer.bbox, res.outcome.result.nearest, res.outcome.result.inside, round.answer.centre);
    renderResult(round, res.outcome, i);
    setTab('result');
  });

  const renderResult = (round: Round, o: Outcome, i: number): void => {
    clear(paneClues);
    const units = ctx.store.state.settings.units;
    const r = o.record;
    const dir = compass(o.result.bearing);
    const badge = h('div', { class: `score-badge ${scoreClass(r.base)}`, 'aria-hidden': 'true' }, '0');
    countUp(badge, r.base, 700);
    const line = o.result.inside ? 'Spot on: inside the district' : `${formatDistance(r.km, units)} off: it lies ${DIRECTIONS[dir.label]} of your guess`;
    const par = round.par;
    const parText = r.clues === par ? 'right on par' : r.clues < par ? `${par - r.clues} under par` : `${r.clues - par} over par`;
    const last = i + 1 >= GAME.rounds;
    const next = h('button', { class: 'btn btn-primary btn-block next-btn' }, last ? 'See your score' : 'Next round');
    next.addEventListener('click', () => {
      if (last) {
        cleanup();
        play('finish');
        renderSummary(root, ctx, puzzle, game, timers);
        window.scrollTo(0, 0);
      } else {
        startRound();
        window.scrollTo(0, 0);
      }
    });
    paneClues.append(
      h(
        'div',
        { class: 'result', role: 'region', 'aria-label': 'Round result' },
        h(
          'div',
          { class: 'result-top' },
          badge,
          h(
            'div',
            {},
            h('div', { class: 'result-line' }, line),
            h('div', { class: 'result-sub' }, `${r.base} of a possible ${o.cap}, ×${GAME.round_multipliers[i]} = ${r.points} points`),
          ),
        ),
        h('div', { class: 'result-clues' }, miniStrip(r.clues), h('span', {}, `${r.clues} clue${r.clues > 1 ? 's' : ''}, par ${par}: ${parText}`)),
        placeCard(round, units),
        next,
      ),
    );
    next.focus({ preventScroll: true });
  };

  startRound();
  return cleanup;
}

function recordDiscovery(ctx: Ctx, round: Round, o: Outcome): void {
  const s = ctx.store.state;
  const id = roundId(round);
  const prev = s.discovered[id];
  if (!prev || prev.base < o.record.base) {
    s.discovered[id] = { centre: round.answer.centre, name: round.card.name, country: round.card.country, base: o.record.base, when: new Date().toISOString() };
  }
}

export function placeCard(round: Round, units: 'km' | 'mi'): HTMLElement {
  const c = round.card;
  const where = [c.region && c.region !== c.name ? c.region : null, c.country].filter(Boolean).join(', ');
  const area = units === 'mi' ? `${formatNumber(Math.round(c.area_km2 / 2.59 / 10) * 10)} sq mi` : `${formatNumber(c.area_km2)} km²`;
  const fact = (v: string, label: string): HTMLElement => h('div', { class: 'fact' }, h('span', {}, label), h('b', {}, v));
  return h(
    'div',
    { class: 'place' },
    h('h3', { class: 'place-name' }, c.name),
    h('p', { class: 'place-where' }, where),
    h('p', { class: 'place-level' }, c.level.charAt(0).toUpperCase() + c.level.slice(1)),
    h(
      'div',
      { class: 'facts' },
      fact(formatNumber(c.population), 'People (approx.)'),
      fact(area, 'Area'),
      fact(`${formatTemp(c.warmest.tas)} / ${formatTemp(c.coldest.tas)}`, `${MONTHS[c.warmest.month - 1]} / ${MONTHS[c.coldest.month - 1]}`),
      fact(`${formatNumber(c.precip_mm)} mm`, 'Rain per year'),
      fact(`${formatNumber(Math.max(0, c.elevation[0]))}–${formatNumber(c.elevation[1])} m`, 'Elevation'),
      fact(c.main_place ?? '—', 'Best-known place'),
    ),
    h('p', { class: 'why' }, c.why),
    h(
      'div',
      { class: 'links' },
      h('a', { href: c.links.wikipedia, target: '_blank', rel: 'noopener' }, 'Wikipedia ↗'),
      h('a', { href: c.links.osm, target: '_blank', rel: 'noopener' }, 'OpenStreetMap ↗'),
      c.links.main_place && c.main_place ? h('a', { href: c.links.main_place, target: '_blank', rel: 'noopener' }, `${c.main_place} ↗`) : null,
    ),
  );
}

function renderSummary(root: HTMLElement, ctx: Ctx, puzzle: Puzzle, game: GameRecord, timers: number[]): void {
  clear(root);
  const s = ctx.store.state;
  if (game.mode === 'practice') {
    s.practice.played += 1;
    s.practice.best = Math.max(s.practice.best, game.total);
    s.practice.seen = [...s.practice.seen, ...puzzle.rounds.map(roundId)].slice(-300);
    ctx.store.save();
  }
  const palette = s.settings.palette;
  const units = s.settings.units;
  const text = shareText({
    n: game.mode === 'practice' ? null : game.n,
    total: game.total,
    bases: game.rounds.map((r) => r.base),
    clues: game.rounds.map((r) => r.clues),
    palette,
    archive: game.mode === 'archive',
  });
  const totalEl = h('div', { class: 'total-num', 'aria-live': 'polite' }, '0');
  countUp(totalEl, game.total, 1100);
  const max = GAME.round_multipliers.reduce((a, b) => a + b, 0) * GAME.clue_caps[0];
  const title = game.mode === 'daily' ? `Puzzle #${game.n}` : game.mode === 'archive' ? `Archive #${game.n}` : 'Practice';
  const rows = h(
    'div',
    { class: 'rows' },
    ...game.rounds.map((r, i) =>
      h(
        'div',
        { class: 'row' },
        h('span', { class: `row-sq ${scoreClass(r.base)}`, 'aria-hidden': 'true', title: square(r.base, palette) }),
        h(
          'div',
          {},
          h('div', { class: 'row-name' }, r.name),
          h('div', { class: 'row-sub' }, h('span', {}, `${r.country}, ${r.km === 0 ? 'inside' : formatDistance(r.km, units)}`), miniStrip(r.clues)),
        ),
        h('div', { class: 'row-pts' }, String(r.points), h('small', {}, `×${GAME.round_multipliers[i]}`)),
      ),
    ),
  );
  const shareBtn = h('button', { class: 'btn btn-primary btn-block share-btn' }, 'Share result');
  shareBtn.addEventListener('click', () => void share(text));
  const countdown = h('span', { class: 'countdown' }, formatCountdown(msUntilLocalMidnight(new Date())));
  if (game.mode === 'daily') {
    timers.push(
      window.setInterval(() => {
        const ms = msUntilLocalMidnight(new Date());
        countdown.textContent = formatCountdown(ms);
        if (ms < 1000) location.reload();
      }, 1000),
    );
  }
  const statsBtn = h('button', { class: 'btn btn-ghost' }, 'Statistics');
  statsBtn.addEventListener('click', () => showStats(ctx));
  root.append(
    h(
      'div',
      { class: 'summary' },
      h('div', { class: 'total' }, h('h1', {}, title), totalEl, h('div', { class: 'total-max' }, `out of ${formatNumber(max)}`)),
      rows,
      h('pre', { class: 'share-preview', 'aria-label': 'Share text' }, text),
      shareBtn,
      game.mode === 'daily' ? h('p', { class: 'fineprint' }, 'Next puzzle in ', countdown) : null,
      h('div', { class: 'home-links' }, statsBtn, h('a', { class: 'btn btn-ghost', href: '#/discovered' }, 'Your map')),
      h('div', { class: 'home-links' }, h('a', { class: 'btn btn-ghost', href: '#/practice' }, 'Practice'), h('a', { class: 'btn btn-ghost', href: '#/archive' }, 'Archive')),
    ),
  );
}

async function share(text: string): Promise<void> {
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  if (nav.share && coarse) {
    try {
      await nav.share({ text });
      return;
    } catch (err) {
      if ((err as DOMException).name === 'AbortError') return;
      console.warn('unmapped: share sheet failed, copying instead', err);
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied to clipboard');
  } catch (err) {
    console.warn('unmapped: clipboard unavailable', err);
    toast('Copy the text above to share');
  }
}
