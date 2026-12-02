'use client';

import { useTranslations } from 'next-intl';
import { useShallow } from 'zustand/react/shallow';
import { Roll } from '@/components/Roll';
import { useSiteData } from '@/components/SiteProvider';
import { preFill, withFav } from '@/lib/actions';
import { track } from '@/lib/analytics';
import { nf } from '@/lib/format';
import { calc } from '@/lib/pricing';
import { set, tf, useSite } from '@/lib/store';

const FLN = { typ: 'flTyp', f9: 'flF9', ph: 'flPh' } as const;

/** The price: three choices on the left, one answer on the right — what the family pays a month. */
export function NxPrice() {
  const t = useTranslations('price');
  const { d, pricing: p, locale } = useSiteData();
  const s = useSite(useShallow((x) => ({ pcApt: x.pcApt, pcFl: x.pcFl, pcDown: x.pcDown, pcTerm: x.pcTerm })));
  const n = (v: number) => nf(locale, v);
  const L = d.L[s.pcApt] ?? d.L[d.order[0]];
  const fl = L.fk.includes(s.pcFl) ? s.pcFl : L.fk[0];
  const c = calc(p, L.total, fl, s.pcDown, s.pcTerm);
  const all = d.order.map((id) => d.L[id]).sort((a, b) => a.total - b.total);
  return (
    <section className="nx-s nx-w" id="price">
      <div className="nx-hd nx-r">
        <p className="nx-k">{t('pricesPayment')}</p>
        <h2 className="nx-h">
          {t('prices')} <em>{t('andInstalments')}</em>
        </h2>
        <p className="nx-l">{t('noMarkUpAnd')}</p>
      </div>
      <div className="nx-calc nx-r">
        <div>
          <label className="nx-fd">
            <span>{t('apartmentType')}</span>
            <select
              className="nx-sel"
              value={L.id}
              onChange={(e) => set({ pcApt: e.target.value, pcFl: d.L[e.target.value].fk[0] })}
            >
              {all.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title} · {t('areaOne', { a: l.as })}
                </option>
              ))}
            </select>
          </label>
          <div className="nx-fd" role="group" aria-label={t('floor')}>
            <span>{t('floor')}</span>
            <div className="nx-cs">
              {L.fk.map((k) => (
                <button
                  key={k}
                  type="button"
                  className="nx-c"
                  aria-pressed={tf(k === fl)}
                  onClick={() => set({ pcFl: k })}
                >
                  {t(FLN[k])} <small>{t('perM2', { v: n(p.pxm[k]) })}</small>
                </button>
              ))}
            </div>
          </div>
          <label className="nx-fd">
            <span>
              {t('downPayment2')} <b>{s.pcDown}%</b>
            </span>
            <input
              className="nx-rg"
              type="range"
              min={p.downMin}
              max={100}
              step={p.downStep}
              value={s.pcDown}
              onChange={(e) => set({ pcDown: +e.target.value })}
              aria-label={t('downPaymentPercent')}
              aria-valuetext={s.pcDown + '%'}
            />
          </label>
          <div className="nx-fd" role="group" aria-label={t('instalmentTerm')}>
            <span>{t('instalmentTerm')}</span>
            <div className="nx-cs">
              {p.months.map((m) => (
                <button
                  key={m}
                  type="button"
                  className="nx-c"
                  aria-pressed={tf(!c.full && s.pcTerm === m)}
                  disabled={c.full}
                  onClick={() => set({ pcTerm: m })}
                >
                  {t('months', { m })}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="nx-res" aria-live="polite">
          <p className="nx-k">{c.full ? t('resFull', { d: p.discountFull }) : t('resMonthly')}</p>
          <p className="nx-res-n">
            <Roll value={Math.round(c.monthly)} text={n(c.monthly)} locale={locale} />
            <small>{c.full ? t('somoni') : t('somoniMonth')}</small>
          </p>
          <dl className="nx-dl">
            <div>
              <dt>{t('price')}</dt>
              <dd>{t('pcpriceSomoni', { pcPrice: n(c.price) })}</dd>
            </div>
            <div>
              <dt>{t('downPayment2')}</dt>
              <dd>{t('pcdownsumSomoni', { pcDownSum: n(c.downSum) })}</dd>
            </div>
            <div>
              <dt>{c.full ? t('discount') : t('rest')}</dt>
              <dd>{c.full ? t('restFull', { v: n(c.discount) }) : t('restTerm', { v: n(c.rest), m: s.pcTerm })}</dd>
            </div>
          </dl>
          <a
            className="nx-b"
            href="#contact"
            onClick={() => {
              set({
                fav: withFav(L.id),
                sent: false,
                calc: { layout: L.id, floors: fl, down: s.pcDown, term: c.full ? 0 : s.pcTerm },
              });
              preFill({ wants: ['prices'] });
              track('calc_quote', { layout: L.id, via: 'form' });
            }}
          >
            {t('getQuote')}
          </a>
        </div>
      </div>
    </section>
  );
}
