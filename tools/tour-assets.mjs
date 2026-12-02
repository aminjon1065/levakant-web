// Pictures and films of the apartment tours: public/tour/<layout>/…
//   node tools/tour-assets.mjs <dir with the originals>
// The originals are the generated 2688×1520 PNGs and 1080p MP4s (ids of the generations: tools/tour-sources.json),
// laid out as <dir>/<layout>/model.png, <room>.png, to-<room>.mp4. For each picture the site gets an AVIF in two
// widths and a WebP in the smaller one (the fallback); for each film — a 1600×900 H.264 without sound, a little
// faster than the original. The tool also prints where the model stands on its picture (percent): `fit` in
// src/lib/tour.ts.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = process.argv[2];
if (!src) {
  console.error('usage: node tools/tour-assets.mjs <dir with the originals>');
  process.exit(1);
}
const out = path.join(root, 'public/tour');
const NIGHT = [9, 14, 32];
const fits = {};

/** Where the model stands on its picture: the box of everything that is not the night background, percent. */
async function modelBox(file) {
  const W = 672;
  const { data, info } = await sharp(file).resize(W).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 3;
      // lighter than the background by a clear margin (the shadow under the model is darker, so it is not counted)
      if (data[i] - NIGHT[0] > 60 || data[i + 1] - NIGHT[1] > 60) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  const p = (v, of) => Math.round((v / of) * 1000) / 10;
  return [p(x0, info.width), p(y0, info.height), p(x1 + 1, info.width), p(y1 + 1, info.height)];
}

for (const id of fs.readdirSync(src).sort()) {
  const dir = path.join(src, id);
  if (!fs.statSync(dir).isDirectory()) continue;
  const to = path.join(out, id);
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(dir).sort()) {
    const from = path.join(dir, f);
    const name = f.replace(/\.[^.]+$/, '');
    if (f.endsWith('.png')) {
      const full = (await sharp(from).metadata()).width;
      await sharp(from).resize(1600).avif({ quality: 58, effort: 6 }).toFile(path.join(to, `${name}-1600.avif`));
      await sharp(from).resize(1600).webp({ quality: 82 }).toFile(path.join(to, `${name}-1600.webp`));
      await sharp(from).avif({ quality: 58, effort: 6 }).toFile(path.join(to, `${name}-${full}.avif`));
      if (name === 'model') fits[id] = await modelBox(from);
    } else if (f.endsWith('.mp4')) {
      execFileSync('ffmpeg', [
        '-y', '-v', 'error', '-i', from, '-an',
        '-vf', 'setpts=PTS/1.3,fps=30,scale=1600:900:flags=lanczos',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
        path.join(to, `${name}.mp4`),
      ]);
    }
  }
  const kb = fs.readdirSync(to).reduce((s, f) => s + fs.statSync(path.join(to, f)).size, 0) / 1024;
  console.log(id, fs.readdirSync(to).length, 'files', Math.round(kb) + ' KB');
}
console.log('fit (percent of the model picture):');
for (const [id, b] of Object.entries(fits)) console.log(`  ${id}: [${b.join(', ')}],`);
