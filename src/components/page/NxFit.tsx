'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useShallow } from 'zustand/react/shallow';
import { useSiteData } from '@/components/SiteProvider';
import { preFill } from '@/lib/actions';
import { track } from '@/lib/analytics';
import {
  fit,
  FIT_PRI,
  FIT_WHO,
  fitFromQuery,
  fitToQuery,
  payOptions,
  type FitPri,
  type FitReason,
  type FitWho,
} from '@/lib/fit';
import { area, nf } from '@/lib/format';
import { imgDims } from '@/lib/imgDims';
import { favList, get, set, tf, useSite } from '@/lib/store';
import { useAptSun } from '@/lib/useAptSun';

const WHO = { solo: 'fitSolo', kid: 'fitKid', big: 'fitBig' } as const;
const PRI = { sun: 'fitSun', quiet: 'fitQuiet', kitchen: 'fitKitchen', price: 'fitPrice' } as const;

/**
 * "Подбор под семью": three answers leave two or three of the eighteen layouts, each with its reasons
 * (src/lib/fit.ts). It is a pick among layouts, not among free apartments — the note under the result says so.
 * A link with `?fit=` carries the answers, so a shortlist can be sent to the family.
 */
export function NxFit({ onPick }: { onPick: (id: string) => void }) {
  const t = useTranslations('apartments');
  const tb = useTranslations('building');
  const { d, pricing: p, locale } = useSiteData();
  const s = useSite(useShallow((x) => ({ open: x.fitOpen, who: x.fitWho, pay: x.fitPay, pri: x.fitPri })));
  const [copied, setCopied] = useState(false);
  // a link to a shortlist opens on it
  useEffect(() => {
    const a = fitFromQuery(new URLSearchParams(window.location.search).get('fit'));
    if (a) set({ fitOpen: true, fitWho: a.who, fitPay: a.pay, fitPri: a.pri });
  }, []);
  // the sun numbers are a separate chunk: asked for as soon as the questions are on screen
  const sun = useAptSun(s.open);
  const n = (v: number) => nf(locale, v);
  const pays = payOptions(d, p);
  const left = (s.who ? 0 : 1) + (s.pay >= 0 ? 0 : 1) + (s.pri ? 0 : 1);
  const answers = left === 0 ? { who: s.who as FitWho, pay: s.pay, pri: s.pri as FitPri } : null;
  // (when the sun is what matters, the pick waits for the sun numbers)
  const res = answers && (answers.pri !== 'sun' || sun) ? fit(d, p, answers, sun) : null;
  const key = res ? fitToQuery(answers!) : '';
  useEffect(() => {
    if (key) track('fit_result', { answers: key });
  }, [key]);
  const dur = (min: number) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return h && m ? tb('dayDurHM', { h, m }) : h ? tb('dayDurH', { h }) : tb('dayDurM', { m });
  };
  const why = (id: string, r: FitReason) => {
    switch (r.k) {
      case 'solo1':
        return t('whySolo1');
      case 'solo2':
        return t('whySolo2');
      case 'kid2':
        return t('whyKid2', { bed: area(locale, r.bed) });
      case 'kid1':
        return t('whyKid1', { area: area(locale, r.area) });
      case 'kid4':
        return t('whyKid4');
      case 'big4':
        return t('whyBig4');
      case 'big2':
        return t('whyBig2', { area: area(locale, r.area) });
      case 'pay':
        return t('whyPay', { mo: n(r.mo), down: r.down });
      case 'payOver':
        return t('whyPayOver', { mo: n(r.mo), over: n(r.over) });
      case 'sun':
        return t('whySun', { dur: dur(r.minutes) });
      case 'sunNone':
        return t('whySunNone');
      case 'side':
        return d.L[id].side;
      case 'kitchen':
        return t('whyKitchen', { a: area(locale, r.a) });
      case 'price':
        return t('whyPrice');
    }
  };
  const share = async () => {
    const u = new URL(`/${locale}`, window.location.origin);
    u.searchParams.set('fit', key);
    u.hash = 'apartments';
    track('fit_share', { answers: key });
    try {
      if (navigator.share) {
        await navigator.share({ title: 'LEVAKANT RESIDENCE', text: t('fitShareText'), url: u.toString() });
        return;
      }
      await navigator.clipboard.writeText(u.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* the share sheet was closed */
    }
  };
  const ask = () => {
    const favs = favList(get().fav);
    set({ fav: [...new Set([...favs, ...res!.items.map((i) => i.id)])].join('|'), sent: false });
    preFill({ wants: ['prices'] });
  };
  const chip = (on: boolean, label: string, pick: () => void, key: string | number) => (
    <button key={key} type="button" className="nx-c" aria-pressed={tf(on)} onClick={pick}>
      {label}
    </button>
  );
  return (
    <div className={'nx-fit nx-r' + (s.open ? ' on' : '')}>
      <div className="nx-fit-h">
        <div>
          <p className="nx-k">{t('fitK')}</p>
          <p className="nx-fit-t">{t('fitLead', { n: d.order.length })}</p>
        </div>
        <button
          type="button"
          className="nx-b ol"
          aria-expanded={s.open}
          aria-controls="fit-p"
          onClick={() => {
            set({ fitOpen: !s.open });
            if (!s.open) track('fit_open');
          }}
        >
          {s.open ? t('fitClose') : t('fitOpen')}
        </button>
      </div>
      {s.open && (
        <div className="nx-fit-p" id="fit-p">
          <div className="nx-fit-q">
            <fieldset>
              <legend>
                <b>1</b> {t('fitQ1')}
              </legend>
              <div className="nx-cs">
                {FIT_WHO.map((k) => chip(s.who === k, t(WHO[k]), () => set({ fitWho: k }), k))}
              </div>
            </fieldset>
            <fieldset>
              <legend>
                <b>2</b> {t('fitQ2')}
              </legend>
              <div className="nx-cs">
                {pays.map((v) => chip(s.pay === v, t('fitPayUpTo', { v: n(v) }), () => set({ fitPay: v }), v))}
                {chip(s.pay === 0, t('fitPayAny'), () => set({ fitPay: 0 }), 'any')}
              </div>
              <p className="nx-fit-n">{t('fitPayNote', { down: p.downMin, term: Math.max(...p.months) })}</p>
            </fieldset>
            <fieldset>
              <legend>
                <b>3</b> {t('fitQ3')}
              </legend>
              <div className="nx-cs">
                {FIT_PRI.map((k) => chip(s.pri === k, t(PRI[k]), () => set({ fitPri: k }), k))}
              </div>
            </fieldset>
          </div>
          <div className="nx-fit-r" aria-live="polite">
            {!res && left > 0 && <p className="nx-fit-w">{t('fitWait', { left })}</p>}
            {res && (
              <>
                <p className="nx-fit-s">
                  {res.none ? t('fitNone') : t('fitFound', { n: res.items.length, all: d.order.length })}
                </p>
                <ol className="nx-fit-l">
                  {res.items.map((it) => {
                    const l = d.L[it.id];
                    return (
                      <li key={it.id}>
                        <a href="#layout" onClick={() => onPick(it.id)}>
                          <span className="nx-vh">{t('fitOpenApt')}: </span>
                          <img src={l.img} {...imgDims(l.img)} alt="" loading="lazy" decoding="async" />
                          <span className="nx-k">{l.title}</span>
                          <b>{t('area', { area: l.as })}</b>
                          <span>{t('fromPxSomoni', { px: n(it.price) })}</span>
                        </a>
                        <ul>
                          {it.why.map((r, i) => (
                            <li key={i}>{why(it.id, r)}</li>
                          ))}
                        </ul>
                      </li>
                    );
                  })}
                </ol>
                {res.beyond && (
                  <p className="nx-fit-n">
                    {t('fitBeyond', { title: d.L[res.beyond.id].title, mo: n(res.beyond.monthly) })}
                  </p>
                )}
                <div className="nx-acts">
                  <a className="nx-b" href="#contact" onClick={ask}>
                    {t('cmpAsk')}
                  </a>
                  <button type="button" className="nx-a" onClick={share}>
                    {t('fitShare')}
                  </button>
                  <button type="button" className="nx-a" onClick={() => set({ fitWho: '', fitPay: -1, fitPri: '' })}>
                    {t('fitReset')}
                  </button>
                </div>
                <p className="nx-fit-n" role="status">
                  {copied ? t('fitCopied') : t('fitNote')}
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
