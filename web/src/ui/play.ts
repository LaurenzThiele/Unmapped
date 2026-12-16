/** The daily puzzle: a road trip of five stops, then a summary to share. */
import { GAME, MAX_DAY_SCORE } from '../game/config';
import { CLUE_TYPE_LABEL, clueById, country } from '../game/content';
import { placeName } from '../game/countries';
import { dailyClues } from '../game/daily';
import { formatCountdown, formatDate, msUntilLocalMidnight, puzzleDate } from '../game/dates';
import { shareText, square } from '../game/share';
import { clear, countUp, h } from '../lib/dom';
import { awardStamps, isoDay } from '../state/passport';
import { recordInBook, type DayRecord } from '../state/storage';
import { dayTotal } from '../state/stats';
import type { Ctx } from './context';
import { devBar } from './dev';
import { flagImg } from './flag';
import { ICONS } from './icons';
import { road } from './road';
import { renderRound } from './round';
import { play } from './sound';
import { toast } from './toast';

function record(ctx: Ctx, n: number): DayRecord {
  const st = ctx.store.state;
  return (st.daily[n] ??= { n, answers: [], first: null, done: false });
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

export function renderSummary(root: HTMLElement, ctx: Ctx, rec: DayRecord): void {
  const pal = ctx.store.state.settings.palette;
  const total = dayTotal(rec);
  const clues = dailyClues(rec.n);
  const text = shareText(rec.n, rec.answers, pal);
  const totalEl = h('span', { class: 'total-num num' }, '0');
  const countdown = h('span', { class: 'countdown num' }, formatCountdown(msUntilLocalMidnight(new Date())));
  const timer = window.setInterval(() => {
    if (!countdown.isConnected) return window.clearInterval(timer);
    countdown.textContent = formatCountdown(msUntilLocalMidnight(new Date()));
  }, 1000);
  const right = rec.answers.filter((a) => a.correct).length;
  const verdict =
    total === MAX_DAY_SCORE ? 'Five for five, all first time.' : right >= 4 ? `${right} of 5 countries right.` : right ? `${right} of 5 right. The tips below are worth a look.` : 'None today. Every miss is a clue you now know.';
  const shareBtn = h('button', { class: 'btn btn-primary btn-block' }, h('span', { html: ICONS.share, class: 'btn-icon' }), 'Share your trip');
  shareBtn.addEventListener('click', () => void share(text));
  root.append(
    h(
      'section',
      { class: 'summary page' },
      h('div', { class: 'game-top' }, h('span', { class: 'game-title' }, `Trip #${rec.n} done`), h('span', { class: 'game-date' }, formatDate(puzzleDate(rec.n)))),
      road(rec.answers, clues, GAME.rounds),
      h('h1', { class: 'total' }, totalEl, h('span', { class: 'total-max' }, ` out of ${MAX_DAY_SCORE}`)),
      h('p', { class: 'summary-verdict' }, verdict),
      h(
        'ol',
        { class: 'rows' },
        ...rec.answers.map((a, i) => {
          const clue = clueById(a.clue);
          if (!clue) return null;
          const guessed = a.guesses.filter((g) => g && g !== clue.country).map(placeName);
          return h(
            'li',
            { class: 'row' },
            flagImg(clue.country, 'flag flag-md'),
            h(
              'span',
              { class: 'row-main' },
              h('b', {}, country(clue.country).name),
              h('small', {}, `Stop ${i + 1}, ${CLUE_TYPE_LABEL[clue.type].toLowerCase()}${guessed.length ? `. You said ${guessed.join(', then ')}` : ''}`),
            ),
            h('span', { class: 'row-pts num', 'aria-label': `${a.points} points` }, square(a, pal)),
          );
        }),
      ),
      h('pre', { class: 'share-preview', 'aria-label': 'Share text' }, text),
      shareBtn,
      h('p', { class: 'fineprint' }, 'Next trip in ', countdown),
      devBar(ctx),
      h('div', { class: 'home-links' }, h('a', { class: 'btn btn-ghost', href: '#/practice' }, 'Keep practising'), h('a', { class: 'btn btn-ghost', href: '#/passport' }, 'Your passport')),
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
    const roadEl = road(rec.answers, clues, i);
    const page = h('div', { class: 'game page' }, h('div', { class: 'game-top' }, h('span', { class: 'game-title' }, `Stop ${i + 1}`), h('span', { class: 'game-date' }, `of ${GAME.rounds}, trip #${n}`)), roadEl);
    root.append(page);
    renderRound(page, {
      clue,
      label: `Stop ${i + 1} of ${GAME.rounds}`,
      firstGuess: rec.first?.clue === clue.id ? rec.first.guess : null,
      onFirstMiss: (guess) => {
        rec.first = { clue: clue.id, guess };
        ctx.store.save();
      },
      onAnswer: (a) => {
        rec.answers.push(a);
        rec.first = null;
        recordInBook(ctx.store.state, a, `d${n}`);
        awardStamps(ctx.store.state, isoDay(new Date()));
        if (rec.answers.length >= GAME.rounds) rec.done = true;
        ctx.store.save();
        roadEl.replaceWith(road(rec.answers, clues, i));
      },
      next: {
        label: i + 1 < GAME.rounds ? 'Drive on to the next stop' : 'See your trip',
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
