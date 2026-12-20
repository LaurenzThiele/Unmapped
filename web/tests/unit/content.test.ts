import { describe, expect, it } from 'vitest';
import { CONTENT, clueById, plonkitUrl } from '../../src/game/content';
import { renderVisual } from '../../src/ui/visuals';

describe('clue content', () => {
  it('has at most one clue of each type per country', () => {
    const seen = new Set<string>();
    for (const c of CONTENT.clues) {
      const key = `${c.country}:${c.type}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
    }
  });
  it('has unique ids and known countries', () => {
    const ids = CONTENT.clues.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of CONTENT.clues) {
      expect(CONTENT.countries[c.country], c.id).toBeTruthy();
      for (const d of c.distractors) expect(CONTENT.countries[d], `${c.id} → ${d}`).toBeTruthy();
    }
  });
  it('gives every clue three distinct wrong options', () => {
    for (const c of CONTENT.clues) {
      expect(new Set(c.distractors).size, c.id).toBe(3);
      expect(c.distractors, c.id).not.toContain(c.country);
    }
  });
  it('links every answer to its guide and has a tip', () => {
    for (const c of CONTENT.clues) {
      expect(plonkitUrl(c.country), c.id).toMatch(/^https:\/\/www\.plonkit\.net\//);
      expect(c.tip.length, c.id).toBeGreaterThan(20);
      expect(c.confuse.length, c.id).toBeGreaterThan(10);
    }
  });
  it('renders every clue (all text outlines are built)', () => {
    for (const c of CONTENT.clues) expect(renderVisual(c.visual, c.id), c.id).toMatch(/^(<svg|<figure class="clue-photo">)/);
  });
  it('keeps the answer out of the drawing’s accessible label', () => {
    for (const c of CONTENT.clues) {
      const svg = renderVisual(c.visual, 'Clue');
      expect(svg.includes(CONTENT.countries[c.country].name), c.id).toBe(false);
    }
  });
});

describe('retired clues', () => {
  it('stay findable for old answers but never come back into play', () => {
    expect(CONTENT.retired.length).toBeGreaterThan(0);
    const r = CONTENT.retired[0];
    expect(clueById(r.id)?.id).toBe(r.id);
    const active = new Set(CONTENT.clues.map((c) => c.id));
    for (const c of CONTENT.retired) expect(active.has(c.id)).toBe(false);
  });
});
