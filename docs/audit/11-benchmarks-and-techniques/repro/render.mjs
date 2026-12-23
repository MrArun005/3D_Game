/* Slice 11's own checks of what three r185 does with this game's reflections, many clustered lights and vertex-moved people.
 *   node docs/audit/11-benchmarks-and-techniques/repro/render.mjs        (about a minute, needs only the repository and Playwright)
 * WebGPU and WebGL2 side by side, both drawn by software: says what works, never how fast.
 * Reflection scene: a dark floor, a GREEN glowing sign standing on it, no other green. The environment, where one is given, is BLACK,
 * so green on the floor can only come from the reflection. "Floor" is the floor in front of the sign, away from its edge. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const R = path.resolve(new URL('../../../../', import.meta.url).pathname), { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const html = `<!doctype html><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.webgpu.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js","three/":"/node_modules/three/"}}</script><script type=module>
import * as T from 'three/webgpu'; import * as N from 'three/tsl';
import { createGrade } from '/src/core/grade.js'; import { gateLocalLights } from '/src/core/localLights.js';
import { ClusteredLighting } from '/node_modules/three/examples/jsm/lighting/ClusteredLighting.js';
const gl = location.search.includes('gl'), S = 128, out = {}, tick = () => new Promise(requestAnimationFrame);
const half = (a) => a instanceof Uint16Array ? Float32Array.from(a, T.DataUtils.fromHalfFloat) : a;
async function make() { const r = new T.WebGPURenderer({ canvas: document.createElement('canvas'), forceWebGL: gl, antialias: false }); r.setSize(S, S, false); await r.init(); return r; }
const black = () => { const e = new T.DataTexture(new Float32Array(16 * 8 * 4), 16, 8, T.RGBAFormat, T.FloatType); e.mapping = T.EquirectangularReflectionMapping; e.needsUpdate = true; return e; };
async function run(k, f) { console.warn('>> ' + k); try { out[k] = await f(); } catch (e) { out[k] = 'THREW ' + e.message.slice(0, 160); } }
let base = null;
async function road(ssr, wet, env) {
  const r = await make(), s = new T.Scene(), c = new T.PerspectiveCamera(50, 1, 0.1, 100); c.position.set(0, 2, 8); c.lookAt(0, 0.6, 0); c.updateMatrixWorld();
  const f = new T.Mesh(new T.PlaneGeometry(30, 30), new T.MeshStandardMaterial({ color: 0x555555, roughness: 0.5 })); f.rotation.x = -Math.PI / 2;
  const g = new T.Mesh(new T.BoxGeometry(3, 2, 0.2), new T.MeshBasicMaterial({ color: 0x00ff20 })); g.position.y = 1; s.add(f, g, new T.HemisphereLight(0xffffff, 0xffffff, 1.2));
  const G = createGrade(r, s, c, { ao: false, bloom: false, aa: false, blur: false, msaa: false, ssr }); G.setWet?.(wet); if (env) G.ssrNode.setEnvMap(black());
  const rt = new T.RenderTarget(S, S); for (let i = 0; i < 5; i++) { await tick(); r.setRenderTarget(rt); G.render(r, 1); }
  const px = await r.readRenderTargetPixelsAsync(rt, 0, 0, S, S); r.setRenderTarget(null);
  /* rows of the floor in front of the sign, chosen by projecting two floor points */
  const y = (z) => { const v = new T.Vector3(0, 0, z).project(c); return Math.round((v.y + 1) / 2 * S); }, lo = Math.min(y(3), y(0.6)), hi = Math.max(y(3), y(0.6));
  const row = (j) => gl ? j : S - 1 - j, sum = [0, 0, 0]; let n = 0; for (let j = lo; j < hi; j++) for (let i = S / 2 - 12; i < S / 2 + 12; i++) { const o = (row(j) * S + i) * 4; for (let k = 0; k < 3; k++) sum[k] += px[o + k]; n++; }
  const o = { floor: sum.map((v) => +(v / n).toFixed(1)) };
  if (ssr) { const t = G.ssrNode._ssrRenderTarget, w = t.width, a = half(await r.readRenderTargetPixelsAsync(t, 0, 0, w, t.height)); let max = 0, hits = 0, miss = 0, green = 0; for (let i = 0; i < a.length; i += 4) { if (a[i + 3] > 100) miss++; else if (a[i + 3] > 0.05) { hits++; max = Math.max(max, a[i + 3]); } if (a[i + 1] > 0.1) green++; } o.ssrTarget = { pixels: a.length / 4, green, alphaUpTo100: hits, largestSuchAlpha: +max.toFixed(2), alphaOver100: miss }; }
  return o; }
await run('road, ssr off', () => road(false, 1)); await run('road, ?ssr as shipped, DRY', () => road(true, 0)); await run('road, ?ssr as shipped, wet', () => road(true, 1)); await run('road, ?ssr + black environment, wet', () => road(true, 1, true));
/* The table shows only the last lamp that reaches a pixel unless a light outside it (the sun) comes first: three sorts lights by id. */
/* the same lights through stock three, through the game's own table, and through clusters */
const pics = {}; async function lamps(kind, n) { const r = await make(); if (kind === 'clusters') r.lighting = new ClusteredLighting(); if (kind.startsWith('game table')) gateLocalLights(r); if (kind === 'both') { gateLocalLights(r); r.lighting = new ClusteredLighting(); }
  const s = new T.Scene(), c = new T.PerspectiveCamera(60, 1, 0.1, 200); c.position.set(0, 6, 20); c.lookAt(0, 0, 0); c.updateMatrixWorld(); const f = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({ color: 0x999999, roughness: 0.6 })); f.rotation.x = -Math.PI / 2; s.add(f); const sun = new T.DirectionalLight(0xffffff, 0.05); sun.position.set(3, 9, 5); if (kind !== 'game table, sun made last') s.add(sun);
  let q = 7; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const l = new T.PointLight(new T.Color().setHSL(rnd(), 1, 0.5), 6, 7); l.position.set(rnd() * 40 - 20, 1 + rnd() * 2, rnd() * 40 - 25); s.add(l); }
  const spot = new T.SpotLight(0xffffff, 60, 30, 0.4, 0.5); spot.position.set(0, 5, 12); s.add(spot, spot.target); if (kind === 'game table, sun made last') { const late = new T.DirectionalLight(0xffffff, 0.05); late.position.copy(sun.position); s.add(late); }
  const rt = new T.RenderTarget(S, S); r.setRenderTarget(rt); for (let i = 0; i < 4; i++) { await tick(); r.render(s, c); } const px = await r.readRenderTargetPixelsAsync(rt, 0, 0, S, S); let mean = 0; for (let i = 0; i < px.length; i += 4) mean += px[i] + px[i + 1] + px[i + 2]; mean /= px.length * 0.75;
  const b = pics[n] ??= px; let worst = 0, off = 0; for (let i = 0; i < px.length; i++) { const d = Math.abs(px[i] - b[i]); worst = Math.max(worst, d); if (d > 3) off++; } return 'mean ' + mean.toFixed(1) + ', values more than 3 off the first way: ' + off + ', worst ' + worst; }
for (const n of [1, 8, 48]) for (const k of ['stock', 'game table', 'game table, sun made last', 'clusters', 'both']) await run(n + ' point lights + 1 spot + sun, ' + k, () => lamps(k, n));
/* somebody standing still in a pose 0.5 m from the rest pose: the right motion vector is 0 */
for (const fix of [false, true]) await run('motion vector of a STILL pose, ' + (fix ? 'positionPrevious written' : 'positionNode only'), async () => { const r = await make(), s = new T.Scene(), c = new T.PerspectiveCamera(60, 1, 0.1, 100); c.position.z = 5; c.updateMatrixWorld(); const m = new T.MeshBasicNodeMaterial(), d = N.vec3(N.uniform(0.5), 0, 0); m.positionNode = fix ? N.Fn(() => { N.positionPrevious.assign(N.positionGeometry.add(d)); return N.positionGeometry.add(d); })() : N.positionGeometry.add(d); s.add(new T.Mesh(new T.PlaneGeometry(4, 4), m));
  const rt = new T.RenderTarget(S, S, { count: 2, type: T.HalfFloatType }); rt.textures[0].name = 'output'; rt.textures[1].name = 'velocity'; r.setRenderTarget(rt); r.setMRT(N.mrt({ output: N.output, velocity: N.velocity })); for (let i = 0; i < 4; i++) { await tick(); r.render(s, c); } return +half(await r.readRenderTargetPixelsAsync(rt, S / 2, S / 2, 1, 1, 1))[0].toFixed(4); });
window.done = out;</script>`;
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0]; if (u === '/') { s.setHeader('content-type', 'text/html'); return s.end(html); } const f = path.join(R, u); if (!/^\/(node_modules\/three|src)\//.test(u) || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', 'text/javascript'); s.end(fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(['', '?gl'].map(async (q) => { const p = await b.newPage(), log = []; p.on('console', (m) => log.push(m.text().split('\n').filter((l) => /ERROR|^>>|TypeError|INVALID|rror:/.test(l)).slice(0, 2).join(' | ').slice(0, 230))); p.on('pageerror', (e) => log.push('PAGE ' + e.message)); await p.goto(`http://localhost:${srv.address().port}/${q}`); let r = 'TIMEOUT'; try { await p.waitForFunction(() => window.done, null, { timeout: 200000 }); r = await p.evaluate(() => window.done); } catch {}
  const L = log.filter(Boolean), bad = [...new Set(L.filter((l, i) => !l.startsWith('>>')).map((l) => L.slice(0, L.indexOf(l)).filter((x) => x.startsWith('>>')).pop() + ' -> ' + l))];
  console.log('== ' + (q ? 'WebGL2' : 'WebGPU') + '\n' + (typeof r === 'string' ? r : Object.entries(r).map(([k, v]) => '  ' + k + ': ' + (typeof v === 'object' ? JSON.stringify(v) : v)).join('\n')) + '\n  messages: ' + bad.slice(0, 8).join('\n    ')); }));
await b.close(); srv.close();
