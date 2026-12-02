'use client';

import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

/**
 * Page state shared by the interactive sections. Language lives in the URL (/ru, /tg, /en), not here.
 * The short field names come from the first version of the site.
 */
export interface SiteState {
  // layouts
  apt: string;
  /** rooms filter: 'all' | '1' | '2' | '4' */
  fT: string;
  /** layouts picked for the enquiry, ids joined with '|' */
  fav: string;
  favCom: boolean;
  // the pick for a family: is the panel open, and the three answers ('' / −1 — not answered yet; pay 0 — any)
  fitOpen: boolean;
  fitWho: '' | 'solo' | 'kid' | 'big';
  fitPay: number;
  fitPri: '' | 'sun' | 'quiet' | 'kitchen' | 'price';
  // enquiry form
  err: string;
  sending: boolean;
  sent: boolean;
  sName: string;
  sTel: string;
  sMethod: string;
  /** '' | 'not_configured' | 'rate' | 'failed' — why the last submit did not go through */
  sendErr: string;
  /** is the enquiry channel connected? null until /api/leads answers */
  leadsOn: boolean | null;
  /** enquiry form fields (controlled) */
  fName: string;
  fTel: string;
  fMethod: '' | 'call' | 'whatsapp' | 'telegram';
  fWants: Want[];
  /** honeypot (bots fill every field) */
  fHp: string;
  /** calculator parameters attached to the enquiry ("Получить расчёт") */
  calc: { layout: string; floors: 'typ' | 'f9' | 'ph'; down: number; term: number } | null;
  // price calculator
  pcApt: string;
  pcFl: 'typ' | 'f9' | 'ph';
  pcDown: number;
  pcTerm: number;
}

export type Want = 'prices' | 'catalog' | 'viewing' | 'video';

const initialState: SiteState = {
  apt: 'b8029',
  fT: 'all',
  fav: '',
  favCom: false,
  fitOpen: false,
  fitWho: '',
  fitPay: -1,
  fitPri: '',
  err: '',
  sending: false,
  sent: false,
  sName: '',
  sTel: '',
  sMethod: '',
  sendErr: '',
  leadsOn: null,
  fName: '',
  fTel: '',
  fMethod: '',
  fWants: [],
  fHp: '',
  calc: null,
  pcApt: 'b6329',
  pcFl: 'typ',
  pcDown: 30,
  pcTerm: 24,
};

/**
 * What the visitor has chosen or typed survives a reload and the language switch (which is a full page load):
 * favourites, the answers of the pick, the calculation, the calculator settings and the enquiry form. Kept in
 * sessionStorage — this tab only, gone when it closes; nothing is sent anywhere. Everything else (open panels) starts
 * fresh; the place in the house is in the address (src/components/tour).
 */
const KEPT = [
  'fav',
  'favCom',
  'fitWho',
  'fitPay',
  'fitPri',
  'calc',
  'pcApt',
  'pcFl',
  'pcDown',
  'pcTerm',
  'fName',
  'fTel',
  'fMethod',
  'fWants',
] as const satisfies readonly (keyof SiteState)[];

/** sessionStorage that never throws (private mode, blocked storage, server render): then nothing is kept. */
const safeSession: StateStorage = {
  getItem: (k) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k, v) => {
    try {
      sessionStorage.setItem(k, v);
    } catch {
      /* not kept */
    }
  },
  removeItem: (k) => {
    try {
      sessionStorage.removeItem(k);
    } catch {
      /* nothing to remove */
    }
  },
};

export const useSite = create<SiteState>()(
  persist(() => ({ ...initialState }), {
    name: 'lv-state',
    version: 1,
    storage: createJSONStorage(() => safeSession),
    partialize: (s) => Object.fromEntries(KEPT.map((k) => [k, s[k]])) as Partial<SiteState>,
    // the server renders the defaults: restore after hydration (SiteProvider), never during it
    skipHydration: true,
  }),
);

export const set = (o: Partial<SiteState>) => useSite.setState(o);
/** A handler that applies a state patch. */
export const up = (o: Partial<SiteState>) => () => set(o);
export const get = () => useSite.getState();

/** 'true' / 'false' for aria attributes. */
export const tf = (v: boolean) => (v ? 'true' : 'false') as 'true' | 'false';

export const favList = (fav: string) => (fav ? fav.split('|') : []);
