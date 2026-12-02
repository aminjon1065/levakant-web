import { describe, expect, it } from 'vitest';
import raw from '@/content/apt-sun.json';
import data from '@/content/data.ru.json';
import { sunMinutes, sunSpans, type AptSunData, type AptSunDay } from '@/lib/aptSun';
import { zoneFaces } from '@/lib/sunFaces';
import type { FloorKey, SiteData, SunDateKey } from '@/lib/types';
import { DATE_KEYS, dayRange, stamp, STEP } from '../../tools/sun-apartments.mjs';

const d = data as unknown as SiteData;
const sun = raw as unknown as AptSunData;
const PLANS: FloorKey[] = ['typ', 'f9', 'ph'];
const DAYS = DATE_KEYS as SunDateKey[];

// The hours of sun the pick for a family gives a layout are counted on the building model by `pnpm sunrooms`.
// This fails when the model, the zones of the plans or the method changed and the file was not redone.
describe('sun on the floor of the apartments (src/content/apt-sun.json)', () => {
  it('is counted on the current model and plans — otherwise run `pnpm sunrooms`', () => {
    expect(sun.stamp).toBe(stamp());
    expect(sun.step).toBe(STEP);
  });

  it('has a row for every apartment zone of every plan, each day from sunrise to sunset', () => {
    for (const plan of PLANS) {
      expect(sun.plans[plan].map((r) => r.id)).toEqual(d.P[plan].map((z) => z.id));
      for (const row of sun.plans[plan]) {
        expect(row.area).toBeGreaterThan(25);
        for (const k of DAYS) {
          const [t0, t1] = dayRange(d.sun[k].riseM, d.sun[k].setM);
          expect(row[k].t0).toBe(t0);
          expect(row[k].a).toHaveLength((t1 - t0) / STEP + 1);
          for (const v of row[k].a) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(row.area);
          }
        }
      }
    }
  });

  it('agrees with the compass: the courtyard side gets no winter sun, the street side gets the most of it', () => {
    d.P.typ.forEach((z, i) => {
      const faces = zoneFaces(z);
      const row = sun.plans.typ[i];
      const peak = (k: SunDateKey) => Math.max(...row[k].a);
      // the courtyard looks north-north-west: in December the sun never comes round to it
      if (faces.length === 1 && faces[0] === 'yard') expect(sunSpans(row.winter, sun.step)).toEqual([]);
      // the street looks south-south-east: the low winter sun reaches far deeper than the high summer one
      if (faces.length === 1 && faces[0] === 'street') expect(peak('winter')).toBeGreaterThan(peak('summer') * 3);
      // an east end has its sun in the morning, a west end in the afternoon
      const day = row.equinox;
      const best = day.t0 + day.a.indexOf(Math.max(...day.a)) * sun.step;
      if (faces.includes('east') && !faces.includes('street')) expect(best).toBeLessThan(12 * 60);
      if (faces.includes('west') && !faces.includes('street')) expect(best).toBeGreaterThan(12 * 60);
    });
  });
});

describe('reading a day of sun', () => {
  const day = (a: number[]): AptSunDay => ({ t0: 600, a });

  it('joins what a window post interrupts and drops what is too short to mention', () => {
    //            10:00 :10  :20  :30  :40  :50 11:00 :10  :20  :30  :40  :50 12:00 :10
    const a = [0, 0.9, 1.2, 0.2, 0.1, 1.4, 1.6, 0.8, 0, 0, 0, 0, 0.7, 0];
    // 10:10–10:20, a 30-minute break, 10:50–11:10 → one stretch; the lone 12:00 is dropped
    expect(sunSpans(day(a), 10)).toEqual([{ from: 610, to: 670 }]);
    expect(sunMinutes(sunSpans(day(a), 10))).toBe(60);
    expect(sunSpans(day([0, 0.4, 0.3, 0]), 10)).toEqual([]);
    // a break longer than half an hour makes two stretches
    const two = [1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1];
    expect(sunSpans(day(two), 10)).toEqual([
      { from: 600, to: 630 },
      { from: 680, to: 710 },
    ]);
  });
});
