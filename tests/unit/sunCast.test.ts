import { describe, expect, it } from 'vitest';
import { SITE } from '@/lib/sun';
import { buildBvh, castRay, gridInPolygon, inPolygon, sunVector } from '../../tools/sun-cast.mjs';

// The ray caster behind `pnpm sunrooms`, on a room small enough to check by hand:
// a wall in the plane x = 0, 3 m high, with a 1 × 1 m window (1…2 m up, z from 1 to 2); the floor is y = 0.
const quad = (a: number[], b: number[], c: number[], d: number[]) => [...a, ...b, ...c, ...a, ...c, ...d];
const wall = (z0: number, z1: number, y0: number, y1: number) =>
  quad([0, y0, z0], [0, y0, z1], [0, y1, z1], [0, y1, z0]);
const room = buildBvh(
  new Float32Array([
    ...wall(-5, 1, 0, 3), // left of the window
    ...wall(2, 8, 0, 3), // right of it
    ...wall(1, 2, 0, 1), // under the sill
    ...wall(1, 2, 2, 3), // over the head
  ]),
);

describe('ray casting for the sun in the apartments', () => {
  it('finds the nearest triangle and how far it is', () => {
    expect(castRay(room, -4, 0.5, 0, 1, 0, 0)).toBeCloseTo(4, 5);
    // through the window: nothing in the way
    expect(castRay(room, -4, 1.5, 1.5, 1, 0, 0)).toBe(Infinity);
    // beyond the reach asked for
    expect(castRay(room, -4, 0.5, 0, 1, 0, 0, 1e-4, 3)).toBe(Infinity);
    // from the other side too: both faces of a wall stop the light
    expect(castRay(room, 4, 0.5, 0, -1, 0, 0, 1e-4, Infinity, true)).toBeLessThan(Infinity);
  });

  it('a sun 45° high throws a 1 m² patch through a 1 × 1 m window, 1…2 m from the wall', () => {
    const step = 0.05;
    const s = Math.SQRT1_2; // toward the sun: east and up
    let lit = 0;
    const where = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (const [x, z] of gridInPolygon(
      [
        [-3, -2],
        [0, -2],
        [0, 5],
        [-3, 5],
      ],
      step,
    )) {
      if (castRay(room, x, 0.001, z, s, s, 0, 1e-4, Infinity, true) < Infinity) continue;
      lit++;
      where.x0 = Math.min(where.x0, x);
      where.x1 = Math.max(where.x1, x);
      where.z0 = Math.min(where.z0, z);
      where.z1 = Math.max(where.z1, z);
    }
    expect(lit * step * step).toBeCloseTo(1, 1);
    expect(where.x0).toBeGreaterThan(-2.05);
    expect(where.x1).toBeLessThan(-0.95);
    expect(where.z0).toBeGreaterThan(0.95);
    expect(where.z1).toBeLessThan(2.05);
  });

  it('samples a polygon on a grid', () => {
    const rect: [number, number][] = [
      [0, 0],
      [2, 0],
      [2, 3],
      [0, 3],
    ];
    expect(inPolygon(rect, 1, 1)).toBe(true);
    expect(inPolygon(rect, 2.1, 1)).toBe(false);
    expect(gridInPolygon(rect, 0.1)).toHaveLength(600);
  });

  it('the sun vector uses the same axes as the model: X along the building, Y up', () => {
    // the courtyard façade looks along −Z: a sun on its bearing, on the horizon, stands there
    const yard = sunVector(SITE.yardBearing, 0, SITE.yardBearing);
    expect(yard[0]).toBeCloseTo(0, 6);
    expect(yard[1]).toBeCloseTo(0, 6);
    expect(yard[2]).toBeCloseTo(-1, 6);
    // 90° clockwise of it (the east end, +X)
    expect(sunVector(SITE.yardBearing + 90, 0, SITE.yardBearing)[0]).toBeCloseTo(1, 6);
    expect(sunVector(123, 90, SITE.yardBearing)[1]).toBeCloseTo(1, 6);
  });
});
