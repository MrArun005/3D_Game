// 1-22: the travel cards, /tp and the raceway card, pressed on foot, on a bicycle, aboard a train. node cross1-travel.mjs <built dist> webgl [full] [shots dir]
// Harness taken from tools/on-foot-check.mjs of review/batch-1 (570c9d9).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const D = path.resolve(process.argv[2]), GPU = process.argv[3] === 'webgpu';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.wasm': 'application/wasm' };
const srv = http.createServer((q, s) => { let f = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', type[path.extname(f)] ?? 'application/octet-stream'); fs.createReadStream(f).pipe(s); }).listen(0);
const b = await chromium.launch({ channel: 'chromium', env: GPU ? process.env : { ...process.env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' },
  args: ['--ignore-gpu-blocklist', ...(GPU ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-gl=angle', '--use-angle=gl-egl'])] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } }); p.setDefaultTimeout(600000);
const t0 = Date.now(), log = new Map(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a), note = (t) => log.set(t.slice(0, 220), (log.get(t.slice(0, 220)) ?? 0) + 1);
p.on('console', (m) => m.type() === 'error' && note(m.text())); p.on('pageerror', (e) => note('PAGE ' + e.message)); p.on('crash', () => { console.log('PAGE CRASHED'); process.exit(1); });
if (GPU) await p.addInitScript(() => {      // no swap chain in headless (tools/webgpu-check.mjs)
  const C = GPUCanvasContext.prototype; C.configure = function (c) { this.__c = c; }; C.getConfiguration = function () { return this.__c; };
  C.getCurrentTexture = function () { const c = this.canvas, d = this.__c.device; if (!this.__t || this.__t.width !== c.width || this.__t.height !== c.height) { this.__t?.destroy(); this.__t = d.createTexture({ size: [c.width, c.height], format: this.__c.format, usage: 0x10 | 0x1 | 0x4 }); } return this.__t; };
  const R = GPUAdapter.prototype.requestDevice; GPUAdapter.prototype.requestDevice = async function (...a) { const d = await R.apply(this, a); d.addEventListener('uncapturederror', (e) => console.error('GPUERR ' + e.error.message)); return d; };
});
await p.addInitScript(() => { window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 4); window.cancelAnimationFrame = clearTimeout;      // headless hands out one tick a second when little is drawn
  let r; Object.defineProperty(window, 'renderer', { configurable: true, get: () => r, set(v) { r = v; const s = v.setPixelRatio; v.setPixelRatio = function () { return s.call(this, 1); }; v.setPixelRatio(1);
  const d = v.render; window.drawn = 1; v.render = function (...a) { if ((window.ticks ?? 0) % drawn) return; return d.apply(this, a); }; } }); });      // a software card draws two pictures a second: after boot only every 12th is drawn, the game runs every frame
await p.goto(`http://localhost:${srv.address().port}/?debug&quality=low&nofirst${process.argv[4]==='full'?'&fullmap':process.argv[4]==='compact'?'&compact':''}&${GPU ? '' : 'webgl'}`, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window._world?.chunks?.size >= 9 && window._rail && window._bikes && window._dispatch && !document.querySelector('#boot'), null, { timeout: 600000 });
await p.evaluate(() => {
  drawn = 40; const w = _world, up = w.update; window.car = __car(); window.ticks = 0; window.gt = 0; window.order = []; window.each = null; let last = performance.now(); const live = new Set(w.chunks.values());
  w.update = function (...a) { const n = performance.now(); gt += Math.min(0.05, (n - last) / 1000); last = n; ticks++; const r = up.apply(this, a); for (const [k, g] of w.chunks) if (!live.has(g)) { live.add(g); order.push(k); } for (const g of live) if (![...w.chunks.values()].includes(g)) live.delete(g); each?.(a); return r; };
  window.cell = (x, z) => `${Math.floor(x / 256)},${Math.floor(z / 256)}`; window.known = (k) => w.chunks.has(k) || w.pending.has(k);
  window.crossings = (at, ms) => new Promise((res) => { const out = []; let was = null, prev = null, seen = new Set(), stop = performance.now() + ms; each = () => { const [x, z] = at(), now = cell(x, z);      // each time a line is crossed: was the block beyond the new one asked for BEFORE?
    if (was && now !== was) { const [a, b] = was.split(',').map(Number), [c, d] = now.split(',').map(Number), on = `${2 * c - a},${2 * d - b}`; out.push({ into: now, itStands: prev.stands.has(now), beyond: on, askedBefore: prev.known.has(on) }); } was = now; prev = { stands: new Set(w.chunks.keys()), known: new Set([...w.chunks.keys(), ...w.pending]) }; if (performance.now() > stop || out.length >= 2) { each = null; res(out); } }; });
});
const seconds = (n) => p.evaluate((n) => new Promise((r) => { const to = gt + n, f = () => (gt < to ? setTimeout(f, 50) : r()); f(); }), n), key = async (k, s = 0.3) => { await p.keyboard.down(k); await seconds(s); await p.keyboard.up(k); await seconds(0.2); };

const OUT = process.argv[5]; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const FULL = process.argv[4] === 'full';
const st = () => p.evaluate(() => ({ onFoot: onFoot.active, me: onFoot.active ? [onFoot.x, onFoot.z, onFoot.y].map((v) => +v.toFixed(1)) : 'in the car', car: [car.x, car.z].map((v) => +v.toFixed(1)), rail: _rail.at, bike: _bikes.ride.phase ?? null, cam: [__camera.position.x, __camera.position.z].map((v) => +v.toFixed(0)), race: !!window.raceCircuit?.active }));
const shot = async (n) => { if (!OUT) return; await p.evaluate(async () => { drawn = 1; const n = ticks + 3; while (ticks < n) await new Promise((r) => setTimeout(r, 30)); }); await p.screenshot({ path: path.join(OUT, n + '.png') }); await p.evaluate(() => { drawn = 40; }); };
await key('KeyW', 0.2);
const HOME = [2484, 1700, Math.PI / 2];
async function home() {
  await p.evaluate(([x, z, y]) => { window.raceCircuit?.endRace?.(); _rail.at = null; onFoot.sit = null; if (_bikes.ride.phase) _bikes.ride.drop(); if (onFoot.active) onFoot.enter(); __hero().visible = true; __wanted(0); __warp(x, z, y); }, HOME);
  await seconds(4); await key('KeyF'); for (let i = 0; i < 30 && !await p.evaluate(() => onFoot.active && !onFoot.door && !onFoot.script); i++) await seconds(0.5);
}
const how = {
  async foot() { },
  async bicycle() {
    await p.evaluate(() => { _bikes.bring('city'); }); await seconds(1);
    await p.evaluate(() => { const l = [..._bikes.park.near(onFoot.x, onFoot.z, 300)].filter((v) => !v.down && !v.moving).sort((a, b) => Math.hypot(a.x - onFoot.x, a.z - onFoot.z) - Math.hypot(b.x - onFoot.x, b.z - onFoot.z)), v = l[0]; if (v) { onFoot.x = v.x + 0.9; onFoot.z = v.z; } });
    await seconds(1); await key('KeyF'); for (let i = 0; i < 30 && await p.evaluate(() => _bikes.ride.phase !== 'ride'); i++) await seconds(0.5);
  },
  async train() { await p.evaluate(() => { const R = _rail, t = R.by.local; for (let c = 0; c < t.table.T; c += 0.5) { const n = t.table.at(c); if (n.dir === 1 && n.v > 15) { t.clock = c; break; } } t.now = t.table.at(t.clock); const c = t.path.at(t.now.s + t.formation[1].x, t.o), q = t.poses[1]; q.x = c.x; q.z = c.z; q.angle = c.a; q.c = Math.cos(c.a); q.s = Math.sin(c.a); q.y = c.y; q.g = c.g; R.ride = t; R.car = 1; R.at = 'car'; onFoot.x = c.x; onFoot.z = c.z; onFoot.y = onFoot.groundY = c.y + 1; }); await seconds(1); },
};
const card = async (id) => { if (!await p.evaluate(() => !!document.querySelector('#phone-content')?.offsetParent)) await key('KeyM', 0.1); await seconds(0.5); let real = true;
  for (const tab of ['missions', 'contacts', 'garage', 'intel']) { await p.evaluate((t) => document.querySelector('#tab-' + t).click(), tab); if (await p.evaluate((i) => !!document.querySelector(i), id)) break; }
  if (!await p.evaluate((i) => !!document.querySelector(i), id)) { await key('KeyM', 0.1); return 'NO SUCH CARD'; }
  try { await p.click(id, { timeout: 30000 }); } catch { real = false; await p.evaluate((i) => document.querySelector(i).click(), id); }
  await p.evaluate(() => { if (document.querySelector('#phone-content')?.offsetParent) window.__openStill = 1; }); return real ? 'clicked with the mouse' : 'click() by script'; };
const typed = async (t) => { await p.keyboard.press('Enter'); await seconds(0.5); await p.keyboard.type(t); await p.keyboard.press('Enter'); return 'typed'; };
const ways = { tokyoCard: () => card('#warp-tokyo-btn'), ...(FULL ? { bridgeCard: () => card('#warp-bridge-btn') } : {}), tp: () => typed('/tp tokyo'), raceway: () => card('#phone-raceway-btn') };
for (const w of Object.keys(ways)) for (const h of ['foot', 'bicycle', 'train']) {
  await home(); await how[h](); const a = await st(), did = await ways[w](); await p.evaluate(() => { window.moved = 0; let l = [onFoot.x, onFoot.z]; each = () => { moved = Math.max(moved, Math.hypot(onFoot.x - l[0], onFoot.z - l[1])); l = [onFoot.x, onFoot.z]; }; });
  await seconds(6); const z = await st(), d = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]);
  const you = z.onFoot ? z.me : z.car;
  say(`${w} ${h}: ${did} | before ${JSON.stringify(a)} | after ${JSON.stringify(z)} | car moved ${d(a.car, z.car).toFixed(0)} m, you moved ${typeof a.me === 'string' ? '?' : d(a.me, you).toFixed(0)} m, you to car ${d(you, z.car).toFixed(0)} m, F offers: ${await p.evaluate(() => document.querySelector('#prompt')?.textContent ?? '')}`);
  await shot(`${w}-${h}`);
}
/* what the game says, and whether the phone's DELIVER brings the car back */
say('map:', await p.evaluate(() => (window.district?.play ? 'compact' : 'whole bay')));
await home(); await p.evaluate(() => { window.told = []; const f = hud.flash; hud.flash = function (t, ...a) { if (t) told.push(t); return f.call(this, t, ...a); }; });
say(await card('#warp-tokyo-btn')); await seconds(2); say('told:', JSON.stringify(await p.evaluate(() => told.splice(0))), JSON.stringify(await st()));
await key('KeyM', 0.1); await seconds(0.5); say('delivery:', await p.evaluate(() => { document.querySelector('#tab-garage').click(); let b = [...document.querySelectorAll('.buy-car-btn')].find((e) => /DELIVER/.test(e.textContent)); if (!b) return 'no DELIVER button on garage'; const n = b.parentElement.innerText.replace(/\n/g, ' '); b.click(); return n; }));
await seconds(4); say('told:', JSON.stringify(await p.evaluate(() => told.splice(0))), JSON.stringify(await st()));
say('errors:', log.size ? [...log] : 'none'); await b.close(); srv.close();
