import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(
  "export async function resolve(s,c,next) { return next(s === 'three' ? 'three/webgpu' : s,c); }"), import.meta.url);
const THREE = await import('three');
const { poolAt, poolShape, reach } = await import('../src/world/searchlight.js');
const { Helicopter } = await import('../src/game/helicopter.js');

test('the pool fades from its middle to nothing, with no step anywhere', () => {
  assert.ok(poolAt(0) > 0.95 && poolAt(1) === 0 && poolAt(0.95) < 0.02, 'nothing is left at the edge of the quad');
  for (let r = 0; r < 1; r += 0.01) { const d = poolAt(r) - poolAt(r + 0.01); assert.ok(d >= -1e-9 && d < 0.03, `step of ${d} at ${r}`); }
});

test('the pool is long away from the lamp, and never stretched without end', () => {
  const s = poolShape({ x: 0, y: 34, z: 0 }, 84, 0, 0);
  assert.ok(Math.abs(s.yaw) < 1e-9 && s.along > s.across * 2 && s.across > 5 && s.across < 12);
  const flat = poolShape({ x: 0, y: 5, z: 0 }, 0, 0, 200); assert.ok(flat.along <= flat.across * 2.4 + 1e-9);
  assert.equal(poolShape({ x: 0, y: 30, z: 0 }, 0, 0, 0).yaw, 0);
});

test('a machine still far off lights nothing', () => {
  assert.equal(reach(95), 1); assert.equal(reach(200), 0); assert.equal(reach(900), 0);
  const heli = new Helicopter(new THREE.Scene()), car = { x: 0, y: 0, z: 0, vx: 0, vz: 0 }; heli.night = 1;
  heli.update(car, { wanted: 3 }, 1 / 60); assert.ok(heli.pos.length() > 300 && !heli.beam.pool.visible && !heli.beam.cone.visible && heli.spot.intensity === 0);
});

test('the light, the pool and the shaft all fall on the car, whichever way the machine is heading', () => {
  const heli = new Helicopter(new THREE.Scene()), traffic = { wanted: 3 }, v = new THREE.Vector3();
  heli.night = 1;
  const car = { x: 40, y: 0, z: -25, vx: 3, vz: 9 };
  for (let i = 0; i < 1200; i++) { car.x += car.vx / 60; car.z += car.vz / 60; heli.update(car, traffic, 1 / 60); }
  heli.spot.target.getWorldPosition(v);
  assert.ok(Math.hypot(v.x - car.x, v.z - car.z) < 1.5 && Math.abs(v.y) < 0.01, `spot at ${v.toArray()}`);
  assert.ok(Math.hypot(heli.beam.pool.position.x - car.x, heli.beam.pool.position.z - car.z) < 1.5);
  heli.spot.getWorldPosition(v); assert.ok(v.distanceTo(heli.beam.cone.position) < 0.01, 'the shaft starts at the lens');
  const end = new THREE.Vector3(0, 0, 1).applyMatrix4(heli.beam.cone.matrixWorld.compose(heli.beam.cone.position, heli.beam.cone.quaternion, heli.beam.cone.scale));
  assert.ok(Math.hypot(end.x - car.x, end.z - car.z) < 1.5 && Math.abs(end.y) < 0.1, 'and ends on the road');
  assert.ok(heli.beam.pool.visible && heli.beam.cone.visible && heli.spot.intensity > 500);
  traffic.wanted = 0; heli.update(car, traffic, 1 / 60);
  assert.ok(!heli.beam.pool.visible && !heli.beam.cone.visible && heli.spot.intensity === 0, 'dark once it is called off');
});
