import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import * as THREE from 'three/webgpu';

import { District } from '../src/world/district.js';
import { COMPACT_POLY } from '../src/world/playArea.js';

// vite aliases three to three/webgpu; so must this
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const { Crowd, inWall } = await import('../src/game/crowd.js');
const d = new District(JSON.parse(readFileSync('public/halstead-bay.district.json', 'utf8')), { play: COMPACT_POLY });

test('inWall follows the box round its angle', () => {
  const b = [{ x: 10, z: 5, hw: 8, hd: 1, angle: 0.5 }], c = Math.cos(0.5), s = Math.sin(0.5);
  assert.ok(inWall(b, 10 + 7 * c, 5 + 7 * s)); assert.ok(!inWall(b, 10 + 7 * c, 5 - 7 * s)); assert.ok(!inWall(undefined, 0, 0));
});

test('nobody spawns in, or walks into, a building', () => {
  const crowd = new Crowd(new THREE.Scene(), d, 60), car = { x: 2354, z: 1408, speed: 0 };
  // a wall along every other stretch of pavement: a grid of 12 m boxes, turned
  const boxes = [];
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) boxes.push({ x: car.x + i * 24, z: car.z + j * 24, hw: 6, hd: 6, angle: 0.3 });
  crowd.solids = (x, z) => boxes.filter((b) => Math.abs(b.x - x) < 60 && Math.abs(b.z - z) < 60);
  let live = 0;
  for (let f = 0; f < 1200; f++) {
    crowd.update(car, 1 / 60);
    if (f % 20 === 0) for (const p of crowd.people) if (p.live && !p.cross) { live++; assert.ok(!inWall(boxes, p.x, p.z, -0.75), `in a wall at frame ${f}`); }
  }
  assert.ok(live > 1000, 'and there still is a crowd');
});
