# Vendored code

`meshopt_decoder_reference.js` — the reference decoder of [meshoptimizer](https://github.com/zeux/meshoptimizer)
1.1.1 (MIT, © Arseny Kapoulkine; implementation by Jasper St. Pierre), copied unchanged from the npm package.

It is plain JavaScript. The usual decoder is WebAssembly, which the site's Content-Security-Policy does not allow
(`script-src` has no `'wasm-unsafe-eval'`). Decoding the building model with it takes about 60 ms on a laptop, once
per visit; `src/engine/meshopt.ts` spreads that over short tasks. If the policy ever allows WebAssembly,
`three/examples/jsm/libs/meshopt_decoder.module.js` is a drop-in replacement (about 15 times faster).
