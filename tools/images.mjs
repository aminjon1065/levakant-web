// Derived images:
//   public/og.jpg — 1200×630 link preview of the site, cut from the hero render (tools/images/hero_photo.webp)
//   src/content/image-sizes.json — intrinsic sizes of the pictures in public/assets, for width / height attributes
//   node tools/images.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const A = path.join(root, 'public/assets');

await sharp(path.join(root, 'tools/images/hero_photo.webp'))
  .resize({ width: 1200, height: 630, fit: 'cover', position: 'top' })
  .jpeg({ quality: 82, mozjpeg: true })
  .toFile(path.join(root, 'public/og.jpg'));
console.log('public/og.jpg', Math.round(fs.statSync(path.join(root, 'public/og.jpg')).size / 1024) + ' KB');

const sizes = {};
for (const f of fs.readdirSync(A).sort()) {
  if (!/\.(webp|png|jpg)$/.test(f)) continue;
  const m = await sharp(path.join(A, f)).metadata();
  sizes['/assets/' + f] = [m.width, m.height];
}
fs.writeFileSync(path.join(root, 'src/content/image-sizes.json'), JSON.stringify(sizes, null, 0) + '\n');
console.log('image-sizes.json', Object.keys(sizes).length, 'images');
