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

test('on foot you go under a deck, over the railway bank on one, and not up the side of a ramp', () => {
  const parapet = { ...box(5, 0, 0.3, 20), baseY: 7 }, bank = { ...box(5, 0, 5, 20), height: 3, rail: true }, shop = box(5, 0, 5, 20);
  const walk = (b, floor, y = 0, n = 240) => { const m = foot(), solid = makeSolver(() => b, () => []); m.y = m.groundY = y; m.active = true; m.camYaw = 0; for (let i = 0; i < n; i++) m.update({ throttle: 1 }, 1 / 60, null, solid, floor, () => false); return m; };
  assert.ok(walk([parapet], () => 0).x > 10, 'under it'); assert.ok(walk([parapet], () => 7, 7).x < 5, 'on the deck it is a wall');
  assert.ok(walk([bank], () => 7, 7).x > 10, 'the bank is below the deck'); assert.ok(walk([bank], () => 0).x < 0.1); assert.ok(walk([shop], () => 7, 7).x < 0.1, 'a building is not');
  // two layers: whoever is under stays under
  const deck = (x, z, y) => (x > 3 && !(y < 5) ? 9 : 0); const m = walk([], deck); assert.ok(m.x > 10); assert.equal(m.y, 0);
  // a deck edge 3 m up, a kerb, and a slope
  const edge = walk([], (x) => (x > 3 ? 3 : 0)); assert.ok(edge.x < 3.01 && edge.y < 0.01, `${edge.x}, ${edge.y}`);
  assert.ok(walk([], (x) => (x > 3 ? 0.15 : 0)).x > 10); assert.ok(walk([], (x) => Math.max(0, x - 1) * 0.6).x > 9);
  // put down in a hollow you can still turn round
  const back = walk([], (x) => (x > 3 ? 3 : 0)), solid = makeSolver(() => [], () => []); back.camYaw = Math.PI; for (let i = 0; i < 120; i++) back.update({ throttle: 1 }, 1 / 60, null, solid, (x) => (x > 3 ? 3 : 0), () => false); assert.ok(back.x < -2);
});
test('out of the water over a quay\'s parapet, not into it and back', () => {
  const rail = { ...box(0.3, 0, 0.32, 20), baseY: 0 }, m = foot(), solid = makeSolver(() => [rail], () => []), wet = (x) => x < 0; m.active = true; m.camYaw = 0; m.x = -4; m.y = -3; m.swimming = true;
  for (let i = 0; i < 600; i++) m.update({ throttle: 1 }, 1 / 60, null, solid, () => 0, wet);
  assert.ok(m.x > 1.2 && !m.swimming && m.y > -0.01, `${m.x.toFixed(2)}, ${m.y.toFixed(2)}`);
});
test('a yard plotted over a street gives the street back, and no more', async () => {
  const { offTheRoad } = await import('../src/world/districtWorld.js'), b = box(100, 50, 60, 40, 0.4), same = offTheRoad(b, () => 5); assert.deepEqual(same, b);
  const c = Math.cos(0.4), s = Math.sin(0.4), u = (x, z) => (x - 100) * c + (z - 50) * s, cut = offTheRoad(b, (x, z) => 48 - u(x, z));      // a road from u 48 on
  assert.ok(Math.abs(u(cut.x, cut.z) + cut.hw - 48) < 1.01 && Math.abs(u(cut.x, cut.z) - cut.hw + 60) < 1e-6); assert.equal(cut.hd, 40);
});
test('a car on the expressway is not stopped by the railway bank under it', async () => {
  const { resolveBoxes } = await import('../src/vehicle/collision.js'); const at = (y, rail) => { const car = { x: 0, z: 0, y, yaw: 0, vx: 10, vz: 0, yawRate: 0 }; resolveBoxes(car, [{ ...box(3, 0, 1.5, 5), height: 3, rail }]); return car.x; };
  assert.equal(at(7.6, true), 0); assert.ok(at(0.62, true) < 0); assert.ok(at(7.6, undefined) < 0);
});

test('the robot finds what is planted for it, says where, and finds nothing in the open', async (t) => {
  const city = await buildCity(), { world } = city;
  assert.equal(world.chunks.size, world.keptCells.size, 'every chunk is there');
  const plant = (bot, ...b) => { const own = world.nearbyBuildings; world.nearbyBuildings = (x, z) => [...own.call(world, x, z), ...b]; try { return bot(); } finally { world.nearbyBuildings = own; } };
  const s = city.stores.list[0], [x, z] = S.toWorld(s, 0, S.HD + 4.5), yard = { x: 2354, z: 1408 };
  const cage = [box(yard.x, yard.z + 1.6, 3, 1), box(yard.x, yard.z - 1.6, 3, 1), box(yard.x + 1.6, yard.z, 1, 3), box(yard.x - 1.6, yard.z, 1, 3)];
  await t.test('big yards are solid to their ends, and terraces where they are drawn', () => {
    const all = [...world.solidsByChunk.values()].flat(), long = all.filter((b) => b.hw > 80); assert.ok(long.length >= 2);
    for (const b of long) for (const u of [-1, 1]) { const q = (b.hw - 1) * u, x = b.x + Math.cos(b.angle) * q, k = b.z + Math.sin(b.angle) * q; assert.ok(world.nearbyBuildings(x, k).includes(b), `${x.toFixed(0)}, ${k.toFixed(0)}`); }
    let n = 0; for (const b of all.filter((q) => q.district === 'VELLERY ROW' && q.art)) for (const k of city.district.blocks) { const c = Math.cos(k.angle), s = Math.sin(k.angle); if (Math.hypot(k.x - b.x, k.y - b.z) > 200) continue;
      for (const g of city.district.buildingsOf(k.id)) { const u = g.x + g.w / 2, v = g.y + g.d / 2; if (Math.hypot(k.x + u * c - v * s - b.x, k.y + u * s + v * c - b.z) > 0.01) continue; n++; assert.ok(Math.abs(b.hw - g.w / 2) < 1e-9 && Math.abs(b.hd - g.d / 2) < 1e-9, `${g.w} x ${g.d} drawn, ${2 * b.hw} x ${2 * b.hd} solid at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`); } }
    assert.ok(n > 0);
  });
  await t.test('nobody is parked where the getaway car waits', () => {
    for (const s of city.stores.list) { const [x, z] = S.toWorld(s, S.GETAWAY.x, S.GETAWAY.z); for (const p of world.nearbyParked(x, z)) assert.ok(p.tag !== 'parked' || Math.hypot(p.x - x, p.z - z) > 5, `${s.name}: a car ${Math.hypot(p.x - x, p.z - z).toFixed(1)} m away`); }
  });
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
    w.put(yard.x, yard.z); w.floor = (a, c) => floor(a, c) + (a > yard.x + 1 ? 1 : 0); bad = null; for (let i = 0; i < 60; i++) bad ??= w.step({ throttle: 1 }, 0); assert.equal(bad, 'lifted by a step in the ground');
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
