// Pictures of the cars and the street in the BUILT game, at fixed places and hours, with the draws and triangles of each.
//   node tools/car-shots.mjs <url> <out dir> [regex of shots]        env: Q (query), W H (1280x720), WARM (frames before a picture, 10)
// The page's clock is virtual, so the same build gives the same picture. Software WebGL: about a minute to boot, seconds a picture.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
import fs from 'node:fs';
const [url, out, re = '.'] = process.argv.slice(2), only = new RegExp(re), W = +(process.env.W ?? 1280), H = +(process.env.H ?? 720), WARM = +(process.env.WARM ?? 10);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage({ viewport: { width: W, height: H } }), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a), seen = new Set();
page.on('pageerror', (e) => say('PAGEERR', e.message.slice(0, 300)));
page.on('console', (m) => { const t = m.text().slice(0, 220); if (m.type() === 'error' && !seen.has(t)) { seen.add(t); say('error', t); } });
await page.addInitScript(() => {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), q = []; let on = false, vt = 0, drift = 0;
  performance.now = () => (on ? vt + (drift = Math.min(drift + 0.0002, 12)) : now());
  window.requestAnimationFrame = (cb) => (on ? q.push(cb) : raf(cb));
  window.__hold = () => { vt = now(); on = true; };
  window.__step = (ms) => { vt += ms; drift = 0; for (const cb of q.splice(0)) cb(vt); };
  localStorage.setItem('hb.first.off', '1');
});
await page.goto(url + (process.env.Q ?? '?debug&webgl&nodrs&res=1&quality=medium&nofirst&nowarm&cars=26'), { waitUntil: 'load', timeout: 300000 });
for (let k = 0; ; k++) {
  const r = await Promise.race([page.evaluate(() => ({ boot: document.getElementById('boot')?.innerText.replace(/\s+/g, ' ').slice(0, 120), chunks: window._world?.chunks?.size ?? 0 })), new Promise((ok) => setTimeout(() => ok(null), 5000))]);
  if (r && !r.boot) break; if (k % 8 === 0) say(JSON.stringify(r)); if (Date.now() - t0 > 900000) throw new Error('never booted'); await page.waitForTimeout(1000);
}
say('booted', await page.evaluate(() => window._world?.chunks?.size + ' chunks ' + window.__quality?.name));
await page.evaluate(() => { document.getElementById('start')?.click(); });
await page.waitForFunction(() => (window._world?.chunks?.size ?? 0) >= 9, null, { timeout: 600000, polling: 1000 }).catch(() => say('fewer than 9 chunks'));
await page.waitForTimeout(3000);
await page.evaluate(() => window.__hold());
const step = async (n, ms = 33) => { for (let i = 0; i < n; i++) await page.evaluate((ms) => window.__step(ms), ms); };
/* Where: [ahead of the car, up, to its right], in metres, eye then look. `line`: these styles stand in the next lane, ahead, 7 m apart. */
const HOURS = { day: 13, dusk: 18.9, night: 22.5 };
const VIEW = {
  front: [[5.4, 1.25, 3.2], [0.6, 0.55, 0]], side: [[0.2, 1.1, 5.6], [0, 0.62, 0]], rear: [[-5.6, 1.5, -2.8], [-0.4, 0.6, 0]], glass: [[2.2, 1.45, 2.5], [-0.1, 0.85, 0]], beam: [[-9, 4.2, 5], [9, 0, 0]], wheel: [[2.2, 0.5, 1.9], [1.3, 0.35, 0.6]],
};
const TRAFFIC = ['estate', 'saloon', 'hatch', 'suv', 'van', 'taxi'];
const shots = [];
for (const h of ['day', 'dusk', 'night']) {
  for (const v of ['front', 'side', 'rear', 'glass']) shots.push({ name: `own-${v}-${h}`, h, v });
  shots.push({ name: `own-beam-${h}`, h, v: 'beam' }, { name: `own-seat-${h}`, h, seat: true }, { name: `own-chase-${h}`, h, chase: true });
  shots.push({ name: `traffic-front-${h}`, h, line: true, eye: [30, 2, -1.2], look: [15, 0.7, 3.4] }, { name: `traffic-rear-${h}`, h, line: true, eye: [2, 1.8, -0.6], look: [16, 0.7, 3.4] });
  for (const [i, s] of TRAFFIC.entries()) shots.push({ name: `t-${s}-rear-${h}`, h, line: true, eye: [9 + i * 7 - 5.2, 1.4, 1.1], look: [9 + i * 7 - 0.6, 0.7, 3.5] }, { name: `t-${s}-front-${h}`, h, line: true, eye: [9 + i * 7 + 5.2, 1.4, 0.9], look: [9 + i * 7 + 0.6, 0.7, 3.5] });
}
shots.push({ name: 'own-wheel-day', h: 'day', v: 'wheel' });
for (const h of ['day', 'night']) for (const [n, at] of Object.entries({ kingsway: [[2350, 3, 1348], [2430, 1.5, 1348]], tokyo: [[2363, 1.35, 1410], [2356, 2.8, 1520]], park: [[1150, 2.4, 876], [1420, 7, 887]], ave: [[2200, 2.4, 1340], [2209, 7, 1456]] })) shots.push({ name: `street-${n}-${h}`, h, at });
await page.evaluate(() => {
  const st = document.createElement('style'); st.textContent = 'body>*:not(#gl):not(canvas){visibility:hidden!important}'; document.head.append(st);
  window.__rain?.(false);
  window.__pose = (s, hour, TRAFFIC) => {
    window.__time(hour); const car = window.__car(), t = window.__traffic(), c = Math.cos(car.yaw), n = Math.sin(car.yaw);
    const P = ([a, u, r]) => [car.x + c * a + n * r, window.__hero().position.y + u, car.z + (-n) * a + c * r];
    if (s.chase || s.seat) { if (window.photo.on) window.photo.exit(); return; }
    if (!window.photo.on) window.photo.enter();
    const e = s.at ? s.at[0] : P(s.eye), l = s.at ? s.at[1] : P(s.look); window.__camera.position.set(...e); window.__camera.lookAt(...l); window.__camera.updateMatrixWorld();
    const d = window.__camera.getWorldDirection(window.__camera.position.clone()); window.photo.yaw = Math.atan2(d.x, d.z); window.photo.pitch = Math.asin(d.y);
    // the fleet: one of each parked in the lane beside, the rest as they are
    window.__line = s.line ? TRAFFIC.map((style, i) => ({ style, p: P([9 + i * 7, 0, 3.5]), yaw: car.yaw })) : null;
  };
  const T = window.__traffic(), was = T.update.bind(T); window.__styles = [...new Set(T.cars.map((c) => c.kit?.street?.id ?? c.style))];
  T.update = (...a) => { was(...a); const L = window.__line; if (!L) return; const used = new Set(); for (const w of L) { const c = T.cars.find((q) => !used.has(q) && q.kit?.street?.id === 'h-' + w.style); if (!c) { window.__missing = (window.__missing ?? new Set()).add(w.style); continue; } used.add(c); c.live = true; c.mesh.visible = true; c.speed = 0;
    const S = c.street, d = Math.hypot(w.p[0] - window.__car().x, w.p[2] - window.__car().z), g = S && (d < 32 ? S.kit.near : S.kit.mid);   // the level it would have here: the game chose one for where the car really was (traffic.js #streetLod)
    if (S) { S.at = d < 32 ? 0 : 1; c.mesh.geometry = g.paint; S.detail.geometry = g.detail; S.tail.geometry = g.tail; S.lamp.geometry = g.head; c.mesh.material.visible = S.detail.visible = true; S.far.visible = false; } c.x = w.p[0]; c.z = w.p[2]; c.mesh.position.set(...w.p); c.mesh.rotation.set(0, w.yaw, 0); } };
});
say('styles', await page.evaluate(() => JSON.stringify(window.__styles)));
const table = []; let last = '';
for (const s of shots) {
  if (!only.test(s.name)) continue;
  if (s.v) [s.eye, s.look] = VIEW[s.v];
  await page.evaluate(([s, h, T]) => window.__pose(s, h, T), [s, HOURS[s.h], TRAFFIC]);
  if (s.seat) await page.evaluate(() => { const c = window.__chase(); window.__mode ??= c.mode; for (let i = 0; i < 9 && !c.inside(window.__car()); i++) c.cycle?.(); });
  await step(last === s.h && !s.at ? 4 : WARM + (s.at ? 30 : 0)); last = s.h;
  const line = await page.evaluate(([s, h]) => { window.__time(h); window.__step(16); return window.photo.line(); }, [s, HOURS[s.h]]);
  await page.screenshot({ path: `${out}/${s.name}.jpg`, type: 'jpeg', quality: 88, timeout: 600000 });
  if (s.seat) await page.evaluate(() => { const c = window.__chase(); for (let i = 0; i < 9 && c.inside(window.__car()); i++) c.cycle?.(); });
  const m = line.match(/(\d+) draws .*?([\d.]+)M tris/); table.push(`${s.name}\t${m?.[1]}\t${m?.[2]}M`); say(table.at(-1));
}
fs.writeFileSync(`${out}/table.txt`, table.join('\n') + '\n');
say('missing', await page.evaluate(() => JSON.stringify([...(window.__missing ?? [])])));
await b.close();
