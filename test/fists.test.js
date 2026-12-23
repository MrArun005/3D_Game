import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const THREE = await import('three');
const { Fists, FIST, CLIPS, pick, lands } = await import('../src/game/fists.js');
const { MotionLibrary } = await import('../src/game/humanMotion.js');
const { layoutFor } = await import('../src/game/touch.js');

const DT = 1 / 60;
/** You, somebody, and the clock. */
function bout(at = [{ x: 1.2, z: 0 }], me = { x: 0, z: 0, yaw: 0, look: 0 }) {
  const F = new Fists(), out = { land: [], miss: 0, play: [] }; let t = 0;
  const io = { people: () => at.map((w) => ({ x: w.x, z: w.z, who: w, ref: w })), play: (clip, rate) => out.play.push({ clip, rate, t }), land: (o, power) => out.land.push({ who: o.who, power, t, d: Math.hypot(o.who.x - me.x, o.who.z - me.z) }), miss: () => out.miss++ };
  return { F, me, out, get t() { return t; }, run(s, block = false, each) { for (let i = 0; i < Math.round(s / DT); i++) { t += DT; each?.(t); const go = F.update(DT, me, block, io); if (go) { me.x += go.vx * DT; me.z += go.vz * DT; me.yaw = go.yaw; } } return this; } };
}

test('the arm really is straight, and that far out, at the moment a punch is counted', () => {
  const D = 'public/models/humans/', bin = readFileSync(D + 'motion.bin'), sk = JSON.parse(readFileSync(D + 'skeleton.json')).people, off = sk[0].offsets;
  const lib = new MotionLibrary(JSON.parse(readFileSync(D + 'motion.json')), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)), q = new Float32Array(88), h = new Float32Array(3);
  const wrist = (c, t, J) => { lib.sample(c, t, q, h); const p = new THREE.Vector3().fromArray(h), G = new THREE.Quaternion(), l = new THREE.Quaternion(); [0, 1, 2, 3, J, J + 1, J + 2, J + 3].forEach((j, i) => { if (i) p.add(new THREE.Vector3().fromArray(off[j]).applyQuaternion(G)); G.multiply(l.fromArray(q, j * 4).normalize()); }); return p.x; };
  for (const [name, J] of [['punch', 10], ['punch_l', 6]]) {
    const c = lib.clip(name), C = CLIPS[name]; let best = 0, at = 0; for (let t = 0; t < c.seconds; t += 0.01) { const x = wrist(c, t, J); if (x > best) { best = x; at = t; } }
    assert.ok(Math.abs(at - C.at) < 0.04, `${name}: straight at ${at.toFixed(2)}`); assert.ok(C.far - best > 0.04 && C.far - best < 0.12, `${name}: wrist ${best.toFixed(2)}, knuckles ${C.far}`);
  }
});

test('left and right in turn; the third of a quick three is slower and harder, and then it starts again', () => {
  const B = bout(), clicks = [0, 0.2, 0.5, 1.3, 1.5]; let k = 0; B.run(3, false, (t) => { if (k < clicks.length && t > clicks[k]) { k++; B.F.press(); } });
  assert.deepEqual(B.out.play.map((p) => p.clip), ['punch', 'punch_l', 'punch', 'punch_l', 'punch']);
  assert.deepEqual(B.out.land.map((l) => l.power), [1, 1, 2, 1, 1]);
  const S = bout(); for (let i = 0; i < 4; i++) { S.F.press(); S.run(1.2); } assert.ok(S.out.land.every((l) => l.power === 1), 'slow ones never add up');
  const M = bout(); for (let i = 0; i < 200; i++) { M.F.press(); M.run(DT); } assert.ok(M.out.play.length <= 8, `${M.out.play.length} in 3.3 s however fast you click`);
});

test('you turn to the nearest in front and step in; nobody behind you, out of reach or gone is hit', () => {
  const B = bout([{ x: 1.5, z: 0.8 }]); B.F.press(); B.run(0.5); assert.equal(B.out.land.length, 1); assert.ok(Math.hypot(B.me.x, B.me.z) < FIST.stepT + 0.01 && B.me.x > 0.3); assert.ok(Math.abs(B.me.yaw - Math.atan2(-0.8, 1.5)) < 0.25);
  for (const at of [{ x: -1, z: 0 }, { x: 2.8, z: 0 }]) { const M = bout([at]); M.F.press(); M.run(0.5); assert.equal(M.out.land.length, 0); assert.equal(M.out.miss, 1); }
  const far = bout([{ x: 2.29, z: 0 }]); far.F.press(); far.run(0.5); assert.equal(far.out.land.length, 0, 'too far even with the step');
  const off = { x: 1.6, z: 0 }, A = bout([off]); A.F.press(); A.run(0.4, false, () => { off.x += 1.4 * DT; }); assert.equal(A.out.land.length, 1, 'somebody walking away from you at 1.4 m/s is still hit: most of the street is');
  const who = { x: 1.2, z: 0 }, D = bout([who]); D.F.press(); D.run(0.4, false, () => { who.x += 5 * DT; }); assert.equal(D.out.land.length, 0, 'they stepped back in time');
  const near = { x: 1.4, z: 0 }, side = { x: 0.5, z: -1.4 }; assert.equal(pick([side, near], 0, 0, 0), near); assert.ok(!lands(0, 0, 0, 0.83, 0.3, 0.9)); assert.ok(lands(0, 0, 0, 0.83, 1.1, 0.1));
});

test('a guard takes most of a punch from the front and none from behind, and not while you swing', () => {
  const B = bout(); B.run(0.1, true); assert.ok(B.F.blocking && B.F.up); assert.ok(B.F.taken(0.05, B.me, 1, 0.2) < 0.011); assert.equal(B.F.taken(0.05, B.me, -1, 0), 0.05);
  B.F.press(); B.run(0.1, true); assert.ok(!B.F.blocking); assert.equal(B.F.taken(0.05, B.me, 1, 0), 0.05); B.run(0.5, true); assert.ok(B.F.blocking);
  B.run(0.1); assert.ok(!B.F.blocking && B.F.up); B.run(FIST.up); assert.ok(!B.F.up, 'and the hands come down');
});

test('a phone has a BLOCK button with bare hands', () => { const b = layoutFor({ mode: 'foot', held: 'fists' }); assert.equal(b.fire, 'PUNCH'); assert.equal(b.aim, 'BLOCK'); });

test('the step in survives your own feet: with the real OnFoot, at any frame rate, a punch reaches somebody 1.7 m off to the side', async () => {
  const { OnFoot } = await import('../src/game/onfoot.js');
  for (const fps of [30, 60, 120]) for (const [walk, ads] of [[0, 0], [0, 1], [-1, 0]]) {
    const y = new OnFoot(new THREE.Scene()), F = new Fists(), who = { x: Math.cos(0.5) * 1.7, z: -Math.sin(0.5) * 1.7 }, dt = 1 / fps; let hit = 0;
    y.active = true; y.x = y.y = y.z = y.yaw = y.camYaw = 0; y.ads = ads; F.press();
    const io = { people: () => [{ ...who, who }], play() {}, land: () => hit++ };
    for (let i = 0; i < fps * 0.5; i++) { y.push = F.update(dt, { x: y.x, z: y.z, yaw: y.yaw, look: y.camYaw }, false, io); y.update({ throttle: 0, brake: walk < 0 ? 1 : 0 }, dt, null, null, () => 0); if (hit) break; }
    assert.equal(hit, 1, `${fps} fps, walk ${walk}, ads ${ads}`); assert.ok(Math.hypot(y.x - who.x, y.z - who.z) > 0.7, 'not through them');
  }
});
