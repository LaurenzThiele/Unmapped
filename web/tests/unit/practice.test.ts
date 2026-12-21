import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/game/content';
import { emptyState } from '../../src/state/storage';
import { frame } from '../../src/ui/minimap';
import { pickPractice } from '../../src/ui/practice';

describe('practice picker', () => {
  it('never picks a narrowing clue, which fits several countries', () => {
    for (let i = 0; i < 200; i++) expect(pickPractice(emptyState(), 'currency', `n${i}`).narrow).toBeFalsy();
  });
  it('only picks the chosen type', () => {
    for (let i = 0; i < 40; i++) expect(pickPractice(emptyState(), 'plate', `s${i}`).type).toBe('plate');
  });
  it('skips recently shown clues', () => {
    const plates = CONTENT.clues.filter((c) => c.type === 'plate').map((c) => c.id);
    const avoid = plates.slice(0, -1);
    expect(pickPractice(emptyState(), 'plate', 'x', avoid).id).toBe(plates.at(-1));
  });
  it('brings missed clues back more often', () => {
    const st = emptyState();
    st.book['script-kr'] = { seen: 1, correct: 0, last: 'd1', due: true };
    let hits = 0;
    // enough draws that chance cannot decide the result: a missed clue weighs 5, an unseen one 3
    const draws = 20000;
    for (let i = 0; i < draws; i++) if (pickPractice(st, 'all', `s${i}`).id === 'script-kr') hits++;
    const uniform = draws / CONTENT.clues.length;
    expect(hits).toBeGreaterThan(uniform * 1.3);
  });
});

describe('mini map frame', () => {
  const wd = { w: 1000, h: 444, countries: { A: { d: '', c: [100, 100] as [number, number] }, B: { d: '', c: [900, 300] as [number, number] } } };
  it('zooms to a 2:1 window around one country', () => {
    const [x, y, w, h] = frame(wd, ['A', null]);
    expect(w).toBe(360);
    expect(h).toBe(180);
    expect(x).toBe(0);
    expect(y).toBe(10);
  });
  it('widens to show both the answer and the wrong pick, within the world', () => {
    const [x, , w] = frame(wd, ['A', 'B']);
    expect(w).toBe(1000);
    expect(x).toBe(0);
  });
});
