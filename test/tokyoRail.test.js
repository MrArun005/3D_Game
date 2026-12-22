import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const P = await import('../src/world/railPlan.js');
const { District } = await import('../src/world/district.js');
const { COMPACT_POLY } = await import('../src/world/playArea.js');
const { STORES, HW, HD } = await import('../src/world/stores.js');
const { TokyoRail } = await import('../src/world/tokyoRail.js');
const { KERB_H } = await import('../src/world/metrics.js');

const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url), 'utf8')));
const f = P.railFrame(d), near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);
const corners = (b) => { const c = Math.cos(b.angle), s = Math.sin(b.angle); return [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([i, j]) => [b.x + c * i * b.hw - s * j * b.hd, b.z + s * i * b.hw + c * j * b.hd]); };
/** Do two turned boxes overlap (separating axes)? */
const overlap = (a, b) => [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2].every((t) => {
  const p = (q) => corners(q).map(([x, z]) => x * Math.cos(t) + z * Math.sin(t)), A = p(a), B = p(b);
  return Math.max(...A) > Math.min(...B) && Math.max(...B) > Math.min(...A);
});
const inPoly = (x, z) => { let k = false; for (let i = 0, j = COMPACT_POLY.length - 1; i < COMPACT_POLY.length; j = i++) { const [a, b] = COMPACT_POLY[i], [c, e] = COMPACT_POLY[j]; if ((b > z) !== (e > z) && x < ((c - a) * (z - b)) / (e - b) + a) k = !k; } return k; };

test('nothing of the railway stands on a road, and every road under it has six metres clear', () => {
  assert.ok(P.LINE.beam >= 6 && P.LINE.soffit >= 6);
  for (const s of P.railSolids(d)) for (const [x, z] of corners(s)) assert.ok(d.tarmacDepth(x, z) > 0.2, `${s.what} on the tarmac at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  for (const h of P.railHoles(d)) for (const [x, z] of corners(h)) assert.ok(d.tarmacDepth(x, z) > 1, 'a stairwell in the road');
});
test('it clears every building and stays inside the compact city', () => {
  const line = { ...(([x, z]) => ({ x, z }))(P.out(f, (P.LINE.u0 + P.LINE.u1) / 2, P.LINE.v)), hw: (P.LINE.u1 - P.LINE.u0) / 2, hd: P.LINE.half, angle: f.angle };
  const all = [line, ...P.railSolids(d), ...P.railHoles(d)]; let seen = 0;
  for (const block of d.blocks) for (const g of d.buildingsOf(block.id)) {
    const c = Math.cos(block.angle), n = Math.sin(block.angle), gx = g.x + g.w / 2, gz = g.y + g.d / 2;      // as districtWorld.js places them
    const b = { x: block.x + c * gx - n * gz, z: block.y + n * gx + c * gz }, box = { ...b, hw: g.w / 2, hd: g.d / 2, angle: block.angle };
    if (Math.hypot(b.x - f.x, b.z - f.z) > 700) continue; seen++;
    for (const s of all) assert.ok(!overlap(s, box), `${s.what ?? 'deck or hole'} meets a building in block ${block.id} at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`);
  }
  assert.ok(seen > 20);
  for (const s of all) for (const [x, z] of corners(s)) assert.ok(inPoly(x, z), `outside the city at ${x}, ${z}`);
  for (const q of STORES) {
    const b = d.blocks.find((k) => k.id === q.block), c = Math.cos(b.angle), n = Math.sin(b.angle), side = q.side >= 2;
    const shop = { x: b.x + c * q.x - n * q.y, z: b.y + n * q.x + c * q.y, hw: side ? HD : HW, hd: side ? HW : HD, angle: b.angle };
    for (const s of all) assert.ok(!overlap(s, shop), `${s.what ?? 'deck or hole'} meets ${q.name}`);
  }
  assert.ok(P.railStations(d).every((s) => s.block !== 313), 'on the showroom');
});
test('the commuter trains never jump, stop at the platform, and open only when standing', () => {
  for (const at of [P.commuterAt, P.expressAt]) {
    let was = at(0), stood = 0;
    for (let t = 0.02; t < P.EL_P * 2; t += 0.02) {
      const s = at(t);
      if (s.on && was.on) { near(s.u, was.u, 0.02 * 18 + 1e-6); near(Math.abs(s.v), Math.abs(was.v), 0.05); }
      else if (s.on !== was.on) { const e = s.on ? s.u : was.u, half = 2.5 * P.CAR.L; assert.ok(e - half > P.MASK[1] - 1 || e + half < P.MASK[0] + 1, 'appeared in the open'); }
      if (s.doors > 0) { assert.equal(s.v, 0); assert.equal(s.u, P.EL.stop); stood += 0.02; }
      was = s;
    }
    if (at === P.commuterAt) assert.ok(stood > 15); else assert.equal(stood, 0);
  }
});
test('the metro runs to and fro without a jump and opens its doors only at a platform', () => {
  let was = P.metroAt(0); const stops = new Set();
  for (let t = 0.02; t < P.METRO_P * 2; t += 0.02) {
    const s = P.metroAt(t); near(s.s, was.s, 0.02 * 17 + 1e-6); near(s.v, was.v, 0.05);
    if (s.at >= 0) { stops.add(s.at); assert.equal(s.v, 0); near(s.s, s.at * P.GAP); } else assert.equal(s.doors, 0);
    was = s;
  }
  assert.equal(stops.size, 2);
  for (const id of [0, 1]) { near(P.waitFor(P.arriving(id, 6), id), 6, 1e-6); assert.equal(P.metroAt(P.arriving(id, -1)).at, id); }
});
test('you board only beside an open door of a standing train', () => {
  const open = P.metroAt(6), door = P.doorsOf(P.METRO_CARS)[5], z = P.HALL.edge - 0.6;
  assert.equal(open.at, 0); assert.equal(P.doorAt(open, 0, door, z), door);
  assert.equal(P.doorAt(open, 1, door, z), null, 'the train is at the other station');
  assert.equal(P.doorAt(open, 0, door, 2), null, 'too far back');
  assert.equal(P.doorAt(P.metroAt(0.3), 0, door, z), null, 'doors still shut');
  assert.equal(P.doorAt(P.metroAt(30), 0, door, z), null, 'on its way');
});

/** A walk through it all with the real class, no renderer. */
const rail = () => {
  const r = new TokyoRail({ add() {} }, { blocks: [] }, {});                 // no block, no railway: nothing is built
  assert.equal(r.frame, null);
  const stub = () => ({ position: {}, userData: { doors: { set() {} }, dir() {} } });
  Object.assign(r, { frame: f, stations: P.railStations(d).map((s) => ({ ...s, x: s.way.x, z: s.way.z })), lights: new Map(), group: {}, way: {}, trains: [stub(), stub()], metro: stub() });
  r.hall = (i) => (r.halls[i] ??= { add() {} });
  return r;
};
const you = (x, z) => ({ active: true, x, z, y: KERB_H, vx: 0, vz: 0, camPos: { x, y: 2, z } });
test('down the steps, aboard, through the tunnel, off at the other station and up', () => {
  const r = rail(), a = r.stations[0], b = r.stations[1], me = you(...P.out(a.way, -1, 0));
  r.update(0.02, me.x, me.z, me);
  assert.match(r.prompt(me), /METRO/); assert.ok(r.use(me)); assert.equal(r.at, 'hall'); assert.equal(me.y, P.HALL.y); assert.ok(r.hidden);
  assert.equal(r.floor(me.x, me.z), P.HALL.y);
  let [x, z] = P.out(a.hall, P.doorsOf(4)[8], P.HALL.edge - 0.6); [me.x, me.z] = r.solid(x, z, 0.35);
  let t = 0; while (r.offer(me)?.do !== 'board' && t < 30) { r.update(0.02, me.x, me.z, me); t += 0.02; }
  assert.ok(t < 14, `waited ${t.toFixed(1)} s`); r.use(me); assert.equal(r.at, 'car');
  let far = 0, hop = 0;
  for (t = 0; t < 70 && !(r.state.at === 1 && r.offer(me)?.do === 'alight'); t += 0.02) {
    const px = me.x, pz = me.z, id = r.id; r.update(0.02, me.x, me.z, me); [me.x, me.z] = r.solid(me.x, me.z, 0.35);
    if (r.id !== id) hop++; else far = Math.max(far, Math.hypot(me.x - px, me.z - pz));
    const [lx, lz] = P.into(r.stations[r.id].hall, me.x, me.z); near(lz, P.HALL.track, 1); assert.ok(Math.abs(lx - (r.state.s - r.id * P.GAP)) < 2 * P.CAR.L, 'left behind by the train');
    if (r.state.v) assert.notEqual(r.offer(me)?.do, 'alight');
  }
  assert.equal(hop, 1); assert.ok(far <= 17 * 0.02 + 0.02, `carried ${far} m in a frame`); assert.equal(r.id, 1);
  r.use(me); assert.equal(r.at, 'hall');
  [me.x, me.z] = P.out(b.hall, 0, 1); assert.equal(r.offer(me).do, 'up'); r.use(me); assert.equal(r.at, null); assert.equal(me.y, KERB_H);
  assert.ok(Math.hypot(me.x - b.way.x, me.z - b.way.z) < 3); assert.ok(d.tarmacDepth(me.x, me.z) > 0);
});
test('walls hold you in the hall, and the lens with you', () => {
  const r = rail(), a = r.stations[0], me = you(...P.out(a.way, -1, 0)); r.update(0.02, me.x, me.z, me); r.use(me); r.clock = 40; r.update(0, me.x, me.z, me);
  for (let i = 0; i < 400; i++) {
    const [x, z] = P.out(a.hall, Math.sin(i * 7.3) * 80, Math.cos(i * 3.1) * 25), [lx, lz] = P.into(a.hall, ...r.solid(x, z, 0.35));
    assert.ok(Math.abs(lx) <= P.HALL.hx && lz < P.HALL.edge && (lz > 0 || Math.abs(lx) < P.HALL.stairW), `${lx}, ${lz}`);
  }
  const eye = [me.x, P.HALL.y + 1.55, me.z];
  for (let k = 0; k < 24; k++) { const t = (k * Math.PI) / 12, dir = [Math.cos(t), 0, Math.sin(t)], g = r.clear(...eye, ...dir, 60); assert.ok(g < 60, 'saw out of the hall'); }
});
test('caught or killed below puts you back in the street world; F is the railway\'s while you are down', () => {
  const r = rail(), me = you(...P.out(r.stations[0].way, -1, 0)); r.update(0.02, me.x, me.z, me); r.use(me); assert.ok(r.use({ ...me, ...(([x, z]) => ({ x, z }))(P.out(r.stations[0].hall, 20, 3)) }), 'no car is stolen through the ceiling');
  me.active = false; r.update(0.02, me.x, me.z, me); assert.equal(r.at, null);
});
