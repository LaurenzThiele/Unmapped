import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/game/content';
import { allPlaces, exactPlace, norm, suggest } from '../../src/game/countries';

describe('typed answers', () => {
  it('knows every country in the content', () => {
    const codes = new Set(allPlaces().map((p) => p.code));
    for (const code of Object.keys(CONTENT.countries)) expect(codes.has(code)).toBe(true);
  });
  it('normalises accents and punctuation', () => {
    expect(norm('  Côte d’Ivoire ')).toBe('cote divoire');
  });
  it('suggests names that start with the text first', () => {
    expect(suggest('den')[0].code).toBe('DK');
    expect(suggest('swe')[0].code).toBe('SE');
    expect(suggest('korea').map((p) => p.code)).toContain('KR');
  });
  it('accepts aliases', () => {
    expect(exactPlace('usa')?.code).toBe('US');
    expect(exactPlace('Holland')?.code).toBe('NL');
    expect(exactPlace('czech republic')?.code).toBe('CZ');
    expect(suggest('uk')[0].code).toBe('GB');
  });
  it('finds nothing for nonsense', () => {
    expect(suggest('zzzz')).toEqual([]);
    expect(exactPlace('')).toBeNull();
  });
});
