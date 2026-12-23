import test from 'node:test';
import assert from 'node:assert/strict';
import { StreetActs, MOST, BODIES, SEEN, seatsOn, benchFace } from '../src/game/streetActs.js';
import { RoadRage } from '../src/game/roadRage.js';
import { mulberry32 } from '../src/core/rng.js';
import { Things, boxesOf } from '../src/world/footThings.js';

const DT = 1 / 30;
/** A long pavement with walkers, a bench, and you in the middle. Crowd reduced to what a scene needs. */
function street({ seed = 1, n = 40, bench = true } = {}) {
  const r = mulberry32(seed * 31), blank = () => ({ live: false, x: 0, z: 0, yaw: 0, speed: 0, down: 0, panic: 0, watch: 0, scene: null, mate: null });
  const people = Array.from({ length: n }, (_, i) => Object.assign(blank(), i < 14 ? { live: true, x: -34 + i * 5, z: (r() - 0.5) * 2, yaw: r() < 0.5 ? 0 : Math.PI, speed: 1.2 } : {}));
  const born = [], said = [], C = { people, district: { roadDepth: (x, z) => (Math.abs(z) < 4 ? 5 : -3) }, rain: 0, solids: () => [],
    stepOut(x, z, yaw) { const p = people.find((q) => !q.live); if (!p) return null; Object.assign(p, blank(), { live: true, x, z, yaw }); born.push([x, z]); return p; } };
  const T = new Things(); if (bench) T.arrive('a', [{ x: 12, z: 2, angle: 0, hw: 0.88, hd: 0.3, top: 0.47, thing: 'props/bench' }]);
  const Y = { x: 0, z: 0, look: 0, speed: 0, onFoot: true, stars: 0 }, A = new StreetActs({ crowd: C, things: () => T, seed, onSay: (l, o) => said.push([l, o]), fight: () => false });
  const W = { A, C, Y, T, born, said, max: 0, bodies: 0, each: null, run(s) { for (let i = 0; i < s / DT; i++) { A.update(DT, Y); for (const p of people) { if (!p.live || p.down) continue; if (p.scene) { p.x += Math.cos(p.yaw + p.dir) * p.want * DT; p.z -= Math.sin(p.yaw + p.dir) * p.want * DT; } p.watch = Math.max(0, p.watch - DT); } W.max = Math.max(W.max, A.acts.length); W.bodies = Math.max(W.bodies, A.busy); W.each?.(); } return W; } };
  return W;
}

test('the street acts by itself: every kind of scene comes, never more than the budget, nobody appears in front of you', () => {
  const seen = {};
  for (let seed = 1; seed <= 12; seed++) { const W = street({ seed }); W.run(90); for (const k in W.A.stats) seen[k] = (seen[k] ?? 0) + 1; assert.ok(W.max <= MOST + 1 && W.bodies <= BODIES + 1, `${W.max} scenes, ${W.bodies} people`); assert.ok(W.A.acts.length >= 1);
    for (const [x, z] of W.born) { const d = Math.hypot(x, z); assert.ok(d > SEEN || x < 0.5, `appeared ${d.toFixed(1)} m off at ${x.toFixed(1)}`); } }
  for (const k of ['phone', 'waits', 'photo', 'sits', 'meet', 'row', 'notice']) assert.ok(seen[k], `${k} never came: ${JSON.stringify(seen)}`);
});

test('a row can come to blows: somebody goes down, people watch, and both are ordinary people again', () => {
  let floored = 0, watched = 0; for (let seed = 1; seed <= 8; seed++) {
    const W = street({ seed, bench: false }), [p, q] = W.C.people; Object.assign(q, { x: p.x + 0.95, z: p.z, yaw: Math.PI }); W.A.t = 1e9; W.A.nod = 1e9; Object.assign(W.Y, { x: -30, z: 3 });
    const a = W.A.begin('row', p, { angry: true }); W.A.begin('waits', q); const o = q.scene.m; W.A.acts.pop(); o.act = q.scene.act = a; a.cast.push(o);
    W.each = () => { watched += W.C.people.some((k) => k.watch > 0) ? 1 : 0; }; W.run(70); if (p.down || q.down) floored++; assert.equal(p.scene, null); assert.equal(q.scene, null); assert.equal(W.A.acts.length, 0); }
  assert.ok(floored >= 6, `${floored} of 8 ended on the floor`); assert.ok(watched > 0);
});

test('your fist ends their scene and starts yours, and the friend they stood with is on their side', () => {
  const W = street({ bench: false }), [p, q] = W.C.people; W.A.t = W.A.nod = 1e9; Object.assign(W.Y, { x: p.x - 1 });
  const a = W.A.begin('meet', p); W.A.begin('waits', q); const o = q.scene.m; W.A.acts.pop(); o.act = q.scene.act = a; a.cast.push(o); W.run(0.2);
  const R = new RoadRage({ crowd: W.C, cars: () => [], say() {} }); Object.assign(R.you, W.Y); assert.equal(R.strike(p, 1), 'hit', 'and with no bodies loaded at all'); assert.equal(p.scene.kind, 'brawl'); assert.equal(p.mate, q); assert.ok(!q.scene || q.scene.kind === 'brawl'); W.run(0.1); assert.equal(W.A.acts.length, 0);
});

test('run at somebody and they jump back; a fright or a wander off frees them', () => {
  const W = street({ bench: false }), p = W.C.people[7]; W.A.t = W.A.nod = 1e9; Object.assign(p, { x: 5, z: 0, yaw: Math.PI }); Object.assign(W.Y, { x: 0, speed: 6 }); const x = p.x;
  for (let i = 0; i < 26; i++) { W.Y.x += 6 * DT; if (W.Y.x > 4) W.Y.x = 4; W.run(DT); } assert.ok(W.A.stats.dodge >= 1 && p.x > x + 0.5, `${p.x}`); p.panic = 5; W.run(0.1); assert.equal(p.scene, null);
  W.A.begin('phone', W.C.people[3]); W.Y.x = 400; W.run(0.1); assert.equal(W.C.people[3].scene, null);
});

test('a bench sitter sits on the bench and looks away from its back, however it is turned', () => {
  for (const ry of [0, 0.7, Math.PI / 2, 3]) {
    const c = Math.cos(ry), s = Math.sin(ry), e = [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 30, 0, 40, 1], [b] = boxesOf('props/bench', e, { min: [-0.9, 0, -0.354], max: [0.9, 0.952, 0.294] }), f = benchFace(b);
    assert.ok(Math.abs(f.x - s) < 1e-9 && Math.abs(f.z - c) < 1e-9, 'the way its +Z looks');
    for (const q of seatsOn(b)) { const hx = q.x - Math.cos(q.yaw) * 0.44, hz = q.z + Math.sin(q.yaw) * 0.44, dx = hx - 30, dz = hz - 40; assert.ok(Math.abs(dx * c - dz * s) < 0.6 && Math.abs(dx * s + dz * c) < 0.1, 'hips over the seat'); }
  }
});

test('walk hard into somebody: whoever is fighting you already is left alone, a street scene is broken off, and most turn on you', () => {
  let fights = 0; for (let seed = 1; seed <= 20; seed++) {
    const W = street({ seed, bench: false }), p = W.C.people[5], q = W.C.people[6]; W.A.t = W.A.nod = 1e9; for (const o of W.C.people) if (o !== p && o !== q) o.live = false;
    const R = new RoadRage({ crowd: W.C, seed, cars: () => [], say() {}, hurt() { fights++; } }), Y = { x: p.x - 0.5, z: p.z, yaw: 0, speed: 6, onFoot: true, gun: false, stars: 0 };
    W.A.begin('phone', p); R.update(DT, Y); assert.equal(p.scene.kind, 'walk'); W.A.update(DT, Y); assert.equal(W.A.acts.length, 0);
    q.x = p.x; q.z = p.z; R.strike(q, 1); for (let i = 0; i < 5 / DT; i++) { R._jostle = 0; R.update(DT, { ...Y, speed: i % 2 ? 6 : 0 }); }
  } assert.ok(fights > 20, `${fights}`);
});
