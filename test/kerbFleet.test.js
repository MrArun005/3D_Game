import test from 'node:test'; import assert from 'node:assert/strict';
import { kerbFleet, KERB_ROWS } from '../src/world/kerbFleet.js';
test('six different models are parked in a cell, not the same six everywhere, and none without a parked version', () => {
  const all = Object.fromEntries(KERB_ROWS.flat().map((b) => [b, { kerb: {} }])), seen = new Set(), sets = new Set();
  for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) { const f = kerbFleet(x, z, all); assert.equal(f.length, 6); assert.equal(new Set(f).size, 6, f.join()); assert.deepEqual(f, kerbFleet(x, z, all)); f.forEach((b) => seen.add(b)); sets.add(f.join()); }
  assert.equal(seen.size, Object.keys(all).length); assert.ok(sets.size > 20);
  delete all.coupe.kerb; for (let x = 0; x < 20; x++) assert.ok(!kerbFleet(x, 3, all).includes('coupe'));
  assert.deepEqual(kerbFleet(3, 3, {}), ['sedan', 'hatch', 'suv', 'van', 'wagon', 'pickup']);
});
test('the parked car beside you is the full model, its place in the row is empty meanwhile, and one you take stays gone', async () => {
  const { NearKerb } = await import('../src/world/kerbFleet.js'), T = await import('three');
  const g = () => new T.BoxGeometry(), mat = new T.MeshStandardMaterial(), kit = { street: { near: { paint: g(), detail: g() } }, kerb: {}, paintMat: mat, detailMat: mat };
  const near = new T.InstancedMesh(g(), mat, 5), detail = new T.InstancedMesh(g(), mat, 5), solids = [], M = new T.Matrix4();
  for (let i = 0; i < 5; i++) { for (const m of [near, detail]) m.setMatrixAt(i, M.makeTranslation(i * 7, 0, 0)); solids.push({ x: i * 7, z: 0, body: 'coupe', index: i, chunk: '0,0', colour: 0x112233 }); }
  const world = { assets: { geo: { stunt: { coupe: kit } } }, parkedLod: new Map([['0,0', { byBody: { coupe: { near, detail } } }]]), nearbyParked: () => solids }, scene = new T.Scene(), K = new NearKerb(world, scene);
  const go = (x) => { K.wait = 0; K.update(x, 2); }, row = () => Array.from({ length: 5 }, (_, i) => { near.getMatrixAt(i, M); return M.elements[5] ? 1 : 0; }).join(''), shown = () => scene.children.filter((m) => m.visible).length;
  go(0); assert.equal(row(), '00011'); assert.equal(shown(), 3); assert.equal(scene.children[0].material.color.getHex(), 0x112233);
  go(28); assert.equal(row(), '11000'); assert.equal(shown(), 3); go(200); assert.equal(row(), '11111'); assert.equal(shown(), 0);
  go(0); K.drop(solids[0]); near.setMatrixAt(0, new T.Matrix4().makeScale(0, 0, 0)); solids.shift(); go(0); go(200); assert.equal(row(), '01111');
  go(7); world.parkedLod.clear(); go(7); assert.equal(shown(), 0, 'its street was put away');
});
