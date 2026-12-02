import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Pic } from '@/components/Pic';
import { ShareRedirect } from '@/components/ShareRedirect';
import { routing } from '@/i18n/routing';
import { getSiteData } from '@/lib/data';
import { nf } from '@/lib/format';
import { moOf, pxMin } from '@/lib/pricing';
import { OG_LOCALE } from '@/lib/site';

/**
 * Share page of a layout: /<locale>/a/<layout id>.
 * A link sent to the family in a messenger gets its own preview — the plan, the area, the price and the monthly
 * payment in the recipient's language. Messengers read the tags of this small page; a person who opens the link
 * is taken straight to the layout in the catalogue (/<locale>?apt=<id>#apartments).
 */
type Params = { params: Promise<{ locale: string; id: string }> };

const IDS = getSiteData('ru').d.order;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => IDS.map((id) => ({ locale, id })));
}

async function load({ params }: Params) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const { d, pricing } = getSiteData(locale);
  const L = d.L[id];
  if (!L) notFound();
  const px = pxMin(d, pricing, id);
  const t = await getTranslations({ locale, namespace: 'apartments' });
  const tm = await getTranslations({ locale, namespace: 'meta' });
  return {
    locale,
    id,
    L,
    title: t('shareText', { title: L.title, area: L.as }),
    description: tm('aptDescription', {
      floors: L.fl,
      side: L.side,
      px: nf(locale, px),
      mo: nf(locale, moOf(pricing, px)),
    }),
    alt: t('planAlt', { title: L.title, area: L.as }),
    to: `/${locale}?apt=${id}#apartments`,
  };
}

export async function generateMetadata(props: Params): Promise<Metadata> {
  const { locale, id, title, description, alt } = await load(props);
  const image = { url: `/og/${locale}/apt-${id}.jpg`, width: 1200, height: 630, alt };
  return {
    title,
    description,
    // one page for search engines: the share pages only carry the preview
    alternates: { canonical: `/${locale}` },
    robots: { index: false, follow: true },
    openGraph: {
      type: 'website',
      siteName: 'LEVAKANT RESIDENCE',
      title,
      description,
      url: `/${locale}/a/${id}`,
      locale: OG_LOCALE[locale],
      images: [image],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}

export default async function SharePage(props: Params) {
  const { locale, L, title, description, alt, to } = await load(props);
  const t = await getTranslations({ locale, namespace: 'floorplan' });
  return (
    <main className="nx" lang={locale}>
      <ShareRedirect to={to} />
      <div className="nx-w nx-share">
        <a className="nx-logo" href={`/${locale}`}>
          LEVAKANT RESIDENCE
        </a>
        <div className="nx-share-b">
          <div>
            <h1 className="nx-h">{title}</h1>
            <p className="nx-l">{description}</p>
            <a className="nx-b" href={to}>
              {t('viewLayout')}
            </a>
          </div>
          <div className="nx-share-p">
            <Pic src={L.img} alt={alt} sizes="(max-width: 760px) 92vw, 50vw" />
          </div>
        </div>
      </div>
    </main>
  );
}
