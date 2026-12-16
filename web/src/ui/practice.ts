/** Endless practice: pick a clue type (or all), clues you missed come back sooner. */
import { CLUE_TYPE_LABEL, CONTENT, type Clue, type ClueType } from '../game/content';
import { rng } from '../game/rng';
import { clear, h } from '../lib/dom';
import { awardStamps, isoDay } from '../state/passport';
import { recordInBook, type State } from '../state/storage';
import type { Ctx } from './context';
import { renderRound } from './round';

const recent: string[] = [];

/** Missed clues weigh most, then unseen ones, then the rest; the last few shown are skipped. */
export function pickPractice(state: State, type: ClueType | 'all', seed: string, avoid: readonly string[] = []): Clue {
  const pool = CONTENT.clues.filter((c) => type === 'all' || c.type === type);
  const fresh = pool.filter((c) => !avoid.includes(c.id));
  const from = fresh.length ? fresh : pool;
  const weight = (c: Clue): number => {
    const e = state.book[c.id];
    if (!e) return 3;
    if (e.due) return 5;
    return e.correct / e.seen >= 0.8 ? 1 : 2;
  };
  const total = from.reduce((t, c) => t + weight(c), 0);
  let r = rng(seed)() * total;
  for (const c of from) {
    r -= weight(c);
    if (r < 0) return c;
  }
  return from[from.length - 1];
}

export function renderPractice(root: HTMLElement, ctx: Ctx, type: ClueType | 'all'): () => void {
  let streak = 0;
  const types = ['all', ...new Set(CONTENT.clues.map((c) => c.type))] as (ClueType | 'all')[];
  const draw = (): void => {
    clear(root);
    const st = ctx.store.state;
    const seed = `practice:${st.practice.played}`;
    const clue = pickPractice(st, type, seed, recent);
    recent.push(clue.id);
    if (recent.length > 6) recent.shift();
    const filter = h(
      'nav',
      { class: 'filters', 'aria-label': 'Clue type' },
      ...types.map((t) =>
        h('a', { class: 'filter', href: t === 'all' ? '#/practice' : `#/practice/${t}`, 'aria-current': t === type ? 'true' : null }, t === 'all' ? 'All clues' : CLUE_TYPE_LABEL[t]),
      ),
    );
    const streakEl = h('span', { class: 'practice-streak num', 'aria-live': 'polite' }, streak ? `${streak} in a row` : '');
    const page = h('div', { class: 'game page' }, h('div', { class: 'game-top' }, h('span', { class: 'game-title' }, 'Practice'), streakEl), filter);
    root.append(page);
    renderRound(page, {
      clue,
      label: `Practice, ${st.practice.correct} of ${st.practice.played} right so far`,
      firstGuess: null,
      onFirstMiss: () => undefined,
      onAnswer: (a) => {
        st.practice.played++;
        if (a.correct) st.practice.correct++;
        streak = a.correct && a.guesses.length === 1 ? streak + 1 : 0;
        streakEl.textContent = streak ? `${streak} in a row` : '';
        recordInBook(st, a, `p${st.practice.played}`);
        awardStamps(st, isoDay(new Date()));
        ctx.store.save();
      },
      next: {
        label: 'Next clue',
        go: () => {
          draw();
          window.scrollTo(0, 0);
        },
      },
    });
  };
  draw();
  return () => undefined;
}
