/**
 * One round: the clue drawing and a box to type the country, with two tries. After the
 * answer, the tip card that teaches the clue. Shared by the daily puzzle and practice.
 */
import { GAME } from '../game/config';
import { CLUE_TYPE_LABEL, country, plonkitUrl, type Clue } from '../game/content';
import { exactPlace, placeName, suggest, type Place } from '../game/countries';
import { points } from '../game/daily';
import { h } from '../lib/dom';
import type { Answer } from '../state/storage';
import { flagImg } from './flag';
import { miniMap } from './minimap';
import { play } from './sound';
import { renderVisual } from './visuals';

export interface RoundOpts {
  clue: Clue;
  /** e.g. "Stop 2 of 5" */
  label: string;
  /** a wrong first guess already made in this round (reload mid-round) */
  firstGuess: string | null;
  onFirstMiss(guess: string): void;
  onAnswer(a: Answer): void;
  /** Label of the button under the tip card, and what it does. */
  next: { label: string; go(): void };
  /** Shown instead of the input when the round was already answered (reload mid-day). */
  answered?: Answer;
}

export function tipCard(clue: Clue, wrongGuess: string | null): HTMLElement {
  const c = country(clue.country);
  const url = plonkitUrl(clue.country);
  const wrong = wrongGuess && wrongGuess !== clue.country ? wrongGuess : null;
  return h(
    'section',
    { class: 'tip', 'aria-label': 'What to remember' },
    h('div', { class: 'tip-head' }, flagImg(clue.country, 'flag flag-md'), h('h3', {}, c.name), h('span', { class: 'tip-type' }, CLUE_TYPE_LABEL[clue.type])),
    miniMap(clue.country, wrong, wrong ? `${c.name} highlighted on a world map, with your guess ${placeName(wrong)}` : `${c.name} highlighted on a world map`),
    h('h4', {}, 'How to spot it'),
    h('p', {}, clue.tip),
    h('h4', {}, 'Don’t confuse it with'),
    h('p', {}, clue.confuse),
    url ? h('a', { class: 'tip-link', href: url, target: '_blank', rel: 'noopener' }, `More ${c.name} clues on Plonk It ↗`) : null,
  );
}

let uid = 0;

export function renderRound(root: HTMLElement, o: RoundOpts): void {
  const { clue } = o;
  const id = `guess-${++uid}`;
  const card = h(
    'div',
    { class: 'clue-card' },
    h('div', { class: 'clue-art', html: renderVisual(clue.visual, `Clue: ${CLUE_TYPE_LABEL[clue.type].toLowerCase()}`) }),
    h('p', { class: 'clue-meta' }, `${o.label}, ${CLUE_TYPE_LABEL[clue.type].toLowerCase()}`),
  );
  const prompt = h('h1', { class: 'clue-prompt' }, clue.prompt);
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
  const tries = h('p', { class: 'tries' });
  const skip = h('button', { class: 'btn-link skip', type: 'button' }, 'I don’t know');
  const form = h(
    'form',
    { class: 'guess', autocomplete: 'off' },
    h('label', { class: 'sr-only', for: id }, 'Your answer: a country'),
    h('div', { class: 'guess-box' }, input, list),
    status,
    h('div', { class: 'guess-foot' }, tries, skip),
  );
  const after = h('div', { class: 'after' });
  root.append(h('div', { class: 'round' }, card, prompt, form, after));

  let first = o.firstGuess;
  let items: Place[] = [];
  let active = -1;

  const showTries = (): void => {
    const left = GAME.tries - (first ? 1 : 0);
    tries.textContent = left > 1 ? 'Two tries: 2 points first time, 1 the second.' : 'Last try, for 1 point.';
  };
  const showMiss = (code: string): void => {
    status.replaceChildren(h('span', { class: 'miss-chip' }, flagImg(code), h('s', {}, placeName(code))), ' Not this one. One more try.');
  };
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
  const refresh = (): void => {
    items = suggest(input.value).filter((p) => p.code !== first);
    list.replaceChildren(
      ...items.map((p, i) => {
        const li = h('li', { id: `${id}-o${i}`, role: 'option', 'aria-selected': 'false', class: 'sugg-item' }, flagImg(p.code), h('span', {}, p.name));
        // mousedown, so the input keeps focus and the pick lands before blur closes the list
        li.addEventListener('mousedown', (e) => {
          e.preventDefault();
          guess(p.code);
        });
        return li;
      }),
    );
    list.hidden = items.length === 0;
    input.setAttribute('aria-expanded', String(!list.hidden));
    highlight(items.length ? 0 : -1);
  };

  const settle = (a: Answer, animate: boolean): void => {
    form.remove();
    const right = a.correct;
    const verdict = right ? (a.guesses.length > 1 ? 'Right, on the second try' : 'Right, first try') : `It was ${country(clue.country).name}`;
    const nextBtn = h('button', { class: 'btn btn-primary btn-block next-btn' }, o.next.label);
    nextBtn.addEventListener('click', () => o.next.go());
    const wrong = [...a.guesses].reverse().find((g) => g && g !== clue.country) ?? null;
    after.append(
      h(
        'div',
        { class: `verdict ${right ? (a.guesses.length > 1 ? 'v-second' : 'v-good') : 'v-bad'}`, role: 'status' },
        flagImg(clue.country, 'flag flag-md'),
        h('b', {}, verdict),
        a.points ? h('span', { class: 'num' }, `+${a.points}`) : null,
      ),
      tipCard(clue, wrong),
      nextBtn,
    );
    if (animate) {
      play(right ? (a.guesses.length > 1 ? 'ok' : 'good') : 'bad');
      after.scrollIntoView({ behavior: 'smooth', block: 'start' });
      nextBtn.focus({ preventScroll: true });
    }
  };

  const finish = (guesses: string[], correct: boolean): void => {
    const a: Answer = { clue: clue.id, guesses, correct, points: points(correct, guesses.length) };
    o.onAnswer(a);
    settle(a, true);
  };

  function guess(code: string): void {
    close();
    input.value = '';
    if (code === clue.country) return finish(first ? [first, code] : [code], true);
    if (!first) {
      first = code;
      o.onFirstMiss(code);
      play('bad');
      showMiss(code);
      showTries();
      input.focus();
      return;
    }
    finish([first, code], false);
  }

  if (o.answered) {
    settle(o.answered, false);
    return;
  }
  if (first) showMiss(first);
  showTries();

  input.addEventListener('input', refresh);
  input.addEventListener('blur', () => window.setTimeout(close, 0));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && items.length) {
      e.preventDefault();
      if (list.hidden) refresh();
      highlight((active + 1) % items.length);
    } else if (e.key === 'ArrowUp' && items.length) {
      e.preventDefault();
      highlight((active - 1 + items.length) % items.length);
    } else if (e.key === 'Escape') {
      close();
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const pick = active >= 0 && !list.hidden ? items[active] : exactPlace(input.value);
    if (pick && pick.code !== first) guess(pick.code);
    else if (input.value.trim()) status.textContent = 'Pick a country from the list.';
  });
  skip.addEventListener('click', () => finish(first ? [first] : [], false));
  // on touch screens the keyboard would cover the clue, so focus only with a mouse
  if (window.matchMedia?.('(pointer: fine)').matches) window.setTimeout(() => input.focus({ preventScroll: true }), 0);
}
