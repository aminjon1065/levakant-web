// Still frames of the sun study for visitors without live 3D (reduced motion, Save-Data, little memory, no WebGL 2):
//   public/assets/sun_<season>_<hh>.webp — 1000×700, one per hour of the three dates.
// They are taken from the live scene itself, so the fallback shows the same paper table and the same shadows.
//   pnpm dev (or pnpm start) in one terminal, then:  BASE_URL=http://localhost:3000 pnpm stills
// Needs a browser with a real GPU (the full-quality render): PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chrome.
// Run it after the model or the look of the sun scene (THEMES.paper in src/engine/engine.ts) changes.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const base = process.env.BASE_URL || 'http://localhost:3000';
const data = JSON.parse(fs.readFileSync(path.join(root, 'src/content/data.ru.json'), 'utf8'));
const SEASONS = ['summer', 'equinox', 'winter']; // the order of the date buttons

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--use-gl=angle', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.5 });
await page.goto(`${base}/ru?3d=1`, { waitUntil: 'networkidle' });
await page.evaluate(() => {
  const e = document.querySelector('#sun');
  window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 90);
});
await page.waitForFunction(() => document.querySelector('.sun-f')?.classList.contains('gl'), null, { timeout: 60000 });
const gpu = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
});
if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) throw new Error('software WebGL: the frames would be the light render');
await page.waitForTimeout(2500);

let n = 0;
for (const [si, season] of SEASONS.entries()) {
  await page.locator('.sun-c .chips button').nth(si).click();
  await page.waitForTimeout(400);
  const hours = Object.keys(data.sun[season].img);
  const buttons = page.locator('.sun-hr button');
  if ((await buttons.count()) !== hours.length) throw new Error(`${season}: the hour buttons do not match the data`);
  for (const [hi, h] of hours.entries()) {
    await buttons.nth(hi).click();
    await page.waitForTimeout(900); // the light settles and the frame is redrawn
    const png = await page.evaluate(() => document.querySelector('.sun-gl').toDataURL('image/png'));
    const file = path.join(root, 'public', data.sun[season].img[h]);
    await sharp(Buffer.from(png.split(',')[1], 'base64'))
      .resize(1000, 700, { fit: 'cover' })
      .webp({ quality: 82 })
      .toFile(file);
    n++;
  }
}
await browser.close();
console.log(`${n} frames in public/assets`);
