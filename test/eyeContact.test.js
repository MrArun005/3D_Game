import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { faceAhead, gazeOf, FREE, tiltOf, TILT } from '../src/world/eyeContact.js';
test('whatever the clip does with spine and head, the face comes back to who it talks to', () => {
  const turn = (a, b = 0, c = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(c, a, b, 'YXZ'));
  for (const [hips, spine, neck, head, side = 0.05] of [[0, 0, 0.4, 0.8], [0.3, 0.2, -0.5, -0.7], [-0.4, 0.1, 0.9, 0.6], [0, 0, 0.05, 0.05], [0, 0, 0.02, 0.02, 0.5]]) {
    const q = new Float32Array(96); for (let j = 0; j < 24; j++) q[j * 4 + 3] = 1;
    turn(hips, 0.1).toArray(q, 0); turn(spine, -0.1, 0.1).toArray(q, 8); turn(neck, 0.1).toArray(q, 16); turn(head, -0.2, side).toArray(q, 20);
    const was = gazeOf(q), hung = tiltOf(q), half = q.slice(); faceAhead(q); const now = gazeOf(q);
    assert.ok(Math.abs(now) <= FREE + 0.03, `${was.toFixed(2)} -> ${now.toFixed(2)}`); if (Math.abs(was) < FREE && Math.abs(hung) < TILT) assert.ok(Math.abs(now - was) < 1e-6);
    assert.ok(Math.abs(tiltOf(q)) <= TILT + 0.02, `hangs ${hung.toFixed(2)} -> ${tiltOf(q).toFixed(2)}`);
    faceAhead(half, 0); assert.ok(Math.abs(gazeOf(half) - was) < 1e-6);
    for (let j = 0; j < 24; j++) assert.ok(Math.abs(Math.hypot(...q.slice(j * 4, j * 4 + 4)) - 1) < 1e-5);
  }
});
