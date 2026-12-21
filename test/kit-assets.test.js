import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { Catalogue, InstanceBatch } from '../src/world/catalogue.js';
import { LENS_Y, HEAD_DEPTH } from '../tools/assets/props/traffic_signal.mjs';

/* The street kit as it SHIPS (public/models), not as the generators say. Until
   2026-12-22 every cylinder in it was wound inside out: lamp posts, bollards
   and bins drew the inside of their far wall. */

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('public/models/manifest.json', root))).assets;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const prims = async (url) => (await io.read(new URL(`public${url}`, root).pathname)).getRoot().listMeshes().flatMap((m) => m.listPrimitives());
const kit = Object.entries(manifest).filter(([k]) => /^(props|facade)\//.test(k) && existsSync(new URL(`tools/assets/${k}.mjs`, root)));
const painted = kit.filter(([, a]) => a.tags.includes('painted'));

test('every kit asset is wound outward at every level', async () => {
  assert.ok(kit.length > 90);
  for (const [name, a] of kit) {
    for (const url of [a.url, ...a.lods]) {
      let bad = 0;
      for (const p of await prims(url)) {
        const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), I = p.getIndices();
        const v = (acc, i) => new THREE.Vector3(...acc.getElement(I ? I.getScalar(i) : i, []));
        const n = I ? I.getCount() : P.getCount();
        for (let i = 0; i < n; i += 3) {
          const o = v(P, i), face = v(P, i + 1).sub(o).cross(v(P, i + 2).sub(o));
          if (face.length() > 1e-9 && face.dot(v(N, i).add(v(N, i + 1)).add(v(N, i + 2))) < 0) bad++;
        }
      }
      assert.equal(bad, 0, `${name} ${url}: ${bad} triangles face inward`);
    }
  }
});

test('painted assets ship colour on every part, and the LOD1 the city draws stays cheap', async () => {
  assert.ok(painted.length >= 18);
  for (const [name, a] of painted) {
    assert.ok(a.tris.lod1 <= 400, `${name}: ${a.tris.lod1} triangles at LOD1`);
    assert.ok(a.tris.lod0 >= a.tris.lod1 && a.tris.lod1 >= a.tris.lod2, `${name}: LODs get simpler`);
    for (const p of await prims(a.lods[0])) assert.ok(p.getAttribute('COLOR_0'), `${name}: a part has no COLOR_0`);
  }
});

test('the live signal lens domes out of both faces of the head, on the modelled hoods', () => {
  const src = readFileSync(new URL('src/world/districtWorld.js', root), 'utf8');
  const m = src.match(/lens\.push\(mat4\(px, KERB_H \+ ([\d.]+) - k \* ([\d.]+), pz,\s*-yaw, ([\d.]+), 1, 1\)\)/);
  assert.ok(m, 'the kit signal places its lenses on the mast axis');
  LENS_Y.forEach((y, k) => assert.ok(Math.abs(y - (m[1] - k * m[2])) < 1e-6));
  assert.ok(0.09 * m[3] > HEAD_DEPTH + 0.03, 'lens (r 0.09, assets.js) reaches past the housing');
});

const geo = (rgb) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
  if (rgb) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array([...rgb, 1, ...rgb, 1, ...rgb, 1]), 4));
  return g;
};
const merge = async (parts, adds) => {
  const cat = new Catalogue();
  const material = new THREE.MeshStandardMaterial({ name: 'metal_painted' });
  cat.fetchLevel = async (n) => [{ geometry: geo(parts[n]), material }];
  const b = new InstanceBatch(cat), group = new THREE.Group();
  for (const [n, c] of adds) b.add(n, new THREE.Matrix4(), c);
  await b.emit(group, { lod: 1 });
  return { group, material };
};

test('paint, tint and plain placements of one material share one draw, with the right colours', async () => {
  const { group, material } = await merge({ red: [1, 0.5, 0], plain: null }, [['red'], ['red', new THREE.Color(0.5, 0.5, 0.5)], ['plain']]);
  assert.equal(group.children.length, 1);
  const mesh = group.children[0];
  assert.ok(mesh.material.vertexColors && mesh.material !== material);
  const c = [...mesh.geometry.attributes.color.array];
  assert.deepEqual(c.slice(0, 3), [1, 0.5, 0]);
  assert.deepEqual(c.slice(9, 12), [0.5, 0.25, 0]);
  assert.deepEqual(c.slice(18, 21), [1, 1, 1]);
});

test('an uncoloured merge is left alone: library material, no colour attribute', async () => {
  const { group, material } = await merge({ plain: null }, [['plain']]);
  assert.equal(group.children[0].material, material);
  assert.equal(group.children[0].geometry.attributes.color, undefined);
});

test('the merge worker paints exactly as the local merge does', async (t) => {
  let out;
  globalThis.self = { postMessage(m) { out = m; } };
  t.after(() => { delete globalThis.self; });
  await import('../src/world/geometryWorker.js');
  const a = (n, v) => new Float32Array(n).fill(v), id = new THREE.Matrix4().elements;
  self.onmessage({ data: { id: 1, count: 9, tinted: true,
    sources: [{ id: 1, position: a(9, 1), normal: a(9, 1), uv: a(6, 0), paint: new Float32Array([1, 0.5, 0, 1, 0.5, 0, 1, 0.5, 0]) }, { id: 2, position: a(9, 1), normal: a(9, 1), uv: a(6, 0), paint: null }],
    placements: [[1, id, null], [1, id, [0.5, 0.5, 0.5]], [2, id, null]] } });
  assert.ok(!out.error, out.error);
  const c = [...out.arrays.color];
  assert.deepEqual([c.slice(0, 3), c.slice(9, 12), c.slice(18, 21)], [[1, 0.5, 0], [0.5, 0.25, 0], [1, 1, 1]]);
});
