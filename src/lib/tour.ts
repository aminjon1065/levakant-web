// The cinematic path through the house: the house at dusk → a floor → an apartment → its rooms.
// Pure data and geometry for src/components/tour — the numbers a visitor sees (apartments on a floor, areas,
// prices) are counted here from the project data, the same that feeds the rest of the site.
import { PLAN_OF } from './building';
import type { FloorKey, Layout, Pricing, SiteData, Zone } from './types';

/**
 * The evening picture of the house (public/tour/house-*): the project's front render, widened with sky and town.
 * Size of the picture and the façade on it, px.
 */
export const HOUSE = { w: 2752, h: 1536 } as const;
/** bottom of the 2nd floor and the height of a floor on the picture, px */
const FLOOR2_BOTTOM = 1146.2;
const FLOOR_PITCH = 93.72;
const FACADE: [number, number] = [715, 2053];
/** the mansard level is set back at both ends and stands on the 9th floor */
const MANSARD = { top: 302.7, bottom: 396.5, x: [747, 2017] as [number, number] };

/** Where a floor lies on the picture of the house: a box in px of `HOUSE`. */
export function floorBox(k: string): { x0: number; x1: number; y0: number; y1: number } | null {
  if (k === 'ph') return { x0: MANSARD.x[0], x1: MANSARD.x[1], y0: MANSARD.top, y1: MANSARD.bottom };
  const n = Number(k);
  if (!Number.isInteger(n) || n < 2 || n > 9) return null;
  const y1 = FLOOR2_BOTTOM - (n - 2) * FLOOR_PITCH;
  return { x0: FACADE[0], x1: FACADE[1], y0: y1 - FLOOR_PITCH, y1 };
}

export interface TourFloor {
  k: string;
  /** short name ("5", "М") and the full one */
  n: string;
  t: string;
  plan: FloorKey;
  /** apartments on the floor */
  count: number;
  /** the smallest and the largest of them, m² (formatted for the locale) */
  lo: string;
  hi: string;
  /** the lowest price on the floor, somoni */
  from: number;
  box: { x0: number; x1: number; y0: number; y1: number };
}

/** The floors with apartments, top to bottom, each with what stands on it. */
export function tourFloors(d: SiteData, p: Pricing): TourFloor[] {
  const out: TourFloor[] = [];
  for (const f of d.floors) {
    const plan = PLAN_OF[f.k];
    const box = floorBox(f.k);
    if ((plan !== 'typ' && plan !== 'f9' && plan !== 'ph') || !box) continue;
    const layouts = d.P[plan].map((z) => d.L[z.id]).sort((a, b) => a.total - b.total);
    if (!layouts.length) continue;
    out.push({
      k: f.k,
      n: f.n,
      t: f.t,
      plan,
      count: layouts.length,
      lo: layouts[0].as,
      hi: layouts[layouts.length - 1].as,
      from: Math.round(layouts[0].total * p.pxm[plan]),
      box,
    });
  }
  return out;
}

/** Price of a layout on a floor of the given plan, somoni. */
export const priceOn = (l: Layout, p: Pricing, plan: FloorKey) => Math.round(l.total * p.pxm[plan]);

/** Outline of an apartment on its floor plan as SVG points, in percent of the plan image. */
export function zonePoints(z: Pick<Zone, 'x' | 'y' | 'w' | 'h' | 'poly'>): string {
  const n = z.poly
    .replace(/%/g, '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const pts: string[] = [];
  for (let i = 0; i + 1 < n.length; i += 2)
    pts.push(`${(z.x + (n[i] / 100) * z.w).toFixed(2)},${(z.y + (n[i + 1] / 100) * z.h).toFixed(2)}`);
  return pts.join(' ');
}
/** Centre of a zone, percent of the plan image. */
export const zoneCentre = (z: Pick<Zone, 'x' | 'y' | 'w' | 'h'>): [number, number] => [z.x + z.w / 2, z.y + z.h / 2];

/** A room of a toured apartment: which line of the layout's room list it is, its pictures, where it is on the model. */
export interface TourRoom {
  /** index in `Layout.list` (the name and the area come from the data) */
  row: number;
  /** picture of the room, without width and extension: `<img>-1600.avif`, `-2688.avif`, `-1600.webp` */
  img: string;
  /** the room on the picture of the model, percent */
  at: [number, number];
  /** the camera's way from the model into the room, if there is one */
  film?: string;
}
export interface TourApt {
  /** the furnished cutaway model of the apartment, as `img` above */
  model: string;
  /** native width of the model's and the rooms' pictures, px */
  width: number;
  /** where the model stands on its picture — left, top, right, bottom, percent (printed by tools/tour-assets.mjs) */
  fit: [number, number, number, number];
  rooms: TourRoom[];
}

type Fit = TourApt['fit'];
/** rooms as [line of the room list, file name, x, y on the model]; the films lead into the rooms named in `films` */
function apt(dir: string, fit: Fit, rooms: [number, string, number, number][], films = [rooms[0][1]]): TourApt {
  return {
    model: `/tour/${dir}/model`,
    width: 2688,
    fit,
    rooms: rooms.map(([row, name, x, y]) => ({
      row,
      img: `/tour/${dir}/${name}`,
      at: [x, y],
      ...(films.includes(name) ? { film: `/tour/${dir}/to-${name}.mp4` } : null),
    })),
  };
}

/* Two pairs of layouts are drawn alike and differ by the floor they are on (and by a few tenths of a metre):
   they share their pictures. */
const A5345P = apt(
  'a5345p',
  [27.1, 1.6, 73.1, 97.6],
  [
    [0, 'living', 58, 38],
    [1, 'kitchen', 40, 32],
  ],
);
const B6709 = apt(
  'b6709',
  [31.1, 1.8, 68.9, 98.2],
  [
    [0, 'living', 43, 71],
    [1, 'bedroom', 60, 68],
    [2, 'kitchen', 57, 33],
  ],
);

/**
 * The tours of the apartments, by layout. The pictures are visualisations made from the layout's own plan
 * (public/tour/<layout>, built by tools/tour-assets.mjs): the walls, doors and windows are the plan's, the furniture
 * and finishes are an example. In a one-room apartment the plan furnishes the room as a bedroom — the room keeps
 * the name the project's data gives it.
 */
export const TOURS: Record<string, TourApt> = {
  a35: apt(
    'a35',
    [21.1, 3.7, 78.4, 97.6],
    [
      [0, 'living', 51, 72],
      [1, 'kitchen', 42, 38],
    ],
  ),
  a5046: apt(
    'a5046',
    [28.7, 1.8, 69.6, 97.4],
    [
      [0, 'living', 37, 38],
      [1, 'kitchen', 56, 38],
    ],
  ),
  a5058: apt(
    'a5058',
    [29.2, 1.6, 69, 97.4],
    [
      [0, 'living', 56, 38],
      [1, 'kitchen', 42, 40],
    ],
  ),
  a5326: apt(
    'a5326',
    [29.2, 2.4, 71.7, 97.9],
    [
      [0, 'living', 60, 38],
      [1, 'kitchen', 42, 40],
    ],
  ),
  a5332: apt(
    'a5332',
    [28.7, 2.9, 71.1, 97.9],
    [
      [0, 'living', 39, 36],
      [1, 'kitchen', 59, 30],
    ],
  ),
  a5345: apt(
    'a5345',
    [28.3, 2.1, 73.4, 97.6],
    [
      [0, 'living', 42, 35],
      [1, 'kitchen', 57, 38],
    ],
  ),
  a5345p: A5345P,
  a5365: A5345P,
  b6329: apt(
    'b6329',
    [24.7, 3.4, 72.8, 97.6],
    [
      [0, 'living', 41, 35],
      [1, 'bedroom', 63, 40],
      [2, 'kitchen', 34, 65],
    ],
  ),
  b6559: apt(
    'b6559',
    [30.1, 1.8, 68, 98.9],
    [
      [0, 'living', 56, 72],
      [1, 'bedroom', 38, 67],
      [2, 'kitchen', 41, 33],
    ],
  ),
  b6609: apt(
    'b6609',
    [16.8, 1.6, 82.9, 98.9],
    [
      [0, 'living', 40, 31],
      [1, 'bedroom', 70, 43],
      [2, 'kitchen', 29, 69],
    ],
  ),
  b6645: apt(
    'b6645',
    [24.3, 2.1, 77.5, 98.2],
    [
      [0, 'living', 57, 33],
      [1, 'bedroom', 32, 41],
      [2, 'kitchen', 66, 66],
    ],
  ),
  b6709: B6709,
  b6746: B6709,
  b7303: apt(
    'b7303',
    [22.8, 1.3, 77.7, 98.7],
    [
      [0, 'living', 64, 70],
      [1, 'bedroom', 41, 70],
      [2, 'kitchen', 34, 43],
    ],
    ['living', 'bedroom', 'kitchen'],
  ),
  b8029: apt(
    'b8029',
    [25.7, 1.8, 74.4, 97.6],
    [
      [0, 'living', 64, 66],
      [1, 'bedroom', 50, 65],
      [2, 'kitchen', 34, 73],
    ],
  ),
  b8248: apt(
    'b8248',
    [10.3, 4.7, 90, 96.3],
    [
      [0, 'living', 44, 45],
      [1, 'bedroom', 60, 37],
      [2, 'kitchen', 79, 32],
      [5, 'hall', 21, 46],
    ],
  ),
  d13356: apt(
    'd13356',
    [17.1, 1.8, 80.8, 97.6],
    [
      [0, 'living', 73, 77],
      [3, 'bedroom', 41, 83],
      [4, 'kitchen', 52, 72],
      [7, 'hall', 27, 60],
    ],
  ),
};
