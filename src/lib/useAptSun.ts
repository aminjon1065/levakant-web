'use client';

import { useEffect, useState } from 'react';
import type { AptSunData } from './aptSun';

// The sun numbers (src/content/apt-sun.json) are a separate small chunk: fetched when something first asks for them —
// the cutaway of an apartment, the pick for a family, the comparison.
let loading: Promise<AptSunData> | null = null;
const load = () => (loading ??= import('@/content/apt-sun.json').then((m) => m.default as unknown as AptSunData));

/** The sun numbers once `on` is true (null until they arrive). */
export function useAptSun(on: boolean) {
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
  return data;
}
