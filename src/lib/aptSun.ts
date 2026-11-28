// Direct sun on the floor of an apartment through the day — reading src/content/apt-sun.json, which
// `pnpm sunrooms` (tools/sun-apartments.mjs) counts on the building model.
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

/** The moment of the day with the most sun on the floor (null on a day without any). */
export function sunPeak(day: AptSunDay, step: number): { t: number; a: number } | null {
  let best = -1;
  day.a.forEach((v, i) => {
    if (v > (best < 0 ? 0 : day.a[best])) best = i;
  });
  return best < 0 ? null : { t: day.t0 + best * step, a: day.a[best] };
}

/** Lit area at any minute of the day (between two steps — in proportion). */
export function areaAt(day: AptSunDay, step: number, minutes: number) {
  const x = (minutes - day.t0) / step;
  if (x <= 0) return day.a[0] ?? 0;
  if (x >= day.a.length - 1) return day.a[day.a.length - 1] ?? 0;
  const i = Math.floor(x);
  return day.a[i] + (day.a[i + 1] - day.a[i]) * (x - i);
}

/** "06:10" */
export const clock = (minutes: number) =>
  String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(Math.round(minutes % 60)).padStart(2, '0');

/**
 * The day as a strip for the time slider: a CSS gradient from `from` to `to` (minutes) that is `on` where the sun
 * lies on the floor — stronger where there is more of it — and `off` elsewhere.
 */
export function sunTrack(day: AptSunDay, step: number, from: number, to: number, on: string, off: string) {
  const peak = Math.max(SUN_MIN * 4, ...day.a);
  const stops: string[] = [];
  const n = 48;
  for (let i = 0; i <= n; i++) {
    const a = areaAt(day, step, from + ((to - from) * i) / n);
    // a little sun already shows; the square root keeps a small patch from disappearing next to a large one
    const k = a < SUN_MIN / 2 ? 0 : Math.min(1, 0.35 + 0.65 * Math.sqrt(a / peak));
    stops.push(`color-mix(in srgb, ${on} ${Math.round(k * 100)}%, ${off}) ${((i / n) * 100).toFixed(1)}%`);
  }
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}
