'use client';

import { useEffect } from 'react';

type VT = { finished: Promise<unknown> };
type DocVT = Document & { startViewTransition?: (cb: () => void) => VT };

/**
 * In-page links without the jump cut (2026-11 audit, P2-4).
 *
 * A link to a section close by scrolls there smoothly; a link across the page dissolves from one place to the other
 * (View Transitions) — a twelve-screen smooth scroll would only be a blur. The navigation itself stays the browser's
 * own (`location.hash`): history entry, `:target`, the keyboard's starting point. Keyboard activation,
 * `prefers-reduced-motion` and browsers without the API get the plain jump.
 */
export function AnchorGlide() {
  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.detail === 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return;
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      if (!(a instanceof HTMLAnchorElement) || a.target || calm.matches) return;
      const hash = a.getAttribute('href') || '';
      if (hash.length < 2) return;
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (!el) return;
      e.preventDefault();
      const go = () => {
        if (location.hash === hash) el.scrollIntoView();
        else location.hash = hash;
      };
      const far = Math.abs(el.getBoundingClientRect().top) > window.innerHeight * 1.6;
      const doc = document as DocVT;
      if (far && doc.startViewTransition) {
        root.classList.add('glide');
        const done = () => root.classList.remove('glide');
        try {
          doc.startViewTransition(go).finished.then(done, done);
        } catch {
          done();
          go();
        }
        return;
      }
      if (far) return go();
      root.style.scrollBehavior = 'smooth';
      go();
      const off = () => {
        root.style.scrollBehavior = '';
        window.removeEventListener('scrollend', off);
      };
      window.addEventListener('scrollend', off);
      window.setTimeout(off, 1200);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
  return null;
}
