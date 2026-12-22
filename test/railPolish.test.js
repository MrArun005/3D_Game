/* Small faults of the railway, each with the check that finds it again. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const P = await import('../src/world/railPlan.js');
const { District } = await import('../src/world/district.js');
const { TokyoRail } = await import('../src/world/tokyoRail.js');
const { buildCar } = await import('../src/world/railCars.js');
const { boardOf, goingOf, goingText, cell, sheetRoom, KIND } = await import('../src/world/railLook.js');
const { HANDS, SITE, SIGNS } = await import('../src/world/railSiteLook.js');
const { buildElevated, buildHall, buildSands } = await import('../src/world/railStations.js');
const { legendRows, moveApart, mapTransform } = await import('../src/ui/hud.js');
const { STORES } = await import('../src/world/stores.js');
const { RailPeople } = await import('../src/world/railPeople.js');
const { shelter } = await import('../src/world/weather.js');
const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url), 'utf8')));

test('the ceiling of a car is shut from cove to cove', () => {
  for (const fam of ['commuter', 'metro']) for (const head of [true, false]) {
    const { body } = buildCar(fam, head), p = body.attributes.position, ix = body.index, x = 0.31, down = [];
    /* every face you see from below that crosses x, between head height and the roof */
    for (let i = 0; i < ix.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => ix.getX(i + k)), X = [p.getX(a), p.getX(b), p.getX(c)]; if (Math.min(...X) > x || Math.max(...X) < x) continue;
      const Y = [p.getY(a), p.getY(b), p.getY(c)], Z = [p.getZ(a), p.getZ(b), p.getZ(c)]; if (Math.min(...Y) < 2.9 || Math.max(...Y) > 3.3) continue;
      if ((Z[1] - Z[0]) * (X[2] - X[0]) - (X[1] - X[0]) * (Z[2] - Z[0]) < -1e-9) down.push([X, Z]);
    }
    for (let z = -1; z <= 1; z += 0.002) assert.ok(down.some(([X, Z]) => { const s = [0, 1, 2].map((k) => { const j = (k + 1) % 3; return (X[j] - X[k]) * (z - Z[k]) - (Z[j] - Z[k]) * (x - X[k]); }); return s.every((v) => v >= -1e-9) || s.every((v) => v <= 1e-9); }), `${fam}: open at z ${z.toFixed(3)}`);
  }
});

test('rain stops at the roofs of the railway and falls beside them', () => {
  const r = new TokyoRail({ add() {} }, Object.create(d), {}); r.update(0.02, 0, 0, null);
  /* a drop every half metre round a lens, three heights below it and at it; is the one at (x, y, z) still there? */
  const wet = (x, y, z) => { const p = new Float32Array([x, y, z]); shelter(p, 1, r.roofs(x, z)); assert.ok(p[1] === Math.fround(y) || (p[1] > y && p[1] < 24.1)); return p[1] === Math.fround(y); }, at = (fr, u, v, y) => wet(...P.out(fr, u, v).toSpliced(1, 0, y));
  assert.equal(wet(3695, 1.65 + 1.6, 2164), false, 'the platform at Halstead Sands');
  const el = r.places.el, f = el.frame, S = r.places.sands.frame;
  for (let u = 63.8; u < 78; u += 0.5) for (const v of [-7.8, -7.1, -6.4]) for (const h of [0.2, 1.6, 2.4]) assert.equal(at(f, u, v, el.floor(u, v) + h), false, `the stairs at ${u}, ${v}`);
  for (let u = 19; u < 116; u += 3) assert.equal(at(f, u, -3, P.EL.y + 1.6), false, 'the platform up there');
  for (const s of r.stations) assert.equal(at(s.way, 4, 0, 1), false, 'the way down to the metro');
  assert.equal(at(f, 70, -10, 1.6), true, 'the pavement beside the stairs'); assert.equal(at(f, 70, -7, 16), true, 'over the canopy'); assert.equal(at(S, 24, 3, 1.6), true, 'the forecourt'); assert.equal(at(S, -40, -14, 1.6), true, 'beyond the wall');
  const q = r.by.metro.poses[1]; assert.equal(at(q, 3, 0.5, q.y + 2.4), false, 'in a car'); const t = r.by.local; t.clock = t.table.calls(0)[0].t + 60; r.update(0.02, 0, 0, null); const c = t.poses[2];
  assert.equal(at(c, 3, 0.5, c.y + 2.4), false, 'in a car on the way'); assert.equal(at(c, 3, 3, c.y + 2.4), true, 'outside its window'); assert.equal(r.roofs(1000, 1000).length, 0);
});

test('the boards of a train say where it is going, and turn round with it', () => {
  const r = new TokyoRail({ add() {} }, Object.create(d), {}), ends = { local: ['Little Tokyo', 'Halstead Sands'], metro: ['Kingsway North', 'Halstead Sands'] };
  for (const [id, names] of Object.entries(ends)) {
    const t = r.by[id], n = t.table.stops.length; const said = (i) => goingText(t.family, goingOf(id, t.table.at(i).dir))[0];
    for (const [stop, name] of [[0, names[1]], [n - 1, names[0]]]) { const c = t.table.calls(stop)[0]; assert.match(said(c.t + 5), new RegExp(`for ${name}$`), `${id} standing at stop ${stop}`); assert.match(said(c.t + t.table.dwell + 20), new RegExp(`for ${name}$`)); }
  }
  /* what the shader looks up: the other sign, whole, and nothing of a neighbour */
  assert.ok(sheetRoom() >= 0, 'the sheet is full'); const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
  for (const [fam, side, front, n] of [['commuter', 'sideC', 'frontC', 4], ['metro', 'sideM', 'frontM', 2]]) for (let i = 1; i < n; i++) {
    const { move, at } = boardOf(fam, i), a = cell(side), b = cell(`side_${fam}${i}`), f = cell(front), g = cell(`front_${fam}${i}`), h = 0.5 / 2048;
    near(a[0] + move.x, b[0]); near(a[1] + move.y, b[1]); near(a[2] + move.x, b[2]); near(at.x + move.z, g[0] - h); near(at.y + move.w, g[1] - h); near(at.z + move.z, g[2] + h); near(at.w + move.w, g[3] + h); assert.ok(at.x > f[0] && at.z < f[2] && at.y > f[1] && at.w < f[3]);
  }
  for (const fam of ['commuter', 'metro']) for (const head of [true, false]) { const fx = buildCar(fam, head).body.attributes.fx; let n = 0; for (let i = 0; i < fx.count; i++) if (fx.getW(i) === KIND.sign) n++; assert.ok(n > 0, 'a sign on the side'); }
});

test('every station clock has the hands of the game\'s clock', () => {
  let hour = 0; const r = new TokyoRail({ add() {} }, Object.create(d), {}, { hour: () => hour }), turn = (h) => { hour = h; r.update(0.02, 0, 0, null); return [HANDS.value.x, HANDS.value.y].map((a) => (a * 180) / Math.PI); }, near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-3, `${a} is not ${b}`));
  near(turn(3), [90, 0]); near(turn(15.5), [105, 180]); near(turn(21.75), [292.5, 270]); near(turn(24), [0, 0]);
  /* the hands go on every dial and on nothing else */
  const [u0, v0, u1, v1] = SIGNS.cell('clock');
  for (const [b, faces] of [[buildElevated(), 2], [buildHall(0), 4], [buildHall(1), 4], [buildSands(), 6]]) { let n = 0; for (const k of [b.kit, b.trim]) for (let i = 0; k && i < k.F.length / 4; i++) { const on = k.U[i * 2] > u0 && k.U[i * 2] < u1 && k.U[i * 2 + 1] > v0 && k.U[i * 2 + 1] < v1; assert.equal(k.F[i * 4 + 3] === SITE.clock, on); if (on) n++; } assert.equal(n, faces * 28); }
});

test('the big map: the legend keeps clear of the title bar and of itself', () => {
  const words = ['You', 'GPS waypoint', 'Route', 'Objective', 'Hospital', 'Police station', 'Police cruiser', 'Store', 'Police search area', 'Little Tokyo', 'Metro', 'Metro line', 'Railway', 'City boundary'];
  for (const em of [6.4, 7.5, 8.6]) for (const left of [560, 640, 720]) {                      // a narrow and a wide typeface
    const w = words.map((t) => t.length * em), at = legendRows(w, left, 1654); assert.equal(at.length, w.length);
    at.forEach((a, i) => { assert.ok(a.x - 6 >= left && a.x + 14 + w[i] <= 1654.001, `${words[i]} at ${a.x}`); assert.ok(a.y >= 12 && a.y <= 46, `${words[i]} outside the bar`); at.forEach((b, j) => { if (j > i) assert.ok(Math.abs(a.y - b.y) > 14 || a.x + 14 + w[i] < b.x - 6 || b.x + 14 + w[j] < a.x - 6, `${words[i]} on ${words[j]}`); }); });
  }
  const one = legendRows([30, 40], 600, 1654); assert.equal(one[0].y, one[1].y); assert.ok(one[0].x < one[1].x);
});
test('the big map: Kingsway North is beside the wine shop, not under it', () => {
  const r = new TokyoRail({ add() {} }, Object.create(d), {}), s = STORES.find((q) => q.name === 'KINGSWAY WINES'), b = d.blocks.find((q) => q.id === s.block), shop = { x: 2249, z: 1074 }; assert.ok(s && Math.hypot(b.x - shop.x, b.y - shop.z) < 90);
  const { sc, ox, oz } = mapTransform(1680, 1200, { x0: 1500, z0: 700, x1: 3900, z1: 2400 }), put = (q) => ({ px: ox + q.x * sc, pz: oz + q.z * sc }), was = [...r.marks, shop].map(put), now = moveApart(was.map((q) => ({ ...q })));
  assert.ok(was.some((a, i) => was.some((q, j) => j > i && Math.hypot(a.px - q.px, a.pz - q.pz) < 14)), 'they never met'); now.forEach((a, i) => { assert.ok(Math.hypot(a.px - was[i].px, a.pz - was[i].pz) < 16, 'sent away'); now.forEach((q, j) => { if (j > i) assert.ok(Math.hypot(a.px - q.px, a.pz - q.pz) > 15.9); }); });
  const same = moveApart([{ px: 5, pz: 5 }, { px: 5, pz: 5 }, { px: 5, pz: 5 }]); assert.ok(Math.hypot(same[0].px - same[1].px, same[0].pz - same[1].pz) > 15 && Math.hypot(same[1].px - same[2].px, same[1].pz - same[2].pz) > 15);
});

/* the railway with people on it, no picture: `seen` is who has a body and where it stands */
function peopled() {
  const rail = new TokyoRail({ add() {} }, Object.create(d), {}), seen = new Map(); let n = 0;
  const fleet = { ready: true, variants: [], spawn: () => n++, release() {}, hide: (i) => seen.delete(i), setPose: (i, x, y, z) => { assert.ok([x, y, z].every(Number.isFinite)); seen.set(i, { x, y, z }); }, setLook() {}, setHands() {}, dress() {}, setHook() {} };
  const q = new RailPeople(rail, { fleet, scene: { add() {} } }), me = { active: true, x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: 0, camYaw: 0, isGrounded: true }; rail.people = q; q.posts = [];
  const put = (k, u, v) => { rail.at = k; [me.x, me.z] = P.out(rail.places[k].frame, u, v); me.y = rail.places[k].floor(u, v); }, step = (dt = 0.05) => rail.update(dt, me.x, me.z, me);
  return { rail, q, me, put, step, seen, bodies: () => q.folk.filter((p) => p.body >= 0 && seen.has(p.body) && !p.fixed).map((p) => ({ p, ...seen.get(p.body) })) };
}
test('people wait apart, and never two in one place on the stairs', () => {
  const s = peopled(); let worst = 9, close = 0, all = 0, came = 0, out = 0; const f = s.rail.places.el.frame;
  s.put('el', 70, -3.4); for (let i = 0; i < 20 * 400; i++) {
    s.rail.at = 'el'; s.step(); const list = s.bodies().filter((b) => b.p.place === 'el');
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      const A = list[a], B = list[b], D = Math.hypot(A.x - B.x, A.z - B.z); if (A.p.v < 0.01 && B.p.v < 0.01 && !A.p.boarding && !B.p.boarding && !(A.p.hold > 0) && !(B.p.hold > 0)) worst = Math.min(worst, D);
      all++; if (D < 0.35) close++;
    }
    for (const b of list) { const [, v] = P.into(f, b.x, b.z); if (v < -6) { if (b.p.leaving) out++; else came++; } }
  }
  assert.ok(came > 100 && out > 100, `nobody on the stairs: ${came} up, ${out} down`); assert.ok(worst > 0.5, `two stand ${worst.toFixed(2)} m apart`); assert.ok(close / all < 0.0015, `${close} of ${all} pairs in one another`);
  for (const k of ['el', 'sands', 'hall0', 'hall1']) { const w = s.q.folk.filter((p) => p.place === k && p.spot); for (const a of w) for (const b of w) if (a !== b) assert.ok(Math.hypot(a.spot.x - b.spot.x, a.spot.z - b.spot.z) > 0.75, k); }
});
test('coming and going again leaves no more people on a platform than it should have', () => {
  const s = peopled(), t = s.rail.by.local; let left = 0;
  for (let n = 0; n < 12; n++) {                                          // a train comes in, and you are gone while they are on the stairs
    s.put('el', 70, -3.4); t.clock = t.table.calls(0)[0].t; for (let i = 0; i < 80; i++) { s.rail.at = 'el'; s.step(); } left += s.q.folk.filter((p) => p.place === 'el' && p.leaving).length;
    s.rail.at = null; s.me.x = 0; s.me.z = 0; s.me.y = 0; for (let i = 0; i < 12; i++) s.step();
  }
  assert.ok(left > 5); assert.ok(s.q.folk.filter((p) => p.place === 'el' && p.edge).length <= 9);
});
test('whoever stands where you are steps aside, on a platform and in a car, and goes back when you have gone', () => {
  const s = peopled(); s.put('el', 60, -3); for (let i = 0; i < 40; i++) s.step(); const w = s.bodies().map((b) => b.p).filter((p) => p.place === 'el' && p.edge && !p.path)[0], was = { x: w.x, z: w.z }; assert.ok(w);
  s.put('el', w.x + 0.05, w.z); for (let i = 0; i < 40; i++) s.step(); const gap = (p, at) => Math.hypot(p.x - at.x, p.z - at.z); if (!w.path) assert.ok(gap(w, { x: was.x + 0.05, z: was.z }) > 0.7, 'inside you'); s.put('el', w.x + 6, w.z); for (let i = 0; i < 40; i++) s.step(); if (!w.path) assert.ok(gap(w, was) < 0.05, 'did not go back');
  /* in a car under way, at each of the places people stand */
  const m = peopled(), t = m.rail.by.metro, run = () => { t.clock = t.table.calls(1).find((c) => c.dir > 0).t + t.table.dwell + 6; }; m.put('hall0', 0, 3); m.step(); run(); m.step();
  let tried = 0; for (const p of m.q.folk.filter((q) => q.train === t && q.stand)) {
    run(); const home = { x: p.stand.x, z: p.stand.z }, c = t.formation[p.car], k = c.turn < 0 ? -1 : 1, sit = () => { m.rail.ride = t; m.rail.car = p.car; m.rail.at = 'car'; const q = t.poses[p.car]; [m.me.x, m.me.z] = P.out(q, home.x * k, home.z * k); m.me.y = q.y + P.CAR.floor; };
    sit(); for (let i = 0; i < 40; i++) m.step(); assert.equal(p.train, t); assert.ok(gap(p, home) > 0.7, `in your arms: ${gap(p, home)}`); tried++;
    const others = m.q.folk.filter((q) => q !== p && q.train === t && q.car === p.car); assert.ok(others.every((q) => gap(q, p) > 0.45), 'into somebody else'); assert.ok(Math.abs(p.z) < 0.9 && Math.abs(p.x) < 8.3);
    [m.me.x, m.me.z] = P.out(t.poses[p.car], home.x * k + (home.x > 0 ? -5 : 5) * k, 0); for (let i = 0; i < 40; i++) m.step(); assert.ok(gap(p, home) < 0.05, 'did not go back');
  }
  assert.ok(tried >= 9);
});
