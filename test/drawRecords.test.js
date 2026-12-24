import test from 'node:test';
import assert from 'node:assert/strict';
import RenderObjects from '../node_modules/three/src/renderers/common/RenderObjects.js';
import Bindings from '../node_modules/three/src/renderers/common/Bindings.js';
import { bootWorld, THREE } from '../tools/inspect-world.mjs';
import { InstanceBatch } from '../src/world/catalogue.js';
import { Forest } from '../src/world/forest.js';
import { CHECKED_REVISION, trackDraws, forgetDraws } from '../src/core/drawRecords.js';

const fakeRenderer = () => {
  const live = new Set();
  return { live, _objects: { createRenderObject(...a) {
    const r = { mesh: a[3], onDispose: () => live.delete(r), dispose() { this.onDispose(); } };
    live.add(r); return r;
  } } };
};
const draw = (r, mesh) => r._objects.createRenderObject(null, null, r, mesh, mesh.material);

test('three is the version whose private call drawRecords wraps', () => {
  assert.equal(THREE.REVISION, CHECKED_REVISION, 'three moved: read RenderObjects.js again, measure the leak (docs/audit/3-world/repro/cross-1-21-game.mjs), then change CHECKED_REVISION');
  assert.equal(CHECKED_REVISION, '185');
  const make = RenderObjects.prototype.createRenderObject.toString();
  assert.match(make, /^createRenderObject\(\s*nodes,\s*geometries,\s*renderer,\s*object,/, 'the mesh is the fourth argument');
  assert.match(make, /renderObject\.onDispose = /);
});

test('a mesh is forgotten once, others stay, and one three freed itself is not freed twice', () => {
  const r = fakeRenderer(), a = { material: 1 }, b = { material: 1 };
  assert.ok(trackDraws(r)); const once = r._objects.createRenderObject; assert.ok(trackDraws(r)); assert.equal(r._objects.createRenderObject, once, 'wrapped once');
  const first = draw(r, a); draw(r, a); draw(r, b);
  first.dispose();
  assert.equal(forgetDraws(a), 1); assert.equal(forgetDraws(a), 0);
  assert.deepEqual([...r.live].map((x) => x.mesh), [b]);
  draw(r, a); assert.equal(forgetDraws(a), 1, 'drawn again, noted again');
});

/* three's own RenderObjects, RenderObject and Bindings on a graphics card that only takes notes: whatever
   drawRecords reads of them (record._bindings, _bindings.get/has, a texture's bindGroups) is the real thing. */
function realRecords() {
  const nothing = () => {}, buffers = new Set(), texture = new THREE.Texture(), held = new Set(), state = new Map();
  const backend = { createUniformBuffer: (b) => buffers.add(b), destroyUniformBuffer: (b) => buffers.delete(b), createBindings: nothing, deleteBindGroupData: nothing, destroySampler: nothing, updateBinding: nothing, updateBindings: nothing, get: () => ({}) };
  const info = { createUniformBuffer: nothing, destroyUniformBuffer: nothing }, textures = { updateTexture: nothing, updateSampler: nothing, get: () => ({ bindGroups: held }) };
  const group = (name) => ({ name, bindings: [{ isUniformBuffer: true, name, update: () => false, release: nothing }, { isSampler: true, isSampledTexture: true, texture, update: () => true, needsBindingsUpdate: () => true, release: nothing }] });
  const shared = group('shared');
  const nodes = { getForRender: (o) => state.get(o) ?? state.set(o, { createBindings: () => [group('own'), shared] }).get(o), updateGroup: () => true, getCacheKey: () => 0, needsRefresh: () => true, delete: (o) => state.delete(o) }, pipelines = { delete: nothing };
  const renderer = { _textures: textures, contextNode: { id: 1, version: 1 }, _currentSourceMaterial: null };
  renderer._bindings = new Bindings(backend, nodes, textures, {}, pipelines, info);
  renderer._objects = new RenderObjects(renderer, nodes, {}, pipelines, renderer._bindings, info);
  const material = new THREE.MeshBasicMaterial(), pass = [new THREE.Scene(), new THREE.PerspectiveCamera(), {}, { id: 1 }, null];
  const mesh = () => new THREE.Mesh(new THREE.BufferGeometry(), material), make = (m) => renderer._objects.createRenderObject(nodes, {}, renderer, m, material, ...pass);
  return { renderer, buffers, held, shared, mesh, make, setUp: (r) => renderer._bindings.updateForRender(r) };
}

test('three\'s own bookkeeping: a freed record takes its own bind group off the shared texture and leaves the shared one', () => {
  const t = realRecords(); assert.ok(trackDraws(t.renderer));
  const a = t.mesh(), b = t.mesh(); for (const m of [a, b]) t.setUp(t.make(m));
  assert.equal(t.held.size, 3, 'two of their own and the shared one read the texture'); assert.equal(t.buffers.size, 3);
  assert.equal(forgetDraws(a), 1);
  assert.equal(t.held.size, 2); assert.ok(t.held.has(t.shared)); assert.equal(t.buffers.size, 2);
  assert.equal(forgetDraws(b), 1);
  assert.equal(t.held.size, 0, 'nothing reads it any more'); assert.equal(t.buffers.size, 0);
});

test('a record let go of before three set it up does not take its neighbours\' buffers', () => {
  const t = realRecords(); assert.ok(trackDraws(t.renderer));
  const stays = t.mesh(); t.setUp(t.make(stays));
  for (let i = 0; i < 4; i++) { const m = t.mesh(), r = t.make(m); if (i % 2) r.getBindings(); assert.equal(forgetDraws(m), 1); }
  assert.ok(t.held.has(t.shared) && t.renderer._bindings.has(t.shared), 'the shared group is still there'); assert.equal(t.buffers.size, 2);
  forgetDraws(stays); assert.equal(t.buffers.size, 0, 'and it goes with its last user');
});

test('the city lets go of everything it drew in a block it has left', async (t) => {
  t.mock.method(InstanceBatch.prototype, 'emit', async () => null); t.mock.method(Forest.prototype, 'add', () => {});
  const { world: w } = await bootWorld({ landmarks: false }), r = fakeRenderer();
  assert.ok(trackDraws(r));
  w.radius = 0;
  const drawn = new Set(), materials = new Set();
  const visit = (x, z) => {
    w.primed = false; w.update(x, z, 0, 0);
    for (const g of w.chunks.values()) g.traverse((o) => { if (!o.material) return; if (!drawn.has(o)) { drawn.add(o); draw(r, o); } if (o.userData.ownMaterial) materials.add(o.material); });
    for (const { mesh, proxy } of w.regentMeshes.values()) for (const m of [mesh, proxy]) if (m && !drawn.has(m)) { drawn.add(m); draw(r, m); }
  };
  const settle = () => { for (let i = 0; i < 400 && w.retirement.batches.length; i++) w.retirement.tick(1e3); };
  const here = () => { const s = new Set(); for (const g of w.chunks.values()) g.traverse((o) => o.material && s.add(o)); for (const { mesh, proxy } of w.regentMeshes.values()) { if (mesh) s.add(mesh); if (proxy) s.add(proxy); } return s; };
  let freed = 0; const seen = new Set();
  for (let lap = 0; lap < 3; lap++) for (const [x, z] of [[2354, 1408], [2700, 1700], [2354, 2150]]) {
    visit(x, z);
    for (const m of materials) if (!seen.has(m)) { seen.add(m); m.addEventListener('dispose', () => freed++); }
    settle();
    const now = here();
    assert.deepEqual([...r.live].filter((o) => !now.has(o.mesh)).map((o) => o.mesh.name || o.mesh.type), [], `lap ${lap}: records of blocks that are gone`);
    assert.equal(r.live.size, now.size, 'what stands is still held');
  }
  assert.ok(drawn.size > 100, `${drawn.size} meshes drawn`);
  assert.ok(seen.size > 1 && freed >= seen.size - w.chunks.size, `${freed} of ${seen.size} lamp glare materials freed`);
  const lens = [...w.signalsByChunk.values()].map((s) => s.mesh.material);
  assert.ok(lens.length && lens.every((m) => m === w.assets.mat.signalLamp), 'every block shares one lens material');
});
