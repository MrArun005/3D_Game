import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const T = await import('three');
const RR = await import('../src/world/railRoute.js');
const L = await import('../src/world/railLand.js');
const { hotelBack } = await import('../src/world/beach.js');
const { Forest } = await import('../src/world/forest.js');
const { District } = await import('../src/world/district.js');
const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url), 'utf8')));
const route = RR.railRoute(d), plan = L.landPlan(route, d), { g } = plan;
const plots = [...L.SIGHTS.map((q) => q.slice(0, 5)), ...L.FIELDS.map((q) => ['field', ...q.slice(0, 4)]), ...L.MILLS.map((q) => ['mill', ...q, 4, 4])];

test('every farm, field and mill stands on free land, clear of the track and of each other', () => {
  for (const [what, s, o, hl, hw] of plots) { const m = route.line.at(s, o), c = Math.cos(m.a), n = Math.sin(m.a);
    for (let a = -hl; a <= hl; a += 5) for (let b = -hw; b <= hw; b += 5) { const x = m.x + c * a - n * b, z = m.z + n * a + c * b; assert.ok(g.free(x, z) && Math.abs(g.near(x, z).o) > 30, `${what} at s ${s}: ${x.toFixed(0)}, ${z.toFixed(0)}`); } }
  for (let i = 0; i < plots.length; i++) for (let j = 0; j < i; j++) { const [A, B] = [plots[i], plots[j]]; assert.ok(Math.abs(A[1] - B[1]) >= A[3] + B[3] || Math.abs(A[2] - B[2]) >= A[4] + B[4], `${A} on ${B}`); }
});
test('trees keep off the track, the roads, the water and the plots, on both sides all the way', () => {
  assert.ok(plan.trees.length > 300 && plan.trees.length < 700, `${plan.trees.length}`);
  for (const t of plan.trees) { assert.ok(g.free(t.x, t.z, 1.5)); assert.ok(Math.abs(g.near(t.x, t.z).o) > (t.low ? 15 : 14), `${t.sp} at ${t.s}`); }
  for (let s = 1100; s < plan.end - 100; s += 100) for (const q of [-1, 1]) if (g.free(...['x', 'z'].map((k) => route.line.at(s + 50, q * 40)[k]), 10)) assert.ok(plan.trees.some((t) => t.s >= s - 30 && t.s < s + 130 && t.o * q > 0), `nothing beside s ${s}, ${q}`);
});
test('the land is cheap, faces up, and lies under the verge and the ballast', () => {
  let all = 0; for (let s = 1000; s < route.line.length; s += L.LAND) {
    const sh = L.landPiece(route, plan, s, s + L.LAND, [0, 0]); all += sh.tris;
    for (let i = 0; i < sh.I.length; i += 3) { const y = sh.I.slice(i, i + 3).map((k) => sh.P[k * 3 + 1]); if (y.every((q) => q === -0.03)) assert.ok(sh.N[sh.I[i] * 3 + 1] > 0.99); }
  }
  assert.ok(all > 5000 && all < 60000, `${all}`);
});
test('a tree with a reach is not drawn past it', () => {
  const scene = new T.Scene(), box = () => new T.BoxGeometry(), F = new Forest(scene, { pine: { trunk: box(), canopy: box(), wood: new T.MeshStandardMaterial(), leaves: new T.MeshStandardMaterial() } }, false);
  F.add('railside', 'pine', new T.Matrix4().makeTranslation(300, 0, 0), 0xffffff, L.REACH); F.add('railside', 'pine', new T.Matrix4().makeTranslation(900, 0, 0), 0xffffff, L.REACH); F.add('0,0', 'pine', new T.Matrix4().makeTranslation(900, 0, 0), 0xffffff);
  F.update({ intersectsSphere: () => true }, '9,9', { x: 0, y: 2, z: 0 }); assert.equal(scene.children.filter((m) => m.visible && m.layers.isEnabled(0)).reduce((n, m) => n + m.count, 0), 4);      // two trees of two meshes
});
test('a hotel\'s back has windows on three sides and nothing on its face', () => {
  const { windows, extras } = hotelBack(8.7, 17, 12, 3); assert.ok(windows.length >= 40);
  for (const t of [Math.PI, Math.PI / 2, -Math.PI / 2]) assert.ok(windows.some((w) => w[3] === t)); for (const [x, y, z, w, h, b] of extras) assert.ok(z + b / 2 <= 6.3 && y - h / 2 > -0.05 && Math.abs(x) + w / 2 < 5.6);
});
