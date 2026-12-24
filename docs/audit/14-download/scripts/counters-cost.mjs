/** What the counting itself costs a frame: three's own Info and the branch's wrappers, in node. node --expose-gc counters-cost.mjs <worktree> */
const w = process.argv[2]; globalThis.addEventListener ??= () => {};
const { default: Info } = await import(w + '/node_modules/three/src/renderers/common/Info.js'), { countReplays, Stats } = await import(w + '/src/ui/stats.js');
const make = (on) => { const r = { info: new Info(), _currentRenderBundle: null, backend: { beginBundle() {}, finishBundle() {}, addBundle() {} } }; if (on) countReplays(r); return r; }, mesh = { isMesh: true };
const run = (on) => { const r = make(on), B = Array.from({ length: 60 }, () => ({})); for (const b of B) { r._currentRenderBundle = b; for (let i = 0; i < 8; i++) r.info.update(mesh, 300, 1); r._currentRenderBundle = null; r.backend.finishBundle({}, b); r.backend.addBundle({}, b); }
  const N = 60000, f = () => { r.info.reset(); for (const b of B) r.backend.addBundle({}, b); for (let i = 0; i < 700; i++) r.info.update(mesh, 300, 1); }; for (let i = 0; i < 5000; i++) f(); gc(); const h = process.memoryUsage().heapUsed, t = performance.now(); for (let i = 0; i < N; i++) f(); return { usPerFrame: (performance.now() - t) / N * 1000, bytesPerFrame: (process.memoryUsage().heapUsed - h) / N }; };
for (let i = 0; i < 3; i++) console.log('off', run(false), 'on', run(true));
