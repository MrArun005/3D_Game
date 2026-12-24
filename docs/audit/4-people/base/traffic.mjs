// Traffic today: jams, hard braking, the trial street. The game's own Traffic in the whole bay (public edition), 60 steps a second.
//   node docs/audit/4-people/base/traffic.mjs [--mins=30] [--seeds=5] [--cars=14,26,36] [--places=start,trial,east,north,regent,tour] [--out=file.json]
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { src, seed, TRIAL, onTrial, PLACES, pavement, q, spread, route, farm, worker } from './lib.mjs';
const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('='))), DT = 1 / 60;
if ('worker' in arg) {
  const { Chase } = await import('../../../../tools/sim/police.mjs'), { buildCity } = await import('../../../../tools/sim/city.mjs'), { signalState } = await src('world/signals.js');
  const city = await buildCity({ full: true }), D = city.district, N = new Map(D.graph.nodes.map((n) => [n.id, n])), half = new Map(); for (const e of D.graph.edges) for (const id of [e.a, e.b]) half.set(id, Math.max(half.get(id) ?? 0, e.width / 2));
  const parked = [...city.world.parkedByChunk.values()].flat().filter((p) => p.tag === 'parked' && onTrial(p.x, p.z)[0] < 14);
  const { loadVendorCars } = await src('world/vendorCars.js'), A = new Chase(city, { x: 0, z: 0, cars: 0 }).traffic.assets; await loadVendorCars(A);       // the street's real fleet, buses and cabs included: main.js does this after the start
  if (!A.geo.stunt.bus) throw new Error('no bus in the fleet');
  const loop = [[2075, 1447], [2354, 1456], [2348, 1672], [2072, 1663], [2075, 1447]], tour = []; for (let i = 0; i < 4; i++) for (const n of route(D, loop[i], loop[i + 1]).nodes) if (tour.at(-1) !== n) tour.push(n);
  await worker(({ place, cars, s, mins }) => {
    const rand = seed(s), [px, pz] = place === 'tour' ? [tour[0].x, tour[0].y] : pavement(D, PLACES[place]), c = new Chase(city, { x: px, z: pz, cars }), T = c.traffic; T.rand = rand; for (const v of T.cars) { v.live = false; }
    let clock = rand() * 600, leg = 0, u = 0; const up = T.update.bind(T); T.update = (me, dt) => { clock += dt; return up(me, dt, clock); };
    const st = new Map(), r = { standing: [], inBox: [], tokyo: [], trial: [], longest: 0, metres: 0, liveS: 0, brakes: { light: 0, car: 0, player: 0, bend: 0, nothing: 0 }, nearS: 0, pass: 0, trialS: 0, trialM: 0, gap: Infinity, gapBy: {}, touch: 0, inOne: 0, overKerb: {}, at: [] };
    const step = (_, dt) => {
      if (place === 'tour') { const a = tour[leg % (tour.length - 1)], b = tour[leg % (tour.length - 1) + 1], L = Math.hypot(b.x - a.x, b.y - a.y) || 1; u += 12 * dt; const o = 14, dx = (b.x - a.x) / L, dz = (b.y - a.y) / L; c.me.x = a.x + dx * Math.min(u, L) + dz * o; c.me.z = a.y + dz * Math.min(u, L) - dx * o; if (u >= L) { leg++; u = 0; } }
      for (const v of T.cars) {
        let m = st.get(v); if (!m) st.set(v, m = { still: 0, hard: false, t: 0 });
        if (!v.live) { m.still = 0; m.h = null; m.t = 0; continue; }
        r.liveS += dt; r.metres += v.speed * dt; m.still = v.speed < 0.2 ? m.still + dt : 0; r.longest = Math.max(r.longest, m.still);
        const near = Math.hypot(v.x - c.me.x, v.z - c.me.z) < 215;
        if (near) { r.nearS += dt; const h = m.h ??= []; h.push(v.speed); if (h.length > 30) h.shift(); const lost = (h[0] - v.speed) / (h.length * dt); if (h.length === 30 && lost > 4 && !m.hard) { m.hard = true; r.brakes[why(v, T, c.me, clock)]++; } else if (lost < 1) m.hard = false;
          if (T.cars.some((o) => o !== v && o.live && Math.hypot(o.x - v.x, o.z - v.z) < 1.5)) r.inOne += dt; } else m.h = null;
        const [off, along] = onTrial(v.x, v.z); if (off < 9 && along > 12 && along < 204) { r.trialS += dt; r.trialM += v.speed * dt; const k = along > 54 ? (along > 162 ? 2 : 1) : 0; if (m.k !== undefined && m.k !== k) r.pass++; m.k = k;
          for (const p of parked) { const dx = p.x - v.x, dz = p.z - v.z; if (dx * dx + dz * dz > 100) continue; const f = Math.cos(v.yaw), g = -Math.sin(v.yaw), al = Math.abs(dx * f + dz * g), si = Math.abs(-dx * g + dz * f); if (al < v.spec.L / 2 + 2.2) { const gap = si - v.spec.wMax - 0.88; if (gap < r.gap) r.gap = gap; const k = v.style; if (!(gap >= r.gapBy[k])) r.gapBy[k] = gap; } } } else m.k = undefined;
        if ((m.t += 1) % 12 === 0 && near) { const f = Math.cos(v.yaw), g = -Math.sin(v.yaw), l = v.spec.L / 2, w = v.spec.wMax, k = v.spec.long ? 'bus' : 'car'; let deep = 0; for (const [a, b] of [[l, w], [l, -w], [-l, w], [-l, -w]]) deep = Math.max(deep, D.tarmacDepth(v.x + f * a - g * b, v.z + g * a + f * b)); const o = r.overKerb[k] ??= { n: 0, over: 0, most: 0 }; o.n++; if (deep > 0.1) o.over++; if (deep < 20) o.most = Math.max(o.most, deep); }
      }
    };
    const run = T.update; T.update = (me, dt) => { run(me, dt); step(null, dt); };
    for (let m = 1; m <= mins; m++) { c.run(60, null, DT); const long = T.cars.filter((v) => v.live && st.get(v).still > 45), box = new Set(); for (const v of long) for (const n of N.values()) if (Math.abs(n.x - v.x) < 20 && Math.hypot(n.x - v.x, n.y - v.z) < (half.get(n.id) ?? 0)) box.add(n.id);
      r.standing.push(long.length); r.inBox.push(box.size); r.tokyo.push(long.filter((v) => D.districtAt(v.x, v.z) === 'LITTLE TOKYO').length); r.trial.push(long.filter((v) => onTrial(v.x, v.z)[0] < 30).length); if (m === mins) r.at = long.map((v) => [Math.round(v.x), Math.round(v.z), v.spec.long ? 'bus' : 'car', Math.round(st.get(v).still)]); }
    r.live = T.cars.filter((v) => v.live).length; return { place, cars, s, ...r, gap: Number.isFinite(r.gap) ? r.gap : null };
  });
  /** Why a car near you braked hard: a light that is not green, a car or you within 30 m, a bend within 30 m, or nothing. */
  function why(v, T, me, t) { const g = v.gates[0]; if (g && g.s - v.s < 32 && g.s - v.s > -3 && signalState(g.node[0], g.node[1], g.axis, t) !== 'green') return 'light'; const f = Math.cos(v.yaw), h = -Math.sin(v.yaw), P = v.path, ahead = (o, half) => { const dx = o.x - v.x, dz = o.z - v.z; if (dx * dx + dz * dz > (30 + half) ** 2) return false; if (dx * f + dz * h > 0 && Math.abs(-dx * h + dz * f) < 3) return true; for (const p of P) if (p[2] > v.s && p[2] < v.s + 30 + half && Math.hypot(p[0] - o.x, p[1] - o.z) < 4) return true; return false; };
    if (T.cars.some((o) => o !== v && o.live && ahead(o, (o.spec.L + v.spec.L) / 2)) || T.police.some((o) => o.live && ahead(o, 2.3 + v.spec.L / 2))) return 'car'; if (ahead(me, v.spec.L / 2)) return 'player';
    let k = 1; while (k < P.length - 1 && P[k][2] < v.s) k++; const a0 = Math.atan2(P[k][1] - P[k - 1][1], P[k][0] - P[k - 1][0]); for (; k < P.length && P[k - 1][2] < v.s + 30; k++) { const a = Math.atan2(P[k][1] - P[k - 1][1], P[k][0] - P[k - 1][0]); if (Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0))) > 0.17) return 'bend'; } return 'nothing'; }
} else {
  const mins = +(arg.mins ?? 30), seeds = +(arg.seeds ?? 5), cars = (arg.cars ?? '14,26,36').split(',').map(Number), places = (arg.places ?? 'start,trial,east,north,regent,tour').split(','), jobs = []; for (const place of places) for (const n of cars) for (let s = 1; s <= seeds; s++) jobs.push({ place, cars: n, s, mins });
  const R = await farm(fileURLToPath(import.meta.url), jobs, +(arg.procs ?? 4)); if (arg.out) writeFileSync(arg.out, JSON.stringify(R));
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, at = (m) => (r) => r.standing[Math.min(m, mins) - 1];
  console.log(`${mins} minutes, ${seeds} seeds; middle (lowest to highest) over the seeds. Standing = not moved for over 45 s.\n\n| You stand at | Cars | Standing after 5 min | 15 min | ${mins} min | of these in Little Tokyo | within 30 m of the trial street | Crossings with a standing car in the middle | Longest stand, min | Mean speed, km/h |\n|---|---|---|---|---|---|---|---|---|---|`);
  for (const place of places) for (const n of cars) { const g = R.filter((r) => r.place === place && r.cars === n); console.log(`| ${place} | ${n} | ${spread(g.map(at(5)), 0)} | ${spread(g.map(at(15)), 0)} | ${spread(g.map((r) => r.standing.at(-1)), 0)} | ${spread(g.map((r) => r.tokyo.at(-1)), 0)} | ${spread(g.map((r) => r.trial.at(-1)), 0)} | ${spread(g.map((r) => r.inBox.at(-1)), 0)} | ${spread(g.map((r) => r.longest / 60))} | ${spread(g.map((r) => r.metres / r.liveS * 3.6))} |`); }
  console.log('\n| You stand at | Cars | Hard braking per car and hour: light | car ahead | you | bend | nothing |\n|---|---|---|---|---|---|---|'); for (const place of places) for (const n of cars) { const g = R.filter((r) => r.place === place && r.cars === n); console.log(`| ${place} | ${n} | ${['light', 'car', 'player', 'bend', 'nothing'].map((k) => spread(g.map((r) => r.brakes[k] / (r.nearS / 3600)))).join(' | ')} |`); }
  console.log('\n| Trial street, you at | Cars | Cars through per hour | Mean speed there, km/h | Least gap to a parked car, m |\n|---|---|---|---|---|'); for (const place of ['start', 'trial', 'tour'].filter((p) => places.includes(p))) for (const n of cars) { const g = R.filter((r) => r.place === place && r.cars === n); console.log(`| ${place} | ${n} | ${spread(g.map((r) => r.pass / 2 / (mins / 60)), 0)} | ${spread(g.map((r) => r.trialM / r.trialS * 3.6))} | ${spread(g.map((r) => r.gap ?? NaN), 2)} |`); }
  console.log(`two cars in the same place (centres under 1.5 m apart): ${spread(R.map((r) => 100 * r.inOne / r.nearS), 2)}% of a car's time`);
  { const by = {}; for (const r of R) for (const [k, g] of Object.entries(r.gapBy)) (by[k] ??= []).push(g); console.log('least gap on the trial street to a parked car 1.76 m wide, by passing vehicle: ' + Object.entries(by).map(([k, g]) => `${k} ${spread(g, 2)}`).join('; ')); }
  for (const k of ['car', 'bus']) { const o = R.map((r) => r.overKerb[k]).filter(Boolean); console.log(`${k}: a corner more than 10 cm over the kerb in ${spread(o.map((e) => 100 * e.over / e.n))}% of the moments, furthest ${Math.max(...o.map((e) => e.most)).toFixed(1)} m`); }
}
