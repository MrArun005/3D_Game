import { Speaker } from '../src/game/speech.js';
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
    motion: Array.from({ length: n }, (_, i) => new HumanMotion(lib, i + 1)), habits: Array.from({ length: n }, (_, i) => new Habits(skel[i % 12], i + 1)), calm: new Uint8Array(n), chats: new Uint8Array(n), speech: Array.from({ length: n }, (_, i) => new Speaker(i + 1)), env: {},
    fleet: { live: new Uint8Array(n), variant: Uint8Array.from({ length: n }, (_, i) => i % 12), variants: skel, poses: [], setPose(...a) { this.live[a[0]] = 2; this.poses[a[0]] = a; }, setMouth(id, o, r) { (this.mouths ??= [])[id] = Math.max(this.mouths[id] ?? 0, o); }, setHook(id, h) { h?.(new Float32Array(96).fill(0.5), new Float32Array([0, 1, 0])); }, setHands() {}, setLook() {}, hide(id) { this.live[id] = 1; }, flush() {} } });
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

/* ------------------------------------------------------------ fists on the pavement (game/fists.js) */
const { Fists } = await import('../src/game/fists.js');
const { streetTemper } = await import('../src/game/roadRage.js');
/** A pavement with one passer-by of this temper 1.1 m in front of you, and your real fists. `mates`: others standing about. */
function pavement(temper, { seed = 1, mates = [], pair = false } = {}) {
  const W = street('timid', { seed, people: 12 }); W.run(12); const Y = W.Y; Object.assign(Y, { onFoot: true, x: 100, z: 50, yaw: 0, look: 0, speed: 0 });
  const put = (i, x, z) => Object.assign(W.C.people[i], { live: true, x, z, hx: x, hz: z, yaw: Math.PI / 2, speed: 1.2, down: 0, dead: false, walls: [], look: 1e9, met: true, panic: 0, watch: 0, mate: null, scene: null, cross: null, j: null });
  const p = put(4, 101.1, 50); mates.forEach(([x, z], i) => put(6 + i, x, z)); if (pair) { p.mate = W.C.people[6]; p.mate.mate = p; }
  W.log.length = W.said.length = 0; W.ev.hurt = 0;
  const F = new Fists(), res = [], io = { people: () => W.C.people.filter((q) => q.live && !q.down).map((q) => ({ x: q.x, z: q.z, who: q, ref: q })), play() {}, land: (o, k) => { const n = W.rage.scenes.length, r = W.rage.strike(o.who, k); if (r && n < W.rage.scenes.length && temper && o.who === p) { p.scene.temper = temper; p.scene.hp = 5; } res.push(r); } };
  W.onTick = () => { Y.fists = F.up; const go = F.update(DT, Y, W.block, io); if (go) { Y.x += go.vx * DT; Y.z += go.vz * DT; Y.yaw = Y.look = go.yaw; } W.each?.(); };
  return Object.assign(W, { F, p, res });
}
const faceThem = (W) => { W.Y.yaw = W.Y.look = Math.atan2(-(W.p.z - W.Y.z), W.p.x - W.Y.x); };

test('hit a stranger: some run, some put their hands up, some hit back, and one punch puts nobody down', () => {
  const n = {}; for (let i = 0; i < 1000; i++) { const t = streetTemper((i + 0.5) / 1000); n[t] = (n[t] ?? 0) + 1; assert.ok(['timid', 'shaken'].includes(streetTemper(i / 1000, true))); } assert.ok(n.timid > 80 && n.shaken > 80 && n.loud + n.fighter > 750 && n.loud + n.fighter < 850);
  const T = pavement('timid'); T.F.press(); T.run(3); assert.deepEqual(T.res, ['hit']); assert.ok(!T.p.down && T.log.includes('runs')); assert.ok(Math.hypot(T.p.x - 100, T.p.z - 50) > 3);
  const S = pavement('shaken'); let up = 0; S.each = () => { up = Math.max(up, S.p.up || 0); }; S.F.press(); S.run(12); assert.ok(up > 0.9 && S.log.includes('hands up') && S.log.includes('runs')); assert.equal(S.ev.hurt, 0); assert.equal(S.p.scene, null);
  for (const t of ['loud', 'fighter']) { const W = pavement(t); W.F.press(); W.run(14); assert.ok(W.log.includes('fights'), t); assert.ok(W.ev.hurt >= 1, `${t} hits back: ${W.ev.hurt}`); }
});

test('a fight to the floor: it takes several, some meet a guard, they get up again, and at last go their way', () => {
  let blocks = 0, rallies = 0; const need = [];
  for (let seed = 1; seed <= 12; seed++) {
    const W = pavement('fighter', { seed }); let next = 0, downs = 0, was = 0, jump = 0, last = null;
    W.each = () => { faceThem(W); if (W.p.down && !was) { downs++; need.push(W.res.filter((r) => r).length); } was = W.p.down; if (W.p.scene && W.t > next && !W.p.down && !W.log.includes('beaten') && Math.hypot(W.p.x - W.Y.x, W.p.z - W.Y.z) < 1.6) { next = W.t + 0.5; W.F.press(); }
      if (last && W.p.scene) jump = Math.max(jump, Math.hypot(W.p.x - last.x, W.p.z - last.z) / DT); last = { x: W.p.x, z: W.p.z }; };
    W.F.press(); W.run(70); blocks += W.res.filter((r) => r === 'block').length; if (W.log.includes('rally')) rallies++;
    assert.ok(downs >= 1 && downs <= 3, `seed ${seed}: ${downs} falls ${W.log.join()}`); assert.equal(W.p.dead, false); assert.equal(W.p.scene, null, W.log.join()); assert.ok(W.log.includes('beaten') && W.log.includes('goes')); assert.ok(W.p.speed > 1); assert.ok(jump < 5, `no jump: ${jump}`);
  }
  assert.ok(Math.min(...need) >= 3, `${need}`); assert.ok(blocks > 3, `${blocks} blocked`); assert.ok(rallies >= 2 && rallies <= 10, `${rallies} of 12 came back for more`);
});

test('hit back inside about a second; walk off and they come after you, run and they give up', () => {
  for (const t of ['loud', 'fighter']) { let slow = 0; for (let seed = 1; seed <= 6; seed++) { const W = pavement(t, { seed }); let at = 0; W.each = () => { if (!at && W.ev.hurt) at = W.t; }; const t0 = W.t; W.F.press(); W.run(4); assert.ok(at, `${t} ${seed} never`); slow = Math.max(slow, at - t0); } assert.ok(slow < 2, `${t}: ${slow.toFixed(2)} s`); }
  const W = pavement('fighter'); W.F.press(); W.run(1.5); W.each = () => { W.Y.x -= 3.2 * DT; W.Y.speed = 3.2; }; const n = W.ev.hurt; W.run(4); assert.ok(W.p.scene?.fighting && Math.hypot(W.p.x - W.Y.x, W.p.z - W.Y.z) < 4, 'still on you'); assert.ok(W.said.some((l) => /./.test(l)));
  W.each = () => { W.Y.x -= 6.5 * DT; W.Y.speed = 6; }; W.run(14); assert.ok(!W.p.scene?.fighting); assert.ok(n >= 0);
});

test('walk away from a fight and it is over; they keep clear of you and are back on the pavement', () => {
  const W = pavement('fighter'); W.F.press(); W.run(3); assert.ok(W.p.scene?.fighting); W.Y.x -= 20; W.run(30); assert.equal(W.p.scene, null); assert.equal(W.ev.call, 1, 'and they rang it in'); assert.ok(W.p.speed > 1);
});

test('bystanders: some watch, some run, now and then a friend joins, and two never swing at once', () => {
  let ran = 0, watched = 0, joined = 0, gap = 9; const spots = [[104, 53], [96, 47], [105, 46], [101.8, 50.4]];
  for (let seed = 1; seed <= 24; seed++) {
    const W = pavement('fighter', { seed, mates: [[101.8, 50.4], ...spots.slice(0, 3)], pair: true }); W.F.press(); W.run(1); const by = W.C.people.slice(6, 10);
    ran += by.filter((q) => q.panic > 0).length; watched += by.filter((q) => q.watch > 0).length;
    let n = 0, at = -9; W.each = () => { if (W.ev.hurt > n) { n = W.ev.hurt; gap = Math.min(gap, W.t - at); at = W.t; } }; W.run(10); if (W.log.includes('friend')) { joined++; assert.ok(W.rage.scenes.length <= 5); }
  }
  assert.ok(ran > 8 && watched > 20, `${ran} ran, ${watched} watched`); assert.ok(joined >= 5 && joined <= 19, `${joined} of 24 friends`); assert.ok(gap > 0.6, `two landed ${gap.toFixed(2)} s apart`);
});

test('at most four fights at once, and one of the beach is one of the street once you hit them', () => {
  const W = pavement('fighter', { mates: [[99, 50], [99, 51], [99, 49], [100, 48.5], [100, 51.5]] }), got = W.C.people.slice(4, 12).filter((q) => q.live).map((q) => W.rage.strike(q, 1)); assert.ok(got.includes(null)); assert.ok(W.rage.scenes.filter((s) => s.kind === 'brawl').length <= 4);
  const B = pavement('loud'); let left = 0; B.p.scene = { want: 0, leave() { left++; B.p.scene = null; B.p.panic = 5; } }; Object.assign(B.p, { want: 0, dir: 0, lift: 0, headYaw: 0, headNod: 0, up: 0, lean: 0 }); B.F.press(); B.run(1); assert.equal(left, 1); assert.equal(B.p.scene?.kind, 'brawl'); assert.equal(B.p.panic, 0);
});
