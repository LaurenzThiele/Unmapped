import { formatDate, puzzleDate } from '../game/dates';
import { clear, h } from '../lib/dom';
import type { Ctx } from './context';

export function renderArchive(root: HTMLElement, ctx: Ctx): () => void {
  clear(root);
  const last = Math.min(ctx.today - 1, ctx.index.days);
  const s = ctx.store.state;
  const list = h('div', { class: 'archive-list' });
  for (let n = last; n >= 1; n--) {
    const daily = s.daily[n];
    const arch = s.archive[n];
    const score = daily?.done ? daily.total : arch?.done ? arch.total : null;
    list.append(
      h(
        'a',
        { class: `archive-item${score !== null ? ' played' : ''}`, href: daily?.done ? '#/play/' + n : `#/archive/${n}` },
        h('b', {}, `#${n}`),
        h('span', {}, formatDate(puzzleDate(n))),
        h('span', { style: 'display:block' }, score !== null ? `${score} pts` : 'not played'),
      ),
    );
  }
  root.append(
    h(
      'div',
      { class: 'page' },
      h('h1', {}, 'Archive'),
      h('p', {}, 'Every past daily puzzle. Archive games are practice: they do not change your streak or daily statistics.'),
      last >= 1 ? list : h('p', { class: 'fineprint' }, 'No past puzzles yet. Come back tomorrow, or try a practice game.'),
      h('p', {}, h('a', { class: 'btn btn-ghost', href: '#/practice' }, 'Random practice game')),
    ),
  );
  return () => undefined;
}
