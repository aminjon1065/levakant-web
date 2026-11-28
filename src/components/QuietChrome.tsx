'use client';

import { useEffect } from 'react';

/** Places where the visitor works with their hands: the 3D stages, the plans, the enquiry form. */
const WORK = '#b3, .fp-w, .cv-b, .sun-f, .fm';
/** Only where the burger menu replaces the links (10-main.css: 1180px); the bottom bar exists below 760px. */
const NARROW = '(max-width: 1180px)';

/**
 * Phones: the page chrome steps aside while it is in the way (2026-11 audit, P2-5).
 *
 * - the top bar leaves when the page is scrolled down and returns on the first scroll up;
 * - the bottom bar («Цены · Заявка») leaves while a 3D stage, a plan or the enquiry form holds the middle of the
 *   screen, and while a text field has focus (the on-screen keyboard is open).
 *
 * State lives in two attributes on <html> — no React state, no re-render; the styles are in 80-refine.css.
 */
export function QuietChrome() {
  useEffect(() => {
    const root = document.documentElement;
    const narrow = window.matchMedia(NARROW);
    let lastY = window.scrollY;
    let pivot = lastY; // where the current direction began
    let nav: 'here' | 'away' = 'here';
    let raf = 0;

    const setNav = (v: 'here' | 'away') => {
      if (v === nav) return;
      nav = v;
      if (v === 'away') root.dataset.nav = 'away';
      else delete root.dataset.nav;
    };
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY;
        if (!narrow.matches || y < 160 || document.querySelector('.nav .menu')) {
          setNav('here');
          lastY = pivot = y;
          return;
        }
        if (y > lastY !== lastY > pivot) pivot = lastY; // direction changed
        if (y - pivot > 48) setNav('away');
        else if (pivot - y > 12) setNav('here');
        lastY = y;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    narrow.addEventListener('change', onScroll);

    const busy = new Set<Element>();
    let typing = false;
    const setCta = () => {
      if (busy.size || typing) root.dataset.cta = 'away';
      else delete root.dataset.cta;
    };
    const io =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (es) => {
              es.forEach((e) => (e.isIntersecting ? busy.add(e.target) : busy.delete(e.target)));
              setCta();
            },
            { rootMargin: '-34% 0px -34% 0px' },
          );
    document.querySelectorAll(WORK).forEach((el) => io?.observe(el));
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement && t.matches('input:not([type=range]):not([type=checkbox]):not([type=radio]), textarea');
    const onIn = (e: FocusEvent) => {
      typing = isField(e.target);
      setCta();
    };
    const onOut = () => {
      typing = false;
      setCta();
    };
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      narrow.removeEventListener('change', onScroll);
      document.removeEventListener('focusin', onIn);
      document.removeEventListener('focusout', onOut);
      io?.disconnect();
      delete root.dataset.nav;
      delete root.dataset.cta;
    };
  }, []);
  return null;
}
