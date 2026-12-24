import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { letGo, onceOnly } from '../src/core/letGo.js';

test('a shape marked for one use leaves the page once the device has it; every other one stays', () => {
  const early = onceOnly(new THREE.BoxGeometry()); assert.equal(early.attributes.position.onceOnly, undefined, 'a computer keeps everything');
  const sent = [], backend = { createAttribute(a) { sent.push(a.array.length); }, createIndexAttribute(a) { sent.push(a.array.length); } };
  assert.ok(letGo({ backend })); assert.ok(letGo({ backend }), 'twice is once');
  const once = onceOnly(new THREE.BoxGeometry(2, 2, 2)), kept = new THREE.BoxGeometry();
  for (const g of [once, kept]) { for (const a of Object.values(g.attributes)) backend.createAttribute(a); backend.createIndexAttribute(g.index); }
  assert.deepEqual(sent.slice(0, 4), sent.slice(4), 'the device got all of both');
  assert.equal(once.attributes.position.array.length, 0); assert.equal(once.index.array.length, 0);
  assert.equal(once.attributes.position.count, 24); assert.equal(once.index.count, 36); assert.ok(once.index.array instanceof Uint16Array);
  assert.ok(Math.abs(once.boundingSphere.radius - Math.sqrt(3)) < 1e-6, 'measured while it could be');
  assert.equal(kept.attributes.position.array.length, 72);
});
