// The building in numbers: floor levels of the Archicad model and how the floor-plan images sit on it.
// Shared by the 3D engine (src/engine/engine.ts) and by `pnpm sunrooms` (tools/sun-apartments.mjs), which runs
// in Node — so no imports here except types.
import type { PlanKey, Zone } from './types';

/** Floors bottom to top. `level` — top of the floor slab, metres, from the Archicad model. */
export const FLOORS = [
  { k: 'b', node: 'L-1', level: -4.2, h: 4.2 },
  { k: '1', node: 'L01', level: 0.0, h: 4.3 },
  { k: '2', node: 'L02', level: 4.3, h: 3.05 },
  { k: '3', node: 'L03', level: 7.35, h: 3.15 },
  { k: '4', node: 'L04', level: 10.5, h: 3.15 },
  { k: '5', node: 'L05', level: 13.65, h: 3.15 },
  { k: '6', node: 'L06', level: 16.8, h: 3.15 },
  { k: '7', node: 'L07', level: 19.95, h: 3.15 },
  { k: '8', node: 'L08', level: 23.1, h: 3.15 },
  { k: '9', node: 'L09', level: 26.25, h: 3.15 },
  { k: 'ph', node: 'L10_mansard', level: 29.4, h: 3.15 },
  { k: 'roof', node: 'roof', level: 32.55, h: 3.4 },
] as const;

/** Which plan a floor is drawn on. */
export const PLAN_OF: Record<string, PlanKey> = {
  b: 'b',
  1: 'f1',
  2: 'typ',
  3: 'typ',
  4: 'typ',
  5: 'typ',
  6: 'typ',
  7: 'typ',
  8: 'typ',
  9: 'f9',
  ph: 'ph',
};

/** Floor-plan image → model metres: the plan spans W×H metres centred at (cx, cy); registered on the model's floor cuts. */
export const PLAN_REG: Record<PlanKey, [number, number, number, number]> = {
  typ: [47.75, 27.3, 0.025, 0.425],
  f9: [47.75, 27.05, 0.025, 0.4],
  ph: [47.6, 27.25, 0, 0.4],
  f1: [46.0, 28.9, 1.25, 1.425],
  b: [50.05, 28.9, -0.025, 1.425],
};

/** Building half-extents, metres (model X, Y). */
export const HALF = [23.21, 13.38];

/**
 * Outline of an apartment zone in model metres ([x, y]; the scene's Z is −y).
 * A zone is stored in percent of the plan image: its box, and the outline in percent of that box.
 */
export function zonePolygon(plan: PlanKey, z: Pick<Zone, 'x' | 'y' | 'w' | 'h' | 'poly'>): [number, number][] {
  const [W, H, cx, cy] = PLAN_REG[plan];
  const nums = z.poly
    .replace(/%/g, '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const pts: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const px = (z.x + (nums[i] / 100) * z.w) / 100;
    const py = (z.y + (nums[i + 1] / 100) * z.h) / 100;
    pts.push([cx + (px - 0.5) * W, cy - (py - 0.5) * H]);
  }
  return pts;
}
