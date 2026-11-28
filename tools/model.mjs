// pnpm model — packs the building model for the web:
//   tools/model/levakant-model.src.glb  →  public/3d/levakant-model.glb
//
// The source is the Archicad export after glTF-Transform (positions quantised to 16 bits, no normals — the engine
// computes them). This step adds EXT_meshopt_compression: vertex and index data are reordered for locality and
// entropy-coded; names, nodes, materials and the geometry itself stay exactly as they are. The page decodes it with
// three's MeshoptDecoder (src/engine/engine.ts). The result also compresses further in transit (gzip / brotli).
//
// The encoder is the `meshoptimizer` package that @types/three already brings in — nothing extra to install.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = resolve(root, 'tools/model/levakant-model.src.glb');
const OUT = resolve(root, 'public/3d/levakant-model.glb');
/** Meshes whose triangle order the page depends on: trees are scattered over the lawn triangles in file order. */
const KEEP_ORDER = new Set(['site']);

const require = createRequire(import.meta.url);
const viaTypes = createRequire(require.resolve('@types/three/package.json'));
const { MeshoptEncoder } = await import(
  pathToFileURL(resolve(dirname(viaTypes.resolve('meshoptimizer')), 'meshopt_encoder.js')).href
);
await MeshoptEncoder.ready;

/* ---- read ---- */
const glb = readFileSync(SRC);
if (glb.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
const jsonLen = glb.readUInt32LE(12);
const json = JSON.parse(glb.subarray(20, 20 + jsonLen).toString('utf8'));
const bin = glb.subarray(20 + jsonLen + 8, 20 + jsonLen + 8 + glb.readUInt32LE(20 + jsonLen));
if (json.buffers.length !== 1 || json.images?.length || (json.extensionsUsed || []).includes('EXT_meshopt_compression'))
  throw new Error('unexpected source: one plain buffer without images expected');

const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
/** Raw elements of an accessor, tightly packed. */
function read(a) {
  const bv = json.bufferViews[a.bufferView];
  const el = SIZE[a.componentType] * N[a.type];
  const stride = bv.byteStride || el;
  const out = Buffer.alloc(a.count * el);
  const from = (bv.byteOffset || 0) + (a.byteOffset || 0);
  for (let i = 0; i < a.count; i++) bin.copy(out, i * el, from + i * stride, from + i * stride + el);
  return out;
}

/* ---- which accessor is used how ---- */
const use = json.accessors.map(() => ({ pos: 0, idx: 0, other: 0 }));
const prims = [];
json.meshes.forEach((m, mi) => {
  const node = json.nodes.find((n) => n.mesh === mi);
  m.primitives.forEach((p) => {
    if ((p.mode ?? 4) !== 4 || p.indices == null || p.targets) throw new Error('indexed triangles expected');
    for (const [k, a] of Object.entries(p.attributes)) use[a][k === 'POSITION' ? 'pos' : 'other']++;
    use[p.indices].idx++;
    prims.push({ p, keep: KEEP_ORDER.has(node?.name) });
  });
});

/* ---- reorder (where the data is not shared) and pack ---- */
const packed = json.accessors.map(() => null);
let reordered = 0;
for (const { p, keep } of prims) {
  const pa = p.attributes.POSITION;
  const ia = p.indices;
  const A = json.accessors[pa];
  const I = json.accessors[ia];
  const own = use[pa].pos === 1 && !use[pa].idx && !use[pa].other && use[ia].idx === 1 && !use[ia].pos;
  if (packed[pa] && packed[ia]) continue;
  const posEl = SIZE[A.componentType] * 3;
  let pos = read(A);
  const idxRaw = read(I);
  let idx =
    I.componentType === 5125
      ? new Uint32Array(idxRaw.buffer, idxRaw.byteOffset, I.count).slice()
      : Uint32Array.from(new Uint16Array(idxRaw.buffer.slice(idxRaw.byteOffset, idxRaw.byteOffset + I.count * 2)));
  let count = A.count;
  if (own && !keep && Object.keys(p.attributes).length === 1) {
    // triangles in cache order, vertices in the order the triangles meet them; unused vertices go
    const [remap, unique] = MeshoptEncoder.reorderMesh(idx, true, false);
    const next = Buffer.alloc(unique * posEl);
    for (let i = 0; i < count; i++) if (remap[i] !== 0xffffffff) pos.copy(next, remap[i] * posEl, i * posEl, (i + 1) * posEl);
    pos = next;
    count = unique;
    reordered++;
  }
  if (!packed[pa]) {
    // meshopt wants a stride that is a multiple of 4 (glTF wants 4-byte alignment for vertex data anyway)
    const stride = Math.ceil(posEl / 4) * 4;
    const raw = Buffer.alloc(count * stride);
    for (let i = 0; i < count; i++) pos.copy(raw, i * stride, i * posEl, (i + 1) * posEl);
    packed[pa] = {
      raw: raw.length,
      stride,
      count,
      mode: 'ATTRIBUTES',
      target: 34962,
      data: MeshoptEncoder.encodeVertexBufferLevel(raw, count, stride, 3, 0), // codec version 0: what the extension specifies
    };
    A.count = count;
  }
  if (!packed[ia]) {
    const wide = count > 65535;
    const raw = wide ? idx : Uint16Array.from(idx);
    I.componentType = wide ? 5125 : 5123;
    packed[ia] = {
      raw: raw.byteLength,
      stride: wide ? 4 : 2,
      count: I.count,
      mode: 'TRIANGLES',
      target: 34963,
      data: MeshoptEncoder.encodeIndexBuffer(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength), I.count, wide ? 4 : 2),
    };
  }
}
if (packed.some((x) => !x)) throw new Error('an accessor is not used by any primitive');

/* ---- write: one view per accessor; the data lives in buffer 0, buffer 1 is the (absent) uncompressed fallback ---- */
const pad4 = (n) => (n + 3) & ~3;
const chunks = [];
let off = 0;
let rawOff = 0;
json.bufferViews = packed.map((x, i) => {
  const a = json.accessors[i];
  a.bufferView = i;
  delete a.byteOffset;
  const view = {
    buffer: 1,
    byteOffset: rawOff,
    byteLength: x.raw,
    ...(x.mode === 'ATTRIBUTES' ? { byteStride: x.stride } : {}),
    target: x.target,
    extensions: {
      EXT_meshopt_compression: {
        buffer: 0,
        byteOffset: off,
        byteLength: x.data.length,
        byteStride: x.stride,
        count: x.count,
        mode: x.mode,
      },
    },
  };
  chunks.push(Buffer.from(x.data), Buffer.alloc(pad4(x.data.length) - x.data.length));
  off += pad4(x.data.length);
  rawOff += pad4(x.raw);
  return view;
});
json.buffers = [{ byteLength: off }, { byteLength: rawOff, extensions: { EXT_meshopt_compression: { fallback: true } } }];
const ext = (list) => [...new Set([...(list || []), 'EXT_meshopt_compression'])];
json.extensionsUsed = ext(json.extensionsUsed);
json.extensionsRequired = ext(json.extensionsRequired);

let js = Buffer.from(JSON.stringify(json), 'utf8');
js = Buffer.concat([js, Buffer.alloc(pad4(js.length) - js.length, 0x20)]);
const body = Buffer.concat(chunks);
const head = Buffer.alloc(12);
head.writeUInt32LE(0x46546c67, 0);
head.writeUInt32LE(2, 4);
head.writeUInt32LE(12 + 8 + js.length + 8 + body.length, 8);
const chunk = (type, data) => {
  const h = Buffer.alloc(8);
  h.writeUInt32LE(data.length, 0);
  h.writeUInt32LE(type, 4);
  return Buffer.concat([h, data]);
};
writeFileSync(OUT, Buffer.concat([head, chunk(0x4e4f534a, js), chunk(0x004e4942, body)]));
const kb = (n) => (n / 1024).toFixed(0) + ' KB';
console.log(
  `model: ${kb(glb.length)} → ${kb(12 + 16 + js.length + body.length)} ` +
    `(${prims.length} primitives, ${reordered} reordered, ${json.accessors.length} accessors)`,
);
