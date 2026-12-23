import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Eyes, lookAlong } from '../src/game/eyes.js';
import { OnFoot } from '../src/game/onfoot.js';
import { ChaseCamera } from '../src/game/camera.js';
const lens = () => new THREE.PerspectiveCamera(60, 1.6, 0.1, 100), still = { throttle: 0, brake: 0, steer: 0 };
const walker = () => { const m = new OnFoot({ add() {} }); m.character = { ready: false, show() {}, update() {} }; m.active = true; return m; };
test('the eye is ahead of the head wherever the body carries it, and does not jolt', () => {
  const e = new Eyes(), j = new Float32Array(72), me = { x: 5, y: 1, z: 7, yaw: 0.8 }, put = (f, u) => { j[15] = me.x + Math.cos(me.yaw) * f; j[16] = me.y + u; j[17] = me.z - Math.sin(me.yaw) * f; };
  put(0.05, 1.55); let was = e.at(me, j, 1 / 60);
  for (let i = 0; i < 120; i++) { put(0.05 + 0.25 * Math.min(1, i / 20), 1.55 + 0.05 * Math.sin(i * 0.4)); const at = e.at(me, j, 1 / 60), f = (at[0] - me.x) * Math.cos(me.yaw) - (at[2] - me.z) * Math.sin(me.yaw); assert.ok(f > 0.05 + 0.25 * Math.min(1, i / 20) + 0.07, `${f}`); assert.ok(Math.hypot(at[0] - was[0], at[1] - was[1], at[2] - was[2]) < 0.03); was = at; }
  j.fill(0); assert.ok(Math.abs(e.at(me, j, 9)[1] - 2.63) < 0.02, 'a body that is not there yet: a plain height');
});
test('first person: you face where you look, strafe and back up without turning, and look right up and down', () => {
  const m = walker(), cam = lens(), d = new THREE.Vector3(); m.setFirst(true); m.camYaw = 0.5;
  for (const c of [{ throttle: 1 }, { brake: 1 }, { steer: 1 }, {}]) { for (let i = 0; i < 40; i++) m.update({ ...still, ...c }, 1 / 60, cam, null, () => 0); assert.ok(Math.abs(m.yaw - 0.5) < 0.02, JSON.stringify(c)); assert.equal(m.shoulder, 0); assert.ok(Math.hypot(cam.position.x - m.x, cam.position.z - m.z) < 0.35); }
  m.look(0, 9999); m.update(still, 1 / 60, cam, null, () => 0); cam.updateMatrixWorld(); cam.getWorldDirection(d); assert.ok(d.y < -0.9); m.look(0, -99999); m.update(still, 1 / 60, cam, null, () => 0); cam.updateMatrixWorld(); assert.ok(cam.getWorldDirection(d).y > 0.9);
  assert.ok(Math.abs(Math.atan2(-d.z, d.x) - 0.5) < 0.01);
  m.setFirst(false); m.update(still, 1 / 60, cam, null, () => 0); assert.ok(Math.hypot(cam.position.x - m.x, cam.position.z - m.z) > 2); assert.ok(m.camPitch >= -0.6);
});
test('the car goes into the seat and back to the view it had', () => {
  const c = new ChaseCamera(lens()), car = {}; c.cycle(); const was = c.mode; assert.ok(!c.inside(car)); c.sit(true); assert.ok(c.inside(car)); c.sit(true); c.sit(false); assert.equal(c.mode, was); c.sit(false); assert.equal(c.mode, was);
  const l = lens(); l.position.set(1, 2, 3); lookAlong(l, 1.2, 0.3); l.updateMatrixWorld(); const d = l.getWorldDirection(new THREE.Vector3()); assert.ok(Math.abs(Math.atan2(-d.z, d.x) - 1.2) < 1e-6 && Math.abs(d.y + Math.sin(0.3)) < 1e-6);
});
