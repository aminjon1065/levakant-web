import { describe, expect, it } from 'vitest';
import raw from '@/content/apt-sun.json';
import en from '@/content/data.en.json';
import ru from '@/content/data.ru.json';
import tg from '@/content/data.tg.json';
import { pricing as p } from '@/content/pricing';
import type { AptSunData } from '@/lib/aptSun';
import {
  bedrooms,
  fit,
  FIT_PRI,
  FIT_WHO,
  fitFromQuery,
  fitToQuery,
  kitchenArea,
  layoutSun,
  livingRooms,
  monthlyFrom,
  payOptions,
  sunAverage,
} from '@/lib/fit';
import type { SiteData } from '@/lib/types';

const d = ru as unknown as SiteData;
const sun = raw as unknown as AptSunData;
const ids = (r: ReturnType<typeof fit>) => r.items.map((i) => i.id);

// "Подбор под семью": three answers leave two or three layouts, each with its reasons.
describe('the pick for a family', () => {
  it('offers payments that follow the price list', () => {
    expect(payOptions(d, p)).toEqual([9000, 12000, 15000]);
  });

  it('reads the rooms in every language of the site', () => {
    for (const data of [ru, tg, en] as unknown as SiteData[])
      for (const id of data.order) {
        expect(kitchenArea(data.L[id]), id).toBeGreaterThan(10);
        expect(bedrooms(data.L[id]), id).toBe(bedrooms(d.L[id]));
      }
    // what the page says about the four-room layout: two bedrooms and two living rooms
    expect(bedrooms(d.L.d13356)).toBe(2);
    expect(livingRooms(d.L.d13356)).toBe(2);
  });

  it('never shows more than three, never the same layout twice, and keeps to the payment', () => {
    for (const who of FIT_WHO)
      for (const pay of [...payOptions(d, p), 0])
        for (const pri of FIT_PRI) {
          const r = fit(d, p, { who, pay, pri }, sun);
          expect(r.items.length).toBeGreaterThan(0);
          expect(r.items.length).toBeLessThanOrEqual(3);
          expect(new Set(ids(r)).size).toBe(r.items.length);
          for (const it of r.items) {
            expect(it.why.length).toBeGreaterThanOrEqual(2);
            if (!pay) expect(it.over).toBe(0);
            // a little over the named payment is shown — and said; more than that is not offered
            else if (!r.none) expect(it.monthly).toBeLessThanOrEqual(pay * 1.08);
            expect(it.why.some((w) => w.k === (it.over ? 'payOver' : 'pay'))).toBe(true);
          }
        }
  });

  it('one or two people get one-room layouts first; a family with a child — two-room ones', () => {
    expect(d.L[ids(fit(d, p, { who: 'solo', pay: 0, pri: 'price' }, sun))[0]].r).toBe(1);
    const kid = fit(d, p, { who: 'kid', pay: 12000, pri: 'kitchen' }, sun);
    expect(kid.beyond).toBeNull();
    expect(d.L[ids(kid)[0]].r === 2 || kitchenArea(d.L[ids(kid)[0]]) > 17).toBe(true);
  });

  it('says where the right size starts when the payment does not reach it', () => {
    // under the price of any two-room layout a family with a child is shown the larger one-room ones…
    const r = fit(d, p, { who: 'kid', pay: 9000, pri: 'price' }, sun);
    expect(r.none).toBe(false);
    for (const id of ids(r)) expect(d.L[id].r).toBe(1);
    // …and the line under them names the cheapest two-room layout
    expect(r.beyond).toEqual({ id: 'b6329', monthly: Math.round(monthlyFrom(d, p, 'b6329')) });
  });

  it('nothing fits: the nearest layout, with how far over it is', () => {
    const r = fit(d, p, { who: 'big', pay: 9000, pri: 'quiet' }, sun);
    expect(r.none).toBe(true);
    expect(r.items).toHaveLength(1);
    expect(r.items[0].over).toBe(Math.round(r.items[0].monthly - 9000));
    expect(r.items[0].why.some((w) => w.k === 'payOver')).toBe(true);
  });

  it('when the sun matters, the sunniest layout comes first — by the numbers counted on the model', () => {
    const r = fit(d, p, { who: 'kid', pay: 0, pri: 'sun' }, sun);
    const twoRoom = d.order.filter((id) => d.L[id].r === 2);
    const most = Math.max(...twoRoom.map((id) => sunAverage(layoutSun(sun, id))));
    expect(sunAverage(layoutSun(sun, ids(r)[0]))).toBe(most);
    expect(r.items[0].why).toContainEqual({ k: 'sun', minutes: most });
    // without the numbers the pick still stands, it only does not speak of the sun
    expect(fit(d, p, { who: 'kid', pay: 0, pri: 'sun' }, null).items[0].why.some((w) => w.k === 'sun')).toBe(false);
  });

  it('the cheapest of the pick is the only one said to be so', () => {
    const r = fit(d, p, { who: 'solo', pay: 0, pri: 'price' }, sun);
    const marked = r.items.filter((i) => i.why.some((w) => w.k === 'price'));
    expect(marked).toHaveLength(1);
    expect(marked[0].monthly).toBe(Math.min(...r.items.map((i) => i.monthly)));
  });

  it('a link carries the answers', () => {
    const a = { who: 'kid', pay: 12000, pri: 'sun' } as const;
    expect(fitToQuery(a)).toBe('kid.12000.sun');
    expect(fitFromQuery('kid.12000.sun')).toEqual(a);
    expect(fitFromQuery('big.0.quiet')).toEqual({ who: 'big', pay: 0, pri: 'quiet' });
    for (const bad of [null, '', 'kid', 'kid.x.sun', 'nobody.9000.sun', 'kid.9000.view', 'kid.-5.sun'])
      expect(fitFromQuery(bad)).toBeNull();
  });
});
