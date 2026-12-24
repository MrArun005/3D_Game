/**
 * Where a traffic jam begins: who waits for whom, at which junction, and how cars come to stand inside each other.
 *   [RULES=fold+turn] node --import ./docs/audit/5-city-and-story/repro/traffic-rules.mjs docs/audit/5-city-and-story/repro/traffic-knots.mjs [places] [cars] [seeds] [minutes] [v]
 *   e.g. ... traffic-knots.mjs all 26 4242,1,2,3,4 15 v        v = print every knot
 * The compact plan without buildings, no crowd, no stars, 30 steps a second, the player standing still. The real street fleet has buses, this has none.
 * A knot is a ring of cars each held by the next. It is counted once, when a car in or behind it has stood for 45 s.
 */
import { readFileSync } from 'node:fs';
if (globalThis.trafficEdits === undefined) throw new Error('start it with --import .../traffic-rules.mjs');
const root = new URL('../../../../', import.meta.url), load = (p) => import(new URL(p, root));
const { Chase, street } = await load('tools/sim/police.mjs'), { District } = await load('src/world/district.js'), { COMPACT_POLY } = await load('src/world/playArea.js'), { useDistrict } = await load('src/world/metrics.js'), { mulberry32 } = await load('src/core/rng.js');
if (globalThis.trafficEdits !== 11) throw new Error('the trial rules are not in: ' + globalThis.trafficEdits);
const [,, places = 'pave', counts = '26', seeds = '4242', mins = '15', verbose = ''] = process.argv;
Math.random = mulberry32(12345);
const city = street(), D = new District(JSON.parse(readFileSync(new URL('public/halstead-bay.district.json', root))), { play: COMPACT_POLY }); city.district = city.world.district = D; useDistrict(D);
const P = { spawn: [2355, 1408], pave: [2341, 1400], west: [2210, 1350], regent: [2400, 1750], north: [2350, 1150] };      // spawn stands on the road itself
const deg = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180 / Math.PI, add = (o, k, n = 1) => { o[k] = (o[k] ?? 0) + n; }, median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const node = (x, z) => D.graph.nodes.reduce((b, n) => { const d = Math.hypot(n.x - x, n.y - z); return d < b.d ? { d, n } : b; }, { d: 1e9 }), name = (n) => `${n.id} (${Math.round(n.x)}, ${Math.round(n.y)})`;
const pavement = ([x, z]) => { let b = null; for (let a = 0; a < 6.28; a += 0.1) for (let r = 0; r < 80; r++) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (D.tarmacDepth(X, Z) > 2 && (!b || r < b.r)) b = { r, X, Z }; } return [b.X, b.Z]; };
/** Follow "held by" from a car: a ring, a red light, the player, or nobody. */
const follow = (v) => { const way = []; let q = v; while (q && q !== 'player' && !way.includes(q)) { way.push(q); if ((q._lead ?? 9) >= 0.5) return { end: q._red ? 'light' : 'free' }; q = q._by; } return q === 'player' ? { end: 'player' } : q ? { end: 'ring', ring: way.slice(way.indexOf(q)) } : { end: 'nobody' }; };
const kinds = {}, where = {}, spunAt = {}, inside = {}, by = {};
for (const place of places === 'all' ? Object.keys(P) : places.split(',')) for (const cars of counts.split(',').map(Number)) for (const seed of seeds.split(',').map(Number)) {
  const [x, z] = place === 'spawn' ? P.spawn : pavement(P[place]), c = new Chase(city, { x, z, cars }), T = c.traffic, update = T.update.bind(T); T.rand = mulberry32(seed); globalThis.knots = 0;
  let clock = 0, spun = 0, stand = 0, live = 0, metres = 0, inOne = 0, tick = 0; const m = new Map(), seen = new Set(), close = new Set(), jam = [], flow = [];
  T.update = (me, dt) => { clock += dt; update(me, dt, clock); tick++;
    for (const v of T.cars) { let q = m.get(v); if (!q) m.set(v, q = { still: 0, born: 0, spun: -99 }); if (!v.live) { q.still = 0; q.path = null; continue; }
      if (q.path !== v.path) { q.path = v.path; q.born = clock; } else if (deg(v.yaw - q.yaw) > 120) { spun++; q.spun = clock; add(spunAt, name(node(v.x, v.z).n)); } q.yaw = v.yaw;
      live += dt; metres += v.speed * dt; if (v.speed >= 0.2) { q.still = 0; continue; } stand += dt; q.still += dt; if (q.still <= 45 || q.still - dt > 45) continue;
      const { ring } = follow(v); if (!ring) continue; const key = ring.map((o) => T.cars.indexOf(o)).sort((a, b) => a - b).join(); if (seen.has(key)) continue; seen.add(key);
      const j = node(ring.reduce((a, o) => a + o.x, 0) / ring.length, ring.reduce((a, o) => a + o.z, 0) / ring.length), h = ring.map((o) => deg(o.yaw - o._by.yaw)), kind = ring.length > 2 ? 'three or more in a ring' : h[0] > 135 ? 'nose to nose' : h[0] > 45 ? 'crossing' : 'side by side';
      const back = ring.some((o) => m.get(o).spun > clock - 60); add(kinds, kind + (back ? ', one of them turned round on the spot' : '')); add(where, name(j.n)); if (verbose) console.log('   ', Math.round(clock), 's', kind, 'at', name(j.n), ring.map((o) => `car ${T.cars.indexOf(o)} ${o.x.toFixed(0)},${o.z.toFixed(0)} heading ${Math.round(o.yaw * 180 / Math.PI)}${m.get(o).spun > clock - 60 ? ' TURNED' : ''}`).join(' | ')); }
    if (tick % 3 === 0) { const L = T.cars.filter((v) => v.live); for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i], b = L[k], key = T.cars.indexOf(a) + '-' + T.cars.indexOf(b); if (Math.hypot(a.x - b.x, a.z - b.z) > 1.5) { close.delete(key); continue; } inOne += dt * 6; if (close.has(key)) continue; close.add(key);
      const A = m.get(a), B = m.get(b); add(inside, clock - Math.max(A.born, B.born) < 1 ? 'put down on top of another' : clock - Math.max(A.spun, B.spun) < 10 ? 'after one turned round on the spot' : a._pass > 0 || b._pass > 0 ? 'the one whose turn it was' : deg(a.yaw - b.yaw) < 45 ? 'going the same way' : 'crossing or oncoming'); } } };
  for (let i = 1; i <= +mins; i++) { metres = live = stand = 0; c.run(60); jam.push([...m.values()].filter((q) => q.still > 45).length); flow.push(metres / live * 3.6); }
  const ends = {}; for (const [v, q] of m) if (q.still > 45) add(ends, follow(v).end);
  const g = by[cars] ??= { jam: [], five: [], flow: [], stand: [], spun: [], turns: [], inOne: [] }; g.jam.push(jam.at(-1)); g.five.push(jam[4] ?? 0); g.flow.push(flow.at(-1)); g.stand.push(100 * stand / live); g.spun.push(spun); g.turns.push(globalThis.knots); g.inOne.push(inOne);
  console.log(`${place} ${cars} cars seed ${seed}: jammed by the minute ${jam.join(' ')} | held by ${JSON.stringify(ends)} | turned round ${spun} | turns given ${globalThis.knots} | inside another ${inOne.toFixed(0)} car-seconds`);
}
const top = (o, n = 12) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k}: ${v}`).join('; ') || 'none', mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
console.log(`\nRULES ${process.env.RULES || 'none'}, ${mins} minutes`);
for (const [n, g] of Object.entries(by)) console.log(`${n} cars, ${g.jam.length} runs: jammed at the end, middle ${median(g.jam)}, most ${Math.max(...g.jam)}, runs with any ${g.jam.filter(Boolean).length}; after 5 min, middle ${median(g.five)}; km/h in the last minute ${mean(g.flow).toFixed(1)}; standing ${mean(g.stand).toFixed(0)}% of the last minute; turned round on the spot ${mean(g.spun).toFixed(1)} a run; turns given ${mean(g.turns).toFixed(1)} a run; inside another ${mean(g.inOne).toFixed(0)} car-seconds a run`);
console.log('knots:', top(kinds)); console.log('at:', top(where)); console.log('turned round at:', top(spunAt)); console.log('how cars came inside each other:', top(inside));
process.exit(0);
