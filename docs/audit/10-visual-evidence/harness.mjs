// The game under a stepped clock: used by remake.mjs. Serves a finished build, boots it in headless Chromium
// (software WebGL by default), then moves time by hand, so a picture or a film is the same however slow drawing is.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const load = () => { for (const p of [process.env.PLAYWRIGHT, 'playwright', '/opt/node22/lib/node_modules/playwright']) if (p) try { return require(p); } catch { /* next */ } throw new Error('playwright not found: set PLAYWRIGHT'); };
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', wasm: 'application/wasm', webmanifest: 'application/manifest+json', glb: 'model/gltf-binary' };
export const serve = (dist, port, base = '/nightfall-drive/') => new Promise((ok) => {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (!p.startsWith(base)) { r.writeHead(404); return r.end(); }
    p = path.join(dist, p.slice(base.length) || 'index.html'); if (!p.startsWith(path.resolve(dist)) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('404'); }
    r.writeHead(200, { 'content-type': MIME[p.split('.').pop()] ?? 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
  }).listen(port, () => ok({ url: `http://localhost:${port}${base}`, close: () => s.close() }));
});
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
const GPU = ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];

/** Everything the shots need inside the page. Runs before the game does. */
function inPage() {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), q = [], timers = new Map();
  const ST = window.setTimeout.bind(window), CT = window.clearTimeout.bind(window), SI = window.setInterval.bind(window), CI = window.clearInterval.bind(window);
  let on = false, vt = 0, drift = 0, id = 1e9, seed = 7;
  performance.now = () => (on ? vt + (drift = Math.min(drift + 0.0002, 12)) : now());
  window.requestAnimationFrame = (cb) => (on ? q.push(cb) : raf(cb));
  window.setTimeout = (cb, ms = 0, ...a) => { if (!on || typeof cb !== 'function') return ST(cb, ms, ...a); timers.set(++id, { due: vt + Math.max(0, +ms || 0), cb, a }); return id; };
  window.clearTimeout = (i) => { if (!timers.delete(i)) CT(i); };
  window.setInterval = (cb, ms = 0, ...a) => { if (!on || typeof cb !== 'function') return SI(cb, ms, ...a); const every = Math.max(1, +ms || 1); timers.set(++id, { due: vt + every, cb, a, every }); return id; };
  window.clearInterval = (i) => { if (!timers.delete(i)) CI(i); };
  Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let D = 0, N = 0; const V = window.V = { errors: [], cam: null, each: null, seed: (n) => { seed = n | 0; }, get t() { return vt; } };
  V.hold = () => { vt = now(); on = true; };
  V.step = (ms) => {
    vt += ms; drift = 0;
    for (const [i, t] of [...timers]) if (t.due <= vt) { if (t.every) t.due += t.every; else timers.delete(i); try { t.cb(...t.a); } catch (e) { V.errors.push('timer ' + e.message); } }
    D = N = 0; for (const cb of q.splice(0)) try { cb(vt); } catch (e) { V.errors.push('raf ' + e.message); } if (D) V.last = { draws: D, tris: Math.round(N) };
  };
  V.key = (code, down) => { const o = { code, key: code.replace(/^(Key|Digit)/, '').toLowerCase(), bubbles: true, cancelable: true }; (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', o)); };
  V.ground = (x, z) => window.district?.elevationAt?.(x, z) ?? 0;
  /** A lens of our own over the game's: { pos, look, fov } in metres, or a function giving one each frame. */
  V.lens = () => {
    if (!V.cam || window.photo?.on) return; const c = window.__camera, o = typeof V.cam === 'function' ? V.cam() : V.cam; if (!o) return;
    c.position.set(...o.pos); c.lookAt(...o.look); const f = o.fov ?? 50; if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  };
  /** Ahead / up / to the right of something with x, z, yaw: a point in the world. */
  V.by = (o, a, u, r, y) => { const c = Math.cos(o.yaw), s = Math.sin(o.yaw); return [o.x + c * a + s * r, (y ?? V.ground(o.x, o.z)) + u, o.z - s * a + c * r]; };
  V.ready = () => {
    const wrap = (o, k) => { const f = o[k].bind(o); o[k] = (...a) => { const r = f(...a); V.lens(); return r; }; };
    wrap(window.__chase(), 'update'); wrap(window.onFoot, 'update'); if (window._cast) wrap(window._cast, 'frame');
    const st = document.createElement('style'); st.textContent = 'body.v-clean>*:not(#gl):not([data-engine]){visibility:hidden!important}'; document.head.append(st);
  };
  /* Draws and triangles counted on the graphics API itself: photo.line() at a23e3a4 counts the city's chunks twice on WebGL.
     `V.mute` drops the draws once counted, for a run that wants the numbers and no picture. */
  V.last = { draws: 0, tris: 0 };
  const G = WebGL2RenderingContext.prototype, add = (mode, n, k = 1) => { D++; if (mode === 4) N += (n / 3) * k; };
  for (const [name, f] of [['drawElements', (m, n) => add(m, n)], ['drawArrays', (m, _, n) => add(m, n)], ['drawElementsInstanced', (m, n, _t, _o, k) => add(m, n, k)], ['drawArraysInstanced', (m, _, n, k) => add(m, n, k)]]) { const o = G[name]; G[name] = function (...a) { f(...a); if (!V.mute) return o.apply(this, a); }; }
  /* A multi-draw is one draw of many parts. */
  const X = G.getExtension; G.getExtension = function (n) {
    const e = X.call(this, n); if (n !== 'WEBGL_multi_draw' || !e || e.seen) return e; e.seen = true;
    const many = (name, ci, ki, li) => { const o = e[name].bind(e); e[name] = (...a) => { const b = D; for (let i = 0; i < a[li]; i++) add(a[0], a[ci][a[ci + 1] + i], ki ? a[ki][a[ki + 1] + i] : 1); D = b + 1; if (!V.mute) o(...a); }; };
    many('multiDrawElementsWEBGL', 1, 0, 6); many('multiDrawElementsInstancedWEBGL', 1, 6, 8); many('multiDrawArraysWEBGL', 3, 0, 5); many('multiDrawArraysInstancedWEBGL', 3, 5, 7); return e;
  };
  /* Pictures nobody will see are not drawn, from the very first frame: only what is baked into a texture (sky, car reflections) is. */
  /* One drawn pixel to a screen pixel, as on a player's 1080p screen: ?res=1 says so, but at a23e3a4 it draws 3,840 across whatever the number. */
  let R = null; V.skip = true;
  Object.defineProperty(window, 'renderer', { configurable: true, get: () => R, set: (v) => { R = v; const r = v.render.bind(v), pr = v.setPixelRatio.bind(v); v.setPixelRatio = () => pr(1); v.setPixelRatio(); v.render = (...a) => { if (!V.skip || v.getRenderTarget()) return r(...a); }; } });
  /** Photo mode's camera, which the city streams round, set to look from one point at another. */
  V.photo = (pos, look, fov = 58) => {
    const P = window.photo, c = window.__camera; if (!P.on) P.enter(); c.position.set(...pos); c.lookAt(...look); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const d = c.getWorldDirection(c.position.clone()); P.yaw = Math.atan2(d.x, d.z); P.pitch = Math.asin(d.y);
  };
  /** The street without the parts that would get in the way of a repeatable picture. */
  V.calm = () => { const T = window.__traffic(); T.wanted = 0; };
}

export async function boot({ url, query, W = 1920, H = 1080, gpu = false, log = console.log }) {
  const t0 = Date.now(), say = (...a) => log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a), errors = [];
  const b = await load().chromium.launch({ channel: 'chromium', headless: true, args: gpu ? GPU : GL });
  const page = await b.newPage({ viewport: { width: 480, height: 270 } });      // small while it loads: every loading frame is drawn too
  page.setDefaultTimeout(900000);
  const note = (t) => { if (!errors.includes(t) && errors.length < 60) { errors.push(t); say('!', t.slice(0, 260)); } };
  page.on('pageerror', (e) => note('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') note('console ' + m.text().slice(0, 300)); });
  await page.addInitScript(inPage);
  await page.addInitScript(() => { try { localStorage.setItem('hb.first.off', '1'); localStorage.setItem('hb.muted', '1'); } catch { /* none */ } });
  await page.goto(url + query, { waitUntil: 'load', timeout: 300000 });
  for (let k = 0; ; k++) {
    const r = await Promise.race([page.evaluate(() => ({ boot: document.getElementById('boot')?.innerText.replace(/\s+/g, ' ').slice(0, 90) ?? null, chunks: window._world?.chunks?.size ?? 0 })), new Promise((ok) => setTimeout(() => ok(null), 5000))]);
    if (r && r.boot === null && r.chunks >= 4) break; if (k % 10 === 0) say(JSON.stringify(r));
    if (Date.now() - t0 > 1500000) throw new Error('never booted'); await page.waitForTimeout(1000);
  }
  /* From here time is ours. Nothing is drawn until the people are in: what is left is download, unpacking and shaders. */
  await page.evaluate(() => { V.hold(); V.ready(); document.body.classList.add('v-clean'); });
  const step = (n, ms = 1000 / 30, skip = false) => page.evaluate(async ([n, ms, skip]) => { V.skip = skip; for (let i = 0; i < n; i++) { V.each?.(); V.step(ms); await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); } V.skip = false; }, [n, ms, skip]);
  for (let k = 0; k < 600; k++) {
    await step(2, 33, true); const r = await page.evaluate(() => [!!window._crowd?.bodies, !!window._people, !!window.onFoot.character?.ready, window._world.chunks.size]);
    if (k % 60 === 0) say('settling', JSON.stringify(r)); if (r[0] && r[1] && r[2] && r[3] >= 9) break; await page.waitForTimeout(250);
  }
  say('booted', await page.evaluate(() => JSON.stringify({ q: window.__quality?.name, chunks: window._world?.chunks?.size, webgpu: !!window.renderer.backend?.isWebGPUBackend, buf: [window.renderer.domElement.width, window.renderer.domElement.height] })));
  await page.setViewportSize({ width: W, height: H });
  return { page, browser: b, step, errors, say, close: () => b.close() };
}

/** A film: `n` frames of the page, a thirtieth of a second apart, into an mp4. */
export async function film({ page, step }, out, seconds, { fps = 30, W, H, crf = 26, before, every = 1 } = {}) {
  const ff = spawn(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps / every), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  if (W) await page.setViewportSize({ width: W, height: H }); await step(3);
  const N = Math.round(seconds * fps);
  for (let i = 0; i < N; i++) { await before?.(i / fps, i); const seen = i % every === 0; await step(1, 1000 / fps, !seen); if (!seen) continue; const j = await page.screenshot({ type: 'jpeg', quality: 92, timeout: 600000 }); if (!ff.stdin.write(j)) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
}
