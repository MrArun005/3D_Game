import test from 'node:test';
import assert from 'node:assert/strict';
import { BusRide, FARE, doorOf } from '../src/game/busRide.js';

const world = (o = {}) => {
  const bus = { style: 'bus', live: true, x: 0, z: 0, yaw: 0, speed: 0, fleeT: 0, held: false }, said = [], paid = [];
  const onFoot = { active: true, x: 3, z: 3, y: 0, camYaw: 0, camPitch: 0, group: { visible: true }, character: { shown: true, show(v) { this.shown = v; } } };
  const g = { onFoot, traffic: { cars: [bus] }, flash: (t) => said.push(t), pay: (n) => { paid.push(n); return o.broke !== true; }, goal: () => o.goal ?? null, wanted: () => o.wanted ?? 0 };
  return { bus, onFoot, said, paid, ride: new BusRide(g) };
};

test('the bus: waved down, boarded for its fare, and the bell puts you on the pavement by its doors', () => {
  const w = world(); w.bus.speed = 9; w.onFoot.x = 14;
  assert.equal(w.ride.offer(), 'wave'); assert.equal(w.ride.use(), true); assert.equal(w.bus.held, true);
  w.bus.x = 10; w.bus.speed = 0; w.ride.update(0.1);
  assert.equal(w.ride.offer(), 'on'); w.ride.use();
  assert.deepEqual(w.paid, [FARE]); assert.equal(w.onFoot.bus, w.ride); assert.equal(w.onFoot.character.shown, false);
  for (let i = 0; i < 20; i++) w.ride.update(0.1);
  assert.equal(w.bus.held, false); w.bus.x = 80; w.bus.speed = 9; w.ride.update(0.1); assert.equal(w.onFoot.x, 80);
  w.ride.use(); w.ride.update(0.1); assert.equal(w.bus.held, true); assert.equal(w.ride.riding, true);
  w.bus.speed = 0; w.ride.update(0.1); const d = doorOf(w.bus, 2.7);
  assert.equal(w.ride.riding, false); assert.equal(w.onFoot.bus, null); assert.ok(Math.hypot(w.onFoot.x - d.x, w.onFoot.z - d.z) < 1e-9); assert.equal(w.onFoot.character.shown, true);
  w.ride.update(2.1); assert.equal(w.bus.held, false);
});

test('the bus stops by itself at your job, and a bus nobody boards goes on', () => {
  const w = world({ goal: { x: 400, z: 0 } }); w.ride.use(); for (let i = 0; i < 20; i++) w.ride.update(0.1);
  assert.equal(w.bus.goal.x, 400); w.bus.x = 350; w.bus.speed = 8; w.ride.update(0.1); assert.equal(w.ride.stop, true);
  const q = world(); q.bus.speed = 9; q.onFoot.x = 14; q.ride.use(); for (let i = 0; i < 100; i++) q.ride.update(0.1);
  assert.equal(q.bus.held, false); assert.equal(q.ride.bus, null);
});

test('no bus without the fare or with the police after you, and one that is gone lets you out', () => {
  const a = world({ broke: true }); a.ride.use(); assert.equal(a.ride.riding, false);
  const b = world({ wanted: 2 }); b.ride.use(); assert.equal(b.ride.riding, false); assert.deepEqual(b.paid, []);
  const c = world(); c.ride.use(); assert.equal(c.ride.riding, true); c.bus.live = false; c.ride.update(0.1); assert.equal(c.ride.riding, false); assert.equal(c.onFoot.group.visible, true);
});
