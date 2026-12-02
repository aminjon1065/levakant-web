'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { useShallow } from 'zustand/react/shallow';
import { useSiteData } from '@/components/SiteProvider';
import { focusLater } from '@/lib/actions';
import { leadFieldErrors } from '@/lib/leadRules';
import { track } from '@/lib/analytics';
import type { Lead } from '@/lib/leadSchema';
import { favList, get, set, tf, up, useSite, type SiteState } from '@/lib/store';

const FLN = { typ: 'flTyp', f9: 'flF9', ph: 'flPh' } as const;

/** UTM tags of the landing URL, kept for the session and attached to the enquiry. */
function utm(): Record<string, string> {
  try {
    const q = new URLSearchParams(window.location.search);
    const found = Object.fromEntries(
      [...q].filter(([k]) => /^utm_[a-z]+$/.test(k)).map(([k, v]) => [k, v.slice(0, 120)]),
    );
    if (Object.keys(found).length) sessionStorage.setItem('lv-utm', JSON.stringify(found));
    return Object.keys(found).length ? found : JSON.parse(sessionStorage.getItem('lv-utm') || '{}');
  } catch {
    return {};
  }
}

const EMPTY_FORM: Partial<SiteState> = { fName: '', fTel: '', fMethod: '', fWants: [], fHp: '' };

/** The enquiry form. Success is shown only after the server confirms delivery. */
export function useContactVals() {
  const t = useTranslations('contact');
  const methodLabel = (m: 'call' | 'whatsapp' | 'telegram') =>
    m === 'call' ? t('call') : m === 'whatsapp' ? 'WhatsApp' : 'Telegram';
  const tp = useTranslations('price');
  const { d, locale } = useSiteData();
  const s = useSite(
    useShallow((x) => ({
      err: x.err,
      sending: x.sending,
      sent: x.sent,
      sName: x.sName,
      sTel: x.sTel,
      sMethod: x.sMethod,
      fav: x.fav,
      favCom: x.favCom,
      calc: x.calc,
      sendErr: x.sendErr,
      leadsOn: x.leadsOn,
    })),
  );
  useEffect(() => {
    utm();
    let live = true;
    fetch('/api/leads', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then((j: { enabled?: boolean }) => live && set({ leadsOn: !!j.enabled }))
      .catch(() => live && set({ leadsOn: false }));
    return () => {
      live = false;
    };
  }, []);
  const L = d.L;
  const favs = favList(s.fav).filter((id) => L[id]);
  const picks = favs.map((id) => ({
    label: L[id].title + ' · ' + t('areaM2', { a: L[id].as }),
    aria: t('removeAria', { what: L[id].title + ' ' + t('areaM2', { a: L[id].as }) }),
    rm: up({ fav: favs.filter((x) => x !== id).join('|') }),
  }));
  if (s.calc && L[s.calc.layout]) {
    const c = s.calc;
    const layout = L[c.layout].title + ' ' + t('areaM2', { a: L[c.layout].as });
    const what =
      c.down >= 100
        ? t('calcPickFull', { layout, fl: tp(FLN[c.floors]) })
        : t('calcPick', { layout, fl: tp(FLN[c.floors]), down: c.down, term: c.term });
    picks.push({ label: what, aria: t('removeAria', { what }), rm: up({ calc: null }) });
  }
  if (s.favCom) picks.push({ label: t('commercialSpace'), aria: t('removeCommercial'), rm: up({ favCom: false }) });
  const errs = s.err ? s.err.split('|') : [];
  const send = async () => {
    const x = get();
    const name = x.fName.trim();
    const tel = x.fTel.trim();
    const e = leadFieldErrors(name, tel);
    if (e.length) {
      set({ err: e.join('|'), sendErr: '' });
      focusLater(e[0] === 'name' ? 'f-name' : 'f-tel');
      return;
    }
    const lead: Lead = {
      name,
      phone: tel,
      method: x.fMethod || null,
      wants: x.fWants,
      // (the form asks for neither: what the visitor picked on the page goes in `layouts`, `commercial`, `calc`)
      interest: null,
      message: '',
      layouts: favList(x.fav).filter((id) => L[id]),
      commercial: x.favCom,
      calc: x.calc,
      locale: locale as Lead['locale'],
      page: window.location.origin + window.location.pathname,
      utm: utm(),
      company: x.fHp,
    };
    set({ err: '', sendErr: '', sending: true });
    try {
      const r = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(lead),
      });
      if (r.ok) {
        track('lead_submit', { method: x.fMethod || 'none', layouts: lead.layouts.length, calc: !!x.calc });
        set({
          sending: false,
          sent: true,
          sName: name,
          sTel: tel,
          sMethod: x.fMethod ? methodLabel(x.fMethod) : t('notSelected'),
          // delivered: the typed contact details need not stay in this tab's storage any longer
          fName: '',
          fTel: '',
        });
        return;
      }
      const j = (await r.json().catch(() => ({}))) as { error?: string; fields?: string[] };
      if (r.status === 400 && j.fields?.some((f) => f === 'name' || f === 'phone')) {
        const fe = [j.fields.includes('name') && 'name', j.fields.includes('phone') && 'tel'].filter(Boolean).join('|');
        set({ sending: false, err: fe });
        return;
      }
      track('lead_error', { status: r.status });
      set({
        sending: false,
        sendErr: r.status === 503 ? 'not_configured' : r.status === 429 ? 'rate' : 'failed',
        leadsOn: r.status === 503 ? false : x.leadsOn,
      });
    } catch {
      set({ sending: false, sendErr: 'failed' });
    }
  };
  const bad = (k: string) => errs.includes(k);
  return {
    formOn: !s.sent,
    sent: s.sent,
    send,
    sending: s.sending,
    sendLabel: s.sending ? t('sending') : t('sendLabel'),
    resetForm: up({ sent: false, err: '', sendErr: '', fav: '', favCom: false, calc: null, ...EMPTY_FORM }),
    picks,
    hasPicks: picks.length > 0,
    noPicks: picks.length === 0,
    nameCls: bad('name') ? 'bad' : '',
    telCls: bad('tel') ? 'bad' : '',
    nameInv: tf(bad('name')),
    telInv: tf(bad('tel')),
    nameErr: bad('name') ? t('nameErr') : '',
    telErr: bad('tel') ? t('telErr') : '',
    sName: s.sName,
    sTel: s.sTel,
    sMethod: s.sMethod,
    sPicks: picks.length ? picks.map((p) => p.label).join('; ') : t('notSpecified'),
    leadsOff: s.leadsOn === false,
    sendErr: s.sendErr,
  };
}
