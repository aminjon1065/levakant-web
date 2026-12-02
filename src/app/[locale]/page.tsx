import { preload } from 'react-dom';
import { getLocale, getTranslations } from 'next-intl/server';
import { AnchorGlide } from '@/components/AnchorGlide';
import { SiteProvider } from '@/components/SiteProvider';
import { NxApartments } from '@/components/page/NxApartments';
import { NxFooter, NxNav } from '@/components/page/NxChrome';
import { NxContact } from '@/components/page/NxContact';
import { NxCommerce, NxFacts, NxGallery, NxPlace, NxTrust } from '@/components/page/NxPlain';
import { NxPrice } from '@/components/page/NxPrice';
import { Tour } from '@/components/tour/Tour';
import { getSiteData } from '@/lib/data';
import { nf } from '@/lib/format';
import { waHref } from '@/lib/links';
import { allMin } from '@/lib/pricing';
import { siteUrl } from '@/lib/site';
import '@/styles/tour.css';

/**
 * The one-page site. The first screen is the house at dusk, and the house is the menu: a floor, an apartment on it,
 * its furnished model, its rooms — one unbroken way (src/components/tour). Below it the page goes on: four figures,
 * the layouts, the price, the house in pictures, who builds it, the place, the retail levels, the enquiry.
 * Page logic lives in src/lib; the sections are in src/components/page and styled by src/styles/site.css.
 */
export default async function Page() {
  const locale = await getLocale();
  const { d, pricing, cfg } = getSiteData(locale);
  const t = await getTranslations('contact');
  const tj = await getTranslations('jsonld');
  const tm = await getTranslations('meta');
  // Structured data with confirmed facts only (no unconfirmed coordinates).
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ApartmentComplex',
    name: 'LEVAKANT RESIDENCE',
    description: tm('description'),
    url: `${siteUrl()}/${locale}`,
    image: `${siteUrl()}/og.jpg`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: tj('street'),
      addressLocality: tj('city'),
      addressRegion: tj('region'),
      addressCountry: 'TJ',
    },
  };
  const pxFrom = nf(locale, allMin(d, pricing));
  // the first screen's picture is the LCP element: the same candidates as its <picture>
  preload('/tour/house-1600.avif', {
    as: 'image',
    imageSrcSet: '/tour/house-1600.avif 1600w, /tour/house-2752.avif 2752w',
    imageSizes: 'max(100vw, 178svh)',
    type: 'image/avif',
    fetchPriority: 'high',
  });
  return (
    <SiteProvider d={d} pricing={pricing} cfg={cfg} locale={locale}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="nx" id="lr-root" lang={locale}>
        <NxNav />
        <main>
          <Tour d={d} pricing={pricing} pxFrom={pxFrom} />
          <NxFacts pxFrom={pxFrom} />
          <NxApartments />
          <NxPrice />
          <NxGallery items={d.gal} />
          <NxTrust cfg={cfg} />
          <NxPlace />
          <NxCommerce />
          <NxContact wa={waHref(cfg, t('waHello'))} />
        </main>
        <NxFooter />
        <AnchorGlide />
      </div>
    </SiteProvider>
  );
}
