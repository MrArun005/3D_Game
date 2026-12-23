// Does a raceway race end, and does the story come back? node tools/race-check.mjs <built dist> [folder for pictures]
// The built game in a headless browser on the software renderer, on a clock of our own: 30 game frames a second, most of them not drawn.
// The car is held to the track at 45 m/s; everything after the flag is the game's own. A log of states, never a frame rate.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { getSampledTrack } from '../src/world/raceTrack.js';
const D = path.resolve(process.argv[2]), SHOTS = process.argv[3], { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.wasm': 'application/wasm' };
const srv = http.createServer((q, s) => { let f = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', type[path.extname(f)] ?? 'application/octet-stream'); fs.createReadStream(f).pipe(s); }).listen(0);
const b = await chromium.launch({ channel: 'chromium', env: { ...process.env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' }, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl-egl'] });
const CREW = ['crew_1', 'crew_2', 'crew_3', 'crew_4']; let bad = 0;
async function boot(save) {
  const c = await b.newContext({ viewport: { width: 960, height: 540 } }), p = await c.newPage(); p.setDefaultTimeout(900000); p.on('pageerror', (e) => { bad++; console.log('  PAGE ERROR', e.message); });
  await p.addInitScript(({ save }) => {
    for (const [k, v] of Object.entries(save)) localStorage.setItem(k, v);
    let r; Object.defineProperty(window, 'renderer', { configurable: true, get: () => r, set(v) { r = v; v.setPixelRatio(0.25); v.setPixelRatio = () => {}; } });
    const now = performance.now.bind(performance), raf = requestAnimationFrame.bind(window); let q = [], t = 0; window.own = false;
    performance.now = () => (own ? t : now()); window.requestAnimationFrame = (f) => (own ? (q.push(f), 1) : raf(f));
    window.takeClock = () => { t = now(); own = true; const draw = renderer.render; renderer.render = function (...a) { return window.blind ? undefined : draw.apply(this, a); }; };
    window.step = (n, each) => { for (let i = 0; i < n; i++) { t += 1000 / 30; each?.(); const l = q; q = []; for (const f of l) f(t); } };
    window.say = () => { const s = _nextUp.story, hud = document.querySelector('#circuit-race-hud'), c = __car();
      return { race: raceCircuit.state, ring: _nextUp.shown, onMap: !!__hud().storyAt, offer: _nextUp.shown ? _nextUp.def.title : null, job: s.active?.id ?? null, step: s.active ? s.active.steps[s.stepIdx].key ?? s.stepIdx : null, line: s.objective()?.split('\n')[0] ?? null,
        marker: !!_mission.marker?.visible, called: [...s.rung], hud: hud?.style.display === 'none' ? null : hud?.textContent.replace(/\s+/g, ' ').trim().slice(0, 40), at: [Math.round(c.x), Math.round(c.z)] }; };
  }, { save });
  await p.goto(`http://localhost:${srv.address().port}/?debug&quality=low&webgl&nocrowd&notraffic&noacts&nobikes`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window._world?.chunks?.size >= 9 && window._nextUp && !document.querySelector('#boot'), null, { timeout: 900000 });
  await p.keyboard.press('KeyW'); await p.waitForTimeout(1500); await p.evaluate(() => { takeClock(); window.blind = true; });
  return p;
}
const run = (p, s) => p.evaluate((n) => { for (let i = 0; i < n; i += 30) step(Math.min(30, n - i)); }, Math.round(s * 30));
const log = async (p, what) => { const s = await p.evaluate(() => say()); console.log('  ' + what.padEnd(34), Object.entries(s).filter(([, v]) => v !== null && !(Array.isArray(v) && !v.length)).map(([k, v]) => `${k} ${v}`).join(' | ')); return s; };
const shot = async (p, name) => { if (!SHOTS) return; await p.evaluate(() => { window.blind = false; step(3); }); fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.png'), timeout: 300000 }); await p.evaluate(() => { window.blind = true; }); };
const track = getSampledTrack(8).map((q) => [q.x, q.z]);
/** Hold the car to the track at `v` for `secs` or until the flag; the place on the screen every 15 s. */
const race = (p, v, secs) => p.evaluate(({ track, v, secs }) => {
  const at = [0]; track.forEach((a, i) => { const q = track[(i + 1) % track.length]; at.push(at[i] + Math.hypot(q[0] - a[0], q[1] - a[1])); }); const L = at[track.length]; let s = 0, n = 0; const seen = [], c = __car();
  _startCircuitRace(); while (raceCircuit.state === 'countdown') step(1);
  while (raceCircuit.state === 'racing' && n < secs * 30) { s += v / 30; const q = s % L; let i = 0; while (at[i + 1] <= q) i++; const a = track[i], e = track[(i + 1) % track.length], k = (q - at[i]) / (at[i + 1] - at[i]);
    step(1, () => { c.x = a[0] + (e[0] - a[0]) * k; c.z = a[1] + (e[1] - a[1]) * k; c.yaw = Math.atan2(-(e[1] - a[1]), e[0] - a[0]); c.vx = c.vz = 0; }); if (n++ % 450 === 0) seen.push(document.querySelector('#circuit-race-hud')?.textContent.trim().match(/P \d/)?.[0]); }
  return { seconds: Math.round(n / 30), places: seen.join(' ') };
}, { track, v, secs });
const cash = (p) => p.evaluate(() => +(localStorage.getItem('hb.cash') ?? 0)), city = (p) => p.evaluate(() => __warp(2354, 1408, -Math.PI / 2));

console.log('1. A save with the crew jobs done: a whole race at 45 m/s');
{ const p = await boot({ 'hb.story': JSON.stringify(CREW), 'hb.first': '{"off":true}' }); await run(p, 6); await log(p, 'before the race'); await shot(p, '1-before');
  const was = await cash(p), r = await race(p, 45, 400); console.log('  the race'.padEnd(36), JSON.stringify(r), 'paid', await cash(p) - was); await log(p, 'at the flag'); await shot(p, '2-flag');
  await run(p, 15); await log(p, '15 s later'); await city(p); await run(p, 30); await log(p, 'in the city, 30 s'); console.log('  paid in all'.padEnd(36), await cash(p) - was); await shot(p, '3-city'); await p.context().close(); }
console.log('2. A new player: the first job is running, then a race');
{ const p = await boot({}); await run(p, 8); await log(p, 'before the race'); await race(p, 45, 400); await run(p, 15); await city(p); await run(p, 10); await log(p, 'in the city, 10 s');
  await p.evaluate(() => { const t = _nextUp.story.active?.steps[_nextUp.story.stepIdx].target; if (t) __warp(t.x, t.z, 0); }); await run(p, 4); await log(p, 'driven to the first place'); await p.context().close(); }
console.log('3. Leaving, arrest and death in lap 1');
{ const p = await boot({ 'hb.story': JSON.stringify(CREW), 'hb.first': '{"off":true}' });
  for (const [how, f] of [['driven back to the city', () => __warp(2354, 1408, 0)], ['arrested', () => __traffic().onBust()], ['killed', () => __hurt(1)]]) { const was = await cash(p); await race(p, 45, 20); await log(p, 'lap 1'); await p.evaluate(f); await run(p, 15); await log(p, how + ', 15 s'); console.log('  cash'.padEnd(36), await cash(p) - was); await run(p, 25); await log(p, '  25 s more'); }
  await p.context().close(); }
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
