import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { ChaseCamera, RIGS } from '../src/game/camera.js';
import { OnFoot } from '../src/game/onfoot.js';
import { Photo } from '../src/game/photo.js';
import { padControls } from '../src/game/input.js';

/* Which way the lens moves, asked of the lens itself (2026-12-22: up looked
   down on foot and in the car, and recoil pushed the aim at the floor). */
const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const lens = () => new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 4000);
const rise = (cam) => { cam.updateMatrixWorld(); return cam.getWorldDirection(new THREE.Vector3()).y; };
const parked = (o = {}) => ({ x: 1000, z: 1000, y: 0.62, yaw: 0, speed: 0, fwdSpeed: 0, impact: 0, ...o });
globalThis.addEventListener ??= () => {};
globalThis.document ??= { body: { classList: { add() {}, remove() {} }, appendChild() {} }, createElement: () => ({ style: {} }) };

function walker() {
  const f = Object.create(OnFoot.prototype);
  Object.assign(f, { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, groundY: 0, isGrounded: true, jumpCooldown: 0, motion: {}, bob: 0, camYaw: 0, lookT: 99, camPitch: 0.08,
    camPos: new THREE.Vector3(), camSnap: true, ads: 0, adsFov: 42, adsBack: 2.2, adsSpeed: 0.5, crouch: false, speed: 0, lean: 0,
    group: new THREE.Group(), character: { ready: false } });
  f.resetMotion(); f.active = true;
  return f;
}
const still = { throttle: 0, brake: 0, steer: 0, handbrake: 0, hold: false };
const stand = (f, cam, n = 90) => { for (let i = 0; i < n; i++) f.update(still, 1 / 60, cam, null, () => 0); return rise(cam); };

test('on foot: mouse up looks up, mouse down looks down, and the lens stays above the ground', () => {
  const f = walker(), cam = lens(), level = stand(f, cam);
  f.look(0, -120); const up = stand(f, cam);
  f.look(0, 240); const down = stand(f, cam);
  assert.ok(up > level + 0.1, `up ${up.toFixed(2)} from ${level.toFixed(2)}`);
  assert.ok(down < level - 0.1, `down ${down.toFixed(2)}`);
  f.look(0, -5000); stand(f, cam);
  assert.ok(cam.position.y >= 0.29, `lens at ${cam.position.y.toFixed(2)} m`);
  f.look(100, 0); assert.ok(f.camYaw < 0, 'mouse right still turns right');
});

test('recoil, a hit and a blast kick the aim up', () => {
  const f = walker(), cam = lens(), level = stand(f, cam);
  f.kick(0.075);
  assert.ok(stand(f, cam) > level + 0.03);
  for (let i = 0; i < 50; i++) f.kick(0.1);
  assert.ok(f.camPitch >= -0.6, 'and stop where looking up stops');
  assert.equal(main.match(/onFoot\.kick\(/g).length, 3);
  assert.ok(!/onFoot\.camPitch\s*=/.test(main), 'nothing in main.js moves the aim by hand');
});

for (const mode of RIGS.keys()) test(`in the car, camera ${mode}: mouse up looks up, and never from under the road`, () => {
  const at = (dy) => { const c = new ChaseCamera(lens()); c.mode = mode; c.snap(parked()); if (dy) c.look(0, dy); for (let i = 0; i < 120; i++) c.update(parked(), 1 / 60); return [rise(c.camera), c.camera.position.y]; };
  const [zero] = at(0.001), [up, y] = at(-150), [down] = at(150);
  assert.ok(up > zero + 0.05, `up ${up.toFixed(2)} from ${zero.toFixed(2)}`);
  assert.ok(down < zero - 0.05, `down ${down.toFixed(2)}`);
  assert.ok(at(-5000)[1] > 0.35 && y > 0.35, `lens at ${at(-5000)[1].toFixed(2)} m`);
});

test('photo mode, a pad stick and a finger agree with the mouse', () => {
  const cam = lens(), ph = new Photo(cam, {});
  ph.on = true; ph.look(0, -100); ph.update(0);
  assert.ok(rise(cam) > 0.1, 'photo: up is up');
  const pad = { mapping: 'standard', axes: [0, 0, 0, -1], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) };
  assert.ok(padControls(pad, true).lookY < 0 && padControls(pad, false).lookY < 0, 'stick up is mouse up');
  const touch = fs.readFileSync(new URL('../src/game/touch.js', import.meta.url), 'utf8');
  assert.match(touch, /\(e\.clientY - f\.ly\) \* g\.lookGain/, 'a finger going up is mouse up');
});

import { photoAllows } from '../src/game/photo.js';
test('photo mode: of all the keys only light, sound and the way out still reach the game', () => {
  const input = fs.readFileSync(new URL('../src/game/input.js', import.meta.url), 'utf8');
  const all = new Set([...input.matchAll(/onAction\((?:e\.shiftKey \? '(\w+)' : )?'(\w+)'\)/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean));
  assert.ok(all.size > 30, `${all.size} actions`);
  for (const a of ['sedan', 'pass', 'phone', 'use', 'garage', 'buy', 'reset', 'map', 'radio', 'fire', 'weapon1', 'intel', 'run', 'horn', 'camera', 'focus', 'video', 'film']) {
    assert.ok(all.has(a), a);
    assert.equal(photoAllows(a), false, a);
  }
  assert.deepEqual([...all].filter(photoAllows).sort(), ['chatClose', 'cinematic', 'mute', 'photo', 'time']);
  assert.match(main, /const onInputAction = \(action\) => \{\n  idleT = 0;\n  if \(photo\.on && !photoAllows\(action\)\) return;/);
});
