// Second opinion on session 5's traffic repair (JAMS.md): other seeds, other places, both plans, and what it LOOKS like.
// The trial rules are session 5's own file with one more rule, `noend`, in jams-rules.mjs:
//   RULES=fold+turn+room NODE_OPTIONS="--import $PWD/docs/audit/4-people/jams-rules.mjs" node docs/audit/4-people/probe-jams.mjs [--plan=full,compact] [--modes=still,lane,held,drive,chase] [--places=a,b] [--cars=26] [--seeds=101,102] [--mins=30] [--dt=60] [--out=x.json]
// still: you stand on the pavement. lane: a car of yours stands in a lane from minute 2 to 7. held: every 60 s a driver near you gets out for 40 s.
// drive: you drive round the streets at 12 m/s. chase: the same with two stars.  Cars are measured as rectangles (length x width), not by their centres.
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { src, seed, pavement, spread, route, farm, worker } from './base/lib.mjs';
const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const FULL = { oldq: [1100, 1300], kings: [2850, 1500], steel: [1500, 1900], port: [2900, 2700], bridge: [2030, 2300], uptown: [1900, 700], j16: [2208, 1451], j3: [2192, 1266], j161: [2484, 1027], j20: [2199, 1828] };
const COMP = { j16: [2208, 1451], j3: [2192, 1266], j161: [2484, 1027], j20: [2199, 1828], east: [2750, 1400], mid: [2400, 1550] };
if ('worker' in arg) {
  const { Chase } = await import('../../../tools/sim/police.mjs'), { buildCity } = await import('../../../tools/sim/city.mjs'), { loadVendorCars } = await src('world/vendorCars.js');
  const cities = {}, TAU = Math.PI * 2, wrap = (a) => Math.abs(((a % TAU) + TAU * 1.5) % TAU - Math.PI);
  /** How deep two cars stand in each other, in metres (0: they do not touch). */
  const deep = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z; let best = 1e9; const ax = [[Math.cos(a.yaw), -Math.sin(a.yaw)], [Math.sin(a.yaw), Math.cos(a.yaw)], [Math.cos(b.yaw), -Math.sin(b.yaw)], [Math.sin(b.yaw), Math.cos(b.yaw)]], A = [a.spec.L / 2, a.spec.wMax], B = [b.spec.L / 2, b.spec.wMax];
    for (const [x, z] of ax) { const r = (k, h) => h[0] * Math.abs(ax[k][0] * x + ax[k][1] * z) + h[1] * Math.abs(ax[k + 1][0] * x + ax[k + 1][1] * z), d = r(0, A) + r(2, B) - Math.abs(dx * x + dz * z); if (d <= 0) return 0; if (d < best) best = d; } return best; };
  for (const plan of process.env.PLANS.split(',')) { seed(1); cities[plan] = await buildCity({ full: plan === 'full' }); }
  await loadVendorCars(new Chase(Object.values(cities)[0], { x: 0, z: 0, cars: 0 }).traffic.assets);   // the street's real fleet, buses included
  await worker(({ plan, place, cars, s, mins, mode, hz }) => {
    const city = cities[plan], D = city.district, rand = seed(s), P = plan === 'full' ? FULL : COMP, DT = 1 / hz, home = pavement(D, P[place]);
    const k = new Chase(city, { x: home[0], z: home[1], cars }), T = k.traffic; T.rand = rand; for (const v of T.cars) v.live = false;
    const [hx, hz_] = P[place], corners = [[-160, -160], [160, -160], [160, 160], [-160, 160], [-160, -160]].map(([a, b]) => [hx + a, hz_ + b]), tour = []; for (let i = 0; i < 4; i++) for (const n of route(D, corners[i], corners[i + 1]).nodes) if (tour.at(-1) !== n) tour.push(n);
    let clock = rand() * 600, el = 0, leg = 0, u = 0, heldCar = null, heldT = 0; const drives = mode === 'drive' || mode === 'chase';
    const st = new Map(), ov = new Map(), r = { standing: [], longest: 0, longBy: '', long: 0, live: 0, metres: 0, near: 0, over: 0, overStill: 0, ev: {}, deepest: 0, seen: 0, seenPass: 0, longestOver: 0, spins: 0, snaps: 0, passes: 0, passNear: 0, hard: 0, gaps: [], samples: [], arrive: null, missing: 0, turned: {} };
    const add = (o, q) => { o[q] = (o[q] ?? 0) + 1; };
    const up = T.update.bind(T);
    T.update = (me, dt) => {
      clock += dt; el += dt;
      if (drives && tour.length > 2) { const a = tour[leg % (tour.length - 1)], b = tour[leg % (tour.length - 1) + 1], L = Math.hypot(b.x - a.x, b.y - a.y) || 1, dx = (b.x - a.x) / L, dz = (b.y - a.y) / L; u += 12 * dt; me.x = a.x + dx * Math.min(u, L) - dz * 3; me.z = a.y + dz * Math.min(u, L) + dx * 3; me.vx = dx * 12; me.vz = dz * 12; me.speed = 12; me.onFoot = false; if (u >= L) { leg++; u = 0; } if (mode === 'chase' && T.wanted < 2) k.crime(2); }
      if (mode === 'lane') { if (el > 120 && el < 420) { if (me.onFoot) { const v = T.cars.filter((q) => q.live && q.speed > 3).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (v) { me.x = v.x + Math.cos(v.yaw) * 25; me.z = v.z - Math.sin(v.yaw) * 25; me.onFoot = false; } } } else if (el >= 420) { [me.x, me.z] = home; me.onFoot = true; } }
      if (mode === 'held') { heldT -= dt; if (heldT <= -20 || !heldCar) { if (heldCar) heldCar.held = false; heldCar = T.cars.filter((q) => q.live && Math.hypot(q.x - me.x, q.z - me.z) < 90)[Math.floor(rand() * 5)] ?? null; if (heldCar) { heldCar.held = true; heldT = 40; } } else if (heldT <= 0) heldCar.held = false; }
      up(me, dt, clock);
      const Lv = T.cars.filter((v) => v.live); r.missing += (T.cars.length - Lv.length) * dt; r.all = (r.all ?? 0) + T.cars.length * dt;
      for (const v of T.cars) {
        let m = st.get(v); if (!m) st.set(v, m = { still: 0, h: [] }); if (!v.live) { m.still = 0; m.yaw = undefined; m.h.length = 0; m.was = false; continue; } if (m.path !== v.path) { m.path = v.path; m.born = el; m.yaw = undefined; m.h.length = 0; }
        const d = Math.hypot(v.x - me.x, v.z - me.z); r.live += dt; r.metres += v.speed * dt; m.still = v.speed < 0.2 ? m.still + dt : 0;
        if (m.still > 45) { r.long += dt; if (m.still > 100 && m.still - dt <= 100 && (r.chains ??= []).length < 4) r.chains.push([Math.round(el), chain(v)]); } { if (m.still > r.longest) { r.longest = m.still; r.longBy = [v.held ? 'driver out' : v._by === 'player' ? 'you' : v._red ? 'light' : v._by ? 'car' : 'nobody', Math.round(v.x), Math.round(v.z), v.spec.long ? 'bus' : 'car'].join(' '); } }
        if (m.yaw !== undefined) { const t = wrap(v.yaw - m.yaw); if (t > 2.09) { r.spins++; m.spun = el; add(r.turned, `${Math.round(v.x / 8) * 8},${Math.round(v.z / 8) * 8}`); } if (t > 0.7 && d < 215) r.snaps++; } m.yaw = v.yaw;
        if ((v._pass > 0) && !m.was) { r.passes++; if ((r.rings ??= []).length < 40) r.rings.push(chain(v)); if (d < 60) r.passNear++; } m.was = v._pass > 0;
        if (d < 215) { r.near += dt; const h = m.h; h.push(v.speed); if (h.length > hz / 2) h.shift(); const lost = (h[0] - v.speed) / (h.length * dt); if (h.length >= hz / 2 && lost > 6 && !m.hard) { m.hard = true; r.hard++; } else if (lost < 1) m.hard = false; } else m.h.length = 0;
      }
      if ((r.n = (r.n ?? 0) + 1) % 6 === 0) {                 // ten times a second: who touches whom
        const step = 6 * dt, now = new Set(); r.pairT = (r.pairT ?? 0) + step;
        for (let i = 0; i < Lv.length; i++) { const a = Lv[i], da = Math.hypot(a.x - me.x, a.z - me.z); if (da > 215) continue; let touched = false;
          for (let j = 0; j < Lv.length; j++) { if (j === i) continue; const b = Lv[j]; if (Math.hypot(a.x - b.x, a.z - b.z) > (a.spec.L + b.spec.L) / 2 + 1) continue; const q = deep(a, b); if (q < 0.1) continue; touched = true; if (j < i) continue;
            const key = T.cars.indexOf(a) + '-' + T.cars.indexOf(b); now.add(key); let o = ov.get(key); if (!o) { const A = st.get(a), B = st.get(b), dy = wrap(a.yaw - b.yaw) * 57.3; ov.set(key, o = { t: 0, deep: 0, d: 1e9, at: [Math.round(a.x), Math.round(a.z)], el: Math.round(el), why: el - Math.max(A.born, B.born) < 1 ? 'put down on top' : a._pass > 0 || b._pass > 0 ? 'the one let through' : el - Math.max(A.spun ?? -99, B.spun ?? -99) < 10 ? 'after turning on the spot' : dy < 45 ? 'same way' : dy > 135 ? 'oncoming' : 'crossing or turning' }); }
            o.t += step; if (q > o.deep) { o.deep = q; o.pose = [a, b].map((v) => [+v.x.toFixed(1), +v.z.toFixed(1), +v.yaw.toFixed(2), v.spec.L, v.spec.wMax]); } o.d = Math.min(o.d, da); if (a._pass > 0 || b._pass > 0) o.why = 'the one let through'; if (a.speed < 0.2 && b.speed < 0.2) r.overStill += step; }
          if (touched) r.over += step;
          if (r.n % 60 === 0 && a.speed < 0.2 && st.get(a).still > 2) { let g = 1e9; const f = Math.cos(a.yaw), h = -Math.sin(a.yaw); for (const b of Lv) { if (b === a || wrap(b.yaw - a.yaw) > 0.5 || b.speed > 0.2) continue; const dx = b.x - a.x, dz = b.z - a.z, al = dx * f + dz * h; if (al > 0 && al < 40 && Math.abs(-dx * h + dz * f) < 2) g = Math.min(g, al - (a.spec.L + b.spec.L) / 2); } if (g < 1e8) r.gaps.push(+g.toFixed(1)); } }
        for (const [key, o] of ov) if (!now.has(key)) { end(o); ov.delete(key); } }
    };
    /** Who holds whom, from a car that has stood for 100 s. */
    const chain = (v) => { const way = []; for (let q = v; q && q !== 'player' && way.length < 12; q = q._by) { const i = T.cars.indexOf(q), again = way.some((w) => w[0] === i); way.push([i, +q.x.toFixed(1), +q.z.toFixed(1), Math.round(q.yaw * 57.3), Math.round(st.get(q)?.still ?? 0), +(q._lead ?? 9).toFixed(1), q._red ? 'red' : '', q._how ?? '', +(q._pass ?? 0).toFixed(1), q.spec.long ? 'bus' : 'car']); if (again) break; } return way; };
    const end = (o) => { const e = r.ev[o.why] ??= { n: 0, s: 0, deep: 0, seen: 0 }; e.n++; e.s += o.t; e.deep = Math.max(e.deep, o.deep); if (o.d < 60) { e.seen++; r.seen++; } r.longestOver = Math.max(r.longestOver, o.t); r.deepest = Math.max(r.deepest, o.deep); if (o.deep > 0.4 && r.samples.length < 12) r.samples.push({ ...o, t: +o.t.toFixed(1), deep: +o.deep.toFixed(2), d: Math.round(o.d) }); };
    for (let m = 1; m <= mins; m++) { k.run(60, null, DT); r.standing.push(T.cars.filter((v) => v.live && st.get(v).still > 45).length); }
    for (const o of ov.values()) end(o);
    return { plan, place, cars, s, mins, mode, ...r };
  });
} else {
  process.env.PLANS = arg.plan ?? 'full,compact';
  const list = (v, d) => (v ?? d).split(','), jobs = []; for (const plan of list(arg.plan, 'full,compact')) for (const mode of list(arg.modes, 'still')) for (const place of list(arg.places, Object.keys(plan === 'full' ? FULL : COMP).join())) for (const cars of list(arg.cars, '26')) for (const s of list(arg.seeds, '101,102,103')) if ((plan === 'full' ? FULL : COMP)[place]) jobs.push({ plan, place, cars: +cars, s: +s, mins: +(arg.mins ?? 30), mode, hz: +(arg.dt ?? 60) });
  const R = await farm(fileURLToPath(import.meta.url), jobs, 4); if (arg.out) writeFileSync(arg.out, JSON.stringify(R));
  console.log(`RULES ${process.env.RULES || 'none'}, ${jobs[0].mins} minutes a run, ${jobs[0].hz} steps a second. Mean (worst run).`);
  const sum = (g, f) => g.reduce((a, r) => a + f(r), 0), mw = (g, f, d = 1) => `${(sum(g, f) / g.length).toFixed(d)} (${Math.max(...g.map(f)).toFixed(d)})`, rows = {};
  for (const key of [...new Set(R.map((r) => `${r.plan} ${r.mode} ${r.cars}`))]) { const g = R.filter((r) => `${r.plan} ${r.mode} ${r.cars}` === key), hours = (r) => r.near / 3600;
    rows[key] = { runs: g.length, 'jammed at end': mw(g, (r) => r.standing.at(-1)), 'jammed, any minute': Math.max(...g.flatMap((r) => r.standing)), 'longest stand s': mw(g, (r) => r.longest, 0), 'km/h': (sum(g, (r) => r.metres) / sum(g, (r) => r.live) * 3.6).toFixed(1), 'touching % of time': mw(g, (r) => 100 * r.over / r.near, 2), 'touches seen <60 m, an hour': mw(g, (r) => r.seen / (r.mins / 60)), 'let through, an hour': mw(g, (r) => r.passes / (r.mins / 60)), 'turned on the spot, an hour': mw(g, (r) => r.spins / (r.mins / 60), 0), 'snap >40 deg /car h': mw(g, (r) => r.snaps / hours(r), 0), 'hard brake /car h': mw(g, (r) => r.hard / hours(r)), 'cars missing %': mw(g, (r) => 100 * r.missing / r.all) };
  } console.table(rows);
  const ev = {}; for (const r of R) for (const [k, e] of Object.entries(r.ev)) { const o = ev[k] ??= { touches: 0, 'seconds each': 0, 'deepest m': 0, 'seen <60 m': 0 }; o.touches += e.n; o['seconds each'] += e.s; o['deepest m'] = +Math.max(o['deepest m'], e.deep).toFixed(2); o['seen <60 m'] += e.seen; } for (const o of Object.values(ev)) o['seconds each'] = +(o['seconds each'] / o.touches).toFixed(1); console.table(ev);
  const gaps = R.flatMap((r) => r.gaps); console.log('gap between standing cars, bumper to bumper, m:', ((s) => `${s[s.length >> 1]} (a tenth under ${s[Math.floor(s.length * 0.1)]}, a tenth over ${s[Math.floor(s.length * 0.9)]})`)([...gaps].sort((a, b) => a - b))); const w = [...R].sort((a, b) => b.longest - a.longest).slice(0, 5); for (const r of w) console.log('longest stand', Math.round(r.longest), 's:', r.plan, r.mode, r.place, r.s, r.longBy);
}
