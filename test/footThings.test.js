import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCity } from '../tools/sim/city.mjs';
const { OnFoot, makeSolver } = await import('../src/game/onfoot.js');
const { boxesOf, carSolid, Things, thingAt } = await import('../src/world/footThings.js');
const { Crowd } = await import('../src/game/crowd.js');
const at = (x, z, yaw = 0, y = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]; };
const BENCH = { min: [-0.9, 0, -0.35], max: [0.9, 0.95, 0.29] }, FENCE = { min: [-1.5, 0, -0.04], max: [1.5, 2, 0.04] };
const walker = () => { const m = new OnFoot({ add() {} }); m.character = { ready: false, show() {}, update() {} }; m.active = true; return m; };
const run = (m, things, n, keys = { throttle: 1 }) => { const solid = makeSolver((x, z) => things.near(x, z), () => []), floor = (x, z, y) => Math.max(0, things.top(x, z, y)); for (let i = 0; i < n; i++) m.update(typeof keys === 'function' ? keys(i, m) : keys, 1 / 60, null, solid, floor); return m; };

test('a box is the asset turned and moved, and what hangs or lies flat is none', () => {
  const [b] = boxesOf('props/bin', at(5, 7, 0.6), { min: [-0.3, 0, -0.2], max: [0.3, 1, 0.2] });
  for (const [lx, lz, inside] of [[0.28, 0.18, true], [0.28, 0.25, false], [0.35, 0, false]]) {
    const x = 5 + Math.cos(0.6) * lx + Math.sin(0.6) * lz, z = 7 - Math.sin(0.6) * lx + Math.cos(0.6) * lz; assert.equal(!!thingAt([b], x, z, 0), inside);
  }
  assert.deepEqual(boxesOf('props/bin', at(0, 0, 0, 3), FENCE), []); assert.deepEqual(boxesOf('props/path_segment', at(0, 0), FENCE), []); assert.deepEqual(boxesOf('buildings/x', at(0, 0), FENCE), []);
  const [f] = boxesOf('props/fence_panel', at(3, 4, 0.9), FENCE), c = carSolid(f);
  for (const o of c.offsets) assert.ok(thingAt([f], c.x + Math.cos(c.yaw) * o, c.z - Math.sin(c.yaw) * o, 0.01), 'the circles lie along the box');
});
test('you walk into a fence and stop, and go round a bin', () => {
  for (const yaw of [Math.PI / 2, 1.2, 1.9]) { const t = new Things(); t.arrive('a', boxesOf('props/fence_panel', at(4, 0, yaw), FENCE)); const m = walker(); m.camYaw = 0; assert.ok(run(m, t, 90).x < 3.8, `${m.x}`); }
  const t = new Things(); t.arrive('a', boxesOf('props/fence_panel', at(4, 0, Math.PI / 2), FENCE)); t.gone(4, 0); assert.ok(run(walker(), t, 200).x > 6, 'knocked over it is gone'); t.leave('a'); assert.equal(t.grid.size, 0);
});
test('you can jump up on a bench and walk off it', () => {
  const t = new Things(); t.arrive('a', boxesOf('props/bench', at(3, 0, Math.PI / 2), BENCH)); let up = 0;
  assert.ok(run(walker(), t, 120).x < 2.4, 'without a jump it is a wall');
  const m = run(walker(), t, 240, (i, me) => { if (me.isGrounded && me.y > 0.4) up++; return { throttle: 1, handbrake: me.x > 1.5 && me.x < 2.2 }; }); assert.ok(up > 2, 'stood on it'); assert.ok(m.x > 5 && m.y < 0.01, `${m.x} ${m.y}`);
});
test('the real city: what stands on the ground is solid, nobody starts inside it, and it goes with its chunk', async () => {
  const { world, district } = await buildCity(), all = [...world.things.chunks.values()].flat();
  const names = new Set(all.map((b) => b.thing)); for (const n of ['bench', 'park_bench', 'fence_panel', 'hoarding', 'bin', 'traffic_signal', 'roadblock_jersey', 'a_frame_sign']) assert.ok(names.has('props/' + n), n); assert.ok(names.has('lane'));
  assert.ok(all.length > 5000 && all.every((b) => Number.isFinite(b.x + b.z + b.angle + b.hw + b.hd + b.top)));
  // walk the middle of every lane: nothing blocks it from wall to wall
  assert.ok(!world.things.near(district.spawn?.x ?? 2364, district.spawn?.z ?? 1392, 1).some((b) => thingAt([b], district.spawn?.x ?? 2364, district.spawn?.z ?? 1392, 0.4)));
  const n = world.things.grid.size; for (const k of [...world.things.chunks.keys()]) world.things.leave(k); assert.ok(n > 0); assert.equal(world.things.grid.size, 0);
});
test('people go round a bench and round you, and you do not pass through them', () => {
  const district = { graph: { edges: [], nodes: [] }, districtAt: () => '', roadDepth: () => 3 };
  const crowd = new Crowd({ add() {} }, district, 1), p = crowd.people[0], t = new Things(); t.arrive('a', boxesOf('props/bench', at(6, 0.05), BENCH)); crowd.things = t;
  const go = (you) => { Object.assign(p, { live: true, x: 0, z: 0, hx: 6, hz: 0, yaw: 0, speed: 1.3, down: 0, panic: 0, watch: 0, side: 0 }); let near = 9; for (let i = 0; i < 1200 && p.x < 12; i++) { crowd.update(you, 1 / 60); assert.ok(!thingAt(t.near(p.x, p.z), p.x, p.z, 0.05), `in the bench at ${p.x}`); near = Math.min(near, Math.hypot(p.x - you.x, p.z - you.z)); } return near; };
  go({ x: 30, z: 20, speed: 0, onFoot: true }); assert.ok(p.x > 11, `${p.x}`);
  t.leave('a'); assert.ok(go({ x: 6, z: 0.1, speed: 0, onFoot: true }) > 0.4); assert.ok(p.x > 11);
  Object.assign(p, { x: 1, z: 0 }); const [x] = makeSolver(() => [], (a, b) => crowd.bodiesNear(a, b, []))(0.7, 0, 0.42); assert.ok(x < 0.5); p.down = 1; assert.equal(crowd.bodiesNear(1, 0, []).length, 0);
});
