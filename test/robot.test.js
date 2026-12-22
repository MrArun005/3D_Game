import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCity } from '../tools/sim/city.mjs';
import { Robot, depthIn } from '../tools/robot.mjs';
const { OnFoot, makeSolver } = await import('../src/game/onfoot.js');
const S = await import('../src/world/stores.js');            // after city.mjs, whose hook makes 'three' the WebGPU build
const foot = () => { const m = new OnFoot({ add() {} }); m.character = { ready: false, show() {}, update() {} }; return m; };
const box = (x, z, hw, hd, angle = 0) => ({ x, z, hw, hd, angle, height: 3 });

test('F never puts you on the far side of a wall, however thin', () => {
  for (const yaw of [0, 0.7, Math.PI]) for (const thick of [0.1, 0.15, 0.2, 0.5]) for (const gap of [1.0, 1.1, 1.25]) {
    const s = yaw + Math.PI / 2, a = -yaw, wall = box(Math.cos(s) * (gap + thick), -Math.sin(s) * (gap + thick), 8, thick, a), me = foot();
    assert.ok(me.exit({ x: 0, z: 0, yaw }, () => 0, makeSolver(() => [wall], () => []), () => true));
    const across = me.x * Math.cos(s) - me.z * Math.sin(s); assert.ok(across < gap, `${across.toFixed(2)} m out, wall at ${gap}`); assert.ok(depthIn(wall, me.x, me.z) < -0.4);
  }
  // walls on both sides and a car behind: over the bonnet
  const me = foot(); me.exit({ x: 0, z: 0, yaw: 0 }, () => 0, makeSolver(() => [box(0, 1.3, 8, 0.15), box(0, -1.3, 8, 0.15), box(-4, 0, 1.5, 1.2)], () => []), () => true);
  assert.ok(me.x > 2.5 && Math.abs(me.z) < 0.2, `${me.x}, ${me.z}`);
  // with nothing in the way it is still the driver's door
  const free = foot(); free.exit({ x: 0, z: 0, yaw: 0 }, () => 0, makeSolver(() => [], () => []), () => true); assert.ok(Math.abs(free.z + 1.85) < 1e-9);
});

test('the robot finds what is planted for it, says where, and finds nothing in the open', async (t) => {
  const city = await buildCity(), { world } = city;
  assert.equal(world.chunks.size, world.keptCells.size, 'every chunk is there');
  const plant = (bot, ...b) => { const own = world.nearbyBuildings; world.nearbyBuildings = (x, z) => [...own.call(world, x, z), ...b]; try { return bot(); } finally { world.nearbyBuildings = own; } };
  const s = city.stores.list[0], [x, z] = S.toWorld(s, 0, S.HD + 4.5), yard = { x: 2354, z: 1408 };
  const cage = [box(yard.x, yard.z + 1.6, 3, 1), box(yard.x, yard.z - 1.6, 3, 1), box(yard.x + 1.6, yard.z, 1, 3), box(yard.x - 1.6, yard.z, 1, 3)];
  await t.test('a cage: stuck, and stuck again when replayed', () => {
    const b = new Robot(city); plant(() => { b.walker.put(yard.x, yard.z); assert.equal(b.go(yard.x + 20, yard.z), null); assert.equal(b.places.length, 1); assert.equal(b.places[0].kind, 'stuck'); assert.ok(Math.hypot(b.places[0].x - yard.x, b.places[0].z - yard.z) < 1); assert.equal(b.confirm().length, 1); }, ...cage);
    assert.equal(b.confirm().length, 0, 'and not without the cage');
  });
  await t.test('a car with a wall at each end', () => {
    const b = new Robot(city), d = b.driver; plant(() => { d.put(yard.x, yard.z, 0); assert.ok(d.way() < 3); }, box(yard.x + 3, yard.z, 0.3, 6), box(yard.x - 3, yard.z, 0.3, 6), box(yard.x, yard.z + 2, 6, 0.3), box(yard.x, yard.z - 2, 6, 0.3));
    d.put(yard.x, yard.z, -Math.PI / 2); assert.ok(d.way() > 3);
  });
  await t.test('a solid you stand in, and a step in the ground', () => {
    const b = new Robot(city), w = b.walker, floor = w.floor; w.put(yard.x, yard.z); w.solid = Object.assign((a, c) => [a, c], { obstacles: () => [] });
    let bad = null; plant(() => { for (let i = 0; i < 90; i++) bad = w.step({ throttle: 1 }, 0) ?? bad; }, box(yard.x + 3, yard.z, 1, 1)); assert.equal(bad, 'inside something');
    w.put(yard.x, yard.z); w.floor = (a, c) => floor(a, c) + (a > yard.x + 1 ? 1.5 : 0); bad = null; for (let i = 0; i < 60; i++) bad ??= w.step({ throttle: 1 }, 0); assert.equal(bad, 'lifted by a step in the ground');
  });
  await t.test('a store: in, to the till, out; and no way in with the door bricked up', () => {
    const b = new Robot(city); b.stores(true); assert.ok(b.doors.length > 20); assert.deepEqual(b.doors.filter((d) => !d.ok), []);
    b.walker.put(x, z); plant(() => assert.notEqual(b.go(...S.toWorld(s, 0, S.HD - 1.2), { limit: 6 }), true), box(...S.toWorld(s, 0, S.HD), S.DOOR + 0.3, 0.2, Math.atan2(s.sa, s.ca)));
  });
  await t.test('the same seed walks the same way', () => {
    const go = (seed) => { const b = new Robot(city, { seed }); b.walker.put(yard.x, yard.z); b.roam(b.work + 1.5); return [b.walker.me.x, b.walker.me.z, b.walker.metres]; };
    assert.deepEqual(go(3), go(3)); assert.notDeepEqual(go(3), go(4));
  });
});
