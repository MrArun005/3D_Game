import test from 'node:test';
import assert from 'node:assert/strict';
import RenderObjects from '../node_modules/three/src/renderers/common/RenderObjects.js';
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

test('a shared texture forgets the bind groups that are gone, and keeps those in use', () => {
  const r = fakeRenderer(), texture = {}, a = { material: 1 }, b = { material: 1 };
  const own = { bindings: [{ isSampler: true, texture }] }, common = { bindings: [{ isSampler: true, texture }] }, held = new Set([own, common]), users = new Map([[own, 1], [common, 2]]);
  r._textures = { get: () => ({ bindGroups: held }) }; r._bindings = users;
  trackDraws(r); const first = draw(r, a), second = draw(r, b);
  first._bindings = [own, common]; second._bindings = [common];
  users.delete(own);                      // three has let go of the one, the other is still drawn with
  forgetDraws(a);
  assert.deepEqual([...held], [common]);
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
