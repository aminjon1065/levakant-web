import type { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshoptDecoder as reference } from './vendor/meshopt_decoder_reference.js';

/**
 * Decoder for the packed building model (EXT_meshopt_compression, see tools/model.mjs), in the shape GLTFLoader
 * expects. Plain JavaScript on purpose: the WebAssembly decoder needs `'wasm-unsafe-eval'` in the site's CSP.
 *
 * The model is ~290 buffer views. Decoded in one go they hold the main thread for ~60 ms on a laptop and several
 * times that on a modest phone, so the work is cut into slices of a few milliseconds with a pause between them —
 * the page keeps scrolling while the model unpacks.
 */
const SLICE_MS = 6;
const pause = () =>
  new Promise<void>((done) => {
    const ch = new MessageChannel(); // a task boundary without the 4 ms clamp of nested timers
    ch.port1.onmessage = () => done();
    ch.port2.postMessage(0);
  });
let line: Promise<unknown> = Promise.resolve();
let sliceStart = 0;

export const ModelDecoder: typeof MeshoptDecoder = {
  ...(reference as unknown as typeof MeshoptDecoder),
  supported: true,
  ready: Promise.resolve(),
  useWorkers: () => undefined,
  decodeGltfBufferAsync(count: number, size: number, source: Uint8Array, mode: string, filter?: string) {
    const job = line.then(async () => {
      if (performance.now() - sliceStart > SLICE_MS) {
        await pause();
        sliceStart = performance.now();
      }
      const target = new Uint8Array(count * size);
      reference.decodeGltfBuffer(target, count, size, source, mode, filter || 'NONE');
      return target;
    });
    line = job.catch(() => undefined);
    return job;
  },
};
