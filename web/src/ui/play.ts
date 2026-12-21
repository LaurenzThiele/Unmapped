/**
 * The daily mystery: one country, its clues shown one at a time. A wrong guess shows the
 * distance and direction to the answer and reveals the next clue; finding the country stamps
 * it in the passport.
 */
import { GAME } from '../game/config';
import { CLUE_TYPE_LABEL, country, type Clue } from '../game/content';
import { exactPlace, placeName, suggest, type Place } from '../game/countries';
import { COMPASS, SKIP, formatKm, judge, mysteryOf, octant, revealOrder, warmth, type Judged } from '../game/daily';
import { formatCountdown, formatDate, msUntilLocalMidnight, puzzleDate } from '../game/dates';
import { shareText } from '../game/share';
import { clear, h } from '../lib/dom';
import { isoDay, rankOf, stampFound, type StampResult } from '../state/passport';
import type { DayRecord } from '../state/storage';
import type { Ctx } from './context';
import { devBar } from './dev';
import { flagImg } from './flag';
import { ICONS } from './icons';
import { loadWorld } from './minimap';
import { road } from './road';
import { tipCard } from './round';
import { play } from './sound';
import { toast } from './toast';
import { renderVisual } from './visuals';

const NS = 'http://www.w3.org/2000/svg';

export function record(ctx: Ctx, n: number): DayRecord {
  const st = ctx.store.state;
  const answer = mysteryOf(n);
  const rec = st.daily[n];
  // a record from before a content change can name another country: keep it if it was played
  if (rec && (rec.country === answer || rec.guesses.length || rec.done)) return rec;
  return (st.daily[n] = { n, country: answer, guesses: [], done: false, found: false });
}

async function share(text: string): Promise<void> {
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text });
      return;
    }
    await navigator.clipboard.writeText(text);
    toast('Result copied to the clipboard');
  } catch (err) {
    if ((err as Error).name === 'AbortError') return;
    console.warn('unmapped: share failed', err);
    toast('Could not copy. Select the text above and copy it yourself.');
  }
}

/** A row of the guess log: flag, name, distance, a compass arrow and a heat bar. */
function guessRow(g: Judged): HTMLElement {
  if (g.code === SKIP) return h('li', { class: 'g-row is-skip' }, h('span', { class: 'g-name' }, 'Skipped to the next clue'));
  const w = Number.isFinite(g.km) ? warmth(g.km) : 0;
  const dir = COMPASS[octant(g.deg)] ?? '';
  return h(
    'li',
    { class: `g-row${g.hit ? ' is-hit' : ''}`, style: `--w:${g.hit ? 1 : w.toFixed(3)}` },
    flagImg(g.code),
    h('span', { class: 'g-name' }, placeName(g.code)),
    g.hit ? h('b', { class: 'g-km' }, 'Found it') : h('span', { class: 'g-km num' }, formatKm(g.km)),
    g.hit
      ? h('span', { class: 'g-dir', 'aria-hidden': 'true' }, '✓')
      : h('span', { class: 'g-dir', title: dir, style: `--deg:${g.deg}deg` }, h('i', { 'aria-hidden': 'true' }, '↑'), h('span', { class: 'sr-only' }, `go ${dir}`)),
    h('span', { class: 'g-heat', 'aria-hidden': 'true' }, h('i', {})),
  );
}

/** World map with the guessed countries coloured by how close they were. */
function guessMap(guesses: readonly Judged[], answer: string, reveal: boolean): HTMLElement {
  const box = h('div', { class: 'g-map', 'aria-hidden': 'true' });
  loadWorld()
    .then((wd) => {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', `0 10 ${wd.w} ${wd.h - 10}`);
      const byCode = new Map(guesses.filter((g) => g.code !== SKIP).map((g) => [g.code, g]));
      for (const [code, c] of Object.entries(wd.countries)) {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', c.d);
        const g = byCode.get(code);
        const hit = g?.hit || (reveal && code === answer);
        p.setAttribute('class', hit ? 'g-land g-hit' : g ? 'g-land g-guess' : 'g-land');
        if (g && !g.hit) p.style.setProperty('--w', String(warmth(g.km)));
        svg.append(p);
      }
      box.append(svg);
    })
    .catch((err) => console.warn('unmapped: world map', err));
  return box;
}

function countdownEl(): HTMLElement {
  const el = h('span', { class: 'countdown num' }, formatCountdown(msUntilLocalMidnight(new Date())));
  const timer = window.setInterval(() => {
    if (!el.isConnected) return window.clearInterval(timer);
    el.textContent = formatCountdown(msUntilLocalMidnight(new Date()));
  }, 1000);
  return el;
}

function clueArt(clue: Clue, label: string): HTMLElement {
  return h('div', { class: 'clue-art', html: renderVisual(clue.visual, label) });
}

function stampLine(name: string, k: number, res: StampResult): string {
  if (!res) return '';
  if (res.kind === 'upgrade') return `Your ${name} stamp goes up from ${res.from.name} to ${res.rank.name}.`;
  if (res.kind === 'kept') return `Your ${name} stamp stays ${res.rank.name}, from a quicker find before.`;
  return `${k} of ${GAME.guesses} guesses: ${/^[AEIOU]/.test(res.rank.name) ? 'an' : 'a'} ${res.rank.name} stamp for ${name}.`;
}

export function renderSummary(root: HTMLElement, ctx: Ctx, rec: DayRecord, result?: StampResult): void {
  const pal = ctx.store.state.settings.palette;
  const answer = rec.country;
  const c = country(answer);
  const clues = revealOrder(answer, rec.n);
  const judged = rec.guesses.map((g) => judge(g, answer));
  const text = shareText(rec.n, judged, rec.found, pal);
  const k = rec.guesses.length;
  const shareBtn = h('button', { class: 'btn btn-primary btn-block' }, h('span', { html: ICONS.share, class: 'btn-icon' }), 'Share your result');
  shareBtn.addEventListener('click', () => void share(text));
  const seen = Math.min(clues.length, rec.found ? k : clues.length);
  const held = ctx.store.state.stamps[answer];
  const res: StampResult = result ?? (rec.found && held ? (held.guesses < k ? { kind: 'kept', rank: rankOf(held.guesses) } : { kind: 'new', rank: rankOf(k) }) : null);
  const rank = rec.found ? rankOf(k) : null;
  root.append(
    h(
      'section',
      { class: 'summary page' },
      h('div', { class: 'game-top' }, h('span', { class: 'game-title' }, `Mystery #${rec.n}`), h('span', { class: 'game-date' }, formatDate(puzzleDate(rec.n)))),
      road({ guesses: rec.guesses, answer, done: true, clues: clues.length }),
      h(
        'div',
        { class: `result${rank ? ` is-found rank-${rank.ink}` : ''}` },
        h('div', { class: 'result-stamp' }, flagImg(answer, 'flag flag-md'), h('b', {}, c.name), rank ? h('small', {}, rank.name) : null),
        h('h1', { class: 'result-title' }, rec.found ? (k === 1 ? 'First clue!' : `Found it in ${k}`) : 'Not this time'),
        h(
          'p',
          { class: 'summary-verdict' },
          rec.found
            ? stampLine(c.name, k, res)
            : `It was ${c.name}. The clues below show what gave it away.`,
        ),
      ),
      judged.length ? h('ol', { class: 'g-log' }, ...[...judged].reverse().map(guessRow)) : null,
      guessMap(judged, answer, true),
      h('pre', { class: 'share-text' }, text),
      shareBtn,
      h('p', { class: 'fineprint' }, 'Next mystery in ', countdownEl()),
      devBar(ctx),
      h('h2', { class: 'tips-title' }, `${c.name}’s clues${seen < clues.length ? ` (you needed ${seen} of ${clues.length})` : ''}`),
      ...clues.map((cl, i) => h('div', { class: 'tip-pair' }, clueArt(cl, `Clue ${i + 1} for ${c.name}`), tipCard(cl, false))),
      h('div', { class: 'home-links' }, h('a', { class: 'btn btn-ghost', href: '#/practice' }, 'Practise clues'), h('a', { class: 'btn btn-ghost', href: '#/passport' }, 'Your passport')),
    ),
  );
}

export function renderPlay(root: HTMLElement, ctx: Ctx): () => void {
  const n = ctx.today;
  clear(root);
  const rec = record(ctx, n);
  if (rec.done) {
    renderSummary(root, ctx, rec);
    return () => undefined;
  }
  const answer = rec.country;
  const clues = revealOrder(answer, n);
  let shown = Math.min(rec.guesses.length, clues.length - 1);

  const roadBox = h('div', {});
  const art = h('div', { class: 'clue-art' });
  const meta = h('p', { class: 'clue-meta' });
  const card = h('div', { class: 'clue-card' }, art, meta);
  const log = h('ol', { class: 'g-log', 'aria-label': 'Your guesses' });
  const mapBox = h('div', { class: 'map-box' });

  const id = 'mystery-guess';
  const input = h('input', {
    id,
    class: 'guess-input',
    type: 'text',
    role: 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': 'false',
    'aria-controls': `${id}-list`,
    autocomplete: 'off',
    autocapitalize: 'words',
    spellcheck: 'false',
    placeholder: 'Type a country',
  });
  const list = h('ul', { id: `${id}-list`, class: 'sugg', role: 'listbox', 'aria-label': 'Countries', hidden: true });
  const status = h('p', { class: 'guess-status', role: 'status' });
  const left = h('p', { class: 'tries' });
  const nextClue = h('button', { class: 'btn-link skip', type: 'button' }, 'Show next clue');
  const form = h(
    'form',
    { class: 'guess', autocomplete: 'off' },
    h('label', { class: 'sr-only', for: id }, 'Your guess: a country'),
    h('div', { class: 'guess-box' }, input, list),
    status,
    h('div', { class: 'guess-foot' }, left, nextClue),
  );

  root.append(
    h(
      'div',
      { class: 'game page mystery' },
      h('div', { class: 'game-top' }, h('span', { class: 'game-title' }, `Mystery #${n}`), h('span', { class: 'game-date' }, `${clues.length} clues, ${GAME.guesses} guesses`)),
      roadBox,
      h('div', { class: 'm-round' }, h('div', { class: 'm-col' }, card, mapBox), h('div', { class: 'm-col' }, h('h1', { class: 'clue-prompt' }, 'Which country is this?'), form, log)),
    ),
  );

  const judged = (): Judged[] => rec.guesses.map((g) => judge(g, answer));

  const drawRoad = (): void => {
    roadBox.replaceChildren(road({ guesses: rec.guesses, answer, done: false, clues: clues.length, current: rec.guesses.length >= clues.length ? rec.guesses.length : shown, onPick: (i) => showClue(i) }));
  };

  const showClue = (i: number): void => {
    shown = i;
    const c = clues[i];
    art.innerHTML = renderVisual(c.visual, `Clue ${i + 1}: ${CLUE_TYPE_LABEL[c.type].toLowerCase()}`);
    meta.textContent = `Clue ${i + 1} of ${clues.length}, ${CLUE_TYPE_LABEL[c.type].toLowerCase()}`;
    card.classList.remove('flip');
    void card.offsetWidth;
    card.classList.add('flip');
    drawRoad();
  };

  const drawLeft = (): void => {
    const l = GAME.guesses - rec.guesses.length;
    left.textContent = `${l} guess${l === 1 ? '' : 'es'} left`;
  };

  const drawLog = (): void => {
    const js = judged();
    log.replaceChildren(...[...js].reverse().map(guessRow));
    mapBox.replaceChildren(js.length ? guessMap(js, answer, false) : '');
  };

  const finish = (found: boolean): void => {
    rec.done = true;
    rec.found = found;
    const stamped = stampFound(ctx.store.state, rec, isoDay(new Date()));
    ctx.store.save();
    play(found ? 'finish' : 'bad');
    clear(root);
    renderSummary(root, ctx, rec, stamped);
    window.scrollTo(0, 0);
  };

  const guess = (code: string): void => {
    if (code !== SKIP && rec.guesses.includes(code)) {
      status.textContent = 'You already tried that one.';
      return;
    }
    status.textContent = '';
    rec.guesses.push(code);
    ctx.store.save();
    if (code === answer) return finish(true);
    if (rec.guesses.length >= GAME.guesses) return finish(false);
    if (code !== SKIP) play('bad');
    drawLog();
    drawLeft();
    showClue(Math.min(rec.guesses.length, clues.length - 1));
    input.focus();
  };

  // ---- combobox: type, pick from the suggestions
  let items: Place[] = [];
  let active = -1;
  const close = (): void => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  };
  const highlight = (i: number): void => {
    active = i;
    [...list.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === i)));
    if (i >= 0) input.setAttribute('aria-activedescendant', `${id}-o${i}`);
    else input.removeAttribute('aria-activedescendant');
  };
  input.addEventListener('input', () => {
    items = suggest(input.value).filter((p) => !rec.guesses.includes(p.code));
    list.replaceChildren(
      ...items.map((p, i) => {
        const li = h('li', { id: `${id}-o${i}`, role: 'option', 'aria-selected': 'false', class: 'sugg-item' }, flagImg(p.code), h('span', {}, p.name));
        // mousedown, so the input keeps focus and the pick lands before blur closes the list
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
      // Enter on an empty box passes to the next clue, like the button
      if (input.value.trim()) status.textContent = 'Pick a country from the list.';
      else guess(SKIP);
      return;
    }
    input.value = '';
    guess(pick.code);
  });
  nextClue.addEventListener('click', () => {
    guess(SKIP);
    input.focus();
  });

  drawLog();
  drawLeft();
  showClue(shown);
  if (matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
  return () => undefined;
}
