'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { useShallow } from 'zustand/react/shallow';
import { useSiteData } from '@/components/SiteProvider';
import { preFill, withFav } from '@/lib/actions';
import { track } from '@/lib/analytics';
import { nf } from '@/lib/format';
import { imgDims } from '@/lib/imgDims';
import { m2Min, moOf, pxMin } from '@/lib/pricing';
import { set, tf, useSite } from '@/lib/store';
import { showInHouse } from '@/components/tour/Tour';
import { NxFit } from './NxFit';

/**
 * The layouts: a row of plans and the one in hand — its plan, its rooms, its price. One filter (the number of
 * rooms); everything else about a layout is one tap away, not on screen.
 */
export function NxApartments() {
  const t = useTranslations('apartments');
  const { d, pricing: p, locale } = useSiteData();
  const s = useSite(useShallow((x) => ({ apt: x.apt, fT: x.fT })));
  const n = (v: number) => nf(locale, v);
  const all = d.order.map((id) => d.L[id]).sort((a, b) => a.total - b.total);
  const list = all.filter((l) => s.fT === 'all' || String(l.r) === s.fT);
  const sel = list.find((l) => l.id === s.apt) ?? list[0] ?? all[0];
  const choose = (id: string) => {
    set({ apt: id, pcApt: id, pcFl: d.L[id].fk[0] });
    track('layout_select', { layout: id });
  };
  // a shared link to a layout (?apt=<id>) opens on it; with &ask=1 the layout also goes into the enquiry
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const id = q.get('apt');
    if (!id || !d.L[id]) return;
    set({ apt: id, fT: 'all', pcApt: id, pcFl: d.L[id].fk[0] });
    if (q.get('ask') !== '1') return;
    set({ fav: withFav(id), sent: false });
    preFill({ wants: ['prices'] });
  }, [d]);
  // the chosen plan stays in sight in the row
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    const box = row.current;
    if (!el || !box) return;
    const a = el.offsetLeft - box.offsetLeft;
    if (a < box.scrollLeft || a + el.offsetWidth > box.scrollLeft + box.clientWidth)
      box.scrollTo({ left: a - 24, behavior: 'smooth' });
  }, [sel.id]);
  const types: [string, string][] = [
    ['all', t('optAll')],
    ['1', t('optR1')],
    ['2', t('optR2')],
    ['4', t('optR4')],
  ];
  const px = pxMin(d, p, sel.id);
  // the layout in the house: on the first floor group it is on (a middle floor for the typical ones)
  const inHouse = () => {
    const plan = sel.fk[0];
    showInHouse(
      plan === 'typ' ? '5' : plan === 'f9' ? '9' : 'ph',
      d.P[plan].findIndex((z) => z.id === sel.id),
    );
    track('tour_step', { step: 'apartment', layout: sel.id, from: 'card' });
  };
  return (
    <section className="nx-s nx-w" id="apartments">
      <div className="nx-hd nx-r">
        <p className="nx-k">{t('apartments')}</p>
        <h2 className="nx-h">
          {t('layouts')} <em>{t('andAreas')}</em>
        </h2>
        <div className="nx-cs" role="group" aria-label={t('type')}>
          {types.map(([v, label]) => (
            <button key={v} type="button" className="nx-c" aria-pressed={tf(s.fT === v)} onClick={() => set({ fT: v })}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <NxFit
        onPick={(id) => {
          set({ fT: 'all' });
          choose(id);
        }}
      />
      <div className="nx-row nx-r" ref={row}>
        {list.map((l) => (
          <button
            key={l.id}
            type="button"
            className="nx-it"
            aria-pressed={tf(l.id === sel.id)}
            onClick={() => choose(l.id)}
          >
            <img src={l.img} {...imgDims(l.img)} alt="" loading="lazy" decoding="async" />
            <span>{l.title}</span>
            <b>{t('area', { area: l.as })}</b>
            <span>{t('fromPxSomoni', { px: n(pxMin(d, p, l.id)) })}</span>
          </button>
        ))}
      </div>
      <div className="nx-ap" id="layout" aria-label={t('selectedLayout')} role="region">
        <div className="nx-ap-p">
          <img
            key={sel.id}
            src={sel.img}
            {...imgDims(sel.img)}
            alt={t('planAlt', { title: sel.title, area: sel.as })}
            loading="lazy"
            decoding="async"
          />
        </div>
        <div className="nx-ap-i" aria-live="polite">
          <div>
            <p className="nx-k">
              {sel.title} · {sel.fl}
            </p>
            <h3>
              {sel.as}
              <small>{t('m')}</small>
            </h3>
          </div>
          <dl className="nx-dl">
            {sel.list.map((r, i) => (
              <div key={i}>
                <dt>{r.n}</dt>
                <dd>{r.a}</dd>
              </div>
            ))}
            <div>
              <dt>{t('cmpSide')}</dt>
              <dd>{sel.side}</dd>
            </div>
          </dl>
          <div className="nx-px">
            <b>
              {t('fromSpx', { sPx: n(px) })} {t('somoni')}
            </b>
            <span>{t('smoSm2', { sMo: n(moOf(p, px)), sM2: n(m2Min(d, p, sel.id)) })}</span>
          </div>
          <div className="nx-acts">
            <a
              className="nx-b"
              href="#contact"
              onClick={() => {
                set({ fav: withFav(sel.id), sent: false });
                preFill({ wants: ['prices'] });
              }}
            >
              {t('getPriceInstalments')}
            </a>
            <button type="button" className="nx-b ol" onClick={inHouse}>
              {t('seeInside')}
            </button>
            <a className="nx-a" href="#price">
              {t('calcFromCard')}
            </a>
          </div>
          <p className="nx-l" style={{ fontSize: 13.5 }}>
            <b>{t('freeFloorsPick')}</b> {t('theCatalogueShowsThe')}
          </p>
        </div>
      </div>
    </section>
  );
}
