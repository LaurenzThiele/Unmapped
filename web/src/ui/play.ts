/** The daily puzzle: five rounds, then a summary to share. */
import { GAME, MAX_DAY_SCORE } from '../game/config';
import { CLUE_TYPE_LABEL, clueById, country, flag } from '../game/content';
import { dailyClues } from '../game/daily';
import { formatCountdown, formatDate, msUntilLocalMidnight, puzzleDate } from '../game/dates';
import { shareText, square } from '../game/share';
import { clear, countUp, h } from '../lib/dom';
import { recordInBook, type DayRecord } from '../state/storage';
import { dayTotal } from '../state/stats';
import type { Ctx } from './context';
import { ICONS } from './icons';
import { renderRound } from './round';
import { play } from './sound';
import { toast } from './toast';

export const daySeed = (n: number): string => `day:${n}`;

function record(ctx: Ctx, n: number): DayRecord {
  const st = ctx.store.state;
  return (st.daily[n] ??= { n, answers: [], hintFor: null, done: false });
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

function pips(rec: DayRecord, current: number): HTMLElement {
  return h(
    'ol',
    { class: 'pips', 'aria-label': `Round ${current + 1} of ${GAME.rounds}` },
    ...Array.from({ length: GAME.rounds }, (_, i) => {
      const a = rec.answers[i];
      const cls = a ? (a.correct ? (a.hint ? 'p-hint' : 'p-good') : 'p-bad') : i === current ? 'p-now' : '';
      return h('li', { class: `pip ${cls}` });
    }),
  );
}

export function renderSummary(root: HTMLElement, ctx: Ctx, rec: DayRecord): void {
  const pal = ctx.store.state.settings.palette;
  const total = dayTotal(rec);
  const text = shareText(rec.n, rec.answers, pal);
  const totalEl = h('span', { class: 'total-num num' }, '0');
  const countdown = h('span', { class: 'countdown num' }, formatCountdown(msUntilLocalMidnight(new Date())));
  const timer = window.setInterval(() => {
    if (!countdown.isConnected) return window.clearInterval(timer);
    countdown.textContent = formatCountdown(msUntilLocalMidnight(new Date()));
  }, 1000);
  const verdict =
    total === MAX_DAY_SCORE ? 'A perfect day.' : total >= 8 ? 'Sharp eyes.' : total >= 5 ? 'Solid. The tips below are worth a look.' : 'Every miss is a clue you now know.';
  const shareBtn = h('button', { class: 'btn btn-primary btn-block' }, h('span', { html: ICONS.share, class: 'btn-icon' }), 'Share result');
  shareBtn.addEventListener('click', () => void share(text));
  root.append(
    h(
      'section',
      { class: 'summary' },
      h('p', { class: 'eyebrow' }, `Unmapped #${rec.n} · ${formatDate(puzzleDate(rec.n))}`),
      h('h1', { class: 'total' }, totalEl, h('span', { class: 'total-max' }, ` / ${MAX_DAY_SCORE}`)),
      h('p', { class: 'summary-verdict' }, verdict),
      h('pre', { class: 'share-preview', 'aria-label': 'Share text' }, text),
      shareBtn,
      h(
        'ol',
        { class: 'rows' },
        ...rec.answers.map((a, i) => {
          const clue = clueById(a.clue);
          if (!clue) return null;
          return h(
            'li',
            { class: 'row' },
            h('span', { class: 'row-sq', 'aria-hidden': 'true' }, square(a, pal)),
            h(
              'span',
              { class: 'row-main' },
              h('b', {}, `${flag(clue.country)} ${country(clue.country).name}`),
              h('small', {}, `Round ${i + 1} · ${CLUE_TYPE_LABEL[clue.type]}${a.correct ? '' : ` · you said ${country(a.pick).name}`}`),
            ),
            h('span', { class: 'row-pts num' }, `+${a.points}`),
          );
        }),
      ),
      h('p', { class: 'fineprint' }, 'Next puzzle in ', countdown),
      h('div', { class: 'home-links' }, h('a', { class: 'btn btn-ghost', href: '#/practice' }, 'Keep practising'), h('a', { class: 'btn btn-ghost', href: '#/book' }, 'Your clue book')),
    ),
  );
  countUp(totalEl, total, 700);
}

export function renderPlay(root: HTMLElement, ctx: Ctx): () => void {
  const n = ctx.today;
  const clues = dailyClues(n);
  const draw = (): void => {
    clear(root);
    const rec = record(ctx, n);
    if (rec.done) {
      renderSummary(root, ctx, rec);
      return;
    }
    const i = rec.answers.length;
    const clue = clues[i];
    const page = h('div', { class: 'game' });
    page.append(h('div', { class: 'game-top' }, h('span', { class: 'game-title' }, `Daily #${n}`), pips(rec, i)));
    root.append(page);
    renderRound(page, {
      clue,
      seed: daySeed(n),
      label: `Round ${i + 1} of ${GAME.rounds}`,
      hintUsed: rec.hintFor === clue.id,
      onHint: () => {
        rec.hintFor = clue.id;
        ctx.store.save();
      },
      onAnswer: (a) => {
        rec.answers.push(a);
        rec.hintFor = null;
        recordInBook(ctx.store.state, a, `d${n}`);
        if (rec.answers.length >= GAME.rounds) rec.done = true;
        ctx.store.save();
        page.querySelector('.pips')?.replaceWith(pips(rec, i));
      },
      next: {
        label: i + 1 < GAME.rounds ? 'Next round' : 'See your result',
        go: () => {
          if (rec.done) play('finish');
          draw();
          window.scrollTo(0, 0);
        },
      },
    });
  };
  draw();
  return () => undefined;
}
