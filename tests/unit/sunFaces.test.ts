import { describe, expect, it } from 'vitest';
import data from '@/content/data.ru.json';
import { faceSun, layoutFaces, zoneFaces } from '@/lib/sunFaces';
import type { SiteData } from '@/lib/types';

const d = data as unknown as SiteData;

describe('apartment façades and the sun', () => {
  it('reads the outer walls of a zone from its place on the plan', () => {
    expect(zoneFaces({ x: 30, y: 2.5, w: 13, h: 37 })).toEqual(['yard']);
    expect(zoneFaces({ x: 36, y: 49.7, w: 14, h: 48.4 })).toEqual(['street']);
    expect(zoneFaces({ x: 0.7, y: 37.8, w: 13.2, h: 25.4 })).toEqual(['west']);
    expect(zoneFaces({ x: 81.4, y: 2.8, w: 16.6, h: 37 })).toEqual(['yard', 'east']);
  });

  it('agrees with the side written in the project data', () => {
    expect(layoutFaces(d, 'a5046')).toEqual(['yard']); // «Дворовая сторона»
    expect(layoutFaces(d, 'b8029')).toEqual(['street']); // «Сторона улицы И. Сомони»
    expect(layoutFaces(d, 'a35')).toEqual(['west', 'east']); // «Торец здания»: one at each end
    expect(layoutFaces(d, 'b6329')).toEqual(['yard', 'west']); // corner
    expect(layoutFaces(d, 'b6645')).toEqual(['yard', 'east']); // the opposite corner
    expect(layoutFaces(d, 'd13356')).toEqual(['street', 'west', 'east']);
  });

  it('every layout has at least one outer wall, and every wall has a row in the sun table', () => {
    for (const id of d.order) {
      const faces = layoutFaces(d, id);
      expect(faces.length, id).toBeGreaterThan(0);
      for (const f of faces)
        for (const date of ['summer', 'equinox', 'winter'] as const) expect(faceSun(d, f, date), id + f).toBeDefined();
    }
  });

  it('the courtyard side gets no direct sun in December, the street side about nine hours', () => {
    expect(faceSun(d, 'yard', 'winter')!.h).toBe('0');
    expect(faceSun(d, 'street', 'winter')!.h).toBe('9,0');
  });
});
