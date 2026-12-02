'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

const LANGS = [
  ['ru', 'RU'],
  ['tg', 'TJ'],
  ['en', 'EN'],
] as const;

/**
 * The top bar: over the first screen it is only words on the picture; below it, a strip of the page's night.
 * It leaves on the way down and is back at the first move up — the screen belongs to what is being looked at.
 * Inside the house (a floor, an apartment, a room) its links lead out of it, to the page.
 */
export function NxNav() {
  const t = useTranslations('nav');
  const tm = useTranslations('mcta');
  const locale = useLocale();
  const [on, setOn] = useState(false);
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    // where the page last turned round: the bar leaves 60 px into a move down, returns 10 px into a move up
    let pivot = last;
    let dir = 0;
    const onScroll = () => {
      const y = window.scrollY;
      const d = Math.sign(y - last);
      if (d && d !== dir) {
        pivot = last;
        dir = d;
      }
      setOn(y > window.innerHeight * 0.72);
      if (d > 0 && y - pivot > 60 && y > window.innerHeight) setAway(true);
      else if (d < 0 && pivot - y > 10) setAway(false);
      last = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <header className={'nx-nav' + (on ? ' on' : '') + (away ? ' away' : '')}>
      <a className="nx-logo" href="#top" aria-label={'LEVAKANT RESIDENCE — ' + t('toTop')}>
        LEVAKANT
      </a>
      <nav aria-label={t('mainNavigation')}>
        <a href="#apartments">{t('apartments')}</a>
        <a href="#price">{t('prices')}</a>
        <a href="#place">{t('location')}</a>
      </nav>
      <div className="nx-nav-r">
        <div className="nx-lang" role="group" aria-label={t('siteLanguage')}>
          {LANGS.map(([l, label]) => (
            // (a full page load on purpose: nothing on the page is worth carrying between languages)
            <a key={l} href={`/${l}`} hrefLang={l} aria-current={l === locale ? 'true' : undefined}>
              {label}
            </a>
          ))}
        </div>
        <a className="nx-cta" href="#contact">
          {tm('enquiry')}
        </a>
      </div>
    </header>
  );
}

export function NxFooter() {
  const t = useTranslations('footer');
  return (
    <footer className="nx-ft">
      <p>{t('legal')}</p>
      <p>
        {t('ismoiliSomoniStLevakant')} {t('republicOfTajikistan')}
      </p>
    </footer>
  );
}
