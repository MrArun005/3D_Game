import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const { BIKES, KINDS, pedalAt } = await import('../src/vehicle/bikeSpecs.js');
const { Bicycle, THROW, leanFor, SPRINT_S } = await import('../src/vehicle/bicycle.js');
const { buildBike, posePoint, PART } = await import('../src/world/bikeModel.js');
const { parkPlan, BikePark } = await import('../src/world/bikePark.js');
const { Cycling, fallCost } = await import('../src/game/cycling.js');
const { Cyclists } = await import('../src/game/cyclists.js');
const { District } = await import('../src/world/district.js');
const { useDistrict, KERB_H } = await import('../src/world/metrics.js');
const { signalState } = await import('../src/world/signals.js');
const { measure, faults, people } = await import('../tools/sense/ride.mjs');
const { HumanMotion, MotionLibrary, motionInput } = await import('../src/game/humanMotion.js');
const { default: fs } = await import('node:fs');
const DIR = new URL('../public/models/humans/', import.meta.url), bin = readFileSync(new URL('motion.bin', DIR));
const lib = new MotionLibrary(JSON.parse(fs.readFileSync(new URL('motion.json', DIR))), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
const plan = JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url), 'utf8')), d = new District(plan);
const FLAT = { ground: () => 0 }, D = 1 / 60, run = (b, s, I, W = FLAT) => { for (let t = 0; t < s; t += D) { const c = b.update(D, I, W); if (c) return c; } return null; };

/* ------------------------------------------------------------------ the bike */
test('three models inside the budget, with real UVs and nothing broken', () => {
  for (const k of KINDS) {
    const tri = [0, 1, 2].map((q) => { const g = buildBike(k, q), p = g.attributes.position.array, uv = g.attributes.uv.array; assert.ok(p.every(Number.isFinite)); assert.ok(new Set(uv).size > 40, `${k} ${q}: UVs`); g.dispose(); return g.index.count / 3; });
    assert.ok(tri[0] <= 10000 && tri[1] <= 3400 && tri[2] <= 1300, `${k}: ${tri}`);
  }
});
test('the shader\'s pedal is where the foot is told it is', () => {
  for (const k of KINDS) for (const a of [0, 1, 2.5, 4]) { const p = posePoint(BIKES[k], PART.pedalR, [0, 0, 0], { crank: a }), q = pedalAt(BIKES[k], a, 1); assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6); }
});
test('it cruises at about 20 km/h and sprints past 38, until the legs are gone', () => {
  for (const k of KINDS) {
    const b = new Bicycle(k); run(b, 60, { pedal: 1 }); const cruise = b.v * 3.6; assert.ok(cruise > 18 && cruise < 28, `${k} cruises ${cruise}`);
    b.legs = 1; run(b, SPRINT_S - 1, { pedal: 1, sprint: true }); const top = b.v * 3.6; assert.ok(top > 36 && top < 50, `${k} sprints ${top}`);
    run(b, 6, { pedal: 1, sprint: true }); assert.ok(b.legs < 0.3); assert.ok(b.v * 3.6 < top); const x = b.x; for (let t = 0; b.v > 0.05 && t < 5; t += D) b.update(D, { brake: 1 }, FLAT); assert.ok(b.v <= 0.05); assert.ok(b.x - x < 16, `${k} stops in ${b.x - x}`);
  }
});
test('it leans into the turn as much as the turn asks, and goes where you point it', () => {
  for (const k of KINDS) for (const s of [1, -1]) {
    const b = new Bicycle(k); run(b, 8, { pedal: 1 }); const yaw = b.yaw; b.update(D, { pedal: 1, steer: s }, FLAT); b.update(D * 3, { pedal: 1, steer: s }, FLAT); assert.ok(b.steer * s < 0, 'the bars go the other way first'); run(b, 2, { pedal: 1, steer: s });
    assert.ok((b.yaw - yaw) * s > 0.8, `${k} turned ${b.yaw - yaw}`); assert.ok(Math.abs(b.bal - leanFor(b.v, b.turn)) < 0.05, `${k} leans ${b.bal}, wants ${leanFor(b.v, b.turn)}`); assert.ok(Math.abs(b.bal) <= BIKES[k].maxLean + 0.03);
    run(b, 2, { pedal: 1 }); assert.ok(Math.abs(b.bal) < 0.03, 'and comes up again');
  }
});
test('sixty frames a second or twenty: the same ride', () => {
  const go = (dt) => { const b = new Bicycle('city'); for (let t = 0; t < 12 - 1e-6; t += dt) b.update(dt, { pedal: 1, steer: t > 6 && t < 8 ? 0.5 : 0 }, FLAT); return b; }, a = go(1 / 60), b = go(1 / 20);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1.2, `${Math.hypot(a.x - b.x, a.z - b.z)}`);
});
test('a kerb costs speed, hopped it costs nothing, and a hill is felt', () => {
  const W = { ground: (x) => (x > 20 ? KERB_H : 0) }, cross = (hop) => { const b = new Bicycle('city'); b.v = 6; let was = 6; while (b.x < 22) { if (b.x < 19) b.v = 6; else was = Math.min(was, b.v); b.update(D, { pedal: 1, hop: hop && b.x > 18.6 && b.x < 18.75 }, W); } assert.ok(Math.abs(b.y - KERB_H) < 0.05); return was; };
  assert.ok(cross(false) < 5.2); assert.ok(cross(true) > 5.7); const up = new Bicycle('trail'); run(up, 40, { pedal: 1 }, { ground: (x) => x * 0.06 }); assert.ok(up.v * 3.6 > 5 && up.v * 3.6 < 14, `${up.v * 3.6}`);
});
const WALL = (at) => (x, z, r) => [Math.min(x, at - r), z];
test('straight into a wall throws you, a brush along it does not', () => {
  const b = new Bicycle('road'); b.v = 9; const c = run(b, 5, { pedal: 1 }, { ...FLAT, solve: WALL(12) }); assert.ok(c && c.speed > THROW && c.nx < -0.9);
  const g = new Bicycle('road'); g.reset(0, 0, 0.15); g.v = 6; assert.equal(run(g, 4, { pedal: 1 }, { ...FLAT, solve: (x, z, r) => [x, Math.max(z, -1 + r)] }), null); assert.ok(g.v > 3);
  const s = new Bicycle('city'); s.v = 2.5; assert.equal(run(s, 3, { pedal: 0.3 }, { ...FLAT, solve: WALL(3) }), null);
});

/* ------------------------------------------------------------------ the body */
test('feet on the pedals and hands on the grips, all twelve bodies, all three bikes', () => { for (const P of people) for (const k of KINDS) assert.deepEqual(faults(measure(P, k)), [], `${P.name} on ${k}`); });

/* ------------------------------------------------------------------ the parked ones */
const all = parkPlan(d), parked = all.filter((p) => p.kind !== 'moto'), motos = all.filter((p) => p.kind === 'moto');
test('parked bikes: the same every time, on the pavement, clear of walls, not a crowd', () => {
  assert.deepEqual(parkPlan(d), all); assert.ok(motos.length > 100, `${motos.length}`); for (const p of motos) assert.ok(d.tarmacDepth(p.x, p.z) > 0.1); assert.ok(parked.length > 200 && parked.length < 600, `${parked.length}`);
  for (const p of parked) for (const e of [-0.8, 1]) assert.ok(d.tarmacDepth(p.x + Math.cos(p.yaw) * e, p.z - Math.sin(p.yaw) * e) > 0);
  for (const p of parked) assert.ok(parked.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 110).length < 75);
});
test('a car knocks one over; it lies down and stays', () => {
  const p = new BikePark(d, { plan: [{ x: 100, z: 100, yaw: 0, kind: 'city', paint: 0, steer: 0, seat: 0.5 }], ground: () => 0 }); p.arrive('0,0', [], []); const [b] = p.near(100, 100, 5); let heard = 0; p.onClatter = () => heard++;
  const car = { x: 98, z: 100.4, y: 0, yaw: 0, speed: 8 }; for (let i = 0; i < 240; i++) { car.x += 8 / 60; p.update(D, { x: 100, z: 100 }, [car]); } assert.ok(b.down && !b.moving && Math.abs(b.lean) > 1.2 && heard === 1); assert.ok(b.x > 100.5 && b.x < 108, `${b.x}`);
});

/* ------------------------------------------------------------------ you */
function player(solid = (x, z) => [x, z], who = people[0]) {
  const motion = new HumanMotion(lib, 3, { hip: who.hipHeight }), I = motionInput(), human = { who, id: 0, motion, pool: { fleet: { sizeOf: () => 1 } }, rise() { motion.reset(0); } }, park = new BikePark(d, { plan: [], ground: () => 0 }), log = [];
  const onFoot = { active: true, x: 0, y: 0, z: 0, yaw: 1, vx: 0, vz: 0, camYaw: 0, camPitch: 0.1, lookT: 9, isGrounded: true, camPos: { x: 0, y: 0, z: 0 }, character: { human, update(dt, x, y, z, yaw, speed) { I.speed = speed; motion.update(dt, I); log.push([x, y, z, yaw]); } } };
  const game = { hurt: 0, flashes: [] }, ride = new Cycling({ onFoot, park, fleet: null, hooks: { hurt: (s) => { game.hurt += s; }, dead: () => false, flash: (t) => game.flashes.push(t) } });
  const step = (c, s, until = null) => { for (let t = 0; t < s; t += D) { onFoot.bike?.step(c, D, null, solid, () => 0, null); if (until?.()) return t; } return s; };
  return { onFoot, park, ride, human, log, game, step, bike: (o) => park.drop({ kind: 'city', x: 1, y: 0, z: 0.6, yaw: 0, lean: 0, steer: 0, wheel: 0, crank: 2, seat: 0.7, stand: 1, color: 0, ...o }) };
}
test('F gets you on from either side, W rides, F stops first and leaves the bike on its stand', () => {
  for (const kind of KINDS) for (const z of [0.9, -0.9]) {
    const p = player(); p.bike({ kind, z }); assert.match(p.ride.prompt(), /^F · RIDE THE/); assert.ok(p.ride.use()); assert.equal(p.park.loose.length, 0); const took = p.step({}, 6, () => p.ride.phase === 'ride'); assert.ok(took < 4.2, `${kind} ${took}`);
    p.step({ throttle: 1 }, 6); assert.ok(p.onFoot.x > 12 && p.onFoot.speed > 3, `${p.onFoot.x}`); p.ride.use(); const t = p.step({}, 8, () => !p.onFoot.bike); assert.ok(t < 6, `off in ${t}`);
    const [b] = p.park.loose; assert.ok(b.stand > 0.99 && !b.down && !b.moving && Math.hypot(b.x - p.onFoot.x, b.z - p.onFoot.z) < 0.6); assert.equal(p.game.hurt, 0);
    /* nothing jumps: where the body is put, frame by frame */
    for (let i = 1; i < p.log.length; i++) { const [a, c] = [p.log[i - 1], p.log[i]]; assert.ok(Math.hypot(a[0] - c[0], a[2] - c[2]) < 0.45, `${kind} frame ${i}`); }
  }
});
test('W calls the stop off', () => { const p = player(); p.bike(); p.ride.use(); p.step({}, 5, () => p.ride.phase === 'ride'); p.step({ throttle: 1 }, 5); p.ride.use(); p.step({}, 0.3); p.step({ throttle: 1 }, 3); assert.equal(p.ride.phase, 'ride'); assert.ok(p.onFoot.speed > 2.5); });
test('a wall: you fly, it costs health, you get up, and the bike lies there', () => {
  const p = player(WALL(30)); p.bike({ kind: 'road' }); p.ride.use(); p.step({ throttle: 1, hold: true }, 20, () => p.ride.phase === 'crash'); assert.equal(p.ride.phase, 'crash'); assert.ok(p.game.hurt > 0.1 && p.game.hurt < 0.6, `${p.game.hurt}`); const y = p.log.length;
  p.step({}, 8, () => !p.onFoot.bike); assert.equal(p.onFoot.bike, null); assert.ok(p.log.slice(y).some((l) => l[1] > 0.2)); assert.ok(p.onFoot.x < 30); assert.equal(p.human.over, null); assert.ok(fallCost(5) < fallCost(12));
});
test('an arrest or a warp in the middle of any of it leaves nothing behind', () => {
  for (const s of [0.1, 0.9, 2, 4]) { const p = player(); p.bike(); p.ride.use(); p.step({ throttle: 1 }, s); p.ride.drop(); assert.equal(p.onFoot.bike, null); assert.equal(p.ride.riding, false); assert.equal(p.park.loose.length, 1); assert.equal(p.human.over, null); }
});

/* ------------------------------------------------------------------ the street's */
test('the street\'s riders keep off the road, wait for their light, stop for you and ring', () => {
  useDistrict(d); const ids = Int16Array.from({ length: 12 }, (_, i) => i), edges = d.graph.edges.filter((e) => e.class !== 'freeway' && e.class !== 'ramp' && e.length > 40); for (const e of edges) { const x = e.points.map((p) => p[0]), z = e.points.map((p) => p[1]); e._bb = [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]; }
  const folk = ids.length, crowd = { district: d, edges, tokyo: true, people: Array.from({ length: folk }, () => ({ live: false })), bodies: { ids, unstage() {}, fleet: { variants: people, variant: ids, sizeOf: () => 1 } }, gone() {}, stepOut(x, z, yaw) { const p = this.people.find((q) => !q.live); if (p) Object.assign(p, { live: true, x, z, yaw, down: 0, panic: 0 }); return p; } };
  const park = new BikePark(d, { plan: [], ground: () => 0 }); let rings = 0; const C = new Cyclists({ crowd, park, solids: () => [], tint: (h) => h, ground: () => 0, ring: () => rings++ });
  const you = { x: 2484, z: 1262, onFoot: true, speed: 0 }; let far = 0, on = 0, n = 0, crossed = 0, red = 0, waits = 0; const was = new Map();
  for (let t = 0; t < 180; t += 1 / 30) {
    C.update(1 / 30, you, t);
    for (const S of C.on) {
      n++; const b = S.bike; assert.ok(Number.isFinite(b.x + b.z + b.yaw + b.lean)); assert.ok(Math.abs(b.lean) < 0.6); far += S.v / 30; if (!S.cross && d.roadDepth(b.x, b.z) < -0.4) on++; if (S.v === 0) waits++; const p = was.get(S); if (p) assert.ok(Math.hypot(b.x - p[0], b.z - p[1]) < 0.4, 'no jumps'); was.set(S, [b.x, b.z]);
      if (S.cross && !S.seen) { S.seen = true; crossed++; const a = S.g.pts.at(-1), e = S.g.pts.at(-2), N = (C.out.get(S.g.to) ?? []).length; const s = signalState(S.g.to, 0, Math.abs(a[0] - e[0]) > Math.abs(a[1] - e[1]) ? 0 : 1, t); if (N >= 3 && s === 'red') red++; } if (!S.cross) S.seen = false;
    }
  }
  assert.ok(C.on.length >= 3, `${C.on.length} riding`); assert.ok(far > 900, `${far} m`); assert.ok(on / n < 0.04, `${((100 * on) / n).toFixed(1)}% in the road`); assert.ok(crossed > 8); assert.ok(waits > 30);
  /* you, in the way of one */
  let S = null; for (let k = 0; k < 2000 && !S; k++) { C.update(1 / 30, you, 180 + k / 30); S = C.on.find((s) => s.v > 2.5 && !s.cross && s.g.L - s.s > 40); } assert.ok(S); rings = 0; const b = S.bike; let near = 9; you.x = b.x + Math.cos(b.yaw) * 7; you.z = b.z - Math.sin(b.yaw) * 7; for (let t = 0; t < 2.5; t += 1 / 60) { C.update(1 / 60, you, 260); near = Math.min(near, Math.hypot(b.x - you.x, b.z - you.z)); } assert.ok(rings > 0, 'rings'); assert.ok(near > 0.45, `${near}`);
  /* knocked off */
  const p = S.p; p.down = 0.01; C.update(1 / 60, you, 263); assert.ok(!C.on.includes(S) && p.scene === null && p.live); assert.equal(park.loose.length, 1);
});
test('the lens on a bicycle: turns with it, stays where you point it, and can be your own eyes', async () => {
  const THREE = await import('three'), { Eyes } = await import('../src/game/eyes.js'), cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 100), d3 = new THREE.Vector3(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const p = player(), o = p.onFoot; o.eyes = new Eyes(); o.camPos = new THREE.Vector3(); p.bike(); p.ride.use(); p.step({}, 6, () => p.ride.phase === 'ride');
  const go = (c, s) => { for (let t = 0; t < s; t += D) o.bike.step(c, D, cam, (x, z) => [x, z], () => 0, null); };
  go({ throttle: 1 }, 1); const B = p.ride.bike; o.camYaw = B.yaw + 0.9; o.lookT = 0; const y0 = B.yaw; go({ throttle: 1, steer: 0.5 }, 4);
  assert.ok(Math.abs(wrap(B.yaw - y0)) > 0.4, 'it turned'); assert.ok(Math.abs(wrap(o.camYaw - B.yaw) - 0.9) < 0.02, 'the glance is kept through the bend');
  o.follow = true; go({ throttle: 1 }, 6); assert.ok(Math.abs(wrap(o.camYaw - B.yaw)) < 0.2, 'the switch brings it round'); o.follow = false;
  o.first = true; o.camYaw = B.yaw; go({ throttle: 1 }, 0.5); assert.ok(Math.hypot(cam.position.x - o.x, cam.position.z - o.z) < 0.5); cam.updateMatrixWorld(); cam.getWorldDirection(d3); assert.ok(Math.abs(wrap(Math.atan2(-d3.z, d3.x) - B.yaw)) < 0.1);
});
