/**
 * What the processor does in a frame, and what streaming does to it. The dist must be built readable:
 *   VITE_HOSTED=1 npx vite build --base=./ --minify false --sourcemap --outDir <dist> && node tools/bake-city.mjs (into dist)
 *   node docs/audit/9-runtime/profile.mjs <dist> [drive|walk|stand] [webgl|webgpu] [quality] [seconds] [out.json]
 * Draws are dropped before the software rasteriser, so this is the game and three.js on the main thread and nothing else.
 * One frame is 1/60 s of game time; performance.now runs for real inside a frame, so the streamer's budgets mean what they say.
 */
import { serve, launch, open } from './lib.mjs'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const [dist, what = 'drive', gpu = 'webgpu', quality = 'balanced', secs = '40', out] = process.argv.slice(2), root = fs.realpathSync(dist), { SourceMapConsumer } = createRequire(import.meta.url)('source-map-js');
const s = await serve(root), b = await launch({ gpu }), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);
const { page, times, problems } = await open(b, `${s.url}?debug&nofirst&noscenes${gpu === 'webgl' ? '&webgl' : ''}&quality=${quality}`, { mute: true }); say('booted', JSON.stringify(times));
await page.addScriptTag({ path: path.join(path.dirname(new URL(import.meta.url).pathname), 'roads.js') });
await page.evaluate((what) => {
  window.start(); window.__hold(true);
  if (what === 'drive') window.__drive(); if (what !== 'drive') { window.__cmdFoot = 1; }
}, what);
if (what === 'walk') { await page.keyboard.press('KeyF'); await page.keyboard.down('KeyW'); }
await page.evaluate(() => window.__step(16.667, 240));                                       // four seconds nobody measures: the first ring, first shaders
const c = await page.context().newCDPSession(page); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 250 }); await c.send('HeapProfiler.enable'); await page.evaluate(() => window.gc());
await c.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); const h0 = await c.send('Runtime.getHeapUsage');
await c.send('Profiler.start'); const N = Math.round(+secs * 60), ms = [], chunkAt = [];
for (let i = 0; i < N; i += 60) { const r = await page.evaluate(async () => { const a = window._world.chunks.size, m = await window.__step(16.667, 60); window.__keepDriving?.(); return { m, x: window.car.x, z: window.car.z, up: window.__gpu.last.up }; }); ms.push(...r.m); chunkAt.push([Math.round(r.x), Math.round(r.z)]); }
const { profile } = await c.send('Profiler.stop'), { profile: heap } = await c.send('HeapProfiler.stopSampling'), h1 = await c.send('Runtime.getHeapUsage'); say(N, 'frames');
// ---- names ----
const maps = {}; const src = (cf) => { const f = cf.url.split('/').pop(); if (!f.endsWith('.js')) return null; const file = path.join(root, 'assets', f + '.map'); if (!(f in maps)) maps[f] = fs.existsSync(file) ? new SourceMapConsumer(JSON.parse(fs.readFileSync(file))) : null; const p = maps[f]?.originalPositionFor({ line: cf.lineNumber + 1, column: cf.columnNumber }); return p?.source ? p.source.replace(/^.*?(src|node_modules)\//, (m, d) => (d === 'src' && !/node_modules/.test(p.source) ? 'src/' : 'nm/')).replace(/^nm\/.*three\/(src|examples)/, 'three/$1') : null; };
const byId = new Map(profile.nodes.map((n) => [n.id, n])); for (const n of profile.nodes) for (const k of n.children ?? []) byId.get(k).parent = n; for (const n of profile.nodes) n.src = src(n.callFrame);
const total = profile.timeDeltas.reduce((a, d) => a + d, 0), self = new Map(); profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + profile.timeDeltas[i]));
const add = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v), byFile = new Map(), byFn = new Map(), incl = new Map(); let idle = 0, gc = 0;
for (const [id, t] of self) {
  const n = byId.get(id), nm = n.callFrame.functionName; if (nm === '(idle)' || nm === '(program)') { idle += t; continue; } if (nm === '(garbage collector)') { gc += t; continue; }
  let o = n; while (o && !o.src?.startsWith('src/')) o = o.parent;                          // three's own work goes to whoever asked for it
  let r = n, render = false; const seen = new Set(); while (r) { if (r.src?.endsWith('core/grade.js') && r.callFrame.functionName === 'render') render = true; if (r.src?.startsWith('src/')) { const k = r.src + ' ' + r.callFrame.functionName; if (!seen.has(k)) { seen.add(k); add(incl, k, t); } } r = r.parent; }
  add(byFile, render ? 'RENDER SUBMIT (three, inside grade.render)' : o ? o.src : 'other (harness, browser)', t); add(byFn, `${n.src ?? ''} ${nm}`, t);
}
const per = (t) => +(t / 1000 / N).toFixed(3), top = (m, n) => Object.fromEntries([...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => [k, per(t)]));
const alloc = new Map(); let bytes = 0; (function walk(n, owner) { const f = src(n.callFrame), o = f?.startsWith('src/') ? f + ' ' + n.callFrame.functionName : owner; const z = n.selfSize; bytes += z; add(alloc, o ?? 'three / browser', z); for (const k of n.children) walk(k, o); })(heap.head, null);
const q = ms.slice().sort((a, b) => a - b), at = (p) => +q[Math.min(q.length - 1, Math.floor(p * q.length))].toFixed(1);
const res = { what, gpu, quality, frames: N, note: 'milliseconds of main thread per frame on this machine; draws dropped', frameMs: { mean: +(ms.reduce((a, x) => a + x, 0) / N).toFixed(2), p50: at(.5), p95: at(.95), p99: at(.99), worst: at(1) }, over16: ms.filter((x) => x > 16.7).length, over50: ms.filter((x) => x > 50).length, longFrames: ms.map((x, i) => [i, +x.toFixed(0)]).filter(([, x]) => x > 50).slice(0, 40), busyPerFrame: per(total - idle), gcPerFrame: per(gc), byOwner: top(byFile, 40), inclusive: top(incl, 60), selfTop: top(byFn, 30), garbage: { MBPerSecondOfPlay: +(bytes / 1e6 / +secs).toFixed(2), KBPerFrame: +(bytes / 1e3 / N).toFixed(1), byFunctionKBPerFrame: Object.fromEntries([...alloc].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, z]) => [k, +(z / 1e3 / N).toFixed(1)])) }, heapMB: [h0.usedSize, h1.usedSize].map((x) => +(x / 1e6).toFixed(1)), path: chunkAt, problems: Object.fromEntries([...problems].slice(0, 12)) };
if (out) fs.writeFileSync(out, JSON.stringify(res, null, 1)); console.log(JSON.stringify({ ...res, path: undefined, inclusive: undefined, longFrames: res.longFrames.slice(0, 12) }, null, 1)); await b.close(); s.close(); process.exit(0);
