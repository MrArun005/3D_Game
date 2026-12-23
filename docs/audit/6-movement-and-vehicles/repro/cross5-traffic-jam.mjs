import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
const { Chase, street } = await import('../../../../tools/sim/police.mjs');
const { District } = await import('../../../../src/world/district.js');
const PA = await import('../../../../src/world/playArea.js'), M = await import('../../../../src/world/metrics.js');
const [,, mode='still', cars='18', mins='15'] = process.argv;
const city = street(), D = new District(JSON.parse(readFileSync('public/halstead-bay.district.json')), { play: PA.COMPACT_POLY });
city.district = D; city.world.district = D; M.useDistrict(D);
const c = new Chase(city, { x: 2355, z: 1408, cars: +cars }), T = c.traffic; let clock = 0; const u = T.update.bind(T); T.update = (me, dt) => { clock += dt; return u(me, dt, clock); };
// the player drives a loop over graph nodes when mode is a speed
const N = D.graph.nodes; let to = null; const v = +mode || 0;
const near = new Map(), still = new Map(); const out = []; let opp = 0;
if (v) { const ring = [[2355,1408],[2700,1408],[2700,1650],[2300,1650]]; let k = 0; c._drive = (dt) => { const m = c.me, [tx,tz] = ring[k]; const d = Math.hypot(tx-m.x,tz-m.z); if (d < 4) k = (k+1)%4; else { m.x += (tx-m.x)/d*v*dt; m.z += (tz-m.z)/d*v*dt; } m.speed = v; }; }
for (let m = 1; m <= +mins; m++) { c.run(60, (q, dt) => { c._drive?.(1/30); for (const a of T.cars) still.set(a, a.live && a.speed < 0.3 ? (still.get(a)||0) + 1/30 : 0); });
  out.push(T.cars.filter((a) => still.get(a) > 45).length); }
const st = T.cars.filter((a) => still.get(a) > 45); let pairs = 0;
for (const a of st) { const b = st.find((o) => o !== a && Math.hypot(o.x-a.x,o.z-a.z) < 12 && Math.cos(o.yaw-a.yaw) < 0.3); if (b) pairs++; }
console.log(process.env.TAG||'', 'player', mode, 'cars', cars, 'stuck>45s by minute', out.join(' '), '| of the stuck,', pairs, 'have an opposing/crossing stuck car within 12 m; live', T.cars.filter(a=>a.live).length);
