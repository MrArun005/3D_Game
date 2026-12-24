import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { FirstLook, lookKey } from '../src/core/firstLook.js';

test('the first pictures take two new kinds or one whole block each, and in the end everything is in', () => {
  const scene = new THREE.Scene(), geo = new THREE.BoxGeometry(), all = [], blocks = [0, 1, 2].map(() => new THREE.BundleGroup());
  scene.add(...blocks);
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()); m.layers.enable(3); all.push(m); (i % 2 ? blocks[i % 3] : scene).add(m, new THREE.Mesh(geo, m.material)); }
  const hidden = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()); hidden.visible = false; scene.add(hidden);
  const look = new FirstLook(), met = new Set(), was = blocks.map((b) => b.version); let frames = 0;
  do {
    look.before(scene); let loose = 0; const up = blocks.filter((b) => b.visible).length;
    scene.traverseVisible((o) => { if (!o.material) return; assert.ok(o.layers.mask || o.parent === scene, 'a block is never recorded with something missing'); if (o.layers.mask && !met.has(o.material)) { met.add(o.material); if (o.parent === scene) loose++; } });
    if (look.waiting) assert.ok(loose <= 2 && up <= 1 && !(loose && up), `${loose} kinds and ${up} blocks at once`); else assert.equal(up, 3);
    look.after(frames % 3 ? 20 : 500); frames++;
    for (const m of all) assert.equal(m.layers.mask, 1 | 8, 'its layers are as they were');
    assert.ok(blocks.every((b) => b.visible)); assert.equal(hidden.visible, false);
  } while (look.waiting && frames < 200);
  assert.equal(met.size, 40); assert.deepEqual(blocks.map((b) => b.version), was, 'and never recorded again');
});

test('one material on two kinds of thing is two things to translate', () => {
  const g = new THREE.BoxGeometry(), m = new THREE.MeshBasicMaterial(), painted = g.clone(); painted.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72), 3));
  assert.equal(new Set([new THREE.Mesh(g, m), new THREE.InstancedMesh(g, m, 2), new THREE.Mesh(painted, m), new THREE.Mesh(g.clone(), m)].map(lookKey)).size, 3);
});
