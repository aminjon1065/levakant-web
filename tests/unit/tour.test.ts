import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import data from '@/content/data.ru.json';
import { pricing } from '@/content/pricing';
import { HOUSE, TOURS, floorBox, priceOn, tourFloors, zoneCentre, zonePoints } from '@/lib/tour';
import type { SiteData } from '@/lib/types';

const d = data as unknown as SiteData;
const floors = tourFloors(d, pricing);

describe('the way through the house', () => {
  it('lists the floors with apartments, top to bottom, with what stands on each', () => {
    expect(floors.map((f) => f.k)).toEqual(['ph', '9', '8', '7', '6', '5', '4', '3', '2']);
    const five = floors.find((f) => f.k === '5')!;
    expect(five).toMatchObject({ t: '5 этаж', plan: 'typ', count: 14, lo: '35,12', hi: '80,29' });
    // the smallest layout of the typical floor at its price per m²
    expect(five.from).toBe(Math.round(35.12 * pricing.pxm.typ));
    expect(floors.find((f) => f.k === 'ph')!.count).toBe(d.P.ph.length);
  });

  it('places every floor on the picture of the house: one above the other, none overlapping', () => {
    for (const f of floors) {
      expect(f.box.x0).toBeGreaterThan(0);
      expect(f.box.x1).toBeLessThan(HOUSE.w);
      expect(f.box.y0).toBeGreaterThan(0);
      expect(f.box.y1).toBeLessThan(HOUSE.h);
      expect(f.box.y1).toBeGreaterThan(f.box.y0);
    }
    for (let i = 1; i < floors.length; i++) expect(floors[i].box.y0).toBeGreaterThanOrEqual(floors[i - 1].box.y1 - 0.5);
    expect(floorBox('1')).toBeNull();
    expect(floorBox('roof')).toBeNull();
  });

  it('draws an apartment on its plan in percent of the plan', () => {
    for (const z of d.P.typ) {
      const pts = zonePoints(z)
        .split(' ')
        .map((p) => p.split(',').map(Number));
      expect(pts.length).toBeGreaterThanOrEqual(3);
      for (const [x, y] of pts) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(100);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(100);
      }
      const [cx, cy] = zoneCentre(z);
      expect(cx).toBeGreaterThan(z.x);
      expect(cy).toBeGreaterThan(z.y);
    }
  });

  it('prices a layout by the floor it is looked at on', () => {
    expect(priceOn(d.L.b7303, pricing, 'typ')).toBe(401_665);
    expect(priceOn(d.L.b7303, pricing, 'f9')).toBe(Math.round(73.03 * pricing.pxm.f9));
  });

  /** what the site asks for of a picture: AVIF in two widths, WebP in the smaller one */
  const pics = (base: string, full: number) => [`${base}-1600.avif`, `${base}-${full}.avif`, `${base}-1600.webp`];

  it('every layout has a tour: a model, rooms the layout has, a way of the camera into the first of them', () => {
    expect(Object.keys(TOURS).sort()).toEqual([...d.order].sort());
    for (const [id, tour] of Object.entries(TOURS)) {
      const L = d.L[id];
      const files = [tour.model, ...tour.rooms.map((r) => r.img)].flatMap((b) => pics(b, tour.width));
      // the model stands inside its picture, and every room's mark stands on the model
      const [x0, y0, x1, y1] = tour.fit;
      expect(x0, id).toBeGreaterThanOrEqual(0);
      expect(x1, id).toBeLessThanOrEqual(100);
      expect(x1 - x0, id).toBeGreaterThan(30);
      expect(y1 - y0, id).toBeGreaterThan(60);
      expect(tour.rooms.length, id).toBeGreaterThanOrEqual(2);
      expect(new Set(tour.rooms.map((r) => r.row)).size, id).toBe(tour.rooms.length);
      for (const r of tour.rooms) {
        expect(L.list[r.row], `${id} room ${r.row}`).toBeDefined();
        expect(r.at[0], `${id} room ${r.row}`).toBeGreaterThan(x0);
        expect(r.at[0], `${id} room ${r.row}`).toBeLessThan(x1);
        expect(r.at[1], `${id} room ${r.row}`).toBeGreaterThan(y0);
        expect(r.at[1], `${id} room ${r.row}`).toBeLessThan(y1);
        if (r.film) files.push(r.film);
      }
      expect(tour.rooms[0].film, id).toBeDefined();
      for (const f of files) expect(existsSync('public' + f), f).toBe(true);
    }
    for (const f of pics('/tour/house', HOUSE.w)) expect(existsSync('public' + f), f).toBe(true);
  });

  it('a layout is found on the plan of every floor group it is said to be on', () => {
    // (the catalogue sends a layout into the house by its first floor group)
    for (const id of d.order)
      for (const k of d.L[id].fk)
        expect(
          d.P[k].some((z) => z.id === id),
          `${id} on ${k}`,
        ).toBe(true);
  });
});
