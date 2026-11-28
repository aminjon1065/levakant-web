// Ray casting against the building model — the geometry half of `pnpm sunrooms` (tools/sun-apartments.mjs).
// Plain arrays and no dependencies, so the unit tests can run it on a hand-made room.
//
// World axes are the page's 3D scene: X east-ish along the building, Y up, Z = −(model Y); metres.

/** Largest number of triangles in a leaf of the tree. */
const LEAF = 6;

/**
 * Bounding-volume tree over triangles (9 numbers each: ax ay az bx by bz cx cy cz).
 * Median split on the longest axis of the centroids; nodes are stored flat.
 */
export function buildBvh(tris) {
  const n = tris.length / 9;
  const cen = new Float32Array(n * 3);
  const lo = new Float32Array(n * 3);
  const hi = new Float32Array(n * 3);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 3; k++) {
      const a = tris[i * 9 + k];
      const b = tris[i * 9 + 3 + k];
      const c = tris[i * 9 + 6 + k];
      lo[i * 3 + k] = Math.min(a, b, c);
      hi[i * 3 + k] = Math.max(a, b, c);
      cen[i * 3 + k] = (a + b + c) / 3;
    }
  const order = new Uint32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  const box = []; // 6 per node
  const link = []; // per node: [left child | first triangle, count (0 for an inner node)], the right child is left + 1
  const make = (from, to) => {
    const id = link.length / 2;
    link.push(0, 0);
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const cb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = from; i < to; i++) {
      const t = order[i] * 3;
      for (let k = 0; k < 3; k++) {
        if (lo[t + k] < b[k]) b[k] = lo[t + k];
        if (hi[t + k] > b[3 + k]) b[3 + k] = hi[t + k];
        if (cen[t + k] < cb[k]) cb[k] = cen[t + k];
        if (cen[t + k] > cb[3 + k]) cb[3 + k] = cen[t + k];
      }
    }
    box.push(...b);
    const ext = [cb[3] - cb[0], cb[4] - cb[1], cb[5] - cb[2]];
    const ax = ext[0] > ext[1] ? (ext[0] > ext[2] ? 0 : 2) : ext[1] > ext[2] ? 1 : 2;
    if (to - from <= LEAF || ext[ax] < 1e-6) {
      link[id * 2] = from;
      link[id * 2 + 1] = to - from;
      return id;
    }
    const part = order.subarray(from, to);
    part.sort((p, q) => cen[p * 3 + ax] - cen[q * 3 + ax]);
    const mid = (from + to) >> 1;
    return [id, from, mid, to];
  };
  // children are made in pairs so that right = left + 1
  const todo = [];
  const root = make(0, n);
  if (Array.isArray(root)) todo.push(root);
  while (todo.length) {
    const [id, from, mid, to] = todo.pop();
    const l = make(from, mid);
    const r = make(mid, to);
    link[id * 2] = Array.isArray(l) ? l[0] : l;
    if (Array.isArray(l)) todo.push(l);
    if (Array.isArray(r)) todo.push(r);
  }
  // triangles in leaf order, so a leaf reads a contiguous run
  const sorted = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) sorted.set(tris.subarray(order[i] * 9, order[i] * 9 + 9), i * 9);
  return { tris: sorted, box: new Float32Array(box), link: new Int32Array(link), count: n };
}

const stack = new Int32Array(128);

/**
 * Distance to the nearest triangle along the ray, or Infinity. With `any` the first triangle found ends the
 * search (enough to know a point is in shadow). Both sides of a triangle count.
 */
export function castRay(bvh, ox, oy, oz, dx, dy, dz, tMin = 1e-4, tMax = Infinity, any = false) {
  const { tris, box, link } = bvh;
  if (!bvh.count) return Infinity;
  // (a zero component would turn the slab test into 0 × ∞)
  const ix = 1 / (dx || 1e-12);
  const iy = 1 / (dy || 1e-12);
  const iz = 1 / (dz || 1e-12);
  let best = tMax;
  let sp = 0;
  stack[sp++] = 0;
  while (sp) {
    const id = stack[--sp];
    const b = id * 6;
    let t0 = (box[b] - ox) * ix;
    let t1 = (box[b + 3] - ox) * ix;
    let near = Math.min(t0, t1);
    let far = Math.max(t0, t1);
    t0 = (box[b + 1] - oy) * iy;
    t1 = (box[b + 4] - oy) * iy;
    near = Math.max(near, Math.min(t0, t1));
    far = Math.min(far, Math.max(t0, t1));
    t0 = (box[b + 2] - oz) * iz;
    t1 = (box[b + 5] - oz) * iz;
    near = Math.max(near, Math.min(t0, t1));
    far = Math.min(far, Math.max(t0, t1));
    if (!(far >= Math.max(near, tMin)) || near > best) continue;
    const cnt = link[id * 2 + 1];
    if (!cnt) {
      stack[sp++] = link[id * 2];
      stack[sp++] = link[id * 2] + 1;
      continue;
    }
    const first = link[id * 2];
    for (let i = first; i < first + cnt; i++) {
      const p = i * 9;
      const e1x = tris[p + 3] - tris[p];
      const e1y = tris[p + 4] - tris[p + 1];
      const e1z = tris[p + 5] - tris[p + 2];
      const e2x = tris[p + 6] - tris[p];
      const e2y = tris[p + 7] - tris[p + 1];
      const e2z = tris[p + 8] - tris[p + 2];
      const px = dy * e2z - dz * e2y;
      const py = dz * e2x - dx * e2z;
      const pz = dx * e2y - dy * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-12 && det < 1e-12) continue;
      const inv = 1 / det;
      const sx = ox - tris[p];
      const sy = oy - tris[p + 1];
      const sz = oz - tris[p + 2];
      const u = (sx * px + sy * py + sz * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y;
      const qy = sz * e1x - sx * e1z;
      const qz = sx * e1y - sy * e1x;
      const v = (dx * qx + dy * qy + dz * qz) * inv;
      if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (t > tMin && t < best) {
        best = t;
        if (any) return t;
      }
    }
  }
  return best === tMax ? Infinity : best;
}

/** Is the point inside the polygon ([[x, y], …])? Even–odd rule. */
export function inPolygon(poly, x, y) {
  let on = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on;
  }
  return on;
}

/** Centres of the cells of a square grid that fall inside the polygon. */
export function gridInPolygon(poly, step) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of poly) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const out = [];
  for (let y = y0 + step / 2; y < y1; y += step)
    for (let x = x0 + step / 2; x < x1; x += step) if (inPolygon(poly, x, y)) out.push([x, y]);
  return out;
}

/** Unit vector toward the sun in the scene's axes. `yardBearing` — compass bearing of the model's +Y (scene −Z). */
export function sunVector(az, el, yardBearing) {
  const a = ((az - yardBearing) * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}
