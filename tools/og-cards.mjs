// What the link previews of the layouts say (one card per language and layout) — shared by the generator
// (tools/og.mjs) and by the unit test that tells when the pictures are out of date (tests/unit/og.test.ts).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pricing } from '../src/content/pricing.ts';
import { nf } from '../src/lib/format.ts';
import { moOf, pxMin } from '../src/lib/pricing.ts';

export const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const LOCALES = ['ru', 'tg', 'en'];
/** Bump when the card's design changes (tools/og.mjs), so the stamp changes with it. */
const DESIGN = 3;
const json = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));

export function cards() {
  return LOCALES.flatMap((locale) => {
    const d = json(`src/content/data.${locale}.json`);
    const m = json(`messages/${locale}.json`);
    return d.order.map((id) => {
      const L = d.L[id];
      const px = pxMin(d, pricing, id);
      return {
        locale,
        id,
        img: L.img,
        where: `${L.fl} · ${L.side}`,
        title: L.title,
        area: `${L.as} ${m.apartments.m}`,
        price: fill(m.hero.fromPxfromSomoni, { pxFrom: nf(locale, px) }),
        monthly: fill(m.price.inInstalmentsFromMo, { mo: nf(locale, moOf(pricing, px)) }),
      };
    });
  });
}

/** Changes whenever a text on any card (or the design) changes. */
export const stamp = (list = cards()) =>
  createHash('sha256')
    .update(JSON.stringify([DESIGN, list]))
    .digest('hex')
    .slice(0, 16);
