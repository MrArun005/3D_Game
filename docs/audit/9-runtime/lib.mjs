/**
 * Shared by the audit's measuring scripts: a static server that counts what it sends (gzip for
 * text, as GitHub Pages does), a headless Chromium on software rendering, a page whose clock can be
 * held, and counters hung on the graphics API itself, so nothing here trusts the game's own numbers.
 */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { createRequire } from 'node:module';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
const ZIP = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg', '.wasm', '.mtl', '.obj', '.txt']);

export function serve(root) {
  const log = [], zipped = new Map();
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, path.normalize(p)), ext = path.extname(f);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { log.push({ p, status: 404, raw: 0, sent: 0, t: Date.now() }); r.writeHead(404); return r.end(); }
    let b = fs.readFileSync(f); const raw = b.length, h = { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': 'max-age=600' };
    if (ZIP.has(ext) && /gzip/.test(q.headers['accept-encoding'] ?? '')) { if (!zipped.has(f)) zipped.set(f, zlib.gzipSync(b, { level: 6 })); b = zipped.get(f); h['content-encoding'] = 'gzip'; }
    h['content-length'] = b.length; log.push({ p, status: 200, raw, sent: b.length, t: Date.now() }); r.writeHead(200, h); r.end(b);
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${srv.address().port}/`, log, close: () => srv.close() })));
}

export async function launch({ gpu = 'webgl', args = [] } = {}) {
  let chromium; try { ({ chromium } = await import(process.env.PLAYWRIGHT || 'playwright')); } catch { ({ chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright')); }
  const gl = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const wg = ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  return chromium.launch({ channel: 'chromium', headless: true, args: [...(gpu === 'webgpu' ? wg : gl), '--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc', '--enable-precise-memory-info', ...args] });
}

/** The clock. Until __hold() it is the real one; after it, __step(ms) is the only thing that moves time. */
const clock = () => {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), q = []; let on = false, vt = 0, drift = 0, live = false, t = 0;
  window.__real = now;
  performance.now = () => (on ? live ? vt + (now() - t) : vt + (drift = Math.min(drift + 0.0002, 12)) : now());
  window.requestAnimationFrame = (cb) => (on ? q.push(cb) : raf(cb));
  window.__hold = (real) => { vt = now(); on = true; live = !!real; t = vt; };                             // real: inside a frame time still passes, so budgets in ms mean something
  /** n frames of ms each; returns what each really took. */
  window.__step = async (ms = 33, n = 1) => { const out = []; for (let i = 0; i < n; i++) { vt += ms; drift = 0; window.__gpu?.frame(); t = now(); for (const cb of q.splice(0)) cb(vt); out.push(now() - t); if (window.__dev) await window.__dev.queue.onSubmittedWorkDone(); } return out; };      // WebGPU: core/frameGate.js holds the next frame until the queue is empty
  try { localStorage.setItem('hb.first.off', '1'); } catch { /* */ }
};

/** Counters on the API: draws, triangles, live textures / buffers / programs and their bytes. With `mute` on the draws are
    counted and dropped, so a run that wants numbers and no picture does not wait for the software rasteriser. */
const counters = () => {
  /* Weak: the browser frees a GL object nobody holds any more, delete call or not, so the counter must not be the one that holds it. */
  class Live { constructor() { this.m = new Map(); this.id = new WeakMap(); this.n = 0; this.reg = new FinalizationRegistry((i) => this.m.delete(i)); }
    set(o, v) { if (!o) return; let i = this.id.get(o); if (i === undefined) { i = ++this.n; this.id.set(o, i); this.reg.register(o, i); } this.m.set(i, v); } get(o) { return this.m.get(this.id.get(o)); } has(o) { return this.m.has(this.id.get(o)); } delete(o) { this.m.delete(this.id.get(o)); } values() { return this.m.values(); } get size() { return this.m.size; } }
  const G = window.__gpu = { draws: 0, parts: 0, tris: 0, last: { draws: 0, tris: 0 }, tex: new Live(), buf: new Live(), rb: new Live(), live: new Live(), texts: new Set(), plain: new Set(), made: 0, get prog() { return G.live.size; }, frame() { G.last = { draws: G.draws, parts: G.parts, tris: G.tris, up: G.up }; G.draws = G.parts = G.tris = G.up = 0; }, up: 0 };
  const sum = (m) => { let b = 0; for (const v of m.values()) b += v; return b; };
  G.read = () => ({ textures: G.tex.size, textureMB: +(sum(G.tex) / 1048576).toFixed(1), targetsMB: +((sum(G.rt ?? new Map()) + sum(G.rb)) / 1048576).toFixed(1), buffers: G.buf.size, bufferMB: +(sum(G.buf) / 1048576).toFixed(1), programs: G.prog, programsMade: G.made, shaderTexts: G.texts.size, shaderTextsWithoutIds: G.plain.size });
  const hash = (s) => { let h = 5381, k = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = (h * 33) ^ c; k = (k * 33) ^ c; } return (h >>> 0) + ':' + (k >>> 0) + ':' + s.length; };
  const add = (n, k = 1, part) => { if (!part) G.draws++; G.parts++; G.tris += n * k; };       // a multi-draw is one call of many parts
  const P = window.WebGL2RenderingContext?.prototype;
  if (P) {
    const wrap = (name, f) => { const o = P[name]; P[name] = function (...a) { f.call(this, a, o); return G.mute && name.startsWith('draw') && name !== 'drawBuffers' ? undefined : o.apply(this, a); }; };
    const TRI = 4;
    wrap('drawElements', ([m, n]) => add(m === TRI ? n / 3 : 0)); wrap('drawArrays', ([m, , n]) => add(m === TRI ? n / 3 : 0));
    wrap('drawElementsInstanced', ([m, n, , , k]) => add(m === TRI ? n / 3 : 0, k)); wrap('drawArraysInstanced', ([m, , n, k]) => add(m === TRI ? n / 3 : 0, k));
    const x = P.getExtension; P.getExtension = function (n) { const e = x.call(this, n); if (n === 'WEBGL_multi_draw' && e && !e.__w) { e.__w = 1; for (const [f, inst] of [['multiDrawElementsWEBGL', 0], ['multiDrawElementsInstancedWEBGL', 1], ['multiDrawArraysWEBGL', 2]]) { const o = e[f].bind(e); e[f] = (...a) => { const c = f.includes('Arrays') ? a[3] : a[1], n = f.includes('Instanced') ? a.at(-1) : a.at(-1); G.draws++; for (let i = 0; i < n; i++) add(c[i] / 3, inst === 1 ? a[6][i] : 1, true); if (!G.mute) return o(...a); }; } } return e; };
    // bytes a texel, by sized internal format; blocks for the compressed ones
    const B = { 0x8229: 1, 0x822B: 2, 0x8058: 4, 0x8C43: 4, 0x881A: 8, 0x8814: 16, 0x822D: 2, 0x822F: 4, 0x822E: 4, 0x8230: 8, 0x8C3A: 4, 0x8059: 4, 0x81A5: 2, 0x81A6: 4, 0x88F0: 4, 0x8CAC: 4, 0x8CAD: 8, 0x8236: 4, 0x8D7C: 4, 0x8C3D: 4, 0x8051: 3, 0x8C41: 3, 0x8235: 4, 0x8234: 2, 0x8D70: 16, 0x823C: 8 };
    const C = { 0x83F0: .5, 0x83F1: .5, 0x8C4C: .5, 0x8C4D: .5, 0x9274: .5, 0x9275: .5 };   // DXT1, ETC2 RGB; every other block format is one byte
    const bpp = (f) => B[f] ?? C[f] ?? (((f >= 0x83F0 && f <= 0x83F3) || (f >= 0x8C4C && f <= 0x8C4F) || (f >= 0x9270 && f <= 0x9279) || (f >= 0x8E8C && f <= 0x8E8F) || (f >= 0x93B0 && f <= 0x93DD)) ? 1 : (G.unknown = (G.unknown ?? new Set()).add(f), 4));
    let unit = 0; const at = new Map(), cur = (t) => at.get(unit + ':' + (t >= 0x8515 && t <= 0x851A ? 0x8513 : t));
    wrap('activeTexture', ([u]) => { unit = u; }); wrap('bindTexture', ([t, x]) => at.set(unit + ':' + t, x));
    const chain = (l, w, h, d, f, vol) => { let s = 0; for (let i = 0; i < l; i++) s += Math.max(1, w >> i) * Math.max(1, h >> i) * (vol ? Math.max(1, d >> i) : d) * bpp(f); return s; };
    G.info = new Live();
    wrap('texStorage2D', ([t, l, f, w, h]) => { const x = cur(t); G.tex.set(x, chain(l, w, h, t === 0x8513 ? 6 : 1, f)); G.info.set(x, [w, h, l, f]); });
    wrap('texStorage3D', ([t, l, f, w, h, d]) => { const x = cur(t); G.tex.set(x, chain(l, w, h, d, f, t === 0x806F)); G.info.set(x, [w, h, l, f, d]); });
    wrap('texImage2D', (a) => { const x = cur(a[0]); if (a.length > 6 && a[1] === 0) G.tex.set(x, Math.max(G.tex.get(x) ?? 0, a[3] * a[4] * bpp(a[2]))); });
    wrap('deleteTexture', ([x]) => { G.tex.delete(x); G.rt.delete(x); G.info.delete(x); });
    G.rt = new Live(); const mark = (x) => { if (x) G.rt.set(x, G.tex.get(x) ?? 0); }; wrap('framebufferTexture2D', ([, , , x]) => mark(x)); wrap('framebufferTextureLayer', ([, , x]) => mark(x));
    let rb = null; wrap('bindRenderbuffer', ([, r]) => { rb = r; }); wrap('renderbufferStorage', ([, f, w, h]) => G.rb.set(rb, w * h * bpp(f))); wrap('renderbufferStorageMultisample', ([, s, f, w, h]) => G.rb.set(rb, Math.max(1, s) * w * h * bpp(f))); wrap('deleteRenderbuffer', ([r]) => G.rb.delete(r));
    const bb = new Map(); wrap('bindBuffer', ([t, b]) => bb.set(t, b)); wrap('bindVertexArray', () => bb.delete(0x8893));
    wrap('bufferData', ([t, d]) => { const n = typeof d === 'number' ? d : d?.byteLength ?? 0; G.up += n; if (bb.get(t)) G.buf.set(bb.get(t), n); }); wrap('bufferSubData', ([, , d, , n]) => { G.up += n ? n * (d.BYTES_PER_ELEMENT ?? 1) : d.byteLength; }); wrap('deleteBuffer', ([b]) => G.buf.delete(b));
    wrap('linkProgram', ([p]) => { G.live.set(p, 1); G.made++; }); wrap('deleteProgram', ([p]) => G.live.delete(p));
    /* how many shaders differ only by three's own object numbers (buffer1234, NodeBuffer_1234, nodeVarying7 stay as they are) */
    wrap('shaderSource', ([, s]) => { G.texts.add(hash(s)); G.plain.add(hash(s.replace(/([Bb]uffer_?)\d+/g, '$1N'))); });
  }
  if (window.GPUDevice) {
    const D = GPUDevice.prototype, E = new WeakMap();
    const enc = (Q) => { if (!Q) return; for (const [f, idx] of [['draw', 0], ['drawIndexed', 1]]) { const o = Q[f]; Q[f] = function (n, k = 1, ...r) { if (Q === GPURenderBundleEncoder.prototype) { const e = E.get(this) ?? { d: 0, t: 0 }; e.d++; e.t += n / 3 * k; E.set(this, e); } else { add(n / 3, k); if (G.mute) return; } return o.call(this, n, k, ...r); }; } };
    enc(GPURenderPassEncoder.prototype); enc(GPURenderBundleEncoder.prototype);
    const fin = GPURenderBundleEncoder.prototype.finish; GPURenderBundleEncoder.prototype.finish = function (...a) { const b = fin.apply(this, a); E.set(b, E.get(this) ?? { d: 0, t: 0 }); return b; };
    const ex = GPURenderPassEncoder.prototype.executeBundles; GPURenderPassEncoder.prototype.executeBundles = function (l) { for (const b of l) { const e = E.get(b); if (e) { G.draws += e.d; G.parts += e.d; G.tris += e.t; } } if (G.mute) return; return ex.call(this, l); };
    const F = (f) => (/^(bc1|bc4|etc2-rgb8|eac-r11)/.test(f) ? .5 : /^(bc|etc2|eac|astc)/.test(f) ? 1 : /rgba16|rg32/.test(f) ? 8 : /rgba32/.test(f) ? 16 : /^r8/.test(f) ? 1 : /^(rg8|r16)/.test(f) ? 2 : 4);
    const ct = D.createTexture; D.createTexture = function (d) { const x = ct.call(this, d), s = d.size, [w, h = 1, n = 1] = Array.isArray(s) ? s : [s.width, s.height, s.depthOrArrayLayers]; let b = 0; for (let i = 0; i < (d.mipLevelCount ?? 1); i++) b += Math.max(1, w >> i) * Math.max(1, h >> i) * n * F(d.format) * (d.sampleCount ?? 1); G.tex.set(x, b); if (d.usage & 16 && !(d.mipLevelCount > 1)) (G.rt ??= new Live()).set(x, b); return x; };
    const td = GPUTexture.prototype.destroy; GPUTexture.prototype.destroy = function () { G.tex.delete(this); G.rt?.delete(this); return td.call(this); };
    const sm = D.createShaderModule; D.createShaderModule = function (d) { G.texts.add(hash(d.code)); G.plain.add(hash(d.code.replace(/([Bb]uffer_?)\d+/g, '$1N'))); return sm.call(this, d); };
    const cb = D.createBuffer; D.createBuffer = function (d) { const x = cb.call(this, d); G.buf.set(x, d.size); return x; }; const bd = GPUBuffer.prototype.destroy; GPUBuffer.prototype.destroy = function () { G.buf.delete(this); return bd.call(this); };
    for (const f of ['createRenderPipeline', 'createRenderPipelineAsync']) { const o = D[f]; D[f] = function (...a) { G.made++; const p = o.apply(this, a); if (p.then) p.then((x) => G.live.set(x, 1), () => {}); else G.live.set(p, 1); return p; }; }
    const rd = GPUAdapter.prototype.requestDevice; GPUAdapter.prototype.requestDevice = async function (...a) { const d = window.__dev = await rd.apply(this, a); d.addEventListener('uncapturederror', (e) => console.error('GPUERR ' + e.error.message)); d.lost.then((i) => console.error('GPULOST ' + i.reason + ' ' + i.message)); return d; };
    // headless has no swap chain: hand the game an ordinary texture (tools/webgpu-check.mjs)
    const X = GPUCanvasContext.prototype; X.configure = function (c) { this.__c = c; }; X.getConfiguration = function () { return this.__c; };
    X.getCurrentTexture = function () { const c = this.canvas; if (!this.__t || this.__t.width !== c.width || this.__t.height !== c.height) { this.__t?.destroy(); this.__t = this.__c.device.createTexture({ size: [c.width, c.height], format: this.__c.format, usage: 0x10 | 0x1 | 0x4 }); } return this.__t; };
  }
};

export async function open(browser, url, { w = 640, h = 360, count = true, mute = false, limit = 420, say = () => {}, before, context } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, ...context }), problems = new Map(), t0 = Date.now();
  const note = (k, t) => { const s = `${k}: ${t.replace(/http:\/\/127[^/]*\//g, '/').slice(0, 300)}`; problems.set(s, (problems.get(s) ?? 0) + 1); };
  page.on('pageerror', (e) => note('PAGEERR', e.message)); page.on('crash', () => note('PAGEERR', 'the page crashed'));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) note(m.type(), m.text()); }); page.on('requestfailed', (r) => note('failed', r.url() + ' ' + r.failure()?.errorText));
  await page.addInitScript(clock); if (count) await page.addInitScript(counters); if (count && mute) await page.addInitScript(() => { window.__gpu.mute = true; }); if (before) await page.addInitScript(before);
  await page.goto(url, { waitUntil: 'commit' });
  const times = {}; let r;
  for (let k = 0; ; k++) {
    r = await Promise.race([page.evaluate(() => ({ boot: document.getElementById('boot')?.innerText.replace(/\s+/g, ' ').slice(0, 90) ?? null, chunks: window._world?.chunks?.size ?? 0, run: !!window.__bootRan })), new Promise((ok) => setTimeout(ok, 4000, null))]).catch(() => null);
    if (r?.run) times.module ??= Date.now() - t0; if (r?.chunks) times.firstChunk ??= Date.now() - t0;
    if (r && r.run && r.boot === null) { times.playable = Date.now() - t0; break; }
    if (k % 20 === 0) say(r); if (Date.now() - t0 > limit * 1000) { times.failed = r?.boot ?? 'no answer'; break; } await page.waitForTimeout(500);
  }
  return { page, problems, times };
}
