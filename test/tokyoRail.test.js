import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const P = await import('../src/world/railPlan.js');
const RR = await import('../src/world/railRoute.js');
const { railPlaces, hold, holdAboard } = await import('../src/world/railPlaces.js');
const { District } = await import('../src/world/district.js');
const { COMPACT_POLY, RACEWAY_POLY, makePlayArea } = await import('../src/world/playArea.js');
const { STORES, HW, HD } = await import('../src/world/stores.js');
const { TokyoRail, railSolidsAll } = await import('../src/world/tokyoRail.js');
const { RailPeople, seatsOf, standsOf } = await import('../src/world/railPeople.js');
const { buildCar } = await import('../src/world/railCars.js');
const { lineChunk, tunnelChunk, metroChunk, columns } = await import('../src/world/railWay.js');
const { buildElevated, buildHall, buildSands, buildWay } = await import('../src/world/railStations.js');
const { KERB_H } = await import('../src/world/metrics.js');

const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url), 'utf8')));
const route = RR.railRoute(d), { line, metro } = route, cut = RR.trench(metro), near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);
const corners = (b) => { const c = Math.cos(b.angle), s = Math.sin(b.angle); return [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([i, j]) => [b.x + c * i * b.hw - s * j * b.hd, b.z + s * i * b.hw + c * j * b.hd]); };
const overlap = (a, b) => [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2].every((t) => {
  const p = (q) => corners(q).map(([x, z]) => x * Math.cos(t) + z * Math.sin(t)), A = p(a), B = p(b);
  return Math.max(...A) > Math.min(...B) && Math.max(...B) > Math.min(...A);
});
const boxes = d.blocks.flatMap((k) => d.buildingsOf(k.id).map((g) => { const c = Math.cos(k.angle), n = Math.sin(k.angle), x = g.x + g.w / 2, z = g.y + g.d / 2; return { x: k.x + c * x - n * z, z: k.y + n * x + c * z, hw: g.w / 2, hd: g.d / 2, angle: k.angle, what: `a building of block ${k.id}` }; }));
const shops = STORES.map((q) => { const b = d.blocks.find((k) => k.id === q.block), c = Math.cos(b.angle), n = Math.sin(b.angle), side = q.side >= 2; return { x: b.x + c * q.x - n * q.y, z: b.y + n * q.x + c * q.y, hw: side ? HD : HW, hd: side ? HW : HD, angle: b.angle, what: q.name }; });
const strip = (path, s0, s1, hd, step = 8) => { const o = []; for (let s = s0; s < s1; s += step) { const p = path.at(s + step / 2); o.push({ x: p.x, z: p.z, hw: step / 2 + 0.2, hd, angle: p.a, s }); } return o; };

test('both lines clear every building, every store and the water, end to end', () => {
  const ends = P.out(route.sands, -45, 2), all = [...strip(line, 0, line.length, 4.5), ...strip(metro, cut.a, metro.length, 3.4), { x: ends[0], z: ends[1], hw: 63, hd: 12.8, angle: route.sands.angle }];
  for (const a of all) {
    for (const b of [...boxes, ...shops]) if (Math.hypot(a.x - b.x, a.z - b.z) < a.hw + b.hw + b.hd + 10) assert.ok(!overlap(a, b), `the line meets ${b.what} at ${a.x.toFixed(0)}, ${a.z.toFixed(0)}`);
    for (const [x, z] of corners(a)) assert.ok(!d.inWater(x, z), `in the water at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  }
});
test('six metres clear over every road; nothing that stands on the ground is on tarmac', () => {
  let over = 0;
  for (let s = 0; s < line.length; s += 3) for (const o of [-4.3, 0, 4.3]) { const p = line.at(s, o); if (d.tarmacDepth(p.x, p.z) > 0 || d.elevationAt(p.x, p.z) > 3) continue; over++; assert.ok(p.y - 2.3 >= 6, `rail ${p.y.toFixed(2)} m over a road at s ${s}`); }
  assert.ok(over > 40);
  for (let s = cut.a; s < metro.length; s += 3) for (const o of [-3, 0, 3]) { const p = metro.at(s, o); assert.ok(d.tarmacDepth(p.x, p.z) > 0 || d.elevationAt(p.x, p.z) > 3, `the cutting meets a road at s ${s}`); }
  for (const s of railSolidsAll(d, route)) if (s.what !== 'bank' && s.what !== 'cutting') for (const [x, z] of corners(s)) assert.ok(d.tarmacDepth(x, z) > 0.2, `${s.what} on the tarmac at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  for (const h of P.railHoles(d)) for (const [x, z] of corners(h)) assert.ok(d.tarmacDepth(x, z) > 1, 'a stairwell in the road');
});
test('under the expressway: a train and its wires fit below the deck', () => {
  let under = 0; for (let s = RR.BANK; s < line.length; s += 2) { const p = line.at(s), e = d.elevationAt(p.x, p.z); if (e > 3) { under++; assert.ok(e - 1.2 > p.y + 3.9, `deck ${e} over rail ${p.y} at ${s}`); } } assert.ok(under > 3);
});
test('grades and curves a train could take, and columns no more than a girder apart', () => {
  for (const [p, g] of [[line, 0.025], [metro, 0.045]]) for (let s = 0; s < p.length; s += 5) { const q = p.at(s); assert.ok(Math.abs(q.g) <= g, `grade ${q.g} at ${s}`); assert.ok(Math.abs(q.k) < 1 / 110); }
  const c = columns(); for (let i = 1; i < c.length; i++) assert.ok(c[i].s > c[i - 1].s && c[i].s - c[i - 1].s < 60, `${c[i - 1].s} to ${c[i].s}`);
});
test('the terminus is an island of the play area, apart from the raceway, on land', () => {
  const poly = RR.sandsPoly(route), W = makePlayArea([COMPACT_POLY, RACEWAY_POLY, poly]), alone = makePlayArea([COMPACT_POLY, RACEWAY_POLY]);
  for (const [x, z] of poly) { assert.ok(!alone.contains(x, z)); }
  for (const [u, v] of [[16, 3], [40, 0], [30, 35], [30, 60], [-60, 70], [80, 60]]) { const [x, z] = P.out(route.sands, u, v); assert.ok(W.contains(x, z) && !d.inWater(x, z)); }
});
test('the seafront keeps off the station, the forecourt and the path to the sand', () => {
  const D = Object.create(d); new TokyoRail({ add() {} }, D, {}); const f = route.sands;
  for (const [u, v, no] of [[20, 0, true], [40, -10, true], [30, 40, true], [-50, 20, true], [70, 30, false], [-50, 40, false]]) assert.equal(D.railKeepOut(...P.out(f, u, v), 0.5), no, `${u}, ${v}`);
});
test('every door that opens is level with its platform, from the first to the last', () => {
  const floors = { el: P.EL.y, sands: P.SANDS.floor, hall0: P.HALL.y, hall1: P.HALL.y }; let doors = 0;
  for (const t of RR.services(route)) t.table.stops.forEach((s, i) => { const at = t.calls[i]; if (!at) return; for (const x of P.doorsOf(t.cars)) { doors++; near(t.path.y(s + x) + P.CAR.floor, floors[at], 0.12); } });
  assert.ok(doors > 80, `${doors}`);
});
test('the trains never jump, and open their doors only when standing at a platform', () => {
  for (const t of RR.services(route)) {
    let was = t.table.at(0); const seen = new Set();
    for (let q = 0.05; q < t.table.T * 1.5; q += 0.05) { const n = t.table.at(q); near(n.s, was.s, 0.05 * 25); near(n.v, was.v, 0.08); if (n.doors > 0) { assert.equal(n.v, 0); near(n.s, t.table.stops[n.at]); seen.add(n.at); } was = n; }
    assert.equal(seen.size, t.table.stops.length);
    for (let i = 0; i < t.table.stops.length; i++) for (const c of t.table.calls(i)) assert.equal(t.table.at(c.t + 0.01).at, i);
  }
});
test('a ride out to the beach is one to two minutes', () => { const [l, , m] = RR.services(route); for (const [t, a, b] of [[l, 0, 1], [m, 1, 2]]) { const r = P.run(t.table.stops[b] - t.table.stops[a], t.id === 'metro' ? 24 : 22, t.id === 'metro' ? 1.15 : 0.95).T; assert.ok(r > 60 && r < 125, `${t.id} ${r}`); } });

/* a walk through it all with the real class, no renderer */
const you = () => ({ active: true, x: 0, z: 0, y: KERB_H, vx: 0, vz: 0, yaw: 0, camYaw: 0, camPos: { x: 0, y: 2, z: 0 }, isGrounded: true });
const world = () => { const r = new TokyoRail({ add() {} }, Object.create(d), {}), me = you(), step = () => r.update(0.02, me.x, me.z, me); return { r, me, step,
  at(fr, u, v) { [me.x, me.z] = P.out(fr, u, v); me.y = r.floor(me.x, me.z) ?? KERB_H; step(); },
  walk(fr, u, v) { for (let i = 0; i < 6000; i++) { step(); const [a, b] = P.into(fr, me.x, me.z), D = Math.hypot(u - a, v - b); if (D < 0.12) return; const k = Math.min(0.1, D) / D, [x, z] = P.out(fr, a + (u - a) * k, b + (v - b) * k); [me.x, me.z] = r.at ? r.solid(x, z) : [x, z]; me.y = r.floor(me.x, me.z) ?? KERB_H; } assert.fail(`stuck ${r.at} going to ${u}, ${v}: ${P.into(fr, me.x, me.z)}`); },
  until(fn, max = 400) { for (let t = 0; t < max; t += 0.02) { if (fn()) return t; const x = me.x, z = me.z, y = me.y; step(); if (r.at === 'car') assert.ok(Math.hypot(me.x - x, me.z - z) < 0.55 && Math.abs(me.y - y) < 0.05, 'thrown about'); [me.x, me.z] = r.at ? r.solid(me.x, me.z) : [me.x, me.z]; if (r.at) me.y = r.floor(me.x, me.z); } assert.fail('never'); } }; };
test('up the stairs, out to the beach by train, onto the forecourt, back by metro, up to the street', () => {
  const w = world(), { r, me } = w, el = r.places.el, S = r.places.sands;
  w.at(el.frame, 80, -7); assert.match(r.prompt(me), /HARBOUR LINE/); w.walk(el.frame, 64.3, -7); assert.equal(r.at, 'el'); near(me.y, P.EL.y, 0.01); w.walk(el.frame, 64.3, -3);
  assert.ok(w.until(() => r.by.local.now.at === 0 && r.by.local.now.doors > 0.9) < 45); const t = r.by.local, door = t.doors.map((q) => t.now.s + q + P.LINE.u0).sort((a, b) => Math.abs(a - 64.3) - Math.abs(b - 64.3))[0];
  w.walk(el.frame, door, P.EL.v1 + 0.45); assert.equal(r.at, 'car', 'walked in through the door'); assert.ok(r.indoors && !r.hidden);
  w.until(() => t.now.at === 1 && r.offer(me)?.do === 'alight', 200); assert.match(r.prompt(me), /HALSTEAD SANDS/); r.use(me); assert.equal(r.at, 'sands'); near(me.y, P.SANDS.floor, 1e-6);
  for (const [u, v] of [[-1, -5], [-1, 3.2], [7, 3.25], [16, 3]]) w.walk(S.frame, u, v); w.walk(S.frame, 24, 3); assert.equal(r.at, null); assert.ok(!d.inWater(me.x, me.z));
  w.walk(S.frame, 15, 3); assert.equal(r.at, 'sands'); for (const [u, v] of [[7, 3.25], [1, 3.25], [-1.5, 5], [-20, 8.6]]) w.walk(S.frame, u, v);
  const m = r.by.metro; w.until(() => m.now.at === 2 && m.now.doors > 0.9 && r.offer(me)); [me.x, me.z] = P.out(S.frame, m.now.s + m.doors[9] - metro.length, P.SANDS.island[1] - 0.5); assert.equal(r.offer(me)?.do, 'board'); r.use(me); assert.equal(r.at, 'car'); assert.ok(!r.hidden);
  w.until(() => r.hidden, 120); w.until(() => m.now.at === 1 && r.offer(me)?.do === 'alight', 200); assert.match(r.prompt(me), /LITTLE TOKYO/); r.use(me); assert.equal(r.at, 'hall0'); near(me.y, P.HALL.y);
  w.walk(r.place.frame, 0, 1); assert.equal(r.offer(me).do, 'up'); r.use(me); assert.equal(r.at, null); assert.equal(me.y, KERB_H); assert.ok(d.tarmacDepth(me.x, me.z) > 0);
});
test('down at Kingsway North, the metro comes soon and takes you to Little Tokyo', () => {
  const w = world(), { r, me } = w; w.at(r.stations[1].way, -1, 0); assert.match(r.prompt(me), /KINGSWAY/); r.use(me); assert.equal(r.at, 'hall1'); assert.ok(w.until(() => r.by.metro.now.at === 0 && r.by.metro.now.doors > 0.9) < 20);
  [me.x, me.z] = P.out(r.place.frame, r.by.metro.doors[6], P.HALL.edge - 0.5); r.use(me); assert.equal(r.at, 'car'); w.until(() => r.by.metro.now.at === 1 && r.offer(me)?.do === 'alight', 120); r.use(me); assert.equal(r.at, 'hall0');
});
test('walls hold you on every platform and in every car, and the lens with you', () => {
  const places = railPlaces(route);
  for (const [k, p] of Object.entries(places)) for (let i = 0; i < 600; i++) { const u = Math.sin(i * 7.3) * 130, v = Math.cos(i * 3.1) * 22, [a, b] = hold(p, u, v); assert.ok(p.rects.some(([q, w, e, f]) => a > q - 1.2 && a < w + 1.2 && b > e - 1.2 && b < f + 1.2), k); for (const e of p.edges) assert.ok(k === 'sands' ? !(b > P.SANDS.land[1] - 0.2 && b < P.SANDS.island[0] + 0.2 && a < -2.9) : b < e.v); }
  for (let i = 0; i < 500; i++) { const h = holdAboard(Math.sin(i) * 90, Math.cos(i * 1.7) * 9, 5, false); assert.ok(Math.abs(h.z) <= 0.88 && Math.abs(h.x) < 45 - 2.9); }
  const w = world(), { r, me } = w; w.at(r.stations[0].way, -1, 0); r.use(me); const eye = [me.x, P.HALL.y + 1.55, me.z]; for (let k = 0; k < 24; k++) assert.ok(r.clear(...eye, Math.cos(k * 0.26), 0, Math.sin(k * 0.26), 70) < 70, 'saw out of the hall');
});
test('caught or killed below puts you back in the street world; F is the railway\'s while you are down', () => {
  const w = world(), { r, me } = w; w.at(r.stations[0].way, -1, 0); r.use(me); assert.ok(r.use(me)); w.step(); w.at(r.stations[0].way, -1, 0); r.at = 'hall0'; [me.x, me.z] = P.out(r.places.hall0.frame, 20, 3); assert.ok(r.use(me), 'no car is stolen through the ceiling');
  me.active = false; w.step(); assert.equal(r.at, null);
});
test('passengers sit on the seats, keep to the platform, get in and get out', () => {
  assert.equal(seatsOf(false).length, 36); for (const s of [...seatsOf(true), ...seatsOf(false)]) assert.ok(Math.abs(s.x) < 9 && Math.abs(s.z) < 1); assert.equal(standsOf(true, 1).length, 8);
  const w = world(), { r, me } = w; let n = 0; const live = new Map(), fleet = { ready: true, variants: [], spawn: () => n++, release() {}, hide: (i) => live.delete(i), setPose: (i, x, y, z, a) => { assert.ok([x, y, z, a].every(Number.isFinite)); live.set(i, [x, y, z]); }, setLook() {}, setHands() {}, dress() {} };
  const q = new RailPeople(r, { fleet, scene: { add() {} } }); q.posts = []; r.people = q; const p = r.places.el; r.at = 'el'; [me.x, me.z] = P.out(p.frame, 70, -2.5); me.y = P.EL.y; const before = new Set(q.folk.filter((f) => f.train === r.by.local));
  let most = 0; for (let i = 0; i < 9000; i++) { r.at = 'el'; w.step(); most = Math.max(most, live.size); } assert.ok(most > 10 && most <= 34); const now = q.folk.filter((f) => f.train === r.by.local);
  assert.ok(now.some((f) => !before.has(f)), 'nobody got in'); assert.ok([...before].some((f) => !now.includes(f)), 'nobody got out'); assert.ok(q.folk.length < 260);
  for (const f of q.folk) if (f.place === 'el' && f.edge && !f.path && !f.boarding && f.y === undefined) assert.ok(f.z < P.EL.v1 - 0.3, `waiting at ${f.x}, ${f.z}`);
});
test('what is drawn stays inside its budget, and no vertex is lost', () => {
  const ok = (sh, max, what) => { const g = sh.P ? sh : null, P0 = g ? sh.P : sh.attributes.position.array; assert.ok(!P0.some(Number.isNaN), what); const n = g ? sh.tris : (sh.index.count / 3); assert.ok(n > 0 && n <= max, `${what}: ${n} triangles`); };
  for (const f of ['commuter', 'metro']) for (const h of [true, false]) { const [a, b, c] = [true, 'mid', false].map((l) => buildCar(f, h, l).tris); assert.ok(a < 62000 && b < 33000 && c < 4000, `${f}: ${a}, ${b}, ${c}`); }
  for (const s of [0, 125, 375, 1125, 1500]) { const c = lineChunk(route, s, s + 125, [2300, 1400]); ok(c.struct, 12000, 'way'); ok(c.kit, 26000, 'fittings'); }
  ok(tunnelChunk(route, 700, 825, [0, 0]), 9000, 'tunnel'); ok(metroChunk(route, cut.a, cut.a + 125, [0, 0]).kit, 13000, 'cutting');
  for (const [b, k, t] of [[buildElevated(), 48000, 95000], [buildHall(0), 50000], [buildHall(1), 52000], [buildSands(), 66000, 50000], [buildWay(0), 6000]]) { ok(b.kit, k, 'station'); if (t) ok(b.trim, t, 'its furniture'); }
});
test('F sits you on an empty seat, the seat rides with the train, and F or a step gets you up', () => {
  const w = world(), { r, me } = w; me.isGrounded = true; w.at(r.stations[1].way, -1, 0); r.use(me); w.until(() => r.by.metro.now.at === 0 && r.by.metro.now.doors > 0.9 && r.by.metro.now.left > 4);
  [me.x, me.z] = P.out(r.place.frame, r.by.metro.doors[6], P.HALL.edge - 0.5); r.use(me); assert.equal(r.at, 'car'); w.until(() => r.by.metro.now.at < 0 && r.by.metro.now.left < 20, 60);
  const q = () => r.ride.poses[r.car], c = r.ride.formation[r.car], k = c.turn < 0 ? -1 : 1, s = seatsOf(c.end)[2];
  [me.x, me.z] = P.out(q(), s.x * k, 0.3 * Math.sign(s.z * k)); const o = r.offer(me); assert.equal(o.do, 'sit'); assert.match(o.line, /SIT DOWN/);
  /* somebody on it: another one is offered, or none */
  r.people = { folk: [{ train: r.ride, car: r.car, seat: true, x: o.seat.x * k, z: o.seat.z * k }], update() {} }; const other = r.offer(me).seat; assert.ok(!other || Math.hypot(other.x - o.seat.x, other.z - o.seat.z) > 0.3); r.people = null;
  assert.ok(r.use(me)); assert.ok(me.sit); assert.match(r.prompt(me), /STAND UP/);
  for (let i = 0; i < 200; i++) { w.step(); const [a, b] = P.into(q(), me.x, me.z); near(a, me.sit.x, 1e-6); near(Math.abs(b), 0.49, 1e-6); assert.deepEqual(r.solid(me.x, me.z), [me.x, me.z]); const f = -me.yaw - q().angle; assert.ok(Math.sin(f) * b < 0, 'faces the aisle'); }
  r.use(me); assert.equal(me.sit, null); w.step(); const [x, z] = r.solid(me.x, me.z); assert.ok(Math.abs(P.into(q(), x, z)[1]) <= 0.43, 'back in the aisle');
  r.use(me); assert.ok(me.sit); w.until(() => r.offer(me)?.do === 'alight', 120); r.use(me); assert.equal(me.sit, null, 'getting off gets you up');
});

test('the distant pavement slab leaves the metro stairs open', async () => {
  const { slabPieces } = await import('../src/world/districtWorld.js');
  const D = d, holes = P.railHoles(D);
  const inside = (q, bl, x, z) => { const c = Math.cos(bl.angle), s = Math.sin(bl.angle), dx = x - q.x, dz = z - q.z; return Math.abs(dx * c + dz * s) < q.w / 2 - 0.01 && Math.abs(dz * c - dx * s) < q.d / 2 - 0.01; };
  let cut = 0;
  for (const bl of D.blocks) {
    const ps = slabPieces(bl, holes); if (ps.length === 1 && Math.abs(ps[0].w - bl.w) < 1e-9 && Math.abs(ps[0].d - bl.h) < 1e-9) continue; cut++;
    assert.ok(ps.reduce((a, q) => a + q.w * q.d, 0) > bl.w * bl.h * 0.8, 'most of the block is still there');
  }
  assert.ok(cut >= 2, 'both stairs are in a block');
  for (const h of holes) for (const i of [-0.9, 0, 0.9]) for (const j of [-0.9, 0, 0.9]) {
    const c = Math.cos(h.angle), s = Math.sin(h.angle), x = h.x + c * i * h.hw - s * j * h.hd, z = h.z + s * i * h.hw + c * j * h.hd;
    for (const bl of D.blocks) for (const q of slabPieces(bl, holes)) assert.ok(!inside(q, bl, x, z), `slab over the stairs of block ${h.block}`);
  }
});
