'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { useLocale, useTranslations } from 'next-intl';
import { preFill, withFav } from '@/lib/actions';
import { track } from '@/lib/analytics';
import { nf } from '@/lib/format';
import { moOf } from '@/lib/pricing';
import { set } from '@/lib/store';
import { HOUSE, TOURS, priceOn, tourFloors, zoneCentre, zonePoints, type TourApt, type TourFloor } from '@/lib/tour';
import type { Pricing, SiteData } from '@/lib/types';

type Step = 'house' | 'floor' | 'apt' | 'room';
/** where the scene that is leaving zooms to, percent of its picture */
type Zoom = [number, number] | null;
type DocVT = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<unknown> } };

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const noHover = () => window.matchMedia('(hover: none)').matches;

/* The place in the house is the address: ?f=<floor>&z=<apartment on its plan>&r=<room>. A link opens it directly;
   whatever else the address carries (a layout to open, a campaign tag) stays. */
const watchers = new Set<() => void>();
const watch = (fn: () => void) => {
  watchers.add(fn);
  window.addEventListener('popstate', fn);
  return () => {
    watchers.delete(fn);
    window.removeEventListener('popstate', fn);
  };
};
const address = () => window.location.search;
function moveTo(place: { f?: string; z?: number; r?: number }, hash = '') {
  const q = new URLSearchParams(window.location.search);
  for (const k of ['f', 'z', 'r']) q.delete(k);
  if (place.f) q.set('f', place.f);
  if (place.f && place.z !== undefined && place.z >= 0) q.set('z', String(place.z));
  if (q.has('z') && place.r !== undefined && place.r >= 0) q.set('r', String(place.r));
  const s = q.toString();
  window.history.replaceState(null, '', window.location.pathname + (s ? '?' + s : '') + hash);
  watchers.forEach((fn) => fn());
}
const still = () => () => {};
/** no films: the visitor asked for less motion, or for less data */
const lean = () => calm() || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/**
 * From anywhere on the page: show a floor (or an apartment on it) in the house. The page dissolves to the first
 * screen, already at that place.
 */
export function showInHouse(f: string, z?: number) {
  const go = () => {
    flushSync(() => moveTo({ f, z }));
    window.scrollTo(0, 0);
  };
  const doc = document as DocVT;
  if (calm() || !doc.startViewTransition) return go();
  const root = document.documentElement;
  root.classList.add('glide');
  const done = () => root.classList.remove('glide');
  try {
    doc.startViewTransition(go).finished.then(done, done);
  } catch {
    done();
    go();
  }
}

/** A picture in two widths: AVIF in both, WebP in the smaller one for the browsers without AVIF. */
function Shot({
  base,
  full,
  sizes,
  alt,
  eager,
  className,
}: {
  base: string;
  full: number;
  sizes: string;
  alt: string;
  eager?: boolean;
  className?: string;
}) {
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={`${base}-1600.avif 1600w, ${base}-${full}.avif ${full}w`} sizes={sizes} />
      <img
        src={`${base}-1600.webp`}
        alt={alt}
        decoding="async"
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : undefined}
        draggable={false}
      />
    </picture>
  );
}

function Back({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="tr-back" onClick={onClick}>
      <svg width="18" height="10" viewBox="0 0 18 10" fill="none" aria-hidden="true">
        <path d="M17 5H1m0 0 4-4M1 5l4 4" stroke="currentColor" strokeWidth="1.2" />
      </svg>
      {label}
    </button>
  );
}

/** The floors as a column of numbers: the way to a floor without a pointer, and from one floor to another. */
function Rail({
  floors,
  current,
  label,
  onPick,
  onPoint,
}: {
  floors: TourFloor[];
  current: string;
  label: string;
  onPick: (f: TourFloor) => void;
  onPoint?: (k: string) => void;
}) {
  return (
    <div className="tr-rail" role="group" aria-label={label}>
      {floors.map((f) => (
        <button
          key={f.k}
          type="button"
          aria-label={f.t}
          aria-pressed={current === f.k ? 'true' : 'false'}
          onClick={() => onPick(f)}
          onFocus={onPoint && (() => onPoint(f.k))}
          onPointerEnter={onPoint && (() => onPoint(f.k))}
        >
          {f.n}
        </button>
      ))}
    </div>
  );
}

/** How the picture of a model is set in its place: the model itself (not the night around it) fills the view. */
function fitStyle(tour: TourApt, zoom: Zoom): CSSProperties {
  const [x0, y0, x1, y1] = tour.fit;
  return {
    '--bw': Math.min(1, (x1 - x0 + 6) / 100),
    '--bh': Math.min(1, (y1 - y0 + 8) / 100),
    '--cx': (x0 + x1) / 2 + '%',
    '--cy': (y0 + y1) / 2 + '%',
    ...(zoom ? { '--zx': zoom[0] + '%', '--zy': zoom[1] + '%' } : null),
  } as CSSProperties;
}

/**
 * The first screen of the site and the way into the house, as one unbroken move: the house at dusk is the menu — a
 * floor lights up under the pointer and opens; on the floor an apartment is chosen on the plan; the apartment shows
 * its furnished model, and a room of it opens full screen. The visitor only chooses: the camera moves by itself.
 * Floors, apartments, areas and prices are the project's own data; the models and the rooms are visualisations made
 * from the layouts' plans.
 *
 * On the house the page scrolls on as usual. Deeper in, the stage is the whole screen and the page waits behind it:
 * a link to a section of the page (the menu, "get a quote") leaves the house and goes there.
 */
export function Tour({ d, pricing, pxFrom }: { d: SiteData; pricing: Pricing; pxFrom: string }) {
  const t = useTranslations('tour');
  const ta = useTranslations('apartments');
  const tp = useTranslations('price');
  const th = useTranslations('hero');
  const locale = useLocale();
  const n = (v: number) => nf(locale, v);

  const floors = useMemo(() => tourFloors(d, pricing), [d, pricing]);
  // where the visitor is — read from the address (the server renders the house)
  const search = useSyncExternalStore(watch, address, () => '');
  const noFilms = useSyncExternalStore(still, lean, () => true);
  const place = useMemo(() => {
    const q = new URLSearchParams(search);
    const floor = floors.find((f) => f.k === q.get('f')) ?? null;
    const zones = floor ? d.P[floor.plan] : [];
    const zi = q.has('z') ? Number(q.get('z')) : -1;
    const zone = Number.isInteger(zi) ? zones[zi] : undefined;
    const L = zone ? d.L[zone.id] : null;
    const tour = L ? TOURS[L.id] : undefined;
    const ri = q.has('r') ? Number(q.get('r')) : -1;
    const room = tour && Number.isInteger(ri) && tour.rooms[ri] ? ri : -1;
    const step: Step = !floor ? 'house' : !L ? 'floor' : room < 0 ? 'apt' : 'room';
    return { step, floor, zones, zi: L ? zi : -1, L, tour, room };
  }, [search, floors, d]);
  const { step, floor, zones, zi, L, tour, room } = place;
  const deep = step !== 'house';

  /** the floor under the pointer (or in focus) on the house, and where its card stands on the screen */
  const [hot, setHot] = useState('');
  const [card, setCard] = useState<{ x: number; y: number } | null>(null);
  /** the apartment under the pointer on the plan */
  const [hz, setHz] = useState(-1);
  const [zoom, setZoom] = useState<Zoom>(null);
  const [veil, setVeil] = useState(false);
  /** the film on screen: the camera's way from the model into a room */
  const [playing, setPlaying] = useState('');
  /** nothing has moved yet: the first screen is painted as it is, without the arrival of a scene */
  const [fresh, setFresh] = useState(true);
  const busy = useRef(false);
  const stage = useRef<HTMLElement>(null);
  const films = useRef<Record<string, HTMLVideoElement | null>>({});
  const bands = useRef<Record<string, SVGRectElement | null>>({});

  /**
   * One move of the camera. With a film that is already buffered, the film is the move: its first frame is the
   * scene that leaves, its last one the scene that arrives. Otherwise the scene in view zooms toward `to`
   * (or simply dims) and the next one comes in.
   */
  const travel = useCallback(async (next: () => void, o: { to?: Zoom; film?: string } = {}) => {
    if (busy.current) return;
    busy.current = true;
    setFresh(false);
    try {
      if (calm()) {
        next();
        return;
      }
      const v = o.film ? films.current[o.film] : null;
      if (o.film && v && v.readyState >= 3) {
        const root = document.documentElement;
        v.currentTime = 0;
        setPlaying(o.film);
        root.classList.add('tr-play');
        await wait(380);
        const ended = new Promise<void>((res) => {
          v.addEventListener('ended', () => res(), { once: true });
          setTimeout(res, 8000);
        });
        await v.play().catch(() => {});
        await ended;
        next();
        await wait(120);
        setPlaying('');
        root.classList.remove('tr-play');
        return;
      }
      if (o.to) {
        setZoom(o.to);
        await wait(620);
      } else {
        setVeil(true);
        await wait(300);
      }
      next();
      setZoom(null);
      setVeil(false);
    } finally {
      busy.current = false;
    }
  }, []);

  // deeper than the house the stage is the screen: the page behind it stands still, at its top
  useEffect(() => {
    if (!deep) return;
    const root = document.documentElement;
    window.scrollTo(0, 0);
    root.classList.add('tr-deep');
    return () => root.classList.remove('tr-deep');
  }, [deep]);
  // … and a link to a place on the page leaves the house. (On the window, so that it comes last: the link's own
  // handler has run by then — the scene it stands in is taken away here. The address is written whole, with the
  // place the link leads to: the router keeps what it is given, and would drop a fragment that arrives after.)
  useEffect(() => {
    if (!deep) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      if (!a) return;
      setHot('');
      setCard(null);
      moveTo({}, a.getAttribute('href') ?? '');
    };
    window.addEventListener('click', onClick);
    return () => window.removeEventListener('click', onClick);
  }, [deep]);

  /* ---- the house ---- */
  const point = (k: string) => {
    const r = bands.current[k]?.getBoundingClientRect();
    const s = stage.current?.getBoundingClientRect();
    setHot(k);
    if (r && s) setCard({ x: r.right - s.left, y: r.top + r.height / 2 - s.top });
  };
  const openFloor = (f: TourFloor) => {
    const b = f.box;
    setHz(-1);
    track('tour_step', { step: 'floor', floor: f.k });
    void travel(() => moveTo({ f: f.k }), {
      to: [((b.x0 + b.x1) / 2 / HOUSE.w) * 100, ((b.y0 + b.y1) / 2 / HOUSE.h) * 100],
    });
  };
  const tapFloor = (f: TourFloor) => {
    // no pointer to hover with: the first tap shows the floor's card, the second opens the floor
    if (noHover() && hot !== f.k) point(f.k);
    else openFloor(f);
  };

  /* ---- the floor ---- */
  const openApt = (i: number) => {
    const z = zones[i];
    if (!floor || !z) return;
    track('tour_step', { step: 'apartment', floor: floor.k, layout: z.id });
    void travel(() => moveTo({ f: floor.k, z: i }), { to: zoneCentre(z) });
  };
  /** the apartment that was named before the finger came down (a tap also focuses the shape, which names it) */
  const named = useRef(-1);
  const tapZone = (i: number) => {
    // no pointer to hover with: the first tap names the apartment, the second opens it
    if (noHover() && named.current !== i) setHz(i);
    else openApt(i);
  };
  const jumpFloor = (f: TourFloor) => {
    setHz(-1);
    void travel(() => moveTo({ f: f.k }));
  };

  /* ---- the apartment and its rooms ---- */
  const openRoom = (i: number) => {
    const r = tour?.rooms[i];
    if (!floor || !L || !r) return;
    track('tour_step', { step: 'room', layout: L.id, room: r.row });
    void travel(() => moveTo({ f: floor.k, z: zi, r: i }), { to: r.at, film: r.film });
  };
  const back = useCallback(() => {
    if (step === 'room') void travel(() => moveTo({ f: floor?.k, z: zi }));
    else if (step === 'apt') void travel(() => moveTo({ f: floor?.k }));
    else if (step === 'floor')
      void travel(() => {
        setHot('');
        setCard(null);
        moveTo({});
      });
  }, [step, floor, zi, travel]);
  /** "get a quote": the apartment goes into the enquiry and into the calculator, at the price of this floor */
  const ask = () => {
    if (!floor || !L) return;
    set({ apt: L.id, pcApt: L.id, pcFl: floor.plan, fav: withFav(L.id), sent: false });
    preFill({ wants: ['prices'] });
  };

  // Esc is one step back
  useEffect(() => {
    if (!deep) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && back();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deep, back]);

  const zoomStyle = (z: Zoom): CSSProperties | undefined =>
    z ? ({ '--zx': z[0] + '%', '--zy': z[1] + '%' } as CSSProperties) : undefined;
  const hotFloor = floors.find((f) => f.k === hot);
  const shownL = zones[hz] ? d.L[zones[hz].id] : null;
  const mask = (src: string): CSSProperties => ({ maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` });

  return (
    <section
      ref={stage}
      id="top"
      className={'tr' + (fresh ? ' fresh' : '') + (zoom ? ' out' : '') + (veil ? ' veil' : '')}
      data-step={step}
    >
      {step === 'house' && (
        <div className={'tr-scene tr-house' + (hotFloor && card ? ' picked' : '')}>
          <div className="tr-cover" style={zoomStyle(zoom)}>
            <Shot base="/tour/house" full={HOUSE.w} sizes="max(100vw, 178svh)" alt="LEVAKANT RESIDENCE" eager />
            <svg
              viewBox={`0 0 ${HOUSE.w} ${HOUSE.h}`}
              aria-hidden="true"
              onPointerLeave={() => {
                if (noHover()) return;
                setHot('');
                setCard(null);
              }}
            >
              {floors.map((f) => (
                <rect
                  key={f.k}
                  ref={(el) => {
                    bands.current[f.k] = el;
                  }}
                  className={hot === f.k ? 'on' : ''}
                  x={f.box.x0}
                  y={f.box.y0}
                  width={f.box.x1 - f.box.x0}
                  height={f.box.y1 - f.box.y0}
                  onPointerEnter={(e) => e.pointerType !== 'touch' && point(f.k)}
                  onClick={() => tapFloor(f)}
                />
              ))}
            </svg>
          </div>
          {hotFloor && card && (
            <div
              className="tr-fc"
              key={hotFloor.k}
              style={{ '--cx': card.x + 'px', '--cy': card.y + 'px' } as CSSProperties}
            >
              <div className="tr-fc-n">
                <span>{hotFloor.k === 'ph' ? '' : t('floorK')}</span>
                <b>{hotFloor.n}</b>
              </div>
              <div className="tr-fc-t">
                <b>{hotFloor.k === 'ph' ? hotFloor.t : t('floorApts', { n: hotFloor.count })}</b>
                <span>
                  {hotFloor.k === 'ph' ? t('floorApts', { n: hotFloor.count }) + ' · ' : ''}
                  {t('areas', { lo: hotFloor.lo, hi: hotFloor.hi })}
                </span>
                <em>{ta('fromPxSomoni', { px: n(hotFloor.from) })}</em>
                <button type="button" className="tr-fc-go" onClick={() => openFloor(hotFloor)}>
                  {t('floorOpen')}
                </button>
              </div>
            </div>
          )}
          <div className="tr-lead">
            <p className="tr-hint">
              <i aria-hidden="true"></i>
              <span className="tr-hint-h">{t('hintHover')}</span>
              <span className="tr-hint-t">{t('hintTap')}</span>
            </p>
            <h1>
              {th('line1')} {th('line2')} <em>{th('line3')}</em>
            </h1>
            <p className="tr-facts">
              {th('apartments35134M')} · <b>{th('fromPxfromSomoni', { pxFrom })}</b> · {th('n0InstalmentsUpTo')}
            </p>
          </div>
          <Rail floors={floors} current={hot} label={t('floors')} onPick={openFloor} onPoint={point} />
          <p className="tr-legal">{th('architecturalRenderingConceptDes')}</p>
        </div>
      )}

      {step === 'floor' && floor && (
        <div className="tr-scene tr-floor">
          <div className="tr-hd">
            <Back label={t('toHouse')} onClick={back} />
            <h1>{floor.t}</h1>
            <p>
              {t('floorApts', { n: floor.count })} · {t('areas', { lo: floor.lo, hi: floor.hi })}
            </p>
          </div>
          <div className="tr-plan" style={zoomStyle(zoom)} key={floor.k}>
            <div className="tr-ink" style={mask(d.gl.planImgs[floor.plan])}></div>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" onPointerLeave={() => !noHover() && setHz(-1)}>
              {zones.map((z, i) => {
                const l = d.L[z.id];
                return (
                  <polygon
                    key={i}
                    className={hz === i ? 'on' : ''}
                    points={zonePoints(z)}
                    tabIndex={0}
                    role="button"
                    aria-label={`${l.title}, ${l.as} ${ta('m')}`}
                    onPointerEnter={(e) => e.pointerType !== 'touch' && setHz(i)}
                    onPointerDown={() => {
                      named.current = hz;
                    }}
                    onFocus={() => setHz(i)}
                    onClick={() => tapZone(i)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault();
                      openApt(i);
                    }}
                  />
                );
              })}
            </svg>
            {zones.map((z, i) => (
              <span
                key={i}
                className={'tr-mk' + (hz === i ? ' on' : '')}
                style={{ left: zoneCentre(z)[0] + '%', top: zoneCentre(z)[1] + '%' }}
                aria-hidden="true"
              >
                {d.L[z.id].as}
              </span>
            ))}
          </div>
          <div className="tr-zc" aria-live="polite">
            {shownL ? (
              <>
                <b>
                  {shownL.title} · {shownL.as} {ta('m')}
                </b>
                <span>{t('aptPrice', { px: n(priceOn(shownL, pricing, floor.plan)) })}</span>
                <button type="button" className="tr-fc-go" onClick={() => openApt(hz)}>
                  {ta('fitOpenApt')}
                </button>
              </>
            ) : (
              <span>{t('pickApt')}</span>
            )}
          </div>
          <Rail floors={floors} current={floor.k} label={t('floors')} onPick={jumpFloor} />
        </div>
      )}

      {step === 'apt' && floor && L && (
        <div className="tr-scene tr-apt">
          <div className="tr-view">
            {tour ? (
              <div className="tr-model" style={fitStyle(tour, zoom)}>
                <Shot
                  base={tour.model}
                  full={tour.width}
                  sizes="(max-width: 900px) 160vw, 100vw"
                  alt={ta('planAlt', { title: L.title, area: L.as })}
                  eager
                />
                {tour.rooms.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    className="tr-dot"
                    style={{ left: r.at[0] + '%', top: r.at[1] + '%' }}
                    aria-label={t('openRoom', { room: L.list[r.row].n })}
                    onClick={() => openRoom(i)}
                  >
                    <i aria-hidden="true"></i>
                    <span>
                      {L.list[r.row].n}
                      <small> · {L.list[r.row].a}</small>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div
                className="tr-draw"
                style={mask(L.img)}
                role="img"
                aria-label={ta('planAlt', { title: L.title, area: L.as })}
              ></div>
            )}
          </div>
          <aside className="tr-pn">
            <p className="tr-k">{floor.t}</p>
            <h1>{L.title}</h1>
            <dl>
              <div>
                <dt>{t('area')}</dt>
                <dd>
                  {L.as} {ta('m')}
                </dd>
              </div>
              <div>
                <dt>{t('floorsRow')}</dt>
                <dd>{L.fl}</dd>
              </div>
              <div>
                <dt>{t('side')}</dt>
                <dd>{L.side}</dd>
              </div>
            </dl>
            <p className="tr-px">
              <small>{t('priceOn')}</small>
              <b>{t('aptPrice', { px: n(priceOn(L, pricing, floor.plan)) })}</b>
              <span>{tp('inInstalmentsFromMo', { mo: n(moOf(pricing, priceOn(L, pricing, floor.plan))) })}</span>
            </p>
            <ul className="tr-rooms" aria-label={t('rooms')}>
              {L.list.map((r, i) => {
                const ri = tour ? tour.rooms.findIndex((x) => x.row === i) : -1;
                return (
                  <li key={i}>
                    {ri >= 0 ? (
                      <button type="button" onClick={() => openRoom(ri)}>
                        <i aria-hidden="true"></i>
                        <span>{r.n}</span>
                        <em>{r.a}</em>
                      </button>
                    ) : (
                      <p>
                        <span>{r.n}</span>
                        <em>{r.a}</em>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
            {!tour && <p className="tr-note">{t('planOnly')}</p>}
            <div className="tr-acts">
              <Back label={t('toFloor')} onClick={back} />
              <a className="tr-btn" href="#contact" onClick={ask}>
                {t('ask')}
              </a>
            </div>
            {tour && <p className="tr-note">{t('note')}</p>}
          </aside>
        </div>
      )}

      {step === 'room' && floor && L && tour && (
        <div className="tr-scene tr-room">
          {tour.rooms.map((r, i) => (
            <Shot
              key={i}
              className={i === room ? 'on' : ''}
              base={r.img}
              full={tour.width}
              sizes="max(100vw, 177svh)"
              alt={i === room ? L.list[r.row].n : ''}
              eager={i === room}
            />
          ))}
          <div className="tr-bar">
            <Back label={t('toApt')} onClick={back} />
            <div className="tr-bar-t" aria-live="polite">
              <p className="tr-k">{t('roomOf', { floor: floor.t, title: L.title, area: L.as })}</p>
              <h1>
                {L.list[tour.rooms[room].row].n} <small>{L.list[tour.rooms[room].row].a}</small>
              </h1>
              <p className="tr-note">{t('note')}</p>
            </div>
            <div className="tr-tabs" role="group" aria-label={t('rooms')}>
              {tour.rooms.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={i === room ? 'true' : 'false'}
                  onClick={() => i !== room && void travel(() => moveTo({ f: floor.k, z: zi, r: i }))}
                >
                  {L.list[r.row].n}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* the camera's ways from the model into its rooms: fetched while the visitor looks at the model */}
      {!noFilms &&
        tour &&
        (step === 'apt' || step === 'room') &&
        tour.rooms.map((r) =>
          r.film ? (
            <video
              key={r.film}
              ref={(el) => {
                films.current[r.film!] = el;
              }}
              className={'tr-film' + (playing === r.film ? ' on' : '')}
              src={r.film}
              muted
              playsInline
              preload="auto"
              aria-hidden="true"
              tabIndex={-1}
            ></video>
          ) : null,
        )}
      <div className="tr-shade" aria-hidden="true"></div>
    </section>
  );
}
