import { useLocale, useTranslations } from 'next-intl';
import { ActionLink } from '@/components/ActionLink';
import { Pic } from '@/components/Pic';
import type { PublicConfig } from '@/lib/config';
import { waHref } from '@/lib/links';
import type { GalleryItem } from '@/lib/types';

/** The house in four figures, under one sentence that says what it is. */
export function NxFacts({ pxFrom }: { pxFrom: string }) {
  const t = useTranslations('about');
  const ta = useTranslations('apartments');
  return (
    <section className="nx-s nx-w" id="about">
      <p className="nx-intro nx-r">{t('levakantResidenceIsA')}</p>
      <dl className="nx-facts nx-r">
        <div>
          <dt className="nx-k">{t('storeys')}</dt>
          <dd>
            9 + 1<small>{t('n9FloorsAndAn')}</small>
          </dd>
        </div>
        <div>
          <dt className="nx-k">{ta('layouts')}</dt>
          <dd>
            18<small>{t('n12And4')}</small>
          </dd>
        </div>
        <div>
          <dt className="nx-k">{t('price')}</dt>
          <dd>
            {pxFrom}
            <small>
              {t('fromPxfromSomoni', { pxFrom })} · {t('noMarkUp30')}
            </small>
          </dd>
        </div>
        <div>
          <dt className="nx-k">{t('completion')}</dt>
          <dd>
            2028<small>{t('q42028')}</small>
          </dd>
        </div>
      </dl>
    </section>
  );
}

/** The place: the project's aerial render edge to edge, then three plain facts. */
export function NxPlace() {
  const t = useTranslations('location');
  const th = useTranslations('hero');
  return (
    <section className="nx-s nx-w" id="place">
      <div className="nx-hd nx-r">
        <p className="nx-k">{t('location')}</p>
        <h2 className="nx-h">
          {t('inTheHeart')} <em>{t('ofLevakant')}</em>
        </h2>
        <p className="nx-l">{t('theBuildingStandsOn')}</p>
      </div>
      <figure className="nx-pc nx-r">
        <Pic src="/assets/aerial.webp" alt="" sizes="100vw" />
        <figcaption>{th('architecturalRenderingConceptDes')}</figcaption>
      </figure>
      <div className="nx-cols nx-r">
        <div>
          <p className="nx-k">{t('address')}</p>
          <p>{t('ismoiliSomoniStLevakant')}</p>
        </div>
        <div>
          <p className="nx-k">{t('nearby')}</p>
          <p>{t('leninStVictoryPark')}</p>
        </div>
        <div>
          <p className="nx-k">{t('drive')}</p>
          <p>{t('about15MinutesBy')}</p>
        </div>
      </div>
    </section>
  );
}

/** The house in pictures: the project's renders in a strip that is pulled sideways — nothing opens, nothing pops. */
export function NxGallery({ items }: { items: GalleryItem[] }) {
  const t = useTranslations('gallery');
  return (
    <section className="nx-s" id="gallery">
      <div className="nx-w nx-hd nx-r">
        <p className="nx-k">{t('gallery')}</p>
        <h2 className="nx-h">
          {t('theBuilding')} <em>{t('inDetail')}</em>
        </h2>
      </div>
      <div className="nx-film" tabIndex={0} role="region" aria-label={t('gallery')}>
        {items.map((g) => (
          <figure key={g.img}>
            <Pic src={g.img} alt={g.t} sizes="(max-width: 900px) 90vw, 62vw" />
            <figcaption>
              <b>{g.t}</b>
              <span>{g.s}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/**
 * Who builds, on what papers and by when. A document is a link only when the owner has published the file;
 * until then it is a plain line that says where it stands — nothing here is a placeholder.
 */
export function NxTrust({ cfg }: { cfg: PublicConfig }) {
  const t = useTranslations('trust');
  const locale = useLocale() as 'ru' | 'tg' | 'en';
  const legal = cfg.developerLegal[locale];
  const due = t('pendingBy', { when: t('q42026') });
  const docs: [string, string, string | null, string][] = [
    [t('conceptDesign'), t('arkhitekturaIDizainLlc'), cfg.docs.sketch, t('onRequest')],
    [t('buildingPermit'), t('confirmsTheConstructionIs'), cfg.docs.permit, due],
    [t('stateDesignReview'), t('theDesignIsChecked'), cfg.docs.expertise, due],
    [t('landTitle'), t('theDeveloperSRight'), cfg.docs.land, t('pending')],
    [t('sampleSaleContract'), t('contractCertifiedByA'), cfg.docs.contract, t('pending')],
  ];
  const steps: [string, string][] = [
    [t('conceptDesign'), ''],
    [t('permitExpertReview'), t('q42026')],
    [t('excavationFoundations'), ''],
    [t('frameRoof'), ''],
    [t('faAdeServices'), ''],
    [t('completion'), t('q42028')],
  ];
  const waVideo = waHref(cfg, t('waVideo'));
  return (
    <section className="nx-s nx-w" id="trust">
      <div className="nx-hd nx-r">
        <p className="nx-k">{t('developer')}</p>
        <h2 className="nx-h">
          {t('builtBy')} <em>{t('akaiMuMin')}</em>
        </h2>
        <p className="nx-l">{t('anApartmentIsA')}</p>
      </div>
      <div className="nx-tr nx-r">
        <div>
          <p className="nx-k">{t('documents')}</p>
          <ul className="nx-docs">
            {docs.map(([name, what, url, status]) => (
              <li key={name}>
                <span>
                  <b>{name}</b>
                  <small>{what}</small>
                </span>
                {url ? (
                  <a className="nx-a" href={url} target="_blank" rel="noopener noreferrer">
                    PDF
                  </a>
                ) : (
                  <em>{status}</em>
                )}
              </li>
            ))}
          </ul>
          {legal && (
            <p className="nx-note2">
              {t('legalEntity')}: {legal}
            </p>
          )}
          <p className="nx-note2">{t('adviceForAnyBuyer')}</p>
        </div>
        <div>
          <p className="nx-k">{t('constructionProgress')}</p>
          <ol className="nx-steps">
            {steps.map(([name, when], i) => (
              <li key={i}>
                <b>{name}</b>
                {when && <span>{when}</span>}
              </li>
            ))}
          </ol>
          {cfg.constructionChannelUrl && (
            <a className="nx-a" href={cfg.constructionChannelUrl} target="_blank" rel="noopener noreferrer">
              {t('photoReports')}
            </a>
          )}
          <div className="nx-abroad">
            <h3>{t('buyingFromAbroad')}</h3>
            <p>{t('youCanChooseAnd')}</p>
            {waVideo ? (
              <a className="nx-b ol" href={waVideo} target="_blank" rel="noopener noreferrer">
                {t('bookAVideoCall')}
              </a>
            ) : (
              <ActionLink action="askVideo" className="nx-b ol" href="#contact">
                {t('bookAVideoCall')}
              </ActionLink>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The two retail levels: one picture, the figures a tenant asks first, one action. */
export function NxCommerce() {
  const t = useTranslations('commerce');
  return (
    <section className="nx-s nx-w" id="commerce">
      <div className="nx-hd nx-r">
        <p className="nx-k">{t('commercial')}</p>
        <h2 className="nx-h">
          {t('twoLevelsForBusiness')} <em>{t('andServices')}</em>
        </h2>
        <p className="nx-l">{t('theGroundFloorAnd')}</p>
      </div>
      <figure className="nx-pc nx-com nx-r">
        <Pic src="/assets/commerce.webp" alt={t('groundFloorShopfrontGlazing')} sizes="100vw" />
      </figure>
      <div className="nx-cols nx-r">
        <div>
          <p className="nx-k">{t('totalArea')}</p>
          <p>
            {t('n164701M')} · {t('twoLevelsCombined')}
          </p>
        </div>
        <div>
          <p className="nx-k">{t('columnGrid')}</p>
          <p>{t('n60MAlong')}</p>
        </div>
        <div>
          <p className="nx-k">{t('leaseSale')}</p>
          <p>{t('saleFrom7500')}</p>
          <ActionLink action="askCom" className="nx-a" href="#contact">
            {t('askAboutLeaseSale')}
          </ActionLink>
        </div>
      </div>
    </section>
  );
}
