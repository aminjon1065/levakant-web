// Direct sun on the floor of an apartment through the day — reading src/content/apt-sun.json, which
// `pnpm sunrooms` (tools/sun-apartments.mjs) counts on the building model. The pick for a family (src/lib/fit.ts)
// turns it into hours of sun for a layout.
import type { FloorKey, SunDateKey } from './types';

/** Lit floor area of the rooms, m², at every step of the day starting at `t0` (minutes). */
export interface AptSunDay {
  t0: number;
  a: number[];
}
export type AptSunRow = { id: string; area: number } & Record<SunDateKey, AptSunDay>;
export interface AptSunData {
  stamp: string;
  /** minutes between two steps */
  step: number;
  /** the floor each plan was counted on */
  floors: Record<FloorKey, string>;
  /** one row per apartment zone of the plan, in the order of the zones */
  plans: Record<FloorKey, AptSunRow[]>;
}

/** Direct light on the floor that counts as "the sun is in the rooms", m² (about a doormat). */
export const SUN_MIN = 0.5;
/** A break this short is a window post's shadow passing, not the sun leaving, minutes. */
const GAP = 30;
/** Anything shorter is not worth a line in the summary, minutes. */
const SHORT = 30;

export interface SunSpan {
  from: number;
  to: number;
}

/** Stretches of the day with the sun on the floor of the rooms, in minutes of the day. */
export function sunSpans(day: AptSunDay, step: number, min = SUN_MIN): SunSpan[] {
  const runs: SunSpan[] = [];
  day.a.forEach((v, i) => {
    if (v < min) return;
    const t = day.t0 + i * step;
    const last = runs[runs.length - 1];
    if (last && t - last.to <= GAP) last.to = t;
    else runs.push({ from: t, to: t });
  });
  return runs.filter((r) => r.to - r.from >= SHORT);
}

export const sunMinutes = (spans: SunSpan[]) => spans.reduce((s, r) => s + r.to - r.from, 0);
