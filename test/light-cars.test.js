import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { sedans, builtKit } from '../src/vehicle/sedans.js';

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
