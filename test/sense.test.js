import { test } from 'node:test';
import assert from 'node:assert/strict';
import { street } from '../tools/sim/police.mjs';
import { Stage, field, play, line } from '../tools/sense/play.mjs';
import { detect, tell, quiet, severity, launch, hardBrake, drift, nearMiss, crash, airborne, stuck, police, lensInWall, carHidden, wallCutOpen, corner } from '../tools/sense/events.mjs';
import { Eye, rayBox, carBox, solidBox, picture, inWords, COLS, ROWS } from '../tools/sense/view.mjs';
import { bench, card } from '../tools/sense/feel.mjs';
const THREE = await import('three');
const { useDistrict } = await import('../src/world/metrics.js');

/** `secs` seconds at 60 a second; `f(t, i)` says what is not at rest. */
const film = (secs, f) => { let x = 0; return Array.from({ length: Math.round(secs * 60) }, (_, i) => { const t = i / 60, q = { t, v: 0, ax: 0, ay: 0, beta: 0, yaw: 0, thr: 0, brk: 0, y: 0, z: 0, air: false, impact: 0, hit: null, near: null, wanted: 0, arrests: 0, cop: Infinity, lensIn: null, clip: null, hidden: 0, ...f(t, i) }; x += q.v / 3.6 / 60; q.x = x; return q; }); };

test('detectors: launch, hard brake, airborne, stuck, corner', () => {
  const go = film(6, (t) => ({ v: Math.min(100, t * 20), ax: 0.57, thr: 1 })); assert.deepEqual(launch(go).map((e) => [e.kind, e.secs]), [['launch', 2.4]]); assert.equal(launch(film(20, (t) => ({ v: t * 5 }))).length, 0, 'a gentle start is not one');
  const stop = film(3, (t) => ({ v: Math.max(0, 100 - 38 * t), ax: t < 2.6 ? -1.08 : 0, brk: 1 })), [b] = hardBrake(stop); assert.equal(b.from, 100); assert.ok(b.metres > 34 && b.metres < 40, `${b.metres}`); assert.equal(hardBrake(film(3, () => ({ v: 50, ax: -0.4, brk: 1 }))).length, 0);
  assert.equal(airborne(film(2, (t) => ({ v: 80, air: t > 1 && t < 1.5, y: t > 1 && t < 1.5 ? 1 : 0 })))[0].secs, 0.5); assert.equal(airborne(film(2, (t) => ({ air: t > 1 && t < 1.05 }))).length, 0, 'a wheel over a kerb');
  assert.equal(stuck(film(5, (t) => ({ thr: t < 4 ? 1 : 0, v: 0, hit: 'a wall' })))[0].by, 'a wall'); assert.equal(stuck(film(5, () => ({ v: 0 }))).length, 0, 'parked, no key down');
  assert.equal(corner(film(4, (t) => ({ v: 40, yaw: Math.min(1.57, Math.max(0, t - 1)) })))[0].deg, 90); assert.equal(corner(film(4, () => ({ v: 40, yaw: 0.2 }))).length, 0);
});
test('detectors: a drift has a start, an end and an angle, and a spin is called one', () => {
  const s = film(4, (t) => ({ v: 60, beta: t > 1 && t < 2.5 ? -35 : 0 })), [a, b] = drift(s); assert.deepEqual([a.kind, b.kind, b.deg, b.paid, b.spin], ['drift start', 'drift end', -35, true, false]); assert.ok(Math.abs(a.t - 1) < 0.05 && Math.abs(b.t - 2.5) < 0.05);
  assert.equal(drift(film(3, () => ({ v: 60, beta: 12 }))).length, 0); assert.equal(drift(film(3, (t) => ({ v: 60, beta: t > 1 ? 150 : 0 })))[1].spin, true); assert.equal(drift(film(3, (t) => ({ v: 60, beta: t > 1 && t < 1.4 ? 20 : 0 })))[1].paid, false);
});
test('detectors: near miss and crash tell a pass from a touch', () => {
  const pass = (extra = () => ({})) => film(3, (t) => ({ v: 80, near: { id: 7, along: (1.5 - t) * 20, lat: 2.1, gap: 0.2 }, ...extra(t) }));
  assert.deepEqual(nearMiss(pass()).map((e) => [e.id, e.side]), [[7, 'left']]); assert.equal(nearMiss(pass((t) => ({ impact: t > 1.4 ? 3 : 0 }))).length, 0, 'it was touched'); assert.equal(nearMiss(pass(() => ({ v: 40 }))).length, 0, 'too slow to count');
  const hit = film(3, (t) => ({ v: t < 1 ? 70 : 5, impact: t < 1 ? 0 : 17 * Math.exp(-8 * (t - 1)), hit: t < 1 ? null : 'a building' })), c = crash(hit); assert.equal(c.length, 1, 'one contact, one event, though the number takes a second to die away'); assert.deepEqual([c[0].how, c[0].what, c[0].kmh], ['heavy', 'a building', 70]);
  assert.deepEqual([1.5, 3, 9, 20].map(severity), ['touch', 'bump', 'hard', 'heavy']);
});
test('detectors: police, and what is wrong with the camera', () => {
  assert.deepEqual(police(film(4, (t) => ({ wanted: t > 1 && t < 3 ? 2 : 0, cop: 260 }))).map((e) => e.kind), ['wanted', 'lost police']);
  assert.deepEqual(police(film(4, (t) => ({ wanted: t < 3 ? 2 : 0, arrests: t < 3 ? 0 : 1 }))).map((e) => e.kind), ['arrested'], 'an arrest is not an escape');
  assert.equal(lensInWall(film(2, (t) => ({ lensIn: t > 1 ? 'building' : null })))[0].what, 'building'); assert.equal(wallCutOpen(film(2, (t) => ({ clip: t > 1 ? 'building' : null }))).length, 1);
  assert.equal(carHidden(film(2, (t) => ({ hidden: t > 1 ? 1 : 0, by: 'shop' })))[0].by, 'shop'); assert.equal(carHidden(film(2, (t) => ({ hidden: t > 1 && t < 1.1 ? 1 : 0 }))).length, 0, 'a lamp-post flick');
  assert.equal(detect(film(5, () => ({ v: 50 }))).length, 0);
});
test('the paragraph: every kind of event has words, repeats are counted, and the quiet is measured', () => {
  const e = [...Array(5)].map((_, i) => ({ t: 2 + i, kind: 'near miss', gap: 0.4, side: 'left', kmh: 80 })), w = tell(e, { scene: 'drive', seconds: 20, metres: 300, top: 90 }); assert.match(w, /^Drive: 20 seconds, 300 m/); assert.match(w, /2 more of "near miss"/); assert.match(w, /quiet stretch is 14 s, from 6 s/);
  assert.deepEqual(quiet([], 9), { from: 0, secs: 9 });
});

/* A street along x, 10 m half wide, one block on its left and a parapet over it. */
const toy = () => { const block = { x: 40, z: -20, hw: 30, hd: 6, angle: 0, height: 20 }, parapet = { x: 60, z: 0, hw: 0.3, hd: 12, angle: 0, baseY: 7 };
  return { district: { roadDepth: (x, z) => Math.abs(z) - 10, inWater: () => false, elevationAt: () => 0 }, groundHeightAt: () => 0, world: { solidsByChunk: new Map([['0', [block, parapet]]]), parkedByChunk: new Map([['0', [{ x: 25, z: 6, yaw: 0, offsets: [0], radius: 0.98, reach: 2.9, tag: 'parked', body: 'van' }]]]) } }; };
test('the eye: a ray meets the right thing at the right distance', () => {
  assert.equal(rayBox(0, 1, 0, 1, 0, 0, solidBox({ x: 20, z: 0, hw: 5, hd: 3, angle: 0, height: 4 })), 15); assert.equal(rayBox(0, 5, 0, 1, 0, 0, solidBox({ x: 20, z: 0, hw: 5, hd: 3, angle: 0, height: 4 })), Infinity, 'over the roof');
  const turned = carBox(10, 0, Math.PI / 2, 0); assert.ok(Math.abs(rayBox(0, 0.8, 0, 1, 0, 0, turned) - (10 - 0.93)) < 1e-9, 'side on it is its width');
  const eye = new Eye(toy()), at = (dx, dy, dz) => { const L = Math.hypot(dx, dy, dz); return eye.cast(0, 2, 0, dx / L, dy / L, dz / L); };
  assert.equal(at(1, 0.5, 0).kind, 'sky'); const r = at(1, -0.2, 0); assert.equal(r.kind, 'road'); assert.ok(Math.abs(r.d - Math.hypot(10, 2)) < 0.3, `${r.d}`); assert.equal(at(1, -0.05, -0.7).kind, 'building'); assert.equal(at(12, 1, 0).kind, 'parapet'); assert.equal(at(12, 0.5, 0).kind, 'sky', 'under the parapet'); assert.equal(at(25, -1, 6).kind, 'car');
});
test('the picture: left is left, the shares add up, and it is the size it says', () => {
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 1000); cam.position.set(0, 2, 0); cam.lookAt(10, 1.5, 0); const f = new Eye(toy()).look(cam, [carBox(6, 0, 0, 0, 4.6, 1.86, 1.35, 'me')]);
  assert.equal(f.cells.length, COLS * ROWS); assert.ok(Math.abs(Object.values(f.share).reduce((a, b) => a + b) - 1) < 1e-9); const rows = picture(f).split('\n'); assert.equal(rows.length, ROWS + 2); assert.ok(rows.every((r) => [...r].length === COLS * 2 + 2));
  const side = (k) => f.cells.filter((q, i) => q.kind === 'building' && (i % COLS < COLS / 2) === k).length; assert.ok(side(true) > 100 && side(false) === 0, 'the block is on the left (-z when facing +x)'); assert.ok(f.share.me > 0.02); assert.match(inWords(f), /Left: a wall of building|Left: buildings/);
});

test('the bench: the car and its camera are inside every band that is written down', () => {
  const b = bench(Stage, field()), rows = card({ samples: film(3, () => ({ v: 50, ax: 1, camD: 6, wide: 0.27, jerk: 0, kerb: 5 })), events: [], quiet: { from: 0, secs: 1 }, meta: { scene: 'drive', seconds: 3 } }, b), out = rows.filter((r) => r.from === 'doc' && !r.ok);
  assert.deepEqual(out.map((r) => `${r.name} ${r.v}`), []); assert.ok(rows.every((r) => ['doc', 'now', 'judged'].includes(r.from) && r.why));
});
test('a scene plays the same twice, and prints a line', () => {
  const run = () => play('drive', street(), { seconds: 6, seed: 3, cars: 6 }), a = run(), b = run(); assert.equal(a.samples.length, b.samples.length); for (const k of ['x', 'z', 'yaw', 'v', 'camYaw', 'jerk']) assert.equal(a.samples.at(-1)[k], b.samples.at(-1)[k], k); assert.ok(a.meta.metres > 40, `${a.meta.metres} m`); assert.deepEqual(a.events, b.events); assert.ok(!/NaN|undefined/.test(line(a.stage, a.samples.at(-1), a.events)));
});

/* What it found (2026-12-22). */
test('police cars stop beside a car that has stopped; they do not drive into it', () => {
  const city = street(); for (const [at, seed] of [[{ x: 2354, z: 1408, yaw: -1.57 }, 1], [{ x: 2160, z: 1564, yaw: -0.03 }, 1]]) {
    const s = new Stage(city, { at, seed, cars: 0, stars: 2 }); let worst = 0, near = Infinity; while (s.t < 25 && !s.sim.arrests) { const q = s.drive({ throttle: 0, brake: 0, steer: 0, handbrake: 1 }); worst = Math.max(worst, q.impact); near = Math.min(near, q.cop); }
    assert.ok(near < 24, `they came: ${near}`); assert.ok(worst < 2.4, `hit at ${worst.toFixed(1)} m/s`); assert.ok(Math.hypot(s.car.x - at.x, s.car.z - at.z) < 1);
  }
});
test('the lens keeps its distance on open ground, and a parapet at another height does not move it', () => {
  const yard = (boxes) => { const c = field(); c.district.roadDepth = () => 60; c.world.nearbyBuildings = () => boxes; useDistrict(c.district); const s = new Stage(c, { cars: 0, at: { x: 0, z: 0, yaw: 0 } }); return s.drive({ throttle: 0, brake: 0, steer: 0 }).camD; };
  assert.ok(yard([]) > 5.7, `${yard([])} m`); assert.ok(yard([{ x: -6, z: 0, hw: 0.3, hd: 9, angle: 0, baseY: 7.6 }]) > 5.7, 'under a bridge'); assert.ok(yard([{ x: -9, z: 0, hw: 4, hd: 9, angle: 0, height: 10 }]) < 4.7, 'a real wall still pulls it in');
});
