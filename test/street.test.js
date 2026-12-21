import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Box3, BoxGeometry, Matrix4, Vector3 } from 'three';
import { DEFAULT_STYLE, STYLES, dress, fitShades } from '../src/game/streetStyle.js';
import { StreetCast } from '../src/game/streetCast.js';

test('street rigs retain skinning, actions and tintable clothing in one draw', async () => {
  for (const name of STYLES) {
    const file = await readFile('public/models/characters/street/' + name + '.glb');
    const {scene, animations} = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '');
    for (const clip of ['Idle','Walk','Run','Jump','RunningJump','Punch']) {
      assert.ok(animations.some(a => a.name.endsWith(clip)), name + ' ' + clip);
    }
    dress(scene, DEFAULT_STYLE);
    const meshes = [];
    scene.traverse(o => { if (o.isMesh) meshes.push(o); });
    assert.equal(meshes.length, 1);
    assert.ok(meshes[0].isSkinnedMesh);
    fitShades(scene, new Box3().setFromObject(scene));
    assert.ok(scene.getObjectByName('StreetShades').geometry.attributes.position.count);
    const attrs = meshes[0].geometry.attributes;
    assert.equal(attrs.color.count, attrs.position.count);
    const before = attrs.color.array.slice();
    dress(scene, { ...DEFAULT_STYLE, jacket: '#ff0022' });
    assert.ok(before.some((v,i) => v !== attrs.color.array[i]), name);
  }
});

test('a pedestrian stays visible during load and hands back to the fleet when down or distant', () => {
  const cast = new StreetCast(null);
  cast.next = Infinity;
  const actor = {ready:false,root:{traverse(){},scale:{setScalar(){}}},show(on){this.visible=on;},update(){}};
  cast.slots.push({actor,index:-1});
  const fleet = {focus:{x:0,z:0}, root:[10,0,0,0], anim:[0,1,1,0], count:1, col:new Float32Array(12),rain:0,hide(){this.hidden=true;}};
  cast.update(fleet, 0.016);
  assert.ok(!fleet.hidden);
  actor.ready = true;
  cast.update(fleet, 0.016);
  assert.ok(actor.visible && fleet.hidden);
  fleet.hidden=false;
  fleet.anim[1]=3;
  cast.update(fleet, 0.016);
  assert.ok(!actor.visible && !fleet.hidden);
  fleet.anim[1]=1;
  fleet.root[0]=23;
  cast.update(fleet, 0.016);
  assert.ok(!actor.visible && !fleet.hidden);
});

test('worker transforms match Three geometry with nonuniform scale, cached templates and tints', async t => {
  let result;
  globalThis.self = {postMessage(msg){ result=msg; }};
  t.after(()=>{delete globalThis.self;});
  await import('../src/world/geometryWorker.js');
  const g = new BoxGeometry().toNonIndexed();
  const {position,normal,uv} = g.attributes;
  const matrix = new Matrix4().makeRotationY(1.2).scale(new Vector3(-1,2,3)).setPosition(15,2,4);
  const src = {id:1, position:position.array, normal:normal.array, uv:uv.array};
  const data = {id:3,sources:[src],placements:[[1,matrix.elements,[1,0,0]]],count:position.count,tinted:true};
  self.onmessage({data});
  self.onmessage({data:{...data,sources:[]}});
  const ref = g.clone().applyMatrix4(matrix);
  for (const key of ['position','normal','uv']) assert.deepEqual(result.arrays[key],ref.attributes[key].array);
  assert.deepEqual([...result.arrays.color.slice(-3)],[1,0,0]);
  ref.computeBoundingSphere();
  assert.ok(result.radius + 1e-5 >= ref.boundingSphere.radius);
});

test('a culled city block can still cast shadows in a separate pass', async () => {
  const {cullCityBundles} = await import('../src/core/renderer.js');
  const {PerspectiveCamera, Box3} = await import('three');
  const camera = new PerspectiveCamera(60,1,.1,100);
  const block = {isBundleGroup:true,userData:{chunkBounds:new Box3(new Vector3(-1,-1,8),new Vector3(1,1,10))}};
  let calls = 0;
  const renderer = {_projectObject(){calls++;}};
  cullCityBundles(renderer);
  renderer._projectObject(block,camera);
  assert.equal(calls,0);
  camera.rotation.y = Math.PI;
  camera.updateMatrixWorld();
  renderer._projectObject(block,camera);
  assert.equal(calls,1);
});
