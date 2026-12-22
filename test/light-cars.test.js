import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import * as T from 'three';
import { sedans, builtKit } from '../src/vehicle/sedans.js';

const DIR = 'public/models/vendor/sketchfab/';
const FILES = ['camaro-350', 'camaro-jewel', 'camaro-patrol', 'corvette-c6r', 'corvette-zr1', 'monza', 'porsche-gt3r', 'f40-comp'];
const json = (f) => { const b = readFileSync(DIR + f + '.glb'); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };

test('every downloaded car ships light, with wheels that turn and doors that open', () => {
  for (const f of FILES) {
    const g = json(f), names = g.nodes.map((n) => n.name);
    const prims = g.meshes.flatMap((m) => m.primitives), tris = prims.reduce((s, p) => s + g.accessors[p.indices].count / 3, 0);
    assert.ok(statSync(DIR + f + '.glb').size < 4e6, `${f}: file size`);
    assert.ok(tris < 110e3, `${f}: ${tris} triangles`);
    assert.ok(prims.length <= 30 && g.materials.length <= 9, `${f}: ${prims.length} parts, ${g.materials.length} materials`);
    assert.ok(!(g.extensionsUsed || []).includes('KHR_materials_transmission'), `${f}: transmission redraws the scene`);
    for (const n of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR', 'Door_FL', 'Door_FR']) assert.ok(names.includes(n), `${f}: ${n}`);
    for (const p of prims) assert.ok(p.attributes.TEXCOORD_0 !== undefined, `${f}: UVs`);
  }
});

test('the built cars have doors that swing outwards and carry a lining', async () => {
  const m = new T.MeshStandardMaterial();
  for (const id of Object.keys(sedans)) {
    const { group, doors } = await builtKit(id, { headMat: m, tailMat: m, reverseMat: m });
    for (const key of ['doorFL', 'doorFR']) {
      const d = doors[key], side = key.endsWith('L') ? -1 : 1, box = () => new T.Box3().setFromObject(d.pivot);
      group.updateMatrixWorld(true); const shut = box();
      d.pivot.rotation.y = d.open; group.updateMatrixWorld(true); const open = box();
      const reach = (b) => (side > 0 ? b.max.z : -b.min.z);
      assert.ok(reach(open) > reach(shut) + 0.7, `${id} ${key} swings out`);
      assert.ok(d.pivot.children.length >= 3, `${id} ${key}: skin, lining, glass`);
    }
  }
});
