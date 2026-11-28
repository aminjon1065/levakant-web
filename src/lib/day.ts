'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useShallow } from 'zustand/react/shallow';
import { useSiteData } from '@/components/SiteProvider';
import { areaAt, clock, SUN_MIN, sunMinutes, sunPeak, sunSpans, sunTrack, type AptSunData } from './aptSun';
import { PLAN_OF } from './building';
import { nf1 } from './format';
import { set, tf, useSite, type SiteState } from './store';
import type { FloorKey, SunDateKey } from './types';

const DATES: SunDateKey[] = ['summer', 'equinox', 'winter'];
/** family moments of a day, minutes */
const BREAKFAST = 7 * 60 + 30;
const HOMEWORK = 16 * 60;
/** the low evening sun, before it sets */
const BEFORE_SUNSET = 30;

// The numbers are a separate small chunk: fetched when the first cutaway opens.
let loading: Promise<AptSunData> | null = null;
const load = () => (loading ??= import('@/content/apt-sun.json').then((m) => m.default as unknown as AptSunData));

const PICK = (s: SiteState) => ({
  glB3: s.glB3,
  enter: s.enter,
  ex: s.ex,
  op: s.op,
  floor: s.floor,
  exApt: s.exApt,
  exZi: s.exZi,
  dayD: s.dayD,
  dayM: s.dayM,
  dayPlay: s.dayPlay,
});

/**
 * "Один день в квартире": the cutaway of an apartment in the live model, with the day's sun on its floor.
 * Time and date drive the 3D scene (src/engine/engine.ts, `rigDay`); the hours and areas next to it come from
 * src/content/apt-sun.json, counted on the same model by `pnpm sunrooms`.
 */
export function useDayVals() {
  const t = useTranslations('building');
  const tl = useTranslations('lifestyle');
  const { d, locale } = useSiteData();
  const s = useSite(useShallow(PICK));
  const on = !!(s.glB3 && s.enter && s.ex && s.op && s.exApt);
  const [data, setData] = useState<AptSunData | null>(null);
  useEffect(() => {
    if (!on || data) return;
    let live = true;
    load().then(
      (x) => live && setData(x),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [on, data]);

  const plan = PLAN_OF[s.floor];
  const zones = plan === 'typ' || plan === 'f9' || plan === 'ph' ? d.P[plan] : [];
  // a layout can stand in two places on a floor, mirrored: the west and the east half see different suns
  const copies = zones.map((z, i) => ({ z, i })).filter((c) => c.z.id === s.exApt);
  const zi = (copies.find((c) => c.i === s.exZi) ?? copies[0])?.i ?? -1;
  const row = on && data && zi >= 0 ? data.plans[plan as FloorKey]?.[zi] : undefined;
  const day = row && row.id === s.exApt ? row[s.dayD] : undefined;
  const step = data?.step ?? 10;
  const SD = d.sun[s.dayD];
  const within = (m: number) => Math.min(SD.setM, Math.max(SD.riseM, m));
  const peak = day ? sunPeak(day, step) : null;
  const best = peak && peak.a >= SUN_MIN ? peak.t : null;
  // the cutaway opens on the day's best moment — a first look should show the light, if there is any
  const auto = within(best ?? 13 * 60);
  const known = !!day;
  useEffect(() => {
    if (on && known && s.dayM < 0) set({ dayM: auto });
  }, [on, known, s.dayM, auto]);
  const m = within(s.dayM >= 0 ? s.dayM : 15 * 60);

  const now = day ? areaAt(day, step, m) : 0;
  const nowText = !day ? '' : now >= 0.1 ? t('dayNow', { a: nf1(locale, now) }) : t('dayNowNone');
  const spans = day ? sunSpans(day, step) : [];
  const total = sunMinutes(spans);
  const dur = (min: number) => {
    const h = Math.floor(min / 60);
    const mm = min % 60;
    return h && mm ? t('dayDurHM', { h, m: mm }) : h ? t('dayDurH', { h }) : t('dayDurM', { m: mm });
  };
  const go = (x: number) => () => set({ dayM: within(x), dayPlay: false });
  const moment = (k: string, label: string, at: number) => {
    const x = within(at);
    return {
      k,
      label,
      time: clock(x),
      cls: 'chip' + (Math.abs(m - x) < 3 ? ' on' : ''),
      on: tf(Math.abs(m - x) < 3),
      /** the sun is on the floor at this moment */
      sun: !!day && areaAt(day, step, x) >= SUN_MIN,
      pick: go(x),
    };
  };
  return {
    on,
    /** the numbers for this apartment and day are in */
    known,
    clock: clock(m),
    dateLabel: SD.label,
    nowText,
    lit: now >= SUN_MIN,
    dates: DATES.map((k) => ({
      label: d.sun[k].label,
      cls: s.dayD === k ? 'on' : '',
      on: tf(s.dayD === k),
      // each day opens on its own best moment
      pick: () => set({ dayD: k, dayM: -1, dayPlay: false }),
    })),
    timeLabel: t('dayTimeOf', { sunRise: SD.rise }),
    min: SD.riseM,
    max: SD.setM,
    value: m,
    valueText: nowText ? clock(m) + '. ' + nowText : clock(m),
    slide: (e: ChangeEvent<HTMLInputElement>) => set({ dayM: +e.target.value, dayPlay: false }),
    /** the day as a strip under the slider: gold where the sun lies on the floor */
    track: day ? sunTrack(day, step, SD.riseM, SD.setM, 'var(--gold)', 'rgba(243,239,231,.16)') : undefined,
    playOn: tf(s.dayPlay),
    playLabel: s.dayPlay ? tl('pause') : tl('playDay'),
    toggle: () => set({ dayPlay: !s.dayPlay, dayM: m >= SD.setM - 5 ? SD.riseM : m }),
    moments: [
      ...(best != null ? [moment('best', t('dayBest'), best)] : []),
      moment('breakfast', t('dayBreakfast'), BREAKFAST),
      moment('homework', t('dayHomework'), HOMEWORK),
      moment('sunset', t('daySunset'), SD.setM - BEFORE_SUNSET),
    ],
    sides:
      copies.length > 1
        ? copies.map((c) => ({
            label: c.z.cx < 50 ? t('daySideWest') : t('daySideEast'),
            cls: 'chip' + (c.i === zi ? ' on' : ''),
            on: tf(c.i === zi),
            pick: () => set({ exZi: c.i, dayM: -1, dayPlay: false }),
          }))
        : [],
    sumK: t('daySumK', { date: SD.label }),
    sumDur: spans.length ? dur(total) : '',
    sumSpans: spans.map((r) => clock(r.from) + '–' + clock(r.to)).join(', '),
    sumNone: known && !spans.length ? t('daySumNone') : '',
    sumPeak: peak && spans.length ? t('daySumPeak', { time: clock(peak.t), a: nf1(locale, peak.a) }) : '',
    method: t('dayMethod') + (plan === 'typ' ? ' ' + t('dayMethodTyp') : ''),
  };
}
