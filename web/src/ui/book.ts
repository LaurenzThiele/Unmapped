/** The clue book: every clue you have met, what it means, and how often you got it. */
import { CLUE_TYPE_LABEL, CONTENT, country, flag, type ClueType } from '../game/content';
import { clear, h } from '../lib/dom';
import type { Ctx } from './context';
import { openModal } from './modal';
import { tipCard } from './round';
import { renderVisual } from './visuals';

export function renderBook(root: HTMLElement, ctx: Ctx): () => void {
  clear(root);
  const book = ctx.store.state.book;
  const met = CONTENT.clues.filter((c) => book[c.id]).length;
  const due = CONTENT.clues.filter((c) => book[c.id]?.due).length;
  const page = h(
    'div',
    { class: 'page book' },
    h('h1', {}, 'Your clue book'),
    h(
      'p',
      { class: 'book-sub' },
      h('b', { class: 'num' }, `${met} of ${CONTENT.clues.length}`),
      ' clues met. ',
      due ? [h('b', { class: 'num' }, String(due)), ` to review: practice brings them back first. `] : null,
      met < CONTENT.clues.length ? 'Play or practise to fill the rest.' : 'Every page is filled.',
    ),
    due ? h('a', { class: 'btn btn-primary', href: '#/practice' }, 'Review in practice') : null,
  );
  const types = [...new Set(CONTENT.clues.map((c) => c.type))] as ClueType[];
  for (const t of types) {
    const clues = CONTENT.clues.filter((c) => c.type === t);
    const seen = clues.filter((c) => book[c.id]).length;
    page.append(
      h('h2', { class: 'book-type' }, CLUE_TYPE_LABEL[t], h('span', { class: 'num' }, `${seen}/${clues.length}`)),
      h(
        'ul',
        { class: 'book-grid' },
        ...clues.map((c) => {
          const e = book[c.id];
          if (!e) return h('li', { class: 'book-item locked', 'aria-label': 'Not met yet' }, h('span', { class: 'book-lock' }, '?'));
          const btn = h(
            'button',
            { class: `book-item${e.due ? ' due' : ''}`, 'aria-label': `${country(c.country).name}, ${CLUE_TYPE_LABEL[c.type]}` },
            h('span', { class: 'book-art', html: renderVisual(c.visual, '') }),
            h('span', { class: 'book-name' }, `${flag(c.country)} ${country(c.country).name}`),
            h('span', { class: 'book-score num' }, `${e.correct}/${e.seen}${e.due ? ' · review' : ''}`),
          );
          btn.addEventListener('click', () =>
            openModal(country(c.country).name, h('div', { class: 'book-detail' }, h('div', { class: 'clue-art', html: renderVisual(c.visual, `Clue for ${country(c.country).name}`) }), tipCard(c, null))),
          );
          return h('li', {}, btn);
        }),
      ),
    );
  }
  root.append(page);
  return () => undefined;
}
