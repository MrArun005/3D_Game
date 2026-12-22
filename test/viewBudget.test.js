import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { NodeIO } from '@gltf-transform/core';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const T = await import('three');
const { ViewCone } = await import('../src/core/viewCone.js');
const { thinLeaves, thinWood, Forest, TREE_STEPS } = await import('../src/world/forest.js');
const { thinRelief } = await import('../src/world/khumbu.js');
const { plainBalustrade } = await import('../src/world/beach.js');
const { FigureFleet } = await import('../src/world/figure.js');
const { SHADOW_ONLY_LAYER } = await import('../src/core/renderer.js');

test('the view cone never drops a ball the frustum can see, and does drop what is behind', () => {
  const cam = new T.PerspectiveCamera(60, 16 / 9, 0.1, 5000), f = new T.Frustum(), m = new T.Matrix4(), cone = new ViewCone(), ball = new T.Sphere(); let r = 7; const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647) * 2 - 1;
  for (let k = 0; k < 40; k++) {
    cam.position.set(rnd() * 50, rnd() * 20, rnd() * 50); cam.lookAt(rnd() * 50, rnd() * 20, rnd() * 50); cam.updateMatrixWorld(); f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); cone.from(cam);
    for (let i = 0; i < 300; i++) { ball.center.set(rnd() * 200, rnd() * 60, rnd() * 200); ball.radius = 1 + rnd() * 0.9; if (f.intersectsSphere(ball)) assert.ok(cone.sees(...ball.center, ball.radius)); }
    const e = cam.matrixWorld.elements; assert.ok(!cone.sees(cam.position.x + e[8] * 40, cam.position.y + e[9] * 40, cam.position.z + e[10] * 40, 2));
  }
});

test('trees thin out with distance, keep their size, and cast from a mesh the picture never draws', async () => {
  const io = new NodeIO(), geo = async (sp) => (await io.read(`public/models/vegetation/forest/${sp}.glb`)).getRoot().listMeshes()[0].listPrimitives().map((p) => { const g = new T.BufferGeometry(); for (const [k, n] of [['position', 'POSITION'], ['normal', 'NORMAL'], ['uv', 'TEXCOORD_0']]) g.setAttribute(k, new T.BufferAttribute(p.getAttribute(n).getArray(), p.getAttribute(n).getElementSize())); g.setIndex(new T.BufferAttribute(p.getIndices().getArray(), 1)); return g; });
  for (const sp of ['ginkgo', 'sakura', 'plane', 'pine']) {
    const [wood, leaf] = await geo(sp), size = (g) => { g = g.toNonIndexed(); g.computeBoundingBox(); return g.boundingBox.getSize(new T.Vector3()); }, full = size(leaf), tris = (g) => g.index.count / 3;
    for (const n of [2, 4]) { const g = thinLeaves(leaf, n), s = size(g); assert.equal(tris(g), Math.ceil(leaf.attributes.position.count / 4 / n) * 2, sp); for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(s[k] / full[k] - 1) < 0.3, `${sp} /${n} ${k} ${s[k] / full[k]}`); }
    assert.ok(tris(thinWood(wood, 2)) <= tris(thinWood(wood)) && tris(thinWood(wood)) <= tris(wood) && Math.abs(size(thinWood(wood, 2)).y / size(wood).y - 1) < 0.35);
  }
  const [trunk, canopy] = await geo('ginkgo'), scene = new T.Scene(), F = new Forest(scene, { ginkgo: { trunk, canopy, wood: new T.MeshStandardMaterial(), leaves: new T.MeshStandardMaterial() } }, false);
  for (const x of [5, TREE_STEPS[0] + 30, TREE_STEPS[1] + 60, -30]) F.add('0,0', 'ginkgo', new T.Matrix4().makeTranslation(x, 0, 0), 0xffffff);
  F.update({ intersectsSphere: (s) => s.center.x > -20 }, '0,0', { x: 0, y: 3, z: 0 });
  const drawn = scene.children.filter((m) => m.layers.isEnabled(0)), cast = scene.children.filter((m) => m.castShadow);
  assert.deepEqual(drawn.map((m) => m.count), [1, 1, 1, 1, 1, 1]); assert.ok(drawn.every((m) => !m.castShadow));
  assert.deepEqual(cast.map((m) => m.count), [4, 4]); assert.ok(cast.every((m) => m.layers.mask === 1 << SHADOW_ONLY_LAYER));
});

test('the thinned relief covers the same ground without a crack, and stays within its allowance', () => {
  const H = 33, W = 65, h = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) h[y * W + x] = x > 40 ? 0 : Math.sin(x / 3) * 6 + Math.cos(y / 4) * 5 + (x === 20 && y === 11 ? 9 : 0);
  const most = 1, ix = thinRelief(h, W, H, most), edges = new Map(), seen = new Uint8Array(W * H); let area = 0, worst = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const [a, b, c] = ix.slice(i, i + 3), P = [a, b, c].map((q) => [q % W, Math.floor(q / W)]), D = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]); area += Math.abs(D) / 2;
    for (const [p, q] of [[a, b], [b, c], [c, a]]) { const k = Math.min(p, q) * 1e5 + Math.max(p, q); edges.set(k, (edges.get(k) ?? 0) + 1); }
    for (let y = Math.min(...P.map((p) => p[1])); y <= Math.max(...P.map((p) => p[1])); y++) for (let x = Math.min(...P.map((p) => p[0])); x <= Math.max(...P.map((p) => p[0])); x++) {
      const u = ((x - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (y - P[0][1])) / D, v = ((P[1][0] - P[0][0]) * (y - P[0][1]) - (x - P[0][0]) * (P[1][1] - P[0][1])) / D; if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
      seen[y * W + x] = 1; worst = Math.max(worst, Math.abs(h[a] + (h[b] - h[a]) * u + (h[c] - h[a]) * v - h[y * W + x]));
    }
  }
  assert.equal(area, (W - 1) * (H - 1)); assert.ok(seen.every(Boolean)); assert.ok(ix.length / 3 < (W - 1) * (H - 1) * 1.6, `${ix.length / 3}`); assert.ok(worst < most * 3, `${worst}`);
  // an edge used once is on the border: a T-junction would leave one inside
  for (const [k, n] of edges) if (n === 1) { const [p, q] = [Math.floor(k / 1e5), k % 1e5], on = (f) => f(p) && f(q); assert.ok(on((i) => i % W === 0) || on((i) => i % W === W - 1) || on((i) => i < W) || on((i) => i >= W * (H - 1)), `crack at ${p}-${q}`); } else assert.equal(n, 2);
});

test('the plain balustrade fills the same 3 m, and faces outward', () => {
  const g = plainBalustrade(), p = g.attributes.position, n = g.attributes.normal, v = [0, 1, 2].map(() => new T.Vector3()), o = new T.Vector3(); g.computeBoundingBox();
  assert.deepEqual([g.boundingBox.min.x, g.boundingBox.max.x, g.boundingBox.min.y].map((x) => +x.toFixed(3) + 0), [-1.5, 1.5, 0]); assert.ok(Math.abs(g.boundingBox.max.y - 1.1) < 1e-6 && p.count / 3 < 100);
  for (let i = 0; i < p.count; i += 3) { v.forEach((q, k) => q.fromBufferAttribute(p, i + k)); o.fromBufferAttribute(n, i); assert.ok(v[1].sub(v[0]).cross(v[2].sub(v[0])).dot(o) > 0); }
});

test('people out of sight or out of reach are not drawn', () => {
  const scene = new T.Scene(), F = new FigureFleet(scene, 4), cam = new T.PerspectiveCamera(60, 1.7, 0.1, 5000), cone = new ViewCone(); cam.updateMatrixWorld(); cone.from(cam);
  F.root.set([0, 0, -20, 0, 0, 0, 60, 0, 0, 0, -900, 0, 3, 0, -40, 0]); for (let i = 0; i < 4; i++) F.anim[i * 4 + 2] = 1;
  const shown = () => { F.flush(); return F.near.mesh.count + F.far.mesh.count; };
  assert.equal(shown(), 4); F.view = { cone, reach: 450 }; assert.equal(shown(), 2);
  F.view.reach = 5; assert.equal(shown(), 0); assert.ok(!F.near.mesh.visible && !F.far.mesh.visible);
});
