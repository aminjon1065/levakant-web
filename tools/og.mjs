// Link previews for the layout share pages (/<locale>/a/<layout id>):
//   public/og/<locale>/apt-<id>.jpg — 1200×630: who it is from, the layout, its area, floors and side, the price and
//   the monthly payment in the language of the link, and the plan on paper.
// The cards are set in the site's own fonts, so they are drawn by a browser:
//   pnpm og        (PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chrome to reuse an installed Chromium)
// Run it after the prices, the plans or the wording change — tests/unit/og.test.ts fails until the pictures and
// tools/og.stamp.json are rebuilt.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { cards, root, stamp } from './og-cards.mjs';

const pub = path.join(root, 'public');
const out = path.join(pub, 'og');
const file = (p) => pathToFileURL(path.join(pub, p)).href;
const fonts = fs
  .readFileSync(path.join(root, 'src/styles/00-fonts.css'), 'utf8')
  .replaceAll('url(/fonts/', `url(${file('fonts')}/`);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const html = (c) => `<!doctype html><html lang="${c.locale}"><meta charset="utf-8"><style>${fonts}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;display:flex;background:#FAF7F1;font-family:Manrope,Inter,sans-serif;-webkit-font-smoothing:antialiased;font-variant-numeric:lining-nums}
.l{flex:0 0 492px;display:flex;flex-direction:column;padding:50px 46px 46px 54px;background:#111315;color:#F3EFE7}
.b{display:flex;align-items:center;gap:16px;color:#C9A46A}
.b b{display:block;font:500 22px/1 'Cormorant Garamond',serif;letter-spacing:.34em;color:#F3EFE7}
.b em{display:block;margin-top:7px;font:600 10px/1 Manrope,Inter,sans-serif;letter-spacing:.42em;color:#8E8A81}
.w{margin-top:auto;font-size:13.5px;font-weight:600;line-height:1.5;letter-spacing:.16em;text-transform:uppercase;color:#C9A46A}
h1{margin-top:16px;font:300 78px/.95 'Cormorant Garamond',serif;letter-spacing:-.01em}
.a{margin-top:6px;font:italic 300 60px/1 'Cormorant Garamond',serif;color:#C9A46A}
i{display:block;width:44px;height:1px;margin:30px 0 22px;background:#C9A46A}
.p{font:400 40px/1 'Cormorant Garamond',serif}
.m{margin-top:10px;font-size:17px;line-height:1.4;color:#B9B4AA}
.r{flex:1;display:flex;align-items:center;justify-content:center;padding:38px}
.r img{max-width:100%;max-height:100%}
</style><body>
<div class="l">
  <div class="b"><svg width="46" height="46" viewBox="0 0 26 26" fill="none"><path d="M3.5 23V8M9.8 23V3M16.2 23V3M22.5 23V8M1 23.4h24M7.5 3h11" stroke="currentColor" stroke-width="1.1"/></svg><span><b>LEVAKANT</b><em>RESIDENCE</em></span></div>
  <div class="w">${esc(c.where)}</div>
  <h1>${esc(c.title)}</h1>
  <div class="a">${esc(c.area)}</div>
  <i></i>
  <div class="p">${esc(c.price)}</div>
  <div class="m">${esc(c.monthly)}</div>
</div>
<div class="r"><img src="${file(c.img)}" alt=""></div>
</body></html>`;

const list = cards();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lv-og-'));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
fs.rmSync(out, { recursive: true, force: true });
let total = 0;
for (const c of list) {
  const src = path.join(tmp, `${c.locale}-${c.id}.html`);
  fs.writeFileSync(src, html(c));
  await page.goto(pathToFileURL(src).href);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
  });
  const overflow = await page.evaluate(() => document.querySelector('.l').scrollHeight > 630 || document.querySelector('h1').scrollWidth > 400);
  if (overflow) throw new Error(`text does not fit the card: ${c.locale}/${c.id}`);
  const dir = path.join(out, c.locale);
  fs.mkdirSync(dir, { recursive: true });
  const to = path.join(dir, `apt-${c.id}.jpg`);
  await sharp(await page.screenshot({ type: 'png' })).jpeg({ quality: 84, mozjpeg: true }).toFile(to);
  total += fs.statSync(to).size;
}
await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync(path.join(root, 'tools/og.stamp.json'), JSON.stringify({ stamp: stamp(list), cards: list.length }) + '\n');
console.log(`${list.length} cards, ${Math.round(total / 1024)} KB in public/og`);
