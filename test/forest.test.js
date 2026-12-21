import test from 'node:test';
import assert from 'node:assert/strict';
import {NodeIO} from '@gltf-transform/core';
import {register} from 'node:module';
register('data:text/javascript,' + encodeURIComponent(
  "export async function resolve(s,c,next) { return next(s === 'three' ? 'three/webgpu' : s,c); }"), import.meta.url);
const T = await import('three');
const {installCityInstances} = await import('../src/core/cityInstances.js');
const {Forest} = await import('../src/world/forest.js');

test('forest assets have separate textured limbs and leaf sprays', async () => {
  const io = new NodeIO();
  for (const species of ['plane','autumn_oak','ginkgo','red_maple','magnolia','sakura','willow','poplar','cypress','pine']) {
    const doc = await io.read('public/models/vegetation/forest/'+species+'.glb');
    const parts = doc.getRoot().listMeshes()[0].listPrimitives();
    assert.equal(parts.length, 2, species);
    for (const part of parts) {
      assert.equal(part.getAttribute('TEXCOORD_0').getCount(), part.getAttribute('POSITION').getCount(), species);
    }
    assert.ok(parts[1].getIndices().getCount() >= 700*6, species);
  }
});

for (const shared of [false,true]) test('tree culling retains local shadows and releases streamed trees, shared='+shared, () => {
  if (shared) assert.ok(installCityInstances());
  const model = {trunk:new T.BoxGeometry(), canopy:new T.BoxGeometry(),
    wood:new T.MeshStandardMaterial(), leaves:new T.MeshStandardMaterial()};
  const scene = new T.Scene();
  const forest = new Forest(scene, {plane:model}, shared);
  for (const x of [-1,-2,3]) forest.add(x===-1?'home':'away','plane',new T.Matrix4().makeTranslation(x,0,0),0xff0000);
  const update = () => forest.update({intersectsSphere:s=>s.center.x>0}, 'home');
  update();
  assert.equal(scene.children.length,4);
  for (const mesh of scene.children) {
    assert.equal(shared?mesh.geometry.instanceCount:mesh.count,1);
    assert.equal(mesh.instanceMatrix.array[12], mesh.castShadow?-1:3);
  }
  forest.cells.delete('away');
  update();
  for (const mesh of scene.children) assert.equal(mesh.visible,mesh.castShadow);
});
