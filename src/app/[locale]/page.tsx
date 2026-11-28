import type { CSSProperties } from 'react';
import { AnchorGlide } from '@/components/AnchorGlide';
import { NearMarker } from '@/components/NearMarker';
import { QuietChrome } from '@/components/QuietChrome';
import { SiteProvider } from '@/components/SiteProvider';
import { About } from '@/components/sections/About';
import { Apartments } from '@/components/sections/Apartments';
import { Architecture } from '@/components/sections/Architecture';
import { Building } from '@/components/sections/Building';
import { Commerce } from '@/components/sections/Commerce';
import { Contact } from '@/components/sections/Contact';
import { Floorplan } from '@/components/sections/Floorplan';
import { Footer } from '@/components/sections/Footer';
import { Gallery } from '@/components/sections/Gallery';
import { Hero } from '@/components/sections/Hero';
import { Lifestyle } from '@/components/sections/Lifestyle';
import { Lightbox } from '@/components/sections/Lightbox';
import { Location } from '@/components/sections/Location';
import { MobileCta } from '@/components/sections/MobileCta';
import { Nav } from '@/components/sections/Nav';
import { PlanZoom } from '@/components/sections/PlanZoom';
import { Price } from '@/components/sections/Price';
import { Trust } from '@/components/sections/Trust';
import { getLocale, getTranslations } from 'next-intl/server';
import { getSiteData } from '@/lib/data';
import { siteUrl } from '@/lib/site';
import { waHref } from '@/lib/links';
import { nf } from '@/lib/format';
import { allMin } from '@/lib/pricing';

/**
 * The one-page site. Anchors are the mockup's; the order is the buyer's path (2026-11 audit):
 * the house and its architecture first, then the building in 3D → floor → apartment → price, then trust,
 * surroundings and contact.
 */
export default async function Page() {
  const locale = await getLocale();
  const { d, pricing, cfg, demo } = getSiteData(locale);
  const t = await getTranslations('contact');
  const tj = await getTranslations('jsonld');
  const tm = await getTranslations('meta');
  // Structured data with confirmed facts only (no demo prices, no unconfirmed coordinates).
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
  return (
    <SiteProvider d={d} pricing={pricing} cfg={cfg} demo={demo} locale={locale}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="lr" id="lr-root" lang={locale} style={{ '--gold': '#C9A46A' } as CSSProperties}>
        <Nav />
        <Hero pxFrom={pxFrom} demo={demo} />
        <div className="rest">
          <About pxFrom={pxFrom} demo={demo} />
          <Architecture />
          <Gallery />
          <Building />
          <Floorplan />
          <Apartments />
          <Price />
          <Trust demo={demo} cfg={cfg} />
          <Lifestyle />
          <Location demo={demo} cfg={cfg} />
          <Commerce />
          <Contact />
          <Footer demo={demo} cfg={cfg} />
          <MobileCta wa={waHref(cfg, t('waHello'))} />
        </div>
        <Lightbox />
        <PlanZoom />
        <NearMarker />
        <QuietChrome />
        <AnchorGlide />
      </div>
    </SiteProvider>
  );
}
