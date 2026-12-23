/**
 * What a phone holds in textures, one counter over every way it has been asked. Each case changes one thing.
 * MB here is 1,000,000 bytes. Counted on the graphics API; draws dropped; the phone is emulated (size, 3x panel, touch, user agent), not real.
 *   node docs/audit/9-runtime/phone.mjs <dist> [cases=A,B,C,D,E] [out.json] [webgl|webgpu]
 */
import { serve, launch, open } from './lib.mjs'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const { devices } = createRequire('/opt/node22/lib/node_modules/')('playwright'), [dist, want = 'A,B,C,D,E', out, gpu = 'webgl'] = process.argv.slice(2), g = gpu === 'webgl' ? '&webgl' : '';
const ip = devices['iPhone 15 landscape'], phone = { viewport: ip.viewport, userAgent: ip.userAgent, deviceScaleFactor: ip.deviceScaleFactor, isMobile: ip.isMobile, hasTouch: ip.hasTouch };
const CASES = {
  A: ['desktop page, 640x360, ?quality=mobile (how scenes.mjs asked)', '?debug&nofirst&noscenes&quality=mobile', { w: 640, h: 360 }],
  B: ['desktop page, 1280x720, ?quality=mobile', '?debug&nofirst&noscenes&quality=mobile', { w: 1280, h: 720 }],
  C: ['desktop page told it is a phone, 1280x720, ?quality=mobile&mobile (session 14)', '?debug&nofirst&noscenes&quality=mobile&mobile', { w: 1280, h: 720 }],
  D: ['iPhone 15 emulated, landscape, no preset asked for', '?debug&nofirst&noscenes', { context: phone }],
  E: ['iPhone 15 emulated, picture size held at its first step (?px=1.8)', '?debug&nofirst&noscenes&px=1.8', { context: phone }],
};
const kinds = () => { const P = WebGL2RenderingContext?.prototype; window.__from = new WeakMap(); if (!P) return; let now = null; const b = P.bindTexture; P.bindTexture = function (t, x) { now = x; return b.call(this, t, x); }; for (const f of ['texSubImage2D', 'texImage2D']) { const o = P[f]; P[f] = function (...a) { const s = a.at(-1); if (now && s && typeof s === 'object') window.__from.set(now, ArrayBuffer.isView(s) ? 'data' : s.constructor.name); return o.apply(this, a); }; } const I = P.texStorage2D; window.__all = []; P.texStorage2D = function (t, l, f, w, h) { window.__all.push(new WeakRef(now)); return I.call(this, t, l, f, w, h); }; };
const s = await serve(fs.realpathSync(dist)), b = await launch({ gpu }), t0 = Date.now(), rows = {}, say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);
const look = (page) => page.evaluate(async () => { for (let i = 0; i < 3; i++) { window.gc(); await new Promise((r) => setTimeout(r, 80)); } const G = window.__gpu, mb = (n) => +(n / 1e6).toFixed(1), by = {}; let all = 0; for (const n of G.tex.values()) all += n; let rb = 0; for (const n of G.rb.values()) rb += n;
  if (window.__all) for (const x of new Set(window.__all.map((r) => r.deref()))) { const n = x && G.tex.get(x); if (!n) continue; const f = G.info.get(x)?.[3] ?? 0, k = G.rt?.has(x) ? 'render targets' : f > 0x8E8B || (f >= 0x83F0 && f <= 0x83F3) || (f >= 0x8C4C && f <= 0x8C4F) || (f >= 0x9270 && f <= 0x9279) ? 'compressed files (0x' + f.toString(16) + ')' : /Canvas/.test(window.__from.get(x)) ? 'painted on a canvas' : window.__from.get(x) === 'data' ? 'data from code' : window.__from.get(x) ? 'pictures unpacked' : 'other'; (by[k] ??= [0, 0])[0]++; by[k][1] += n; }
  const c = window.renderer.domElement; return { textureMB: mb(all), renderbufferMB: mb(rb), textures: G.tex.size, byKind: Object.fromEntries(Object.entries(by).map(([k, [n, z]]) => [k, { n, MB: mb(z) }])), buffer: c.width + 'x' + c.height, window: innerWidth + 'x' + innerHeight + '@' + devicePixelRatio, touch: document.body.classList.contains('touch'), backend: window.renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl', line: document.title, heapMB: mb(performance.memory.usedJSHeapSize) }; });
for (const k of want.split(',')) {
  const [what, q, o] = CASES[k], { page, times } = await open(b, s.url + q + g, { mute: true, before: kinds, ...o }); rows[k] = { what, query: q + g, times };
  await page.evaluate(() => { window.start?.(); window.__hold(); return window.__step(33, 240); }); await page.waitForTimeout(8000); await page.evaluate(() => window.__step(33, 60)); rows[k].spawn = await look(page); say(k, what, JSON.stringify(rows[k].spawn));
  for (const [x, z] of [[2300, 1770], [1879, 2107], [2350, 450], [3662, 1221], [1181, 1120], [2354, 1408]]) await page.evaluate(async ([x, z]) => { window.__warp(x, z, 0); await window.__step(33, 150); }, [x, z]); rows[k].afterSixPlaces = await look(page); say(k, 'after six places', JSON.stringify(rows[k].afterSixPlaces));
  if (out) fs.writeFileSync(out, JSON.stringify({ gpu, unit: 'MB = 1e6 bytes', rows }, null, 1)); await page.close();
}
await b.close(); s.close(); process.exit(0);
