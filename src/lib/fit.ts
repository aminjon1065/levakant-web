// "Подбор под семью": three answers turn the 18 layouts into two or three, each with its reasons.
// Pure functions over the project data — no availability is promised here: it is a pick among layouts, and the
// page says so next to the result.
import { sunMinutes, sunSpans, type AptSunData } from './aptSun';
import { moOf, pxMin } from './pricing';
import { layoutFaces } from './sunFaces';
import type { FloorKey, Layout, Pricing, SiteData, SunDateKey } from './types';

/** Who will live there. */
export type FitWho = 'solo' | 'kid' | 'big';
/** What matters most. */
export type FitPri = 'sun' | 'quiet' | 'kitchen' | 'price';
export interface FitAnswers {
  who: FitWho;
  /** the most the family pays a month, somoni; 0 — no limit */
  pay: number;
  pri: FitPri;
}
export const FIT_WHO: FitWho[] = ['solo', 'kid', 'big'];
export const FIT_PRI: FitPri[] = ['sun', 'quiet', 'kitchen', 'price'];

/** A payment this much over the named one is still shown, and said to be over. */
const STRETCH = 0.08;
/** How many layouts a pick shows. */
const SHOWN = 3;
const DATES: SunDateKey[] = ['summer', 'equinox', 'winter'];
const PLANS: FloorKey[] = ['typ', 'f9', 'ph'];

// Rooms are named in the language of the page; the list has no other key.
const KITCHEN = /кухня|ошхона|kitchen/i;
const BEDROOM = /спальня|хоб|bedroom/i;
const LIVING = /гостиная|меҳмонхона|living/i;
const num = (a: string) => parseFloat(a.replace(/\s/g, '').replace(',', '.')) || 0;
/** Areas of the rooms of a kind, largest first, m². */
const rooms = (l: Layout, re: RegExp) =>
  l.list
    .filter((r) => re.test(r.n))
    .map((r) => num(r.a))
    .sort((a, b) => b - a);
export const kitchenArea = (l: Layout) => rooms(l, KITCHEN)[0] ?? 0;
export const bedroomArea = (l: Layout) => rooms(l, BEDROOM)[0] ?? 0;
export const livingRooms = (l: Layout) => rooms(l, LIVING).length;
export const bedrooms = (l: Layout) => rooms(l, BEDROOM).length;

/** "From" payment of a layout a month: its lowest price, the minimum down payment, the longest term. */
export const monthlyFrom = (d: SiteData, p: Pricing, id: string) => moOf(p, pxMin(d, p, id));

/**
 * The payments offered as answers: the lower quarter of the layouts by their monthly payment, the bulk of them and
 * the dearest of the ordinary ones, each rounded up to a thousand. They follow the price list, so they never
 * offer a sum that nothing fits.
 */
export function payOptions(d: SiteData, p: Pricing): number[] {
  const all = d.order.map((id) => monthlyFrom(d, p, id)).sort((a, b) => a - b);
  const at = (q: number) => Math.ceil(all[Math.min(all.length - 1, Math.round(q * (all.length - 1)))] / 1000) * 1000;
  return [...new Set([at(0.25), at(0.7), at(0.94)])];
}

/**
 * Sun on the floor of the rooms, minutes a day on each of the three dates, for the sunniest place the layout has
 * on a floor (a mirrored copy at the other end of the building sees a different sun).
 */
export function layoutSun(sun: AptSunData, id: string): Record<SunDateKey, number> | null {
  let best: Record<SunDateKey, number> | null = null;
  let most = -1;
  for (const plan of PLANS)
    for (const row of sun.plans[plan] ?? []) {
      if (row.id !== id) continue;
      const m = Object.fromEntries(DATES.map((k) => [k, sunMinutes(sunSpans(row[k], sun.step))])) as Record<
        SunDateKey,
        number
      >;
      const sum = m.summer + m.equinox + m.winter;
      if (sum > most) {
        most = sum;
        best = m;
      }
    }
  return best;
}
/** The same as one number: minutes a day, the three dates averaged. */
export const sunAverage = (m: Record<SunDateKey, number> | null) =>
  m ? Math.round((m.summer + m.equinox + m.winter) / 3 / 10) * 10 : 0;

export type FitReason =
  | { k: 'solo1' | 'solo2' | 'kid4' | 'big4' }
  | { k: 'kid2'; bed: number }
  | { k: 'kid1' | 'big2'; area: number }
  | { k: 'pay'; mo: number; down: number }
  | { k: 'payOver'; mo: number; over: number }
  | { k: 'sun'; minutes: number }
  | { k: 'sunNone' }
  /** which way the windows look — said in the layout's own words (`Layout.side`) */
  | { k: 'side' }
  | { k: 'kitchen'; a: number }
  | { k: 'price' };

export interface FitItem {
  id: string;
  score: number;
  price: number;
  monthly: number;
  /** above the named payment, somoni (0 — within it) */
  over: number;
  why: FitReason[];
}
export interface FitResult {
  items: FitItem[];
  /** how many layouts suit the household and the payment (the pick shows the best of them) */
  total: number;
  /** nothing fits the named payment: `items` then holds the nearest layout, and says by how much it is over */
  none: boolean;
  /**
   * The size that suits the household best is out of the named payment: where it starts
   * (a family with a child asking under the price of any two-room layout sees one-room ones — and this line).
   */
  beyond: { id: string; monthly: number } | null;
}

/** How well the size of a layout suits the household, 0…1 (0 — not offered). */
function suits(who: FitWho, l: Layout): number {
  if (who === 'solo') return l.r === 1 ? (l.total < 45 ? 0.9 : 1) : l.r === 2 ? (l.total < 70 ? 0.55 : 0.4) : 0;
  if (who === 'kid') return l.r === 2 ? 1 : l.r === 4 ? 0.6 : l.total >= 50 ? 0.5 : 0;
  return l.r === 4 ? 1 : l.r === 2 ? (l.total >= 73 ? 0.8 : 0.6) : 0;
}
function whyWho(who: FitWho, l: Layout): FitReason {
  if (who === 'solo') return { k: l.r === 1 ? 'solo1' : 'solo2' };
  if (who === 'kid')
    return l.r === 2 ? { k: 'kid2', bed: bedroomArea(l) } : l.r === 4 ? { k: 'kid4' } : { k: 'kid1', area: l.total };
  return l.r === 4 ? { k: 'big4' } : { k: 'big2', area: l.total };
}

/** The pick: up to three layouts, best first. `sun` is needed only when the sun is what matters. */
export function fit(d: SiteData, p: Pricing, a: FitAnswers, sun: AptSunData | null): FitResult {
  const limit = a.pay > 0 ? a.pay : Infinity;
  const pool = d.order
    .map((id) => {
      const l = d.L[id];
      const faces = layoutFaces(d, id);
      const street = faces.includes('street');
      return {
        l,
        suit: suits(a.who, l),
        price: pxMin(d, p, id),
        monthly: monthlyFrom(d, p, id),
        sunM: sun ? layoutSun(sun, id) : null,
        // the courtyard is the quiet side; an end wall looks along the side streets
        quiet: street ? 0 : faces.includes('yard') ? (faces.length === 1 ? 1 : 0.8) : 0.5,
        kitchen: kitchenArea(l),
      };
    })
    .filter((x) => x.suit > 0);
  let cands = pool.filter((x) => x.monthly <= limit * (1 + STRETCH));
  const none = cands.length === 0;
  const total = cands.length;
  // nothing fits: the nearest one, so the visitor sees how far the named payment is from the price list
  if (none) cands = pool.sort((x, y) => x.monthly - y.monthly).slice(0, 1);
  const span = (f: (x: (typeof cands)[number]) => number) => {
    const v = cands.map(f);
    const lo = Math.min(...v);
    const hi = Math.max(...v);
    return (x: (typeof cands)[number]) => (hi > lo ? (f(x) - lo) / (hi - lo) : 1);
  };
  const liking =
    a.pri === 'sun'
      ? span((x) => sunAverage(x.sunM))
      : a.pri === 'quiet'
        ? (x: (typeof cands)[number]) => x.quiet
        : a.pri === 'kitchen'
          ? span((x) => x.kitchen)
          : span((x) => -x.monthly);
  const scored = cands
    .map((x) => ({ x, score: 0.55 * x.suit + 0.45 * liking(x) }))
    .sort((p1, p2) => p2.score - p1.score || p1.x.monthly - p2.x.monthly);
  // three choices, not three copies: a layout next to an already chosen one (same rooms, ±3 m²) steps back
  const chosen: typeof scored = [];
  const rest = scored.slice();
  while (chosen.length < SHOWN && rest.length) {
    const alike = (c: (typeof scored)[number]) =>
      chosen.filter((s) => s.x.l.r === c.x.l.r && Math.abs(s.x.l.total - c.x.l.total) < 3).length;
    rest.sort((p1, p2) => p2.score - 0.2 * alike(p2) - (p1.score - 0.2 * alike(p1)) || p1.x.monthly - p2.x.monthly);
    chosen.push(rest.shift()!);
  }
  const cheapest = Math.min(...chosen.map((c) => c.x.monthly));
  const items = chosen.map(({ x, score }): FitItem => {
    const over = Math.max(0, Math.round(x.monthly - limit));
    const why: FitReason[] = [whyWho(a.who, x.l)];
    why.push(
      over > 0
        ? { k: 'payOver', mo: Math.round(x.monthly), over }
        : { k: 'pay', mo: Math.round(x.monthly), down: p.downMin },
    );
    if (a.pri === 'sun' && sun) {
      const m = sunAverage(x.sunM);
      why.push(m > 0 ? { k: 'sun', minutes: m } : { k: 'sunNone' });
    } else if (a.pri === 'quiet') why.push({ k: 'side' });
    else if (a.pri === 'kitchen') why.push({ k: 'kitchen', a: x.kitchen });
    else if (a.pri === 'price' && x.monthly === cheapest && chosen.length > 1) why.push({ k: 'price' });
    return { id: x.l.id, score, price: x.price, monthly: x.monthly, over, why };
  });
  const ideal = pool.filter((x) => x.suit === 1).sort((x, y) => x.monthly - y.monthly)[0];
  const beyond =
    ideal && !chosen.some((c) => c.x.suit === 1) ? { id: ideal.l.id, monthly: Math.round(ideal.monthly) } : null;
  return { items, total, none, beyond };
}

/** The answers as one word for a link (`?fit=kid.12000.sun`), and back; anything else than a full, valid set — null. */
export const fitToQuery = (a: FitAnswers) => `${a.who}.${a.pay}.${a.pri}`;
export function fitFromQuery(raw: string | null | undefined): FitAnswers | null {
  const [who, pay, pri] = (raw || '').split('.');
  const n = Number(pay);
  if (!FIT_WHO.includes(who as FitWho) || !FIT_PRI.includes(pri as FitPri) || !Number.isInteger(n) || n < 0)
    return null;
  return { who: who as FitWho, pay: n, pri: pri as FitPri };
}
