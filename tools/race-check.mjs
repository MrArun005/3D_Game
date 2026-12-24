// Does a raceway race end, and does the story come back? node tools/race-check.mjs <built dist> [folder for pictures, or -] [scenes, 12345678 without it]
// The built game in a headless browser on the software renderer, on a clock of our own: 30 game frames a second, most of them not drawn.
// The car is held to the track at 45 m/s; everything after the flag is the game's own. A log of states, never a frame rate.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { getSampledTrack } from '../src/world/raceTrack.js';
const D = path.resolve(process.argv[2]), SHOTS = process.argv[3] === '-' ? null : process.argv[3], ONLY = process.argv[4] ?? '12345678', { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.wasm': 'application/wasm' };
const srv = http.createServer((q, s) => { let f = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', type[path.extname(f)] ?? 'application/octet-stream'); fs.createReadStream(f).pipe(s); }).listen(0);
const b = await chromium.launch({ channel: 'chromium', env: { ...process.env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' }, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl-egl'] });
const CREW = ['crew_1', 'crew_2', 'crew_3', 'crew_4']; let bad = 0;
async function boot(save, more = '&notraffic') {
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
  await p.goto(`http://localhost:${srv.address().port}/?debug&quality=low&webgl&nocrowd&noacts&nobikes${more}`, { waitUntil: 'domcontentloaded' });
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

if (ONLY.includes('1')) {
console.log('1. A save with the crew jobs done: a whole race at 45 m/s');
{ const p = await boot({ 'hb.story': JSON.stringify(CREW), 'hb.first': '{"off":true}' }); await run(p, 6); await log(p, 'before the race'); await shot(p, '1-before');
  const was = await cash(p), r = await race(p, 45, 400); console.log('  the race'.padEnd(36), JSON.stringify(r), 'paid', await cash(p) - was); await log(p, 'at the flag'); await shot(p, '2-flag');
  await run(p, 15); await log(p, '15 s later'); await city(p); await run(p, 30); await log(p, 'in the city, 30 s'); console.log('  paid in all'.padEnd(36), await cash(p) - was); await shot(p, '3-city'); await p.context().close(); } }
if (ONLY.includes('2')) {
console.log('2. A new player: the first job is running, then a race');
{ const p = await boot({}); await run(p, 8); await log(p, 'before the race'); await race(p, 45, 400); await run(p, 15); await city(p); await run(p, 10); await log(p, 'in the city, 10 s');
  await p.evaluate(() => { const t = _nextUp.story.active?.steps[_nextUp.story.stepIdx].target; if (t) __warp(t.x, t.z, 0); }); await run(p, 4); await log(p, 'driven to the first place'); await p.context().close(); } }
if (ONLY.includes('3')) {
console.log('3. Leaving, arrest and death in lap 1');
{ const p = await boot({ 'hb.story': JSON.stringify(CREW), 'hb.first': '{"off":true}' });
  for (const [how, f] of [['driven back to the city', () => __warp(2354, 1408, 0)], ['arrested', () => __traffic().onBust()], ['killed', () => __hurt(1)]]) { const was = await cash(p); await race(p, 45, 20); await log(p, 'lap 1'); await p.evaluate(f); await run(p, 15); await log(p, how + ', 15 s'); console.log('  cash'.padEnd(36), await cash(p) - was); await run(p, 25); await log(p, '  25 s more'); }
  await p.context().close(); } }
// ---- starts: from where you are to the grid, and what comes back after
const DONE = { 'hb.story': JSON.stringify(CREW), 'hb.first': '{"off":true}' };
const press = (p, c) => p.evaluate((c) => { for (const t of ['keydown', 'keyup']) { dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true })); step(2); } }, c);
const hear = (p) => p.evaluate(() => { const h = __hud(), f = h.flash.bind(h); window.said = []; h.flash = (t, ...a) => { said.push(t); return f(t, ...a); }; });
const who = async (p, what) => console.log('  ' + what.padEnd(34), JSON.stringify(await p.evaluate(() => ({ race: raceCircuit.state, onFoot: onFoot.active, me: onFoot.active ? [Math.round(onFoot.x), Math.round(onFoot.z)] : null, car: [Math.round(__car().x), Math.round(__car().z)], in: _activeVehicle?.type, said: window.said?.splice(0) }))));
const out = async (p) => { await city(p); await run(p, 3); await press(p, 'KeyF'); await run(p, 4); };
const start = async (p, what) => { await p.evaluate(() => _startCircuitRace()); await run(p, 2); await who(p, what + ', 2 s'); await run(p, 10); await who(p, what + ', 12 s'); };
const halt = (p) => p.evaluate(() => { const c = __car(); c.vx = c.vz = c.speed = c.fwdSpeed = 0; });
const back = async (p, what) => { await run(p, 15); await log(p, what + ', 15 s'); await city(p); await run(p, 30); return log(p, '  in the city, 30 s'); };
if (ONLY.includes('4')) { console.log('4. Started on foot: beside the car, far from it, after a death; then in the car');
  for (const [how, f] of [['beside the car', out], ['300 m from the car', async (p) => { await out(p); await p.evaluate(() => { onFoot.x += 300; }); await run(p, 1); }], ['after a death', async (p) => { await p.evaluate(() => __hurt(1)); await run(p, 20); }], ['in the car', async (p) => { await city(p); await run(p, 3); }]]) {
    const p = await boot(DONE); await hear(p); await f(p); await who(p, how); await start(p, 'START'); const was = await cash(p), r = await race(p, 45, 400); console.log('  a whole race'.padEnd(36), JSON.stringify(r), 'paid', await cash(p) - was); await back(p, 'after the flag'); await p.context().close(); }
  const p = await boot({}); await hear(p); await run(p, 8); await out(p); await start(p, 'new player, START on foot'); await run(p, 250); await log(p, 'stood on the grid 4 min more'); await p.evaluate(() => { const t = _nextUp.story.active?.steps[_nextUp.story.stepIdx].target; if (t) __warp(t.x, t.z, 0); }); await run(p, 4); await log(p, 'driven to the first place'); await p.context().close(); }
if (ONLY.includes('5')) { console.log('5. Standing about on the raceway, in the car and on foot');
  for (const foot of [false, true]) { const p = await boot(DONE); await hear(p); await city(p); await run(p, 2); await race(p, 30, 15); await halt(p); await run(p, 1); if (foot) { await press(p, 'KeyF'); await run(p, 3); } await who(p, foot ? 'out of the car' : 'stopped'); await run(p, 212); await who(p, 'three and a half minutes'); await run(p, 40); await who(p, '40 s more'); await back(p, 'called off'); await p.context().close(); } }
if (ONLY.includes('6')) { console.log('6. Leaving in another car, and in a tank');
  { const p = await boot(DONE, ''); await hear(p); await city(p); await run(p, 4); await race(p, 30, 15); await halt(p); await run(p, 1); await press(p, 'KeyF'); await run(p, 3); await who(p, 'out of the car');
    const got = await p.evaluate(() => { const v = __traffic().cars.find((c) => !c.isRacer); if (!v) return 'none'; onFoot.x += 12; v.live = true; v.mesh.visible = true; v.x = onFoot.x + 2.4; v.z = onFoot.z; v.yaw = Math.PI / 2; v.speed = 0; v.cruise = 0; v.held = true; window.theirs = v; return v.style; }); console.log('  a street car beside you'.padEnd(36), got);
    await press(p, 'KeyF'); await run(p, 14); await who(p, 'F'); console.log('  now driving'.padEnd(36), await p.evaluate(() => __hud().garage.fitted + ', theirs still there: ' + theirs.live)); await city(p); await run(p, 2); await who(p, 'in the city, 2 s'); await run(p, 13); await who(p, '15 s'); await back(p, 'after it'); await p.context().close(); }
  { const p = await boot(DONE); await hear(p); await city(p); await run(p, 2); await race(p, 30, 15); await halt(p); await run(p, 1); await press(p, 'KeyF'); await run(p, 3);
    await p.evaluate(() => { _dispatch.requestTank({ x: onFoot.x, y: onFoot.y, z: onFoot.z }); const v = _dispatch.dispatchedVehicles.at(-1); if (v) { v.x = onFoot.x + 3; v.z = onFoot.z; } }); await run(p, 2); await press(p, 'KeyF'); await run(p, 2); await who(p, 'in the tank'); await p.evaluate(() => { if (_activeVehicle?.type === 'tank') { _activeVehicle.x = 2354; _activeVehicle.z = 1408; } }); await run(p, 15); await who(p, 'in the city, 15 s'); await log(p, '');
    await press(p, 'KeyG'); await run(p, 1); await who(p, 'G there, your car at the track'); await press(p, 'KeyG'); await run(p, 1);
    await start(p, 'START from the tank'); await p.context().close(); } }
if (ONLY.includes('7')) { console.log('7. A missed gate, and START from the railway');
  const p = await boot(DONE); await hear(p); await city(p); await run(p, 2); await race(p, 30, 5); await p.evaluate(() => { const c = __car(), g = raceCircuit.checkpoints[raceCircuit.playerCpIndex + 1]; c.x = g.x; c.z = g.z; c.vx = c.vz = 0; }); await run(p, 3); await who(p, 'at the gate after the next'); await shot(p, '7-missed');
  await p.evaluate(() => { raceCircuit.endRace(); __warp(2354, 1408, 0); }); await run(p, 3); await press(p, 'KeyF'); await run(p, 4); await p.evaluate(() => { said.splice(0); _rail.at = 'el'; _startCircuitRace(); _rail.at = null; }); await who(p, 'START from a platform'); await p.context().close(); }
if (ONLY.includes('8')) { console.log('8. No race while wanted: every way in, on foot and in the car; then the police are lost');
  const p = await boot(DONE); await hear(p); await city(p); await run(p, 3);
  const stars = (n) => p.evaluate((n) => { const t = __traffic(), c = onFoot.active ? onFoot : __car(); t.wanted = n; t.cool = t.coldFor = 0; t.seenX = c.x; t.seenZ = c.z; said.splice(0); }, n);
  const all = () => p.evaluate(() => { const c = __car(), t = __traffic(), s = _nextUp.story; return { race: raceCircuit.state, foot: onFoot.active, car: [Math.round(c.x), Math.round(c.z)], me: onFoot.active ? [Math.round(onFoot.x), Math.round(onFoot.z)] : null, wears: __hud().garage.fitted, cash: +(localStorage.getItem('hb.cash') ?? 0), stars: +t.wanted.toFixed(1), run: _mission.active && !_mission.isStory && !_mission.isJob, job: s.active?.id ?? null, step: s.stepIdx }; });
  const key = (code, shiftKey = false) => p.evaluate(([code, shiftKey]) => { for (const t of ['keydown', 'keyup']) { dispatchEvent(new KeyboardEvent(t, { code, key: code, shiftKey, bubbles: true })); step(2); } }, [code, shiftKey]);
  const card = (tab, find) => p.evaluate(([tab, find]) => { if (!document.querySelector('#phone-content')?.offsetParent) for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, { code: 'KeyM', key: 'm', bubbles: true })); step(3); document.querySelector('#tab-' + tab).click(); const el = find[0] === '#' ? document.querySelector(find) : [...document.querySelectorAll('.start-mission-btn')].find((b) => b.parentElement.parentElement.textContent.includes(find)); el?.click(); step(1); return el ? 'clicked' : 'NO BUTTON'; }, [tab, find]);
  const chat = (t) => p.evaluate((t) => __cmd(t), t);
  const ways = { 'START (window)': () => p.evaluate(() => _startCircuitRace()), 'Shift+T': () => key('KeyT', true), 'phone, RACE NOW': () => card('missions', '#phone-raceway-btn'), 'phone, CHECKPOINT RUN': () => card('contacts', '#start-run-btn'), 'phone, MIDNIGHT TOKYO': () => card('missions', 'MIDNIGHT TOKYO CIRCUIT'), 'chat /track': () => chat('/track') };
  const tryAll = async (what) => { for (const [n, f] of Object.entries(ways)) { await stars(2); const a = await all(), r = await f(); await run(p, 0.3); const z = await all(), said = await p.evaluate(() => window.said.splice(0)); const same = ['race', 'foot', 'wears', 'cash', 'run', 'job', 'step'].every((k) => a[k] === z[k]) && Math.hypot(a.car[0] - z.car[0], a.car[1] - z.car[1]) < 3; console.log('  ' + `${what}: ${n}`.padEnd(34), same ? 'nothing touched' : 'CHANGED ' + JSON.stringify([a, z]), '| returned', r, '|', said.join(' / ')); } };
  await tryAll('in the car'); await stars(2); await key('KeyT', true); await shot(p, '8-refused'); await p.setViewportSize({ width: 1440, height: 860 }); await run(p, 5); await stars(2); await key('KeyT', true); await shot(p, '8-wide'); await p.setViewportSize({ width: 960, height: 540 }); await stars(0); await run(p, 1); await key('KeyF'); await run(p, 4); await tryAll('on foot'); await stars(0); await run(p, 1);
  await p.evaluate(() => { onFoot.enter(); __warp(3600, 2457, 0); }); await run(p, 1); console.log('  at the raceway'.padEnd(36), JSON.stringify(await all())); await stars(2); await key('KeyG'); await run(p, 0.3); await who(p, 'G at the raceway, wanted'); await p.setViewportSize({ width: 740, height: 360 }); await run(p, 3); await key('KeyT', true); await shot(p, '8-small'); await p.setViewportSize({ width: 960, height: 540 }); await stars(0); await run(p, 1); await key('KeyG'); await run(p, 2); await who(p, 'G at the raceway, no stars'); await p.evaluate(() => { raceCircuit.endRace(); }); await run(p, 1);
  await stars(0); await city(p); await run(p, 2); await p.evaluate(() => { if (onFoot.active) onFoot.enter(); _nextUp.story.startMission('heist_1', __car()); }); const to = () => p.evaluate(() => { const s = _nextUp.story, t = s.active?.steps[s.stepIdx].target; if (t) __warp(t.x, t.z, 0); }); await run(p, 1); await to(); await run(p, 1); console.log('  HEIST I, its stars'.padEnd(36), JSON.stringify(await all())); await key('KeyT', true); await run(p, 0.3); await who(p, 'Shift+T in the job'); console.log('  the job goes on'.padEnd(36), JSON.stringify(await all()));
  const lost = await p.evaluate(() => { const t = __traffic(), at = [[2354, 1408], [2900, 1000], [2200, 1000], [2850, 1700]]; let n = 0, k = 0; while (t.wanted > 0 && n < 300 * 30) { if (n++ % 60 === 0) { const c = __car(), near = Math.min(1e9, ...t.police.filter((q) => q.live).map((q) => Math.hypot(q.x - c.x, q.z - c.z))); if (near < 260) __warp(...at[k++ % 4], 0); } step(1); } return { seconds: Math.round(n / 30), stars: t.wanted }; }); console.log('  police lost by the game itself'.padEnd(36), JSON.stringify(lost)); await who(p, '');
  await to(); await run(p, 1); await to(); await run(p, 1); console.log('  HEIST I to its end'.padEnd(36), JSON.stringify(await all())); await p.evaluate(() => said.splice(0)); await key('KeyT', true); await run(p, 6); await who(p, 'Shift+T, no reload'); console.log('  stars in the race'.padEnd(36), JSON.stringify(await p.evaluate(() => { __traffic().wanted = 2; return raceCircuit.state; }))); await key('KeyT', true); await run(p, 3); await who(p, 'START again, wanted, mid-race'); await p.context().close(); 
  const c = await b.newContext(), q = await c.newPage(); q.setDefaultTimeout(600000); q.on('pageerror', (e) => { bad++; console.log('  PAGE ERROR', e.message); }); await q.goto(`http://localhost:${srv.address().port}/?debug&quality=low&webgl&mode=race`); await q.waitForFunction(() => window.raceCircuit && raceCircuit.state !== 'idle'); console.log('  ?mode=race'.padEnd(36), await q.evaluate(() => { const was = raceCircuit.state, h = __hud(), said = []; h.flash = (t) => said.push(t); __traffic().wanted = 2; const n = raceCircuit.startTime; _startCircuitRace(); return `${was} | asked again with stars: ${said.join(' / ')}`; })); await c.close(); }
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
