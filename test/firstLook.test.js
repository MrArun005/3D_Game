import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { FirstLook, lookKey } from '../src/core/firstLook.js';

test('the first pictures take a few new materials each, and in the end every one is in', () => {
  const scene = new THREE.Scene(), chunk = new THREE.BundleGroup(), geo = new THREE.BoxGeometry(), all = [];
  scene.add(chunk);
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()); m.layers.enable(3); all.push(m); (i % 2 ? chunk : scene).add(m, new THREE.Mesh(geo, m.material)); }
  const hidden = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()); hidden.visible = false; scene.add(hidden);
  const look = new FirstLook(), met = new Set(); let frames = 0, most = 0;
  do {
    const v = chunk.version; look.before(scene); let fresh = 0;
    scene.traverse((o) => { if (o.material && o.visible && o.layers.mask && !met.has(o.material)) { met.add(o.material); fresh++; } });
    const missing = chunk.children.some((o) => !o.layers.mask); most = Math.max(most, fresh);
    look.after(frames % 3 ? 20 : 500); frames++;
    assert.equal(chunk.version > v, missing, 'a chunk recorded with something missing is recorded again');
    for (const m of all) assert.equal(m.layers.mask, 1 | 8, 'its layers are as they were');
  } while (look.waiting && frames < 200);
  assert.equal(met.size, 40); assert.ok(most <= 2 && frames > 19, `${most} at once, ${frames} pictures`);
});

test('one material on two kinds of thing is two things to translate', () => {
  const g = new THREE.BoxGeometry(), m = new THREE.MeshBasicMaterial(), painted = g.clone(); painted.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72), 3));
  assert.equal(new Set([new THREE.Mesh(g, m), new THREE.InstancedMesh(g, m, 2), new THREE.Mesh(painted, m), new THREE.Mesh(g.clone(), m)].map(lookKey)).size, 3);
});
