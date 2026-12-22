import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const THREE = await import('three');
const { RoadRage, TEMPERS, temperOf, roundCars, inCar, onCar, REACH } = await import('../src/game/roadRage.js');
const { cutBox, doorBox, seatOf } = await import('../src/vehicle/trafficDoor.js');
const { BODY_TYPES } = await import('../src/vehicle/config.js');
const { MotionLibrary, HumanMotion } = await import('../src/game/humanMotion.js');
const { StreetPeople } = await import('../src/game/streetPeople.js');
const { Habits } = await import('../src/game/habits.js');
const { Crowd } = await import('../src/game/crowd.js');

const DIR = 'public/models/humans/', bin = readFileSync(DIR + 'motion.bin'), skel = JSON.parse(readFileSync(DIR + 'skeleton.json')).people;
const lib = new MotionLibrary(JSON.parse(readFileSync(DIR + 'motion.json')), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
const DT = 1 / 30;

/** The real crowd, the real bodies' brains and a car, with the drawing replaced by a recorder. */
function street(temper, { force = 5, people = 4, seed = 1, you = {} } = {}) {
  const S = Object.create(StreetPeople.prototype), n = people;
  Object.assign(S, { count: n, ready: true, lib, clips: lib.clips, ids: Int16Array.from({ length: n }, (_, i) => i), input: { speed: 0, dir: 0, turn: 0, posture: 'normal' }, reach: new Float32Array(n).fill(1),
    motion: Array.from({ length: n }, (_, i) => new HumanMotion(lib, i + 1)), habits: Array.from({ length: n }, (_, i) => new Habits(skel[i % 12], i + 1)), calm: new Uint8Array(n), env: {},
    fleet: { live: new Uint8Array(n), variant: Uint8Array.from({ length: n }, (_, i) => i % 12), variants: skel, poses: [], setPose(...a) { this.live[a[0]] = 2; this.poses[a[0]] = a; }, setHook(id, h) { h?.(new Float32Array(96).fill(0.5), new Float32Array([0, 1, 0])); }, setHands() {}, setLook() {}, hide(id) { this.live[id] = 1; }, flush() {} } });
  const C = new Crowd(new THREE.Scene(), { graph: { edges: [], nodes: [] } }, n), blank = () => ({ live: false, x: 0, z: 0, yaw: 0, speed: 0, phase: 0, down: 0, height: 1 });
  Object.assign(C, { people: Array.from({ length: n }, blank), bodies: S, clock: 0, rand: Math.random, district: { roadDepth: () => 5, elevationAt: () => 0 }, fleet: { hide() {}, write() {}, flush() {} }, nearEdges: [], edges: [], _nearAt: { x: 0, z: 0 } });
  const spec = BODY_TYPES.sedan, mat = new THREE.MeshBasicMaterial(), body = new THREE.BoxGeometry(spec.L, 1.1, spec.wMax * 2).translate(0, 0.85, 0), glass = body.clone(), mesh = new THREE.Mesh(body, mat), detail = new THREE.Mesh(glass, mat), occupant = new THREE.Mesh(body, mat);
  mesh.add(detail, occupant);
  const v = { live: true, x: 0, z: 0, yaw: 0.4, speed: 3, cruise: 12, spec, mesh, detail, occupant, kit: { body, glass }, held: false, empty: false, panic: 0 };
  const log = [], said = [], ev = { hurt: 0, dent: 0, call: 0 };
  const Y = { x: -4.7, z: 0, yaw: 0.4, speed: 0, onFoot: false, gun: false, stars: 0, ...you };
  const rage = new RoadRage({ crowd: C, traffic: {}, dark: mat, seed, say: (l) => said.push(l), honk: () => log.push('honk'), hurt: () => ev.hurt++, dent: () => ev.dent++, call: () => ev.call++,
    cars: () => [{ x: v.x, z: v.z, yaw: v.yaw, hl: spec.L / 2, hw: spec.wMax }, ...(Y.onFoot ? [] : [{ x: Y.x, z: Y.z, yaw: Y.yaw, hl: 2.3, hw: 0.95, you: true }])] });
  rage.log = (s, b) => log.push(b);
  Object.assign(rage.you, Y);
  const s = rage.bump(v, force, { x: -2, z: 0.8 });
  if (temper) { s.temper = temper; s.run(temper === 'timid' ? rage.stays(s) : rage.driver(s)); log.length = 0; }
  const W = { rage, C, S, v, s, Y, log, said, ev, t: 0, body, onTick: null, run(sec) { for (let i = 0; i < sec / DT; i++) { this.t += DT; if (v.held) v.speed = Math.max(0, v.speed - 9 * DT); rage.update(DT, Y); C.update({ x: Y.x, z: Y.z, yaw: Y.yaw, speed: Y.speed, onFoot: Y.onFoot }, DT, () => {}); this.onTick?.(); } return this; } };
  C.people.forEach((p) => { p.live = false; }); C._nearAt = { x: 0, z: 0 }; C.junctions = new Map(); C.edges = [{ points: [[1e6, 1e6], [1e6 + 100, 1e6]], width: 10, _bb: [1e6, 1e6, 1e6, 1e6] }];
  return W;
}

test('the door is cut out of the skin: nothing lost, nothing doubled, on every body', () => {
  const area = (g) => { const p = g.attributes.position.array; let a = 0; for (let i = 0; i < p.length; i += 9) a += new THREE.Triangle(new THREE.Vector3().fromArray(p, i), new THREE.Vector3().fromArray(p, i + 3), new THREE.Vector3().fromArray(p, i + 6)).getArea(); return a; };
  for (const [k, spec] of Object.entries(BODY_TYPES)) {
    const g = new THREE.BoxGeometry(spec.L, spec.roofY - 0.2, spec.wMax * 2, 3, 3, 3).translate(0, spec.roofY / 2 + 0.1, 0), b = doorBox(spec), c = cutBox(g, b), s = seatOf(spec);
    assert.ok(Math.abs(area(c.door) + area(c.rest) - area(g.toNonIndexed())) < 1e-3, k);
    c.door.computeBoundingBox(); const d = c.door.boundingBox;
    assert.ok(d.min.x >= b.x0 - 1e-4 && d.max.x <= b.x1 + 1e-4 && d.max.z < 0, k); assert.ok(area(c.door) > 0.6, `${k}: a door you can get through`);
    assert.ok(b.x1 < spec.L / 2 - spec.axleF - spec.wheelR, `${k}: behind the front wheel`); assert.ok(s.x > b.x0 && s.x < b.x1, k);
    for (const n of Object.keys(g.attributes)) assert.equal(c.rest.attributes[n].count, c.rest.attributes.position.count);
  }
});

test('people walk round cars, not through them', () => {
  const cars = [{ x: 0, z: 0, yaw: 0.3, hl: 2.3, hw: 0.9 }, { x: 5, z: 0, yaw: 0.3, hl: 2.3, hw: 0.9 }]; let x = 0.3, z = -1.7;
  const g = { x: 1, z: 2.2 }; let n = 0; while (Math.hypot(g.x - x, g.z - z) > 0.1 && n++ < 400) { const w = roundCars(cars, x, z, g.x, g.z), d = Math.hypot(w.x - x, w.z - z); x += (w.x - x) / d * Math.min(d, 0.05); z += (w.z - z) / d * Math.min(d, 0.05); assert.ok(!cars.some((c) => inCar(c, x, z, 0.15)), `${x} ${z}`); }
  assert.ok(n < 300, 'and gets there');
});

test('a loud driver: stops, gets out of the door, looks at the damage, comes to your window, goes home, drives on', () => {
  const W = street('loud'); let out = null, seat = null, minD = 9, inside = 0, jump = 0, where = '', last = null;
  W.onTick = () => { const p = W.s.p; if (!p) return; if (!seat) seat = W.t; const b = W.s.beat;
    if (last) { const j = Math.hypot(p.x - last.x, p.z - last.z) / DT; if (j > jump) { jump = j; where = b; } } last = { x: p.x, z: p.z };
    if (b === 'looks' && !out) out = W.t; if (!['door', 'legs', 'up', 'back', 'in'].includes(b) && inCar({ x: 0, z: 0, yaw: 0.4, hl: 2.31, hw: 0.88 }, p.x, p.z, 0.05)) inside++;
    if (b === 'argues') minD = Math.min(minD, Math.hypot(p.x - W.Y.x, p.z - W.Y.z)); };
  W.run(75);
  assert.deepEqual(W.log.filter((b) => !['honk', 'steps in', 'phones'].includes(b)), ['stops', 'door', 'legs', 'up', 'looks', 'comes', 'argues', 'back', 'in', 'drives']);
  assert.ok(out - seat > 1.4 && out - seat < 3.6, `out of the seat in ${(out - seat).toFixed(2)} s; people take 1.4-3.0 and shut the door`);
  assert.equal(inside, 0, 'never inside the car'); assert.ok(jump < 6, `no jump: ${jump.toFixed(1)} m/s at ${where}`); assert.ok(minD > 1.2 && minD < 1.9, `at your window: ${minD}`);
  assert.ok(W.said.length >= 5); assert.equal(W.v.held, false); assert.equal(W.v.empty, false); assert.ok(W.v.occupant.visible); assert.equal(W.v.mesh.geometry, W.body, 'the closed skin is back'); assert.equal(W.v.mesh.children.length, 2, 'and nothing left hanging on it');
  assert.equal(W.C.people.some((p) => p.scene), false); assert.equal(W.rage.busy, false);
});

test('a fighter swings at you on foot, misses when you step back, and is out of breath soon', () => {
  const W = street('fighter', { you: { onFoot: true, x: -3, z: -2.5 } }); let t0 = 0, t1 = 0; W.onTick = () => { if (W.s.fighting) { t0 ||= W.t; t1 = W.t; } }; W.run(60);
  assert.ok(W.log.includes('fights') && W.log.includes('spent')); assert.ok(W.ev.hurt >= 1 && W.ev.hurt <= 6, `${W.ev.hurt} landed`); assert.ok(t1 - t0 < 16); assert.ok(W.log.includes('drives'));
  const D = street('fighter', { you: { onFoot: true, x: -3, z: -2.5 } });
  D.onTick = () => { const p = D.s.p; if (p && D.S.motion[D.s.i].act && D.s.fighting && Math.hypot(p.x - D.Y.x, p.z - D.Y.z) < REACH + 0.3) { D.Y.x -= 2.5 * DT; } }; D.run(60);
  assert.ok(D.ev.hurt < W.ev.hurt, `${D.ev.hurt} against ${W.ev.hurt}`);
});

test('hit them three times and they go down, get up, have had enough and go', () => {
  const W = street('fighter', { you: { onFoot: true, x: -3, z: -2.5 } }); let hit = 0, next = 0;
  W.onTick = () => { const p = W.s.p; if (p && W.s.fighting && !p.down && W.t > next && Math.hypot(p.x - W.Y.x, p.z - W.Y.z) < 1.5) { next = W.t + 0.9; hit++; W.rage.struck(p); } }; W.run(70);
  assert.ok(hit >= 3 && hit < 12, `${hit} punches ${W.log}`); assert.ok(W.log.includes('beaten') && W.log.includes('drives'), W.log.join());
});

test('a gun puts their hands up; they run and leave the car, and it can be taken', () => {
  const W = street('loud', { you: { onFoot: true, x: -4, z: -2 } }); W.run(9); assert.ok(W.s.p, W.log.join()); const p = W.s.p; W.Y.gun = true; W.run(0.8); assert.ok(p.up > 0.9); W.run(8);
  assert.ok(W.log.includes('runs')); assert.equal(p.scene, null); assert.ok(W.v.empty); W.rage.taken(W.v); W.v.live = false; W.run(0.1); assert.equal(W.rage.left.length, 0); assert.equal(W.v.empty, false);
});

test('drive off and they ring the police; take their car and they shout after it; under the bumper they fall', () => {
  const W = street('loud'); while (W.s.beat !== 'argues' && W.t < 40) W.run(0.1); W.Y.x = -60; W.run(25); assert.equal(W.ev.call, 1); assert.ok(W.log.includes('left') && W.log.includes('drives'), W.log.join());
  const R = street('loud', { you: { onFoot: true, x: -4, z: -2 } }); while (R.s.beat !== 'argues' && R.t < 40) R.run(0.1); R.rage.taken(R.v); R.v.live = false; R.run(20); assert.ok(R.log.includes('robbed')); assert.equal(R.rage.busy, false);
  const U = street('loud'); while (U.s.beat !== 'argues' && U.t < 40) U.run(0.1); const p = U.s.p; U.Y.speed = 5; U.run(0.2); assert.ok(!p.down, 'beside the car is not under it'); U.Y.x = p.x; U.Y.z = p.z; U.run(0.1); assert.ok(p.down > 0);
});

test('who does what: some stay in, a tap mostly gets a horn, stars keep everybody in, two scenes at most', () => {
  const n = {}; for (let i = 0; i < 1000; i++) { const t = temperOf((i + 0.5) / 1000, 4); n[t] = (n[t] ?? 0) + 1; } for (const k in TEMPERS) assert.ok(n[k] > 80, k);
  let out = 0; for (let k = 1; k <= 40; k++) { const W = street(null, { seed: k, force: 1.6 }); W.run(6); if (W.log.includes('door')) out++; } assert.ok(out < 22, `${out} of 40 for a tap`);
  let hard = 0; for (let k = 1; k <= 40; k++) { const W = street(null, { seed: k, force: 6 }); W.run(6); if (W.log.includes('door')) hard++; } assert.ok(hard > 26, `${hard} of 40 for a real one`);
  for (let k = 1; k <= 12; k++) { const W = street(null, { seed: k, force: 6, you: { stars: 2 } }); W.run(6); assert.ok(!W.log.includes('door')); assert.equal(W.v.held, false); }
});

test('a passer-by you walk into turns round and says so, then goes on', () => {
  const W = street('timid'); W.run(12); const p = W.C.people[2]; Object.assign(p, { live: true, x: 20, z: 20, hx: 20, hz: 20, yaw: 0, speed: 1.2, down: 0, walls: [], look: 9, met: true, panic: 0 });
  W.said.length = 0; Object.assign(W.Y, { onFoot: true, x: 19.7, z: 20, speed: 1.6 }); W.run(0.2); assert.equal(p.scene?.kind, 'walk'); W.Y.speed = 0; W.Y.x = 17; W.run(12); assert.ok(W.said.length >= 1); assert.equal(p.scene, null); assert.ok(p.speed > 1);
});
