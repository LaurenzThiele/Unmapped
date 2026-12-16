/**
 * One round: the clue drawing, four country buttons and a hint; after the answer, the tip
 * card that teaches the clue. Shared by the daily puzzle and practice.
 */
import { CLUE_TYPE_LABEL, country, flag, plonkitUrl, type Clue } from '../game/content';
import { hintRemoves, options, points } from '../game/daily';
import { h } from '../lib/dom';
import type { Answer } from '../state/storage';
import { miniMap } from './minimap';
import { play } from './sound';
import { renderVisual } from './visuals';

export interface RoundOpts {
  clue: Clue;
  seed: string;
  /** e.g. "Round 2 of 5" */
  label: string;
  hintUsed: boolean;
  onHint(): void;
  onAnswer(a: Answer): void;
  /** Label of the button under the tip card, and what it does. */
  next: { label: string; go(): void };
  /** Shown instead of the buttons when the round was already answered (reload mid-day). */
  answered?: Answer;
}

function optionBtn(code: string): HTMLButtonElement {
  return h(
    'button',
    { class: 'opt', 'data-code': code },
    h('span', { class: 'opt-flag', 'aria-hidden': 'true' }, flag(code)),
    h('span', { class: 'opt-name' }, country(code).name),
  );
}

export function tipCard(clue: Clue, pick: string | null): HTMLElement {
  const c = country(clue.country);
  const url = plonkitUrl(clue.country);
  const wrong = pick && pick !== clue.country ? pick : null;
  return h(
    'section',
    { class: 'tip', 'aria-label': 'What to remember' },
    h('div', { class: 'tip-head' }, h('span', { class: 'tip-flag', 'aria-hidden': 'true' }, flag(clue.country)), h('h3', {}, c.name), h('span', { class: 'tip-type' }, CLUE_TYPE_LABEL[clue.type])),
    miniMap(clue.country, wrong, wrong ? `${c.name} highlighted on a world map, with your pick ${country(wrong).name}` : `${c.name} highlighted on a world map`),
    h('h4', {}, 'How to spot it'),
    h('p', {}, clue.tip),
    h('h4', {}, 'Don’t confuse it with'),
    h('p', {}, clue.confuse),
    url ? h('a', { class: 'tip-link', href: url, target: '_blank', rel: 'noopener' }, `More ${c.name} clues on Plonk It ↗`) : null,
  );
}

export function renderRound(root: HTMLElement, o: RoundOpts): void {
  const { clue } = o;
  const opts = options(clue, o.seed);
  const removed = new Set(hintRemoves(clue, o.seed));
  const card = h(
    'div',
    { class: 'clue-card' },
    h('div', { class: 'clue-meta' }, h('span', {}, o.label), h('span', { class: 'clue-kind' }, CLUE_TYPE_LABEL[clue.type])),
    h('div', { class: 'clue-art', html: renderVisual(clue.visual, `Clue: ${CLUE_TYPE_LABEL[clue.type].toLowerCase()}`) }),
    h('p', { class: 'clue-prompt' }, clue.prompt),
  );
  const buttons = opts.map(optionBtn);
  const grid = h('div', { class: 'opts', role: 'group', 'aria-label': 'Which country?' }, ...buttons);
  const hintBtn = h('button', { class: 'btn btn-ghost hint-btn' }, 'Hint: remove two  ', h('small', {}, '(worth 1 point instead of 2)'));
  const after = h('div', { class: 'after' });
  root.append(h('div', { class: 'round' }, card, grid, hintBtn, after));

  const applyHint = (): void => {
    for (const b of buttons) if (removed.has(b.dataset.code!)) b.disabled = true;
    hintBtn.remove();
  };
  if (o.hintUsed) applyHint();
  hintBtn.addEventListener('click', () => {
    applyHint();
    play('reveal');
    o.onHint();
    buttons.find((b) => !b.disabled)?.focus();
  });

  const settle = (a: Answer, animate: boolean): void => {
    for (const b of buttons) {
      b.disabled = true;
      const code = b.dataset.code!;
      if (code === clue.country) b.classList.add('is-answer');
      else if (code === a.pick) b.classList.add('is-wrong');
      else b.classList.add('is-dim');
    }
    hintBtn.remove();
    const verdict = a.correct ? (a.hint ? 'Right, with a hint' : 'Right!') : 'Not quite';
    const nextBtn = h('button', { class: 'btn btn-primary btn-block next-btn' }, o.next.label);
    nextBtn.addEventListener('click', () => o.next.go());
    after.append(
      h(
        'div',
        { class: `verdict ${a.correct ? (a.hint ? 'v-hint' : 'v-good') : 'v-bad'}`, role: 'status' },
        h('b', {}, verdict),
        h('span', { class: 'num' }, `+${a.points}`),
      ),
      tipCard(clue, a.pick),
      nextBtn,
    );
    if (animate) {
      play(a.correct ? (a.hint ? 'ok' : 'good') : 'bad');
      after.scrollIntoView({ behavior: 'smooth', block: 'start' });
      nextBtn.focus({ preventScroll: true });
    }
  };

  if (o.answered) {
    settle(o.answered, false);
    return;
  }
  for (const b of buttons) {
    b.addEventListener('click', () => {
      const pick = b.dataset.code!;
      const hint = o.hintUsed || !hintBtn.isConnected;
      const correct = pick === clue.country;
      const a: Answer = { clue: clue.id, pick, hint, correct, points: points(correct, hint) };
      o.onAnswer(a);
      settle(a, true);
    });
  }
}
