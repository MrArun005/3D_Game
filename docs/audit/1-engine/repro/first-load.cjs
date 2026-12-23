// A first visit to the public edition: which files, when, and what ends up on the card. Own check of 14-02, 14-03, 14-06, 14-16.
//   build as .github/workflows/pages.yml does, then: NODE_PATH=<playwright> node first-load.cjs <dist> <out.json> [preset] [hop]
// The files are priced afterwards by price-load.sh with what the LIVE site says it sends for each. Times are this machine's.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const [dist, out, preset = 'balanced', hop] = process.argv.slice(2), P = '/nightfall-drive/', log = []; let T0 = Date.now(), phase = 'boot';
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', glb: 'model/gltf-binary', ktx2: 'image/ktx2', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), n = p.slice(P.length) || 'index.html', f = path.join(dist, n), ok = p.startsWith(P) && fs.existsSync(f) && fs.statSync(f).isFile();
  log.push({ n, t: Date.now() - T0, phase, raw: ok ? fs.statSync(f).size : 0, miss: ok ? undefined : 1 }); if (!ok) { r.writeHead(404, { 'content-type': 'text/plain' }); return r.end('no'); }
  r.writeHead(200, { 'content-type': T[n.split('.').pop()] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }); fs.createReadStream(f).pipe(r); });
const probe = () => { // every byte of texture storage made less every one freed, by where the pixels came from
  const g = WebGL2RenderingContext.prototype, B = { 0x8229: 1, 0x8058: 4, 0x8c43: 4, 0x881a: 8, 0x8814: 16, 0x81a6: 4, 0x8cac: 4, 0x88f0: 4, 0x8c3a: 4, 0x822b: 2, 0x822d: 2, 0x822f: 4, 0x822e: 4, 0x81a5: 2, 0x8230: 8 }, K = (f) => ([0x83f0, 0x83f1, 0x8c4c, 0x8c4d, 0x9274, 0x9275, 0x8dbb].includes(f) ? 0.5 : (f >= 0x83f0 && f <= 0x83f3) || (f >= 0x8c4e && f <= 0x8c4f) || (f >= 0x8e8c && f <= 0x8e8f) || (f >= 0x93b0 && f <= 0x93df) || (f >= 0x9270 && f <= 0x9279) || f === 0x8dbd ? 1 : B[f] ?? (window.TX.odd.add(f), 4));
  const TX = window.TX = { live: new Map(), odd: new Set() }, bound = new Map(); let unit = 0; const key = (t) => unit + ':' + (t >= 0x8515 && t <= 0x851a ? 0x8513 : t), cur = (t) => TX.live.get(bound.get(key(t)));
  const wrap = (n, f) => { const o = g[n]; g[n] = function (...a) { f.apply(this, a); return o.apply(this, a); }; };
  wrap('activeTexture', (u) => { unit = u; }); wrap('bindTexture', (t, x) => { bound.set(key(t), x); if (x && !TX.live.has(x)) TX.live.set(x, { b: 0, kind: 'target' }); }); wrap('deleteTexture', (x) => { TX.live.delete(x); });
  const size = (l, f, w, h, d) => { let s = 0; for (let i = 0; i < l; i++) s += Math.max(1, w >> i) * Math.max(1, h >> i) * d * K(f); return s; };
  wrap('texStorage2D', (t, l, f, w, h) => { const c = cur(t); if (c) { c.b = size(l, f, w, h, t === 0x8513 ? 6 : 1); c.s = w + 'x' + h; } }); wrap('texStorage3D', (t, l, f, w, h, d) => { const c = cur(t); if (c) { c.b = size(l, f, w, h, d); c.s = w + 'x' + h + 'x' + d; } });
  const kind = (t, s) => { const c = cur(t); if (c && s && typeof s === 'object') c.kind = s instanceof HTMLCanvasElement || (window.OffscreenCanvas && s instanceof OffscreenCanvas) ? 'canvas' : ArrayBuffer.isView(s) ? 'data' : 'picture'; };
  wrap('texSubImage2D', (t, ...a) => kind(t, a[a.length - 1] && typeof a[a.length - 1] === 'object' ? a[a.length - 1] : a[7])); wrap('compressedTexSubImage2D', (t) => { const c = cur(t); if (c) c.kind = 'compressed'; });
  wrap('texImage2D', (t, l, f, w, h, ...a) => { const c = cur(t); if (c && typeof w === 'number' && l === 0) { c.b = w * h * 4; c.s = w + 'x' + h; } });
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) g[n] = () => {}; };   // nothing is drawn: uploads and downloads are what is counted
srv.listen(0, async () => {
  const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'], env: { ...process.env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' } });
  const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), url = `http://localhost:${srv.address().port}${P}?webgl&debug&nowarm&quality=${preset}`; const res = { preset, visits: [] };
  for (const name of hop === 'twice' ? ['first', 'second'] : ['first']) {
    const p = await c.newPage(); p.setDefaultTimeout(500000); await p.addInitScript(probe); T0 = Date.now(); phase = name + ':boot'; const v = { name };
    await p.goto(url, { waitUntil: 'commit' }); await p.waitForFunction(() => { const e = document.getElementById('boot'); return !e || e.classList.contains('gone'); }, null, { polling: 500 }); v.cardGone = Date.now() - T0; phase = name + ':after'; console.log(name, 'card gone', v.cardGone);
    const count = () => p.evaluate(() => { const by = {}, m = window.renderer.info.memory; let all = 0; for (const x of window.TX.live.values()) { const o = by[x.kind] ??= { n: 0, MB: 0 }; o.n++; o.MB += x.b / 1e6; all += x.b / 1e6; } return { all, by, threeSays: m.texturesSize / 1e6, odd: [...window.TX.odd], big: [...window.TX.live.values()].filter((x) => x.b > 9e6).map((x) => [x.kind, x.s, +(x.b / 1e6).toFixed(1)]) }; });
    await p.waitForTimeout(25000); v.gpu25s = await count(); await p.waitForTimeout(name === 'first' ? 45000 : 0); v.gpu70s = await count();
    console.log(JSON.stringify(v));
    if (hop === 'hop') for (const [i, [x, z]] of [[2354, 1408], [1300, 1400], [500, 700], [2900, 700], [3700, 1550], [2300, 2300], [1300, 2400], [3300, 2600]].entries()) { phase = 'hop' + i; await p.evaluate(([x, z]) => { const k = window.__car(); k.x = x; k.z = z; k.vx = k.vz = 0; }, [x, z]); await p.waitForTimeout(9000); }
    if (hop === 'hop') { v.gpuAfterHops = await count(); console.log(JSON.stringify(v.gpuAfterHops)); }
    res.visits.push(v); res.log = log; fs.writeFileSync(out, JSON.stringify(res)); await p.close();
  }
  await b.close(); srv.close(); });
