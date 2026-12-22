import test from 'node:test';
import assert from 'node:assert/strict';
import { BeachPeople } from '../src/game/beachPeople.js';

function sands(n = 40) {
  const people = Array.from({ length: n }, () => ({ live: false })), hidden = new Set(), folk = Array.from({ length: 30 }, (_, i) => ({ x: i * 4, z: 0, y: i % 3 ? 0 : -1, home: [i * 4, 0], heading: 0.5, speed: i % 2, phase: 0 }));
  const crowd = { people, stepOut(x, z, yaw) { const p = people.find((q) => !q.live); return p ? Object.assign(p, { live: true, down: 0, panic: 0, x, z, yaw, scene: null }) : null; }, gone(i) { people[i].met = false; } };
  const B = new BeachPeople(crowd, folk, (k) => hidden.add(k)), run = (s, you) => { for (let t = 0; t < s; t += 0.05) { B.update(0.05, you); for (const p of people) if (p.scene) p.x += Math.cos(p.yaw) * p.want * 0.05; } };
  return { B, folk, people, hidden, run };
}

test('those near you get a body, those far away give it back, and nobody is there twice', () => {
  const S = sands(); S.run(5, { x: 0, z: 0 });
  for (const q of S.folk) { const d = Math.hypot(q.x, q.z); if (d < 65) assert.ok(q.lent); if (d > 86) assert.ok(!q.lent); } for (const s of S.B.on) { assert.ok(s.q.lent && S.hidden.has(s.k)); assert.equal(s.p.lift, s.q.y); assert.ok(Math.abs(s.p.x - s.q.x) < 0.1); }
  assert.ok(S.B.on.some((s) => s.p.want > 0.5) && S.B.on.some((s) => s.p.want === 0), 'some stroll, some stand');
  S.run(3, { x: 900, z: 0 }); assert.equal(S.B.on.length, 0); assert.ok(S.folk.every((q) => !q.lent)); assert.ok(S.people.every((p) => !p.live && !p.scene));
});

test('a fright or a blow makes an ordinary pedestrian of them, and the towel stays empty until you have gone', () => {
  const S = sands(); S.run(2, { x: 0, z: 0 }); const a = S.B.on[0], b = S.B.on[1]; a.p.panic = 6; b.p.scene.leave(); b.p.down = 0.001; S.run(1, { x: 0, z: 0 });
  assert.ok(a.p.live && !a.p.scene && a.p.panic >= 5 && a.q.lent); assert.equal(b.p.scene, null); assert.ok(!S.B.on.some((s) => s.q === a.q));
  a.p.live = b.p.live = false; S.run(1, { x: 500, z: 0 }); assert.ok(!a.q.lent && a.q.x === a.q.home[0]);
});

test('no bodies to spare: the figures stay', () => { const S = sands(5); S.run(3, { x: 0, z: 0 }); assert.equal(S.B.on.length, 5); assert.equal(S.folk.filter((q) => q.lent).length, 5); });
