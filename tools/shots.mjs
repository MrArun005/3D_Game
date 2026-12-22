// Real screenshots of the built game on a machine without a GPU (software GL, WebGL backend).
//   npx vite build && node tools/shots.mjs [filter ...]
//   node tools/shots.mjs spawn garage      only the shots whose name contains one of these
//   node tools/shots.mjs --list            their names
// Serves dist itself (vite preview on PORT) unless URL is given. PNGs go to OUT.
// env: OUT (halstead-shots in the temp folder)  PORT (4173)  URL  Q (extra query)  QUALITY (medium)
//      SCALE (1; 3 gives 3840x2160 pictures of the same framing. The game itself always draws 3840 wide, see renderScale)
//      AO (1: ambient occlusion in the shots marked `ao`; in the others it draws dark boxes round smoke and lights, see FINDINGS)
//      HUD (all | none; without it only the shots marked `hud` keep theirs)
//      BOOT_S (600) SHOT_S (600): time limits in seconds   MEM_GB (3): a fresh browser when more than this is left after a page closes
//      GL (llvmpipe | swiftshader)   PLAYWRIGHT (module path)
// Exit code 1 when a shot failed. At QUALITY=high two of these at once fill 15 GB; three lose the graphics device.
//
// How: once the city is in, the page's clock is virtual (as in record-virtual.mjs), and renderer.render is a
// no-op while the world settles, so a second of game costs a second or so and not minutes. Only the last
// few frames are really drawn. Frame times from here say nothing about frame rate: there is no GPU.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env, W = 1280, H = 720, SCALE = +(env.SCALE || 1);
const OUT = path.resolve(env.OUT || path.join(os.tmpdir(), 'halstead-shots')), PORT = +(env.PORT || 4173), BOOT = +(env.BOOT_S || 600) * 1000, SHOT = +(env.SHOT_S || 600) * 1000, MEM = +(env.MEM_GB || 3);

/* ---- the views. `go` runs in the page and may use the helpers `T` (below); then `settle` seconds of game, then
   `then` (page again), then `after` seconds more, all undrawn; then DRAWN frames are drawn and the last one is kept. */
const SHOTS = [
  { name: '01-spawn-day', hud: true, hour: 15.5, go: () => {}, settle: 3 },
  { name: '02-tokyo-night', hour: 21.5, settle: 5,     // from under the railway bridge, up the street of signs
    go: () => { const f = window.photo, c = f.camera; f.goto('little-tokyo'); c.position.set(2350, 1.7, 1441); c.lookAt(2366, 11, 1490); f.yaw = Math.atan2(16, 49); f.pitch = Math.atan2(9.3, Math.hypot(16, 49)); } },
  { name: '03-regent-street', hour: 15.5, go: () => window.__warp(2300, 1770.5, 0), settle: 6 },
  { name: '04-garage', ao: true, hour: 15.5, go: () => { const s = window._showroom, [x, z] = s.toWorld(-14.5, 0); window.T.walk(x, z, -s.angle); }, settle: 8 },
  { name: '05-store-counter', hud: true, ao: true, hour: 15.5, settle: 8,
    go: () => { const s = window._robbery.stores.list[0], p = window.T.local(s, -2.4, 2.3); window.T.walk(p[0], p[1], s.yaw(Math.PI) - 0.35); } },
  { name: '06-elevated-platform', ao: true, hour: 15.5, settle: 6, after: 1,
    go: () => { const r = window._rail, f = r.places.el.frame, p = window.T.rail(f, 52, -2.7); window.T.walk(p[0], p[1], -f.angle, 9.65); r.at = 'el'; },
    // hold until a train stands at the platform with its doors open
    until: () => { const t = window._rail.by.local.now; return t.at === 0 && t.doors > 0.9; }, wait: 200 },
  { name: '07-beach-sands', ao: true, hour: 17, settle: 8,     // on the sand in front of the terminus, looking along it with the sea on one side
    go: () => { const f = window._rail.route.sands, p = window.T.rail(f, 72, 62); window.T.walk(p[0], p[1], -f.angle - 2.75); } },
  { name: '08-on-foot-crowd', hour: 15.5, settle: 15, go: () => { window.T.key('KeyF'); },
    // stand behind the thickest knot of people, looking at it
    then: () => window.T.crowd(), after: 1.5 },
  { name: '09-police-behind', hud: true, hour: 15.5, settle: 1, go: () => window.__wanted(3),
    // stopped, they take ~22 s to come up, not always from behind; an arrest starts it again at the spawn. Two behind you, or one that has stood there 2.5 s
    until: () => { const t = window.T; if (window.__traffic().wanted < 2.5) { window.__warp(2354, 1408, -Math.PI / 2); window.__wanted(3); } t.near = t.behind(1) < 14 ? (t.near || 0) + 1 : 0; return t.behind(2) < 26 || t.near > 12; },
    wait: 240, then: () => window.T.hold('KeyQ'), after: 0.2 },
  { name: '10-cockpit', hour: 15.5, go: () => { const c = window.__chase(); while (!c.inside(window.__car())) c.cycle(); }, settle: 3 },
  { name: '11-beach-north', ao: true, hour: 17, settle: 8,     // the promenade up the coast, outside the compact map's walls
    go: () => window.T.walk(3541, 2346, Math.atan2(34, 15)) },
];
const DRAWN = 3, STEP = 1 / 30;

const args = process.argv.slice(2);
if (args.includes('--list')) { for (const s of SHOTS) console.log(s.name); process.exit(0); }
const wanted = SHOTS.filter((s) => !args.length || args.some((a) => s.name.includes(a)));
if (!wanted.length) { console.error('no shot matches; --list shows the names'); process.exit(1); }

const { chromium } = createRequire(import.meta.url)(env.PLAYWRIGHT || 'playwright');   // require: it also finds a global install
const t0 = Date.now(), say = (s) => console.log(`[${String(((Date.now() - t0) / 1000) | 0).padStart(4)} s] ${s}`), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** A page call that cannot hang the tool: the page is busy for as long as it draws. */
const within = (p, ms, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`${what}: no answer in ${(ms / 1000) | 0} s`)), Math.max(1, ms)); })]).finally(() => clearTimeout(t)); };

/** Runs before the game: the virtual clock and the helpers the shots use. */
function inPage() {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window), si = window.setInterval.bind(window), ci = window.clearInterval.bind(window);
  let on = false, vt = 0, drift = 0, id = 1e9; const q = [], timers = new Map();
  performance.now = () => { if (!on) return now(); drift = Math.min(drift + 0.0002, 12); return vt + drift; };
  window.requestAnimationFrame = (cb) => (on ? q.push(cb) : raf((t) => (on ? q.push(cb) : cb(t))));
  window.setTimeout = (cb, ms = 0, ...a) => { if (!on || typeof cb !== 'function') return st(cb, ms, ...a); timers.set(++id, { due: vt + (+ms || 0), cb, a }); return id; };
  window.clearTimeout = (i) => { if (!timers.delete(i)) ct(i); };
  window.setInterval = (cb, ms = 0, ...a) => { if (!on || typeof cb !== 'function') return si(cb, ms, ...a); const every = Math.max(1, +ms || 1); timers.set(++id, { due: vt + every, cb, a, every }); return id; };
  window.clearInterval = (i) => { if (!timers.delete(i)) ci(i); };
  const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code.replace('Key', '').toLowerCase(), bubbles: true }));
  const yawTo = (dx, dz) => Math.atan2(-dz, dx);
  window.T = {
    virtual() { if (!on) { vt = now(); drift = 0; on = true; } },
    step(ms) {
      vt += ms; drift = 0;
      for (const [i, t] of [...timers]) if (t.due <= vt) { if (t.every) t.due += t.every; else timers.delete(i); try { t.cb(...t.a); } catch (e) { console.error('timer: ' + e.message); } }
      for (const cb of q.splice(0)) cb(vt);
    },
    /** Drawing off (the world still runs) or on again. */
    draw(yes) { const r = window.renderer; if (!r) return; if (!yes && !r.__real) { r.__real = r.render; r.render = () => {}; } else if (yes && r.__real) { r.render = r.__real; r.__real = null; } },
    key(code) { key('keydown', code); key('keyup', code); },
    hold(code) { key('keydown', code); },
    local: (s, lx, lz) => [s.x + lx * s.ca - lz * s.sa, s.z + lx * s.sa + lz * s.ca],
    rail: (f, u, v) => [f.x + u * f.c - v * f.s, f.z + u * f.s + v * f.c],
    /** On foot at a place, looking along `yaw`; the car is left where it was. */
    walk(x, z, yaw, y = null) {
      const me = window.onFoot;
      if (!me.active) me.exit(window.__car());
      const d = window.district; Object.assign(me, { x, z, yaw, camYaw: yaw, camPitch: 0.08, vx: 0, vz: 0, vy: 0, isGrounded: true, camSnap: true, boom: undefined, door: null });
      me.y = me.groundY = y ?? d.elevationAt(x, z) ?? 0;
    },
    crowd() {
      const live = window._crowd.people.filter((p) => p.live && !p.down), near = (p, r) => live.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < r).length;
      const best = live.sort((a, b) => near(b, 9) - near(a, 9))[0]; if (!best) throw new Error('nobody on the pavements');
      const me = window.onFoot, to = yawTo(best.x - me.x, best.z - me.z);
      // from here or a little round to the side, wherever fewest people stand between the lens and your back
      const inWay = (a) => near({ x: best.x - Math.cos(a) * 8, z: best.z + Math.sin(a) * 8 }, 3.6);
      const a = [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1].map((d) => to + d).sort((p, q) => inWay(p) - inWay(q))[0];
      window.T.walk(best.x - Math.cos(a) * 5, best.z + Math.sin(a) * 5, a);
    },
    /** How far the n-th nearest cruiser behind the car is. */
    behind(n) {
      const c = window.__car(), fx = Math.cos(c.yaw), fz = -Math.sin(c.yaw);
      return window.__traffic().police.filter((p) => p.live).map((p) => { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz); return -(dx * fx + dz * fz) / d > 0.7 ? d : 999; }).sort((a, b) => a - b)[n - 1] ?? 999;
    },
  };
}

/* ---- the server ---- */
let server = null, url = env.URL;
if (!url) {
  if (!fs.existsSync(path.join(root, 'dist/index.html'))) { console.error('no dist: run `npm run build` first'); process.exit(1); }
  server = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  url = `http://localhost:${PORT}/`;
  let up = false;
  for (let i = 0; i < 60 && !up && server.exitCode === null; i++) { up = await fetch(url).then((r) => r.ok, () => false); if (!up) await sleep(500); }
  if (!up || server.exitCode !== null) { console.error(`vite preview did not start on ${PORT} (is the port taken? set PORT or URL)`); server.kill(); process.exit(1); }
}

/* ---- the browser ---- */
const soft = (env.GL || 'llvmpipe') === 'llvmpipe'
  ? { args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'], env: { ...env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' } }
  : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
let browser = null, errors = [];
const query = `?debug&webgl&nodrs&nofirst&novoice&quality=${env.QUALITY || 'medium'}&time=15.5${env.Q || ''}`;
/** Memory of this process's own children (the browser's), GB. */
function memory() {
  const kids = new Map(), rss = new Map(); let sum = 0;
  for (const p of fs.readdirSync('/proc').filter((n) => /^\d+$/.test(n))) try {
    const s = fs.readFileSync(`/proc/${p}/status`, 'utf8'), pp = +/PPid:\s+(\d+)/.exec(s)[1];
    rss.set(+p, +(/VmRSS:\s+(\d+)/.exec(s)?.[1] || 0)); if (!kids.has(pp)) kids.set(pp, []); kids.get(pp).push(+p);
  } catch { /* gone meanwhile */ }
  const walk = (p) => { sum += rss.get(p) || 0; for (const k of kids.get(p) || []) walk(k); };
  for (const k of kids.get(process.pid) || []) walk(k);
  return sum / 1048576;
}
async function shut() { const b = browser; browser = null; if (b) await within(b.close(), 15000, 'close').catch(() => {}); }

async function boot(s) {
  browser ??= await chromium.launch({ channel: 'chromium', headless: true, ...soft });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE });   // a page of its own, with empty storage
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('uncaught: ' + e.message.slice(0, 300)));
  page.on('crash', () => errors.push('the page crashed'));
  await page.addInitScript(inPage);
  const end = Date.now() + BOOT, left = () => end - Date.now();
  await page.goto(url + query + (env.AO && s.ao ? '&ao' : ''), { waitUntil: 'load', timeout: BOOT });
  for (;;) {                                           // not drawn: the first ring of blocks is only built
    if (left() < 0) throw new Error('boot: the city was not in within the limit');
    const s = await within(page.evaluate(() => { window.T.draw(false); return { city: !!window._world?.district, chunks: window._world?.chunks?.size ?? 0, boot: !!document.getElementById('boot'), warp: !!window.__warp }; }), left(), 'boot');
    if (s.city && s.warp && s.chunks >= 9 && !s.boot) break;
    await sleep(500);
  }
  await page.evaluate(() => { window.T.virtual(); window.T.key('KeyW'); });   // the opening ends at the first key
  await run(page, 3, left);
  say(`booted, ${memory().toFixed(1)} GB`);
  return page;
}

/** `seconds` of game, undrawn, with real time left over for downloads. */
async function run(page, seconds, left, until = null) {
  for (let t = 0; t < seconds; t += STEP * 6) {
    if (left() < 0) throw new Error('out of time while the world settled');
    const ok = await within(page.evaluate(([n, ms, u]) => { for (let i = 0; i < n; i++) window.T.step(ms); return u ? !!(0, eval)(`(${u})`)() : false; }, [6, STEP * 1000, until && String(until)]), left(), 'settle');
    if (ok) return true;
    await sleep(60);
  }
  return !until;
}

async function take(page, s) {
  const end = Date.now() + SHOT, left = () => end - Date.now(), call = (f, a) => within(page.evaluate(f, a), left(), s.name);
  await call((h) => { window.T.draw(false); window.__rain(false); window.__time(h); }, s.hour);
  await call(s.go);
  await run(page, s.settle, left);
  await within(page.waitForLoadState('networkidle', { timeout: Math.min(30000, left()) }).catch(() => {}), left(), s.name);
  await run(page, 1, left);
  if (s.until && !await run(page, s.wait, left, s.until)) throw new Error('what it waits for never came');
  if (s.then) await call(s.then);
  if (s.after) await run(page, s.after, left);
  if (env.HUD === 'none' || (env.HUD !== 'all' && !s.hud)) await call(() => {      // everything the game lays over its canvas, whatever its name
    const c = document.createElement('style'); c.textContent = 'body > *:not(#gl) { visibility: hidden !important } body > * * { visibility: inherit !important }'; document.head.append(c); });
  await call((h) => { window.__time(h); window.T.draw(true); }, s.hour);
  for (let i = 0; i < DRAWN; i++) { await call((ms) => window.T.step(ms), STEP * 1000); await sleep(100); }
  const line = await call(() => { const q = window.stats.snapshot, g = document.getElementById('gl'); return { size: `${g.width}x${g.height}`, draws: q.draws + (q.bundledDraws || 0), tris: q.tris + (q.bundledTris || 0), chunks: window._world.chunks.size }; });
  await page.screenshot({ path: path.join(OUT, s.name + '.png'), timeout: Math.max(1000, left()) });
  if (errors.some((e) => /Device Lost|page crashed/.test(e))) throw new Error('the graphics device was lost (out of memory?), so the picture is empty');
  return line;
}

/* ---- the run ---- */
fs.mkdirSync(OUT, { recursive: true });
let failed = 0, page = null;
const stop = async (code) => { await shut(); server?.kill(); process.exit(code); };
process.on('SIGINT', () => stop(130)); process.on('SIGTERM', () => stop(143));
for (const s of wanted) {
  const t = Date.now(); errors = [];
  try {
    /* Every shot starts from a fresh page (no stars, no car left in the road, no key still held), in the same
       browser until what is left of the pages before has grown too much. */
    if (page) { await within(page.context().close(), 20000, 'close'); page = null; await sleep(500); }
    if (browser && memory() > MEM) { say(`${memory().toFixed(1)} GB: a fresh browser`); await shut(); }
    page = await boot(s);
    const r = await take(page, s);
    say(`OK   ${s.name}  ${r.draws} draws  ${(r.tris / 1e6).toFixed(2)}M triangles  ${r.chunks} chunks  drawn at ${r.size}  ${errors.length} console errors  ${((Date.now() - t) / 1000) | 0} s  ${memory().toFixed(1)} GB`);
  } catch (e) {
    failed++; say(`FAIL ${s.name}: ${e.message.split('\n')[0]}`); await shut(); page = null;
  }
  for (const [m, n] of errors.reduce((q, e) => q.set(e, (q.get(e) || 0) + 1), new Map())) console.log(`        ${n}x ${m}`);
}
say(`${wanted.length - failed} of ${wanted.length} shots in ${OUT}`);
await stop(failed ? 1 : 0);
