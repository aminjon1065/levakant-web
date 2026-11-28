'use client';

import { createContext, useContext, useLayoutEffect, type ReactNode } from 'react';
import type { PublicConfig } from '@/lib/config';
import { useSite } from '@/lib/store';
import type { Pricing, SiteData } from '@/lib/types';

interface Ctx {
  d: SiteData;
  pricing: Pricing;
  /** owner-provided contacts, links and documents (only what is configured) */
  cfg: PublicConfig;
  /** prices, payment terms and dates are the mockup's examples */
  demo: boolean;
  locale: string;
}

const SiteCtx = createContext<Ctx | null>(null);

/**
 * Brings back what the visitor chose in this tab (favourites, calculation, typed form).
 * A layout effect: it runs after hydration but before every ordinary effect of the page — the first `set()` from
 * any section would otherwise save the defaults over the kept state.
 */
function RestoreKept() {
  useLayoutEffect(() => {
    void useSite.persist.rehydrate();
  }, []);
  return null;
}

export function SiteProvider({ children, ...value }: Ctx & { children: ReactNode }) {
  return (
    <SiteCtx.Provider value={value}>
      <RestoreKept />
      {children}
    </SiteCtx.Provider>
  );
}

export function useSiteData() {
  const c = useContext(SiteCtx);
  if (!c) throw new Error('useSiteData outside SiteProvider');
  return c;
}
