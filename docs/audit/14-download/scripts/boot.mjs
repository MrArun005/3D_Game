/** One visit in a real Chromium: every request until the player can move, then (optionally) a drive, then a second visit.
 *  node boot.mjs <port> <out.json> [--stub] [--phone] [--q='?quality=low'] [--drive=600] [--second] [--wait=60] [--shots=dir]
 *  --stub: WebGL draw calls do nothing, so this machine's lack of a GPU does not decide the time. Loading, parsing, building and uploading are real.
 *  "Playable": the loading card is on its way out, a key was pressed, and the car has then moved 0.5 m. */
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { chromium, devices } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [port, file, ...rest] = process.argv.slice(2), opt = Object.fromEntries(rest.map((a) => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=') || true]; }));
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--ignore-certificate-errors', '--autoplay-policy=no-user-gesture-required'];
const b = await chromium.launch({ headless: true, args });
const ctx = await b.newContext({ ignoreHTTPSErrors: true, ...(opt.phone ? { ...devices['iPhone 15 landscape'], defaultBrowserType: undefined } : { viewport: { width: 1280, height: 720 } }) });
await ctx.addInitScript(({ stub }) => {
  if (stub) { const P = WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer', 'generateMipmap', 'readPixels']) P[k] = function () {}; }
  window.__m = {}; const T = window.__tex = { n: 0, bytes: 0, by: {} };
  const P = WebGL2RenderingContext.prototype, wrap = (k, f) => { const o = P[k]; P[k] = function (...a) { try { f.call(this, a); } catch { /* counting only */ } return o.apply(this, a); }; };
  wrap('compressedTexSubImage2D', (a) => { const n = a[7]?.byteLength ?? 0; T.compressed = (T.compressed ?? 0) + n; }); wrap('compressedTexImage2D', (a) => { T.compressed = (T.compressed ?? 0) + (a[6]?.byteLength ?? 0); });
  const px = { 0x8058: 4, 0x8C43: 4, 0x881A: 8, 0x8814: 16, 0x8229: 1, 0x822B: 2, 0x8D7C: 4, 0x8051: 3, 0x822D: 2, 0x822E: 4, 0x8230: 8, 0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x8C3A: 4, 0x8D70: 16, 0x8235: 4, 0x8236: 4 };
  wrap('texStorage2D', function (a) { const [, lv, f, w, h] = a; let n = 0; for (let l = 0; l < lv; l++) { const W = Math.max(1, w >> l), H = Math.max(1, h >> l); n += px[f] ? W * H * px[f] : Math.ceil(W / 4) * Math.ceil(H / 4) * ([0x8D64, 0x9274, 0x9275, 0x83F0, 0x83F1].includes(f) ? 8 : 16); } T.n++; T.bytes += n; const k = '0x' + f.toString(16) + (px[f] ? ' raw' : ' block') + ' ' + w + 'x' + h; (T.by[k] ??= [0, 0])[0]++; T.by[k][1] += n; });
  wrap('bufferData', (a) => { T.buf = (T.buf ?? 0) + (typeof a[1] === 'number' ? a[1] : a[1]?.byteLength ?? 0); });
  const t = setInterval(() => { const d = document.getElementById('boot'), m = document.getElementById('bootmsg')?.textContent; if (m && !(m in window.__m)) window.__m[m] = Math.round(performance.now());
    if (!window.__open && window.car && (!d || d.classList.contains('out'))) { window.__open = performance.now(); window.__x0 = [car.x, car.z]; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true })); }
    if (window.__open && !window.__play && Math.hypot(car.x - __x0[0], car.z - __x0[1]) > 0.5) { window.__play = performance.now(); window.__tex0 = JSON.parse(JSON.stringify(T)); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true })); clearInterval(t); } }, 50);
}, { stub: !!opt.stub });
async function visit(name, drive) {
  /* storage is counted in the page after the game's loop is stopped */
  const page = await ctx.newPage(), errors = [], net = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 200))); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 160)); });
  const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable'); const live = new Map();
  cdp.on('Network.requestWillBeSent', (e) => live.set(e.requestId, { u: e.request.url.replace(/^https:\/\/localhost:\d+\/nightfall-drive\//, ''), m: e.request.method, t0: e.timestamp, by: e.initiator.type, from: e.initiator.stack?.callFrames?.slice(0, 1).map((c) => c.url.split('/').pop() + ':' + c.functionName).join() }));
  cdp.on('Network.responseReceived', (e) => { const r = live.get(e.requestId); if (r) Object.assign(r, { st: e.response.status, sw: e.response.fromServiceWorker, disk: e.response.fromDiskCache, src: e.response.serviceWorkerResponseSource }); });
  cdp.on('Network.loadingFinished', (e) => { const r = live.get(e.requestId); if (r) { r.t1 = e.timestamp; r.n = e.encodedDataLength; net.push(r); } }); cdp.on('Network.loadingFailed', (e) => { const r = live.get(e.requestId); if (r) { r.t1 = e.timestamp; r.fail = e.errorText; net.push(r); } });
  const T0 = Date.now(); await page.goto(`https://localhost:${port}/nightfall-drive/${opt.q ?? ''}`, { waitUntil: 'commit' }); const lim = Date.now() + 1000 * (opt.limit ?? 600);
  let s; while (Date.now() < lim) { await new Promise((r) => setTimeout(r, 1000)); s = await Promise.race([page.evaluate(() => ({ play: window.__play, open: window.__open })).catch(() => null), new Promise((r) => setTimeout(() => r(null), 60000))]); if (opt.say) console.log(((Date.now() - T0) / 1000).toFixed(0), JSON.stringify(await Promise.race([page.evaluate(() => [Object.keys(window.__m).pop(), window._world?.chunks?.size, !!window.__open, window.car?.x]).catch(String), new Promise((r) => setTimeout(() => r('busy'), 900))]))); if (s?.play) break; }
  const legs = []; if (drive) legs.push(...await drive(page)); else await new Promise((r) => setTimeout(r, 1000 * (opt.wait ?? 30)));
  if (opt.shots) await page.screenshot({ path: `${opt.shots}/${name}.png` }).catch(() => {});
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; }); console.log('stopped'); // the picture may stand still while we count
  const end = await page.evaluate(async () => { const est = await navigator.storage.estimate(), sizes = {}; for (const k of await caches.keys()) { const c = await caches.open(k); let n = 0, by = 0; const files = []; for (const r of await c.keys()) { const v = await c.match(r), l = (await v.blob()).size; n++; by += l; files.push(new URL(r.url).pathname.replace('/nightfall-drive/', '')); } sizes[k] = { n, by, files }; }
    return { origin: performance.timeOrigin, open: window.__open, play: window.__play, phases: window.__m, tex0: window.__tex0, tex: window.__tex, est: { usage: est.usage, detail: est.usageDetails, quota: est.quota }, caches: sizes, quality: document.querySelector('.quality b')?.textContent, heap: performance.memory?.usedJSHeapSize, backend: window._world?.chunks?.size }; });
  await page.close(); const z = Math.min(...[...live.values()].map((r) => r.t0)); const rows = [...live.values()].map((r) => ({ ...r, t0: Math.round((r.t0 - z) * 1000), t1: r.t1 ? Math.round((r.t1 - z) * 1000) : null })).filter((r) => !r.u.startsWith('blob:') && !r.u.startsWith('data:'));
  return { name, T0, ...end, legs, errors: [...new Set(errors)].slice(0, 30), net: rows };
}
const driver = opt.drive && (async (page) => (await import('./drive.mjs')).default(page, +opt.drive));
const R = { opt, visits: [await visit('first', driver)] }; if (opt.second) R.visits.push(await visit('second'));
fs.writeFileSync(file, JSON.stringify(R)); for (const v of R.visits) console.log(file, v.name, 'open', Math.round(v.open), 'play', Math.round(v.play), 'requests', v.net.length, 'phases', JSON.stringify(v.phases).slice(0, 900), v.errors.slice(0, 5)); await b.close();
