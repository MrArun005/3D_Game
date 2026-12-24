import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapTouches, steerFromStick, pedalsFromStick, stickVector, dragStick, runLatch, lookGain, layoutFor, ramp, emptyState, GEOMETRY as G } from '../src/game/touch.js';
import { mergeDrive } from '../src/game/input.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !~ ${b}`);
const R = G.stickR;

test('steering: dead zone, full lock at the rim, right is negative (keyboard A is +1)', () => {
  assert.equal(steerFromStick(0), 0);
  assert.equal(steerFromStick(G.steerDead), 0);
  assert.equal(steerFromStick(R), -1);
  assert.equal(steerFromStick(-500), 1);
  assert.equal(steerFromStick(NaN), 0);
  let last = 0;
  for (let x = 0; x <= R; x++) { const s = -steerFromStick(x); assert.ok(s >= last); last = s; }
  const half = -steerFromStick((R + G.steerDead) / 2);
  assert.ok(half > 0.3 && half < 0.42, `half the travel is a third of the lock, not half of it: ${half}`);
});

test('the driving stick: a thumb that drifts while it steers does not touch the pedals', () => {
  assert.deepEqual(pedalsFromStick(0, -20), { gas: 0, brake: 0 });
  assert.deepEqual(pedalsFromStick(R, -40), { gas: 0, brake: 0 });
  assert.deepEqual(pedalsFromStick(R, 40), { gas: 0, brake: 0 });
  assert.equal(pedalsFromStick(0, -R).gas, 1);
  assert.equal(pedalsFromStick(R, -R).gas, 1);
  assert.equal(pedalsFromStick(0, R).brake, 1);
});

test('stick on foot: circular dead zone, unit disc, direction preserved', () => {
  assert.deepEqual(stickVector(5, 5), { x: 0, y: 0, mag: 0 });
  const v = stickVector(0, -200);
  near(v.x, 0); near(v.y, -1); near(v.mag, 1);
  const d = stickVector(30, 30);
  near(d.x, d.y); assert.ok(d.mag > 0 && d.mag < 1);
});

test('the stick follows a thumb that goes too far, so turning back answers at once', () => {
  assert.deepEqual(dragStick(100, 100, 130, 90, false), [100, 100]);
  const [cx, cy] = dragStick(100, 100, 260, 110, false);
  assert.equal(260 - cx, R); assert.equal(cy, 100, 'holding the wheel over leaves the gas alone');
  const back = 260 - R - G.steerDead - 1;                       // one rim's travel back is already the other way
  assert.ok(steerFromStick(back - cx) > 0);
  const [fx, fy] = dragStick(0, 0, 0, -300, true);
  near(fx, 0); near(fy, -300 + R * G.footLeash);
});

test('on foot: past the rim you run, and a thumb that trembles there does not stutter', () => {
  assert.equal(runLatch(false, 0, -R), false);
  assert.equal(runLatch(false, 0, -R * 1.35), true);
  assert.equal(runLatch(true, 0, -R * 1.15), true);
  assert.equal(runLatch(true, 0, -R), false);
  assert.ok(G.footLeash > G.runOn, 'the stick must not run away before you do');
});

test('looking: a creeping thumb is finer than it was, a flick goes further, the sights halve it', () => {
  const slow = lookGain(1, 0, 16), fast = lookGain(40, 0, 16);
  near(slow, G.lookSlow); near(fast, G.lookFast);
  assert.ok(slow < 2.2 && fast > 2.2);
  near(lookGain(1, 0, 16, true), G.lookSlow * G.aimLook);
  assert.ok(Number.isFinite(lookGain(3, 3, 0)), 'two events with one timestamp');
});

test('pedal ramp reaches the target and never overshoots', () => {
  let v = 0;
  for (let i = 0; i < 30; i++) v = ramp(v, 1, 1 / 60, G.rampUp, G.rampDown);
  assert.equal(v, 1);
  assert.equal(ramp(1, 0, 1, G.rampUp, G.rampDown), 0);
});

test('driving: gas ramps; with a finger on a pedal the stick only steers', () => {
  const s = emptyState();
  s.gas = true; s.stick = { active: true, dx: -R, dy: R };
  let r = mapTouches(s);
  assert.ok(r.controls.throttle > 0 && r.controls.throttle < 1);
  assert.equal(r.controls.steer, 1); assert.equal(r.controls.brake, 0);
  for (let i = 0; i < 60; i++) r = mapTouches(s, G, 1 / 60, r.ramp);
  assert.equal(r.controls.throttle, 1);
  s.gas = false; s.stick.active = false;
  for (let i = 0; i < 60; i++) r = mapTouches(s, G, 1 / 60, r.ramp);
  assert.deepEqual([r.controls.throttle, r.controls.steer, r.controls.active], [0, 0, false]);
});

test('driving joystick alone: up is gas, down is brake, sideways steers', () => {
  const s = emptyState(); s.stick = { active: true, dx: 0, dy: -R };
  let c = mapTouches(s).controls;
  assert.deepEqual([c.throttle, c.brake, c.active], [1, 0, true]);
  s.stick.dy = R; c = mapTouches(s).controls;
  assert.deepEqual([c.throttle, c.brake], [0, 1]);
  s.stick.dx = R; s.stick.dy = 0;
  assert.equal(mapTouches(s).controls.steer, -1);
});

test('on foot: thumb up walks forward, right strafes right, past the rim holds run', () => {
  const s = emptyState(); s.mode = 'foot';
  s.stick = { active: true, dx: 0, dy: -R };
  let c = mapTouches(s).controls;
  near(c.throttle, 1); assert.equal(c.brake, 0); assert.equal(c.hold, false);
  s.stick.dx = R; s.stick.dy = 0;
  near(mapTouches(s).controls.steer, -1);
  s.run = true;
  assert.equal(mapTouches(s).controls.hold, true);
});

test('helicopter: UP and DOWN are its own buttons, and DOWN means nothing in a car', () => {
  const s = emptyState(); s.mode = 'heli'; s.down = true;
  assert.equal(mapTouches(s).controls.hold, true);
  s.mode = 'drive';
  assert.equal(mapTouches(s).controls.hold, false);
  s.handbrake = true;
  assert.equal(mapTouches(s).controls.handbrake, 1);
});

test('controls carry the same keys createInput().read() returns', () => {
  const c = mapTouches(emptyState()).controls;
  for (const k of ['throttle', 'brake', 'steer', 'handbrake', 'hold', 'nos', 'lookBack', 'analogue']) assert.ok(k in c, k);
  const s = emptyState(); s.stick = { active: true, dx: 30, dy: 0 };
  assert.equal(mergeDrive(c, mapTouches(s).controls).steerAnalogue, true, 'a thumb is not ramped like a key');
});

test('only the buttons that would do something', () => {
  const foot = { mode: 'foot', held: 'fists', gun: 'PISTOL', ammo: 12, reserve: 48 };
  let b = layoutFor(foot);
  assert.equal(b.fire, 'PUNCH');
  assert.equal(b.aim, 'BLOCK', 'the guard, with bare hands');
  for (const id of ['reload', 'use', 'gas', 'brake', 'horn', 'buy', 'skip', 'focus']) assert.ok(!b[id], id);
  b = layoutFor({ ...foot, held: 'gun', use: 'TAKE THE BAG', skip: true });
  assert.equal(b.fire, 'FIRE'); assert.equal(b.use, 'TAKE THE BAG'); assert.ok(b.aim && b.skip); assert.match(b.reload, /12/);
  assert.equal(layoutFor({ ...foot, held: 'grenade', grenades: 3 }).fire, 'THROW');
  const car = { mode: 'drive', held: 'fists' };
  b = layoutFor(car);
  for (const id of ['fire', 'nos', 'use', 'jump', 'aim', 'nextgun']) assert.ok(!b[id], id);
  assert.equal(b.brake, 'BRAKE');
  b = layoutFor({ ...car, held: 'gun', canExit: true, stopped: true, nos: true, focus: 'ready' });
  assert.deepEqual([b.use, b.brake, b.fire, b.nos, b.focus], ['EXIT', 'REVERSE', 'FIRE', 'NITRO', 'FOCUS']);
  b = layoutFor({ mode: 'heli' });
  assert.deepEqual([b.handbrake, b.down, b.gas, b.use], ['UP', 'DOWN', undefined, undefined]);
  b = layoutFor({ mode: 'bike', held: 'gun', canExit: true, nos: true });
  assert.deepEqual([b.gas, b.brake, b.handbrake, b.nos, b.horn, b.use, b.fire], ['PEDAL', 'BRAKE', 'HOP', 'SPRINT', 'BELL', 'EXIT', 'TRICK']);
  b = layoutFor({ mode: 'bike', moto: true, rush: true, canExit: true, nos: true }); assert.deepEqual([b.gas, b.handbrake, b.nos, b.horn, b.fire], ['GAS', 'SLIDE', 'BOOST', 'KICK', 'TRICK']);
  for (const mode of ['drive', 'foot', 'heli', 'tank', 'bike']) for (const id of ['menu', 'phone', 'map', 'more']) assert.ok(layoutFor({ mode })[id], `${mode} ${id}`);
});
