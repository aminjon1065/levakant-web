// Generated from levakant-source/src/main.html <!--s:building--> — hand-maintained from here on.
'use client';

import { Fragment, useRef, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Method } from '@/components/Method';
import { Stage3DStatus } from '@/components/Stage3DStatus';
import { useDayVals } from '@/lib/day';
import { useExplorerVals } from '@/lib/explorer';
import { imgDims } from '@/lib/imgDims';
import { useDragRotate } from '@/lib/drag';
import { useStage } from '@/engine/useStage';
import { get, set } from '@/lib/store';

export function Building() {
  const t = useTranslations('building');
  const ta = useTranslations('apartments');
  const tl = useTranslations('lifestyle');
  const v = useExplorerVals();
  const dy = useDayVals();
  const b3View = useRef<HTMLCanvasElement>(null);
  useDragRotate('b3');
  const stage = useStage(b3View, 'explore');
  // The floor rail is also a slider: press and run the pointer along it (mouse and pen — on a phone the rail is a
  // strip that scrolls sideways, and a finger on the vertical rail scrolls the page).
  const scrub = useRef<'off' | 'down' | 'moved'>('off');
  const frDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' && e.button === 0) scrub.current = 'down';
  };
  const frMove = (e: PointerEvent<HTMLDivElement>) => {
    if (scrub.current === 'off') return;
    if (!(e.buttons & 1)) {
      scrub.current = 'off';
      return;
    }
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.fr button');
    if (b instanceof HTMLButtonElement && b.getAttribute('aria-pressed') !== 'true') {
      scrub.current = 'off'; // let this click through the guard below
      b.click();
      scrub.current = 'moved';
    }
  };
  /** after a run along the rail the browser still sends a click to where the button was released: drop it */
  const frClick = (e: MouseEvent<HTMLDivElement>) => {
    if (scrub.current === 'moved') e.stopPropagation();
    scrub.current = 'off';
  };
  return (
    <>
      {' '}
      <section className="sec dk p1 b3s" id="building" data-lazybg="">
        {' '}
        <div className="wrap">
          {' '}
          <div className="sh sh-x rv">
            {' '}
            <div>
              {' '}
              <div className="ey">
                <b>{'04'}</b>
                <i></i>
                {t('buildingIn3d')}
              </div>{' '}
              <h2 className="h2">
                {t('exploreTheBuilding')} <em>{t('in3d')}</em>
              </h2>{' '}
            </div>{' '}
            <p className="lead mt">{t('exploreLead')}</p>{' '}
          </div>{' '}
          <ol className="stp rv" aria-label={t('pathBuildingFloorApartment')}>
            {' '}
            {v.steps.map((st, i) => (
              <Fragment key={i}>
                {' '}
                <li className={st.cls}>
                  <a href={st.href} onClick={st.pick}>
                    <b>{st.no}</b>
                    <span>
                      {st.t}
                      <small>{st.v}</small>
                    </span>
                  </a>
                </li>{' '}
              </Fragment>
            ))}{' '}
          </ol>{' '}
          <div className="b3w rv" onKeyDown={v.exKey}>
            {' '}
            <div
              className="fr"
              role="group"
              aria-label={t('chooseAFloor')}
              onPointerDown={frDown}
              onPointerMove={frMove}
              onClickCapture={frClick}
            >
              {' '}
              <span className="fr-l">{t('chooseAFloor')}</span>{' '}
              {v.floors.map((f, i) => (
                <Fragment key={i}>
                  {' '}
                  <button className={f.rcls} onClick={f.pick} aria-pressed={f.on}>
                    <b>{f.n}</b>
                    <small>{f.kind}</small>
                    <span className="vh">{' — ' + f.aria}</span>
                  </button>{' '}
                </Fragment>
              ))}{' '}
              <button className={v.baseCls} onClick={v.pickBase} aria-pressed={v.baseOn}>
                <b>{'−1'}</b>
                <small>{t('retail')}</small>
                <span className="vh">{' — ' + t('lowerLevelShow')}</span>
              </button>{' '}
            </div>{' '}
            <div className="b3c">
              {' '}
              <div
                className={v.b3Cls}
                id="b3"
                tabIndex={0}
                role="group"
                aria-label={t('b3Kbd')}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget || get().glB3) return;
                  const x = get();
                  const k = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
                  if (!k) return;
                  e.preventDefault();
                  set({ view: '', ry: x.ry + k[0], rx: Math.max(-86, Math.min(-2, x.rx + k[1])) });
                }}
              >
                {' '}
                <canvas className="b3-gl" ref={b3View} role="img" aria-label={t('n3dBuildingModelFrom')}></canvas>{' '}
                <div className="b3-sc">
                  {' '}
                  <div className={v.b3cls} id="b3-m" style={{ transform: v.b3tf }}>
                    {' '}
                    <div className="b3-g">
                      {' '}
                      <i className="g-site"></i> <span className="g-st">{t('ismoiliSomoniSt')}</span>{' '}
                      <span className="g-yd">{t('courtyard')}</span>{' '}
                      <span className="g-d1">
                        <i>{t('n464MArchicad')}</i>
                      </span>{' '}
                      <span className="g-d2">
                        <i>{t('n268M')}</i>
                      </span>{' '}
                    </div>{' '}
                    {v.LV.map((l, i) => (
                      <Level key={i} l={l} withZones={i >= 2} v={v} />
                    ))}
                  </div>{' '}
                </div>{' '}
                <p className="b3-n">
                  <svg width="26" height="12" viewBox="0 0 26 12" fill="none" aria-hidden="true">
                    <path d="M1 6h24M5 2L1 6l4 4M21 2l4 4-4 4" stroke="currentColor" strokeWidth="1.2"></path>
                  </svg>
                  <span className="b3-nm">{t('dragToRotate')}</span>
                  <span className="b3-nt">{t('touchHint')}</span>
                </p>{' '}
                <Stage3DStatus which="b3St" />
                {/* a day in the apartment: the hour, and how much of the floor the sun covers at it */}
                {dy.on && (
                  <p className={'dy-r' + (dy.lit ? ' lit' : '')}>
                    <b>{dy.clock}</b>
                    <span>{dy.dateLabel}</span>
                    {dy.nowText && <em>{dy.nowText}</em>}
                  </p>
                )}
                {/* the same zoom as a pinch or Ctrl + wheel, for a mouse and for those who do not know the gesture */}
                {v.live && (
                  <div className="b3-z" role="group" aria-label={ta('n3dModelTools')}>
                    <button type="button" onClick={() => stage.current?.zoomBy(1.25)} aria-label={ta('zoomOut')}>
                      {'−'}
                    </button>
                    <button type="button" onClick={() => stage.current?.zoomBy(0.8)} aria-label={ta('zoomIn')}>
                      {'+'}
                    </button>
                  </div>
                )}
              </div>{' '}
              <div className={'b3-ct' + (dy.on ? ' dy' : '')}>
                {' '}
                <div className="b3-cg">
                  {' '}
                  <span className="b3-cl">{t('building')}</span>{' '}
                  <button className={v.exCls} onClick={v.toggleEx} aria-pressed={v.exOn}>
                    <svg width="20" height="18" viewBox="0 0 20 18" fill="none" aria-hidden="true">
                      <path
                        d="M10 1l9 4-9 4-9-4 9-4zM1 9l9 4 9-4M1 13l9 4 9-4"
                        stroke="currentColor"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                      ></path>
                    </svg>
                    {v.exLabel}
                  </button>{' '}
                </div>{' '}
                {dy.on && (
                  <>
                    <div className="b3-cg dy-d">
                      <span className="b3-cl">{t('dayDate')}</span>
                      <div className="b3-v" role="group" aria-label={t('dayDate')}>
                        {dy.dates.map((o, i) => (
                          <button key={i} className={o.cls} onClick={o.pick} aria-pressed={o.on}>
                            {o.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="b3-cg dy-t">
                      <span className="b3-cl">{dy.timeLabel}</span>
                      <div className="dy-sl">
                        <button
                          type="button"
                          className="dy-p"
                          onClick={dy.toggle}
                          aria-pressed={dy.playOn}
                          aria-label={dy.playLabel}
                          title={dy.playLabel}
                        >
                          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                            {dy.playOn === 'true' ? (
                              <path d="M2 1h3.5v12H2zM8.5 1H12v12H8.5z" fill="currentColor"></path>
                            ) : (
                              <path d="M3 1l9.5 6L3 13z" fill="currentColor"></path>
                            )}
                          </svg>
                        </button>
                        <input
                          type="range"
                          min={dy.min}
                          max={dy.max}
                          step="5"
                          value={dy.value}
                          onChange={dy.slide}
                          aria-label={t('dayTimeAria')}
                          aria-valuetext={dy.valueText}
                          style={{ '--dy-track': dy.track } as CSSProperties}
                        />
                        <b>{dy.clock}</b>
                      </div>
                    </div>
                    <div className="dy-b">
                      <div className="dy-m">
                        <span className="b3-cl">{t('dayMoments')}</span>
                        <div className="chips" role="group" aria-label={t('dayMoments')}>
                          {dy.moments.map((o) => (
                            <button
                              key={o.k}
                              className={o.cls + (o.sun ? ' lit' : '')}
                              onClick={o.pick}
                              aria-pressed={o.on}
                            >
                              {o.label} <small>{o.time}</small>
                            </button>
                          ))}
                        </div>
                      </div>
                      {dy.sides.length > 0 && (
                        <div className="dy-s">
                          <span className="b3-cl">{t('daySide')}</span>
                          <div className="chips" role="group" aria-label={t('daySide')}>
                            {dy.sides.map((o, i) => (
                              <button key={i} className={o.cls} onClick={o.pick} aria-pressed={o.on}>
                                {o.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
                <div className="b3-cg b3-ct3">
                  {' '}
                  <span className="b3-cl">{t('timeOfDay')}</span>{' '}
                  <div className="b3-v b3-tod" role="group" aria-label={t('timeOfDay')}>
                    {' '}
                    {v.tods.map((vx, i) => (
                      <Fragment key={i}>
                        <button className={vx.cls} onClick={vx.pick} aria-pressed={vx.on}>
                          {vx.label}
                        </button>
                      </Fragment>
                    ))}{' '}
                  </div>{' '}
                </div>{' '}
                <div className="b3-cg b3-cv">
                  {' '}
                  <span className="b3-cl">{t('view')}</span>{' '}
                  <div className="b3-v" role="group" aria-label={t('view')}>
                    {' '}
                    {v.views.map((vx, i) => (
                      <Fragment key={i}>
                        {' '}
                        <button className={vx.cls} onClick={vx.pick} aria-pressed={vx.on}>
                          {vx.label}
                        </button>{' '}
                      </Fragment>
                    ))}{' '}
                  </div>{' '}
                </div>{' '}
              </div>{' '}
            </div>{' '}
            <div className="b3-i" aria-live="polite">
              {' '}
              <div className="ey">{v.fKicker}</div> <div className="n">{v.fTitle}</div> <p className="mt">{v.fSub}</p>{' '}
              <p className="b3-h">{v.b3Hint}</p>{' '}
              {v.isRes && (
                <>
                  {' '}
                  <span className="lb">{t('layoutsOnThisFloor')}</span>{' '}
                  <div className="chips">
                    {' '}
                    {v.b3Types.map((tx, i) => (
                      <Fragment key={i}>
                        {' '}
                        <button className={tx.cls} onClick={tx.pick} aria-pressed={tx.on}>
                          {tx.label} <small>{tx.cnt}</small>
                        </button>{' '}
                      </Fragment>
                    ))}{' '}
                  </div>{' '}
                </>
              )}{' '}
              {v.isCom && (
                <>
                  {' '}
                  <div className="led b3-l">
                    {' '}
                    <div>
                      <span>{t('area')}</span>
                      <span>{v.comArea}</span>
                    </div>{' '}
                    <div>
                      <span>{t('layout')}</span>
                      <span>{t('openSpaceColumnGrid')}</span>
                    </div>{' '}
                  </div>{' '}
                </>
              )}{' '}
              {v.exHas && (
                <>
                  {' '}
                  <p className="b3-x">
                    <b>{v.exTitle}</b>
                    {v.exMeta}
                  </p>{' '}
                </>
              )}{' '}
              {dy.on && dy.known && (
                <div className="dy-i">
                  <span className="lb">{dy.sumK}</span>
                  {dy.sumDur ? (
                    <p className="dy-n">
                      <b>{dy.sumDur}</b>
                      <span>{dy.sumSpans}</span>
                    </p>
                  ) : (
                    <p className="dy-0">{dy.sumNone}</p>
                  )}
                  {dy.sumPeak && <p className="dy-k">{dy.sumPeak}</p>}
                  <Method className="dy-x" title={tl('sunHow')}>
                    {dy.method}
                  </Method>
                </div>
              )}{' '}
              <div className="b3-a">
                {' '}
                {v.exHas && (
                  <>
                    {' '}
                    <a className="btn b-gold" href="#apartments" onClick={v.exOpen}>
                      {t('apartmentLayout')}{' '}
                      <svg width="18" height="10" viewBox="0 0 18 10" fill="none" aria-hidden="true">
                        <path d="M0 5h16M12 1l4 4-4 4" stroke="currentColor" strokeWidth="1.3"></path>
                      </svg>
                    </a>{' '}
                  </>
                )}{' '}
                {v.exHas3 && (
                  <>
                    {' '}
                    <a className="lk" href="#apartments" onClick={v.exOpen3}>
                      {t('open3dApartment')}{' '}
                      <svg width="18" height="10" viewBox="0 0 18 10" fill="none" aria-hidden="true">
                        <path d="M0 5h16M12 1l4 4-4 4" stroke="currentColor" strokeWidth="1.3"></path>
                      </svg>
                    </a>{' '}
                  </>
                )}{' '}
                {v.canEnter && (
                  <>
                    {' '}
                    <button className={v.enterCls} onClick={v.toggleEnter} aria-pressed={v.enterOn}>
                      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                        <path
                          d="M2 16V6l7-4 7 4v10M7 16v-5h4v5"
                          stroke="currentColor"
                          strokeWidth="1.2"
                          strokeLinejoin="round"
                        ></path>
                      </svg>
                      {v.enterLabel}
                    </button>{' '}
                  </>
                )}{' '}
                <a className="lk" href="#floorplan">
                  {t('floorPlan')}{' '}
                  <svg width="18" height="10" viewBox="0 0 18 10" fill="none" aria-hidden="true">
                    <path d="M0 5h16M12 1l4 4-4 4" stroke="currentColor" strokeWidth="1.3"></path>
                  </svg>
                </a>{' '}
              </div>{' '}
              <Method className="b3-d" title={t('aboutModel')}>
                {v.b3Note}
              </Method>{' '}
            </div>{' '}
          </div>{' '}
        </div>{' '}
      </section>{' '}
    </>
  );
}

type ExplorerVals = ReturnType<typeof useExplorerVals>;

/** One floor block of the CSS building model; residential levels carry apartment zones. */
function Level({ l, withZones, v }: { l: ExplorerVals['LV'][number]; withZones: boolean; v: ExplorerVals }) {
  return (
    <>
      <div className={l.cls} style={{ transform: l.tf }} onClick={l.pick}>
        {' '}
        <i className="xf">
          <em>{l.t}</em>
        </i>
        <i className="xr"></i>
        <i className="xl"></i>
        <i className="xk"></i>{' '}
        <div className="xt">
          {l.sel && (
            <>
              <img
                className="sw"
                src={v.planImg}
                {...imgDims(v.planImg)}
                alt={v.planAlt}
                loading="lazy"
                decoding="async"
              />
              {withZones && (
                <>
                  {' '}
                  {v.zones.map((z, i) => (
                    <Fragment key={i}>
                      {' '}
                      <button
                        className={z.cls}
                        style={{
                          left: z.x,
                          top: z.y,
                          width: z.w,
                          height: z.h,
                          clipPath: `polygon(${z.poly})`,
                        }}
                        onClick={z.pick}
                        tabIndex={-1}
                        aria-hidden="true"
                      ></button>{' '}
                    </Fragment>
                  ))}
                </>
              )}
            </>
          )}
        </div>{' '}
        <button className="lb3" style={{ transform: l.ltf }} tabIndex={-1}>
          <b>{l.n}</b>
          <span>
            <em>{l.ps}</em>
            <i>{l.pl}</i>
          </span>
          <span className="vh">{' — ' + l.aria}</span>
        </button>{' '}
      </div>{' '}
    </>
  );
}
