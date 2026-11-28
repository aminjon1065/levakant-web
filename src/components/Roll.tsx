'use client';

import { useLayoutEffect, useRef } from 'react';
import { nf } from '@/lib/format';

/**
 * A figure that runs to its new value instead of switching (the calculator's result).
 * The running digits are for the eye only: assistive technology gets the final value once, from the hidden copy —
 * the calculator is a live region and must not announce every frame.
 */
export function Roll({ value, text, locale }: { value: number; text: string; locale: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useLayoutEffect(() => {
    const node = ref.current?.firstChild;
    const from = prev.current;
    prev.current = value;
    if (!node || from === value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // React has already written the new text: step back to the old figure before the browser paints
    node.nodeValue = nf(locale, from);
    const t0 = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      const k = Math.min(1, (now - t0) / 480);
      node.nodeValue = k < 1 ? nf(locale, from + (value - from) * (1 - (1 - k) ** 3)) : text;
      if (k < 1) raf = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(raf);
      node.nodeValue = text;
    };
  }, [value, text, locale]);
  return (
    <>
      <span ref={ref} className="roll" aria-hidden="true">
        {text}
      </span>
      <span className="vh">{text}</span>
    </>
  );
}
