import { describe, expect, it } from 'vitest';
import source from '@/content/levakant-data.json';
import { DATES, sunPos } from '@/lib/sun';
import type { SunDateKey } from '@/lib/types';

/** The architect's hourly table of the sun (azimuth, altitude) — in the source data only, the site does not read it. */
const table = source.sun as unknown as Record<SunDateKey, { hours: number[]; pos: Record<string, [number, number]> }>;

describe('NOAA sun position', () => {
  it('matches the precomputed table in the project data (±1°)', () => {
    for (const k of Object.keys(table) as SunDateKey[]) {
      const [y, m, day] = DATES[k];
      for (const h of table[k].hours) {
        const { az, el } = sunPos(y, m, day, h);
        const [paz, pel] = table[k].pos[String(h)];
        expect(Math.abs(az - paz)).toBeLessThanOrEqual(1);
        expect(Math.abs(el - pel)).toBeLessThanOrEqual(1);
      }
    }
  });
  it('22 September 12:00 — azimuth 173°, altitude 52° (as on the mockup)', () => {
    const { az, el } = sunPos(2026, 9, 22, 12, 0);
    expect(Math.round(az)).toBe(173);
    expect(Math.round(el)).toBe(52);
  });
});
