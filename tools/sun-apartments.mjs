// pnpm sunrooms — direct sun on the floor of every apartment, counted on the building model:
//   tools/model/levakant-model.src.glb + the apartment zones of the floor plans  →  src/content/apt-sun.json
//
// For each apartment position on the typical floor, the 9th floor and the mansard, and for 21 June, 22 September
// and 21 December, it follows the day in 10-minute steps: from a grid of points on the floor of the rooms a ray
// goes toward the sun; a point is lit when the ray meets nothing of the building (walls, slabs, balconies, window
// frames — glass lets the light through). The result is the lit floor area at every step.
//
// What it does not know: furniture, curtains, glazing of balconies, neighbouring houses, trees. The page says so
// where it uses the numbers (the pick for a family).
//
// Run it after the model or the zones change; tests/unit/aptSun.test.ts fails while the file is stale.
//   --debug <dir>   also writes a map per apartment: rooms (grey), balcony / outside (dark), sun at the best moment
//   --floors        prints the typical-floor totals for floors 2…8 (they must agree for one table to serve them all)
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FLOORS, PLAN_OF, PLAN_REG, zonePolygon } from '../src/lib/building.ts';
import { DATES, SITE, sunPos } from '../src/lib/sun.ts';
import { buildBvh, castRay, gridInPolygon, inPolygon, sunVector } from './sun-cast.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MODEL = resolve(root, 'tools/model/levakant-model.src.glb');
const DATA = resolve(root, 'src/content/data.ru.json');
const OUT = resolve(root, 'src/content/apt-sun.json');

/** minutes between two steps of the day */
export const STEP = 10;
/** grid on the floor, metres */
export const GRID = 0.2;
/** the floor each plan is counted on */
export const FLOOR_OF = { typ: '5', f9: '9', ph: 'ph' };
export const DATE_KEYS = ['summer', 'equinox', 'winter'];
const VERSION = 1;

/** Changes whenever something the numbers depend on changes. */
export function stamp() {
  const d = JSON.parse(readFileSync(DATA, 'utf8'));
  const h = createHash('sha256');
  h.update(readFileSync(MODEL));
  h.update(
    JSON.stringify([
      VERSION,
      STEP,
      GRID,
      FLOOR_OF,
      d.P,
      PLAN_REG,
      FLOORS,
      DATES,
      SITE,
      DATE_KEYS.map((k) => [d.sun[k].riseM, d.sun[k].setM]),
    ]),
  );
  return h.digest('hex').slice(0, 16);
}

/** First and last step of a day, minutes: whole steps between sunrise and sunset. */
export function dayRange(riseM, setM) {
  return [Math.ceil(riseM / STEP) * STEP, Math.floor(setM / STEP) * STEP];
}

/**
 * The triangles of the building, in metres, read straight from the model file: a GLB whose nodes (the floors, the
 * roof, the site) are placed by translation, rotation and scale and whose meshes are indexed triangles with 16-bit
 * positions (KHR_mesh_quantization). Nothing else is in the file, and anything else stops the tool.
 */
function loadModel() {
  const glb = readFileSync(MODEL);
  if (glb.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB: ' + MODEL);
  const jsonLen = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.subarray(20, 20 + jsonLen).toString('utf8'));
  const binAt = 20 + jsonLen + 8;
  const bin = new DataView(glb.buffer, glb.byteOffset + binAt, glb.readUInt32LE(20 + jsonLen));
  const TYPES = {
    5120: [1, 'getInt8', 127, true],
    5121: [1, 'getUint8', 255, false],
    5122: [2, 'getInt16', 32767, true],
    5123: [2, 'getUint16', 65535, false],
    5125: [4, 'getUint32', 0, false],
    5126: [4, 'getFloat32', 0, false],
  };
  /** (element, component) → the number an accessor holds there */
  const reader = (index) => {
    const acc = gltf.accessors[index];
    if (acc.sparse) throw new Error('sparse accessors are not read');
    const view = gltf.bufferViews[acc.bufferView];
    const [bytes, get, max, signed] = TYPES[acc.componentType];
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
    const stride = view.byteStride || bytes * size;
    const base = (view.byteOffset || 0) + (acc.byteOffset || 0);
    return (i, c = 0) => {
      const v = bin[get](base + i * stride + c * bytes, true);
      return !acc.normalized ? v : signed ? Math.max(v / max, -1) : v / max;
    };
  };
  /** a node's own matrix (column-major), from its translation, rotation and scale */
  const local = (n) => {
    if (n.matrix) return n.matrix;
    const [px, py, pz] = n.translation || [0, 0, 0];
    const [x, y, z, w] = n.rotation || [0, 0, 0, 1];
    const [sx, sy, sz] = n.scale || [1, 1, 1];
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    return [
      (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
      (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
      (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
      px, py, pz, 1,
    ];
  };
  const mul = (a, b) => {
    const o = new Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++)
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };
  const solid = [];
  const glass = [];
  const walk = (index, parent) => {
    const n = gltf.nodes[index];
    const e = parent ? mul(parent, local(n)) : local(n);
    for (const p of n.mesh === undefined ? [] : gltf.meshes[n.mesh].primitives) {
      if ((p.mode ?? 4) !== 4 || p.indices === undefined) throw new Error('only indexed triangles are read');
      const to = /стекло|glass/i.test(gltf.materials?.[p.material]?.name || '') ? glass : solid;
      const pos = reader(p.attributes.POSITION);
      const idx = reader(p.indices);
      for (let i = 0, count = gltf.accessors[p.indices].count; i < count; i++) {
        const k = idx(i);
        const x = pos(k, 0), y = pos(k, 1), z = pos(k, 2);
        to.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      }
    }
    for (const c of n.children || []) walk(c, e);
  };
  for (const index of gltf.scenes[gltf.scene ?? 0].nodes) {
    if (gltf.nodes[index].name === 'site') continue; // the ground around: nothing of it stands between a window and the sun
    walk(index, null);
  }
  return {
    /** what throws a shadow */
    solid: buildBvh(new Float32Array(solid)),
    /** the same with the glass: what encloses a room */
    shell: buildBvh(new Float32Array(solid.concat(glass))),
  };
}

/**
 * Grid points of a zone that are the floor of a room, as [x, y, height of the floor]: there is a slab under the
 * point and, just under the ceiling, the point is closed on all four sides (a balcony is open above its parapet).
 * The floor is found by a ray, not taken from the level: on the 2nd floor it lies a few centimetres off.
 */
function roomPoints(model, poly, level, h) {
  const out = [];
  const head = level + h - 0.15 - 0.3; // 0.3 m under the slab above: over the heads of doors and windows
  for (const [x, y] of gridInPolygon(poly, GRID)) {
    const z = -y;
    const down = castRay(model.solid, x, level + 0.6, z, 0, -1, 0, 1e-4, 1.2);
    if (!(Math.abs(down - 0.6) < 0.12)) continue;
    const closed = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].every(([dx, dz]) => castRay(model.shell, x, head, z, dx, 0, dz, 1e-4, 80, true) < Infinity);
    if (closed) out.push([x, y, level + 0.6 - down]);
  }
  return out;
}

/** Lit floor area (m²) of the points at every step of the day. */
function dayCurve(model, pts, dk, riseM, setM) {
  const [y, m, day] = DATES[dk];
  const [t0, t1] = dayRange(riseM, setM);
  const a = [];
  for (let t = t0; t <= t1; t += STEP) {
    const { az, el } = sunPos(y, m, day, Math.floor(t / 60), t % 60);
    let lit = 0;
    if (el > 0.5) {
      const s = sunVector(az, el, SITE.yardBearing);
      for (const [px, py, floor] of pts)
        if (castRay(model.solid, px, floor + 0.02, -py, s[0], s[1], s[2], 1e-3, Infinity, true) === Infinity) lit++;
    }
    a.push(Math.round(lit * GRID * GRID * 10) / 10);
  }
  return { t0, a };
}

async function debugMap(model, dir, name, poly, pts, level, dk, t) {
  const { default: sharp } = await import('sharp');
  const [yy, mm, dd] = DATES[dk];
  const { az, el } = sunPos(yy, mm, dd, Math.floor(t / 60), t % 60);
  const s = sunVector(az, el, SITE.yardBearing);
  const step = 0.05;
  const pad = 1.2;
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const x0 = Math.min(...xs) - pad;
  const y1 = Math.max(...ys) + pad;
  const W = Math.round((Math.max(...xs) + pad - x0) / step);
  const H = Math.round((y1 - Math.min(...ys) + pad) / step);
  // cells of the room grid, as pixels
  const room = new Uint8Array(W * H);
  const n = Math.round(GRID / step);
  for (const [x, y] of pts) {
    const i0 = Math.round((x - GRID / 2 - x0) / step);
    const j0 = Math.round((y1 - (y + GRID / 2)) / step);
    for (let j = j0; j < j0 + n; j++)
      for (let i = i0; i < i0 + n; i++) if (i >= 0 && j >= 0 && i < W && j < H) room[j * W + i] = 1;
  }
  const img = Buffer.alloc(W * H * 3);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = x0 + (i + 0.5) * step;
      const y = y1 - (j + 0.5) * step; // the courtyard is at the top, as on the plans
      const inRoom = room[j * W + i];
      const lit = castRay(model.solid, x, level + 0.02, -y, s[0], s[1], s[2], 1e-3, Infinity, true) === Infinity;
      let c = lit ? (inRoom ? [246, 204, 112] : [120, 100, 60]) : inRoom ? [96, 98, 104] : [30, 31, 34];
      if (!inRoom && inPolygon(poly, x, y)) c = c.map((q) => q + 26); // in the zone, but not a room
      img.set(c, (j * W + i) * 3);
    }
  await sharp(img, { raw: { width: W, height: H, channels: 3 } })
    .png()
    .toFile(resolve(dir, name + '.png'));
}

async function main() {
  const args = process.argv.slice(2);
  const dbg = args.includes('--debug') ? args[args.indexOf('--debug') + 1] : '';
  if (dbg) mkdirSync(dbg, { recursive: true });
  const d = JSON.parse(readFileSync(DATA, 'utf8'));
  const t0 = performance.now();
  const model = await loadModel();
  const floor = (k) => FLOORS.find((f) => f.k === k);
  const count = async (plan, fk, zi, withMap) => {
    const z = d.P[plan][zi];
    const F = floor(fk);
    const poly = zonePolygon(plan, z);
    const pts = roomPoints(model, poly, F.level, F.h);
    const row = { id: z.id, area: Math.round(pts.length * GRID * GRID * 10) / 10 };
    for (const dk of DATE_KEYS) row[dk] = dayCurve(model, pts, dk, d.sun[dk].riseM, d.sun[dk].setM);
    if (withMap) {
      // the moment of the year with the most sun on the floor
      let best = ['equinox', 720, -1];
      for (const dk of DATE_KEYS) row[dk].a.forEach((v, i) => v > best[2] && (best = [dk, row[dk].t0 + i * STEP, v]));
      await debugMap(
        model,
        dbg,
        `${plan}-${String(zi).padStart(2, '0')}-${z.id}-${best[0]}-${best[1]}`,
        poly,
        pts,
        F.level,
        best[0],
        best[1],
      );
    }
    return row;
  };
  if (args.includes('--floors')) {
    for (let zi = 0; zi < d.P.typ.length; zi++) {
      const cells = [];
      for (const fk of ['2', '3', '4', '5', '6', '7', '8']) {
        const r = await count('typ', fk, zi, false);
        cells.push(DATE_KEYS.map((dk) => ((r[dk].a.reduce((s, v) => s + v, 0) * STEP) / 60).toFixed(0)).join('/'));
      }
      console.log(String(zi).padStart(2), d.P.typ[zi].id.padEnd(8), cells.join('  '));
    }
    return;
  }
  const plans = {};
  for (const plan of Object.keys(FLOOR_OF)) {
    if (PLAN_OF[FLOOR_OF[plan]] !== plan) throw new Error('floor ' + FLOOR_OF[plan] + ' is not drawn on plan ' + plan);
    plans[plan] = [];
    for (let zi = 0; zi < d.P[plan].length; zi++) plans[plan].push(await count(plan, FLOOR_OF[plan], zi, !!dbg));
  }
  const out = { stamp: stamp(), step: STEP, floors: FLOOR_OF, plans };
  // one apartment per line: the file stays readable in a diff
  const body = Object.entries(plans)
    .map(
      ([k, rows]) => `    ${JSON.stringify(k)}: [\n${rows.map((r) => '      ' + JSON.stringify(r)).join(',\n')}\n    ]`,
    )
    .join(',\n');
  writeFileSync(
    OUT,
    `{\n  "stamp": ${JSON.stringify(out.stamp)},\n  "step": ${STEP},\n  "floors": ${JSON.stringify(FLOOR_OF)},\n  "plans": {\n${body}\n  }\n}\n`,
  );
  const n = Object.values(plans).reduce((s, r) => s + r.length, 0);
  console.log(
    `sunrooms: ${n} apartments × ${DATE_KEYS.length} days in ${((performance.now() - t0) / 1000).toFixed(1)} s → ${OUT.replace(root + '/', '')}`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
