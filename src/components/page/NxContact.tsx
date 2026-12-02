'use client';

import { useTranslations } from 'next-intl';
import { useShallow } from 'zustand/react/shallow';
import { useSiteData } from '@/components/SiteProvider';
import { useContactVals } from '@/lib/contactForm';
import { set, tf, useSite } from '@/lib/store';

const METHODS = ['call', 'whatsapp', 'telegram'] as const;

/**
 * The enquiry: a name, a number, how to reach — and what the visitor has picked on the way goes along by itself.
 * The same form logic as the first version (validation, honest states, delivery through /api/leads).
 */
export function NxContact({ wa }: { wa: string | null }) {
  const t = useTranslations('contact');
  const { cfg } = useSiteData();
  const v = useContactVals();
  const f = useSite(useShallow((x) => ({ fName: x.fName, fTel: x.fTel, fMethod: x.fMethod, fHp: x.fHp })));
  const label = (m: (typeof METHODS)[number]) =>
    m === 'call' ? t('call') : m === 'whatsapp' ? 'WhatsApp' : 'Telegram';
  const chan = [
    wa && { href: wa, label: 'WhatsApp', ext: true },
    cfg.telegram && { href: cfg.telegram.url, label: 'Telegram', ext: true },
    cfg.phone && { href: cfg.phone.href, label: cfg.phone.display, ext: false },
  ].filter((x): x is { href: string; label: string; ext: boolean } => !!x);
  return (
    <section className="nx-s nx-ct" id="contact">
      <div className="nx-w nx-ct-g">
        <div className="nx-r">
          <p className="nx-k">{t('contact')}</p>
          <h2 className="nx-h">
            {t('pickForYou')} <em>{t('forYourBudget')}</em>
          </h2>
          <p className="nx-l">{t('leaveYourNumberWe')}</p>
          {chan.length > 0 && (
            <div className="nx-chan">
              {chan.map((c) => (
                <a
                  key={c.href}
                  className="nx-a"
                  href={c.href}
                  {...(c.ext ? { target: '_blank', rel: 'noopener' } : {})}
                >
                  {c.label}
                </a>
              ))}
            </div>
          )}
        </div>
        {v.sent ? (
          <div className="nx-ok" role="status">
            <h3>{t('enquiryReceived')}</h3>
            <p className="nx-l">
              {t('thankYouSnameWe', { sName: v.sName })} {t('aManagerWillReply')}
            </p>
            <p className="nx-note">
              {v.sTel} · {v.sMethod} · {v.sPicks}
            </p>
            <button type="button" className="nx-a" onClick={v.resetForm}>
              {t('newEnquiry')}
            </button>
          </div>
        ) : (
          <form
            className="nx-form nx-r"
            aria-label={t('enquiryForm')}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void v.send();
            }}
          >
            {v.hasPicks && (
              <div className="nx-pk" aria-label={t('yourSelection')} role="group">
                {v.picks.map((pk, i) => (
                  <button key={i} type="button" onClick={pk.rm} aria-label={pk.aria}>
                    {pk.label} <span aria-hidden="true">×</span>
                  </button>
                ))}
              </div>
            )}
            <label className="nx-in">
              <span>{t('name')}</span>
              <input
                id="f-name"
                name="name"
                autoComplete="name"
                placeholder={t('howShouldWeAddress')}
                value={f.fName}
                onChange={(e) => set({ fName: e.target.value })}
                aria-invalid={v.nameInv}
                aria-describedby={v.nameErr ? 'f-name-e' : undefined}
              />
              {v.nameErr && <em id="f-name-e">{v.nameErr}</em>}
            </label>
            <label className="nx-in">
              <span>{t('phone')}</span>
              <input
                id="f-tel"
                name="tel"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+992"
                value={f.fTel}
                onChange={(e) => set({ fTel: e.target.value })}
                aria-invalid={v.telInv}
                aria-describedby={v.telErr ? 'f-tel-e' : undefined}
              />
              {v.telErr && <em id="f-tel-e">{v.telErr}</em>}
            </label>
            {/* bots fill every field: this one is not for people */}
            <input
              className="nx-vh"
              name="company"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={f.fHp}
              onChange={(e) => set({ fHp: e.target.value })}
            />
            <div className="nx-cs" role="group" aria-label={t('howToReachYou')}>
              {METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className="nx-c"
                  aria-pressed={tf(f.fMethod === m)}
                  onClick={() => set({ fMethod: f.fMethod === m ? '' : m })}
                >
                  {label(m)}
                </button>
              ))}
            </div>
            {v.leadsOff && (
              <p className="nx-msg" id="f-off">
                {t('formOff')}
              </p>
            )}
            {(v.sendErr === 'rate' || v.sendErr === 'failed') && (
              <p className="nx-msg" role="alert">
                {v.sendErr === 'rate' ? t('errRate') : t('errFailed')}
              </p>
            )}
            <button className="nx-b" type="submit" disabled={v.sending || v.leadsOff}>
              {v.sendLabel}
            </button>
            <p className="nx-note">
              {cfg.privacyUrl ? (
                <>
                  {t('requiredFieldsByPressing')}{' '}
                  <a href={cfg.privacyUrl} target="_blank" rel="noopener">
                    {t('privacyPolicy')}
                  </a>
                  .
                </>
              ) : (
                t('requiredOnly')
              )}
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
