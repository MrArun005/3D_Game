/* Fort Halstead (world/militaryBase.js): what is drawn, what stops you, and the
   ground it took, against the city as built. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { bootWorld, THREE } from '../tools/inspect-world.mjs';
// after inspect-world.mjs, whose hook makes 'three' the build the game runs on
const B = await import('../src/world/militaryBase.js');
const { inBuilding } = await import('../src/world/frontage.js');
const { placeAt } = await import('../src/world/placeNames.js');
const { LANDMARKS } = await import('../src/game/commands.js');
const { COMPACT_POLY, makePlayArea } = await import('../src/world/playArea.js');
const { resolveBoxes, resolveObstacles } = await import('../src/vehicle/collision.js');
const { makeSolver } = await import('../src/game/onfoot.js');

const parts = B.baseParts(), solids = B.baseSolids();
const w = await bootWorld({}), d = w.district, plan = B.basePlan(d), base = w.base;
assert.equal(base.state, 'idle', 'nothing is modelled at boot');
base.finish();
const at = (lx, lz) => B.toWorld(plan, lx, lz);
const each = (g, fn) => { const p = g.attributes.position, ix = g.index, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < ix.count; i += 3) fn(a.fromBufferAttribute(p, ix.getX(i)), b.fromBufferAttribute(p, ix.getX(i + 1)), c.fromBufferAttribute(p, ix.getX(i + 2)), i); };

for (const lite of [false, true]) test(`every part is finite, faces outward and carries UVs${lite ? ' (lite)' : ''}`, () => {
  const n = new THREE.Vector3(), q = new THREE.Vector3(), v = new THREE.Vector3();
  for (const [k, list] of [...Object.entries(lite ? B.baseParts(true) : parts), ['arm', B.armParts()]]) {
    assert.ok(list.length, k);
    list.forEach((g, i) => {
      const id = `${k}#${i}`, uv = g.attributes.uv, nor = g.attributes.normal;
      for (const a of ['position', 'normal', 'uv', 'color']) assert.ok(g.attributes[a].array.every(Number.isFinite), `${id} ${a}`);
      let lo = [1e9, 1e9], hi = [-1e9, -1e9];
      for (let j = 0; j < uv.count; j++) { lo = [Math.min(lo[0], uv.getX(j)), Math.min(lo[1], uv.getY(j))]; hi = [Math.max(hi[0], uv.getX(j)), Math.max(hi[1], uv.getY(j))]; }
      assert.ok(hi[0] - lo[0] > 1e-3 && hi[1] - lo[1] > 1e-3, `${id}: flat UVs`);
      if (g.userData.sheet) return;                              // the razor wire is drawn from both sides
      let vol = 0, wrong = 0;
      each(g, (a, b, c, t) => {
        vol += a.dot(v.copy(b).cross(c)) / 6;
        n.copy(b).sub(a).cross(v.copy(c).sub(a)); if (n.length() < 1e-6) return;
        q.set(0, 0, 0); for (let j = 0; j < 3; j++) q.add(v.fromBufferAttribute(nor, g.index.getX(t + j)));
        if (n.dot(q) < 0) wrong++;
      });
      assert.equal(wrong, 0, `${id}: ${wrong} triangles against their normals`);
      if (!g.userData.open) assert.ok(vol > 0, `${id}: inside out (${vol})`);
    });
  }
});

test('at most 14 draws and 120k triangles, and nothing from far away', () => {
  let tris = 0, draws = 0;
  base.update(plan.x, plan.z, 0);
  base.group.traverse((o) => { if (o.isMesh && o.visible) { draws++; tris += o.geometry.index.count / 3; } });
  assert.ok(draws > 8 && draws <= 14, `${draws} draws`); assert.ok(tris > 40e3 && tris <= 120e3, `${tris} triangles`);
  base.group.traverse((o) => assert.ok(!o.isLight));
  base.update(plan.x + 700, plan.z, 1); assert.equal(base.group.visible, false);
});

test('it stands on free ground inside the compact city, the gate on a street', () => {
  const area = makePlayArea(COMPACT_POLY);
  assert.equal(d.buildingsOf(B.BLOCK).length, 0);
  for (let x = -B.HW - 0.5; x <= B.HW + 0.5; x += 1) for (let z = -B.HD - 0.5; z <= B.HD + 0.5; z += 1) {
    const [wx, wz] = at(x, z), say = `${x},${z}`;
    assert.ok(d.tarmacDepth(wx, wz) > 1.5, 'road at ' + say); assert.ok(!d.inWater(wx, wz), 'water at ' + say); assert.ok(!inBuilding(d, wx, wz), 'building at ' + say);
    assert.ok(area.probe(wx, wz).d < -20, 'outside at ' + say); assert.ok(Math.abs(d.elevationAt(wx, wz)) < 1e-6, 'not level at ' + say); assert.ok(!w.rail.nearLine(wx, wz, 20));
  }
  assert.ok(d.tarmacDepth(...at(-2, -70)) < -5, 'the street outside the gate');
  const mine = new Set(base.solids), ours = base.solids.filter((b) => b.base !== 'barrier');
  for (const o of w.solids) if (!mine.has(o)) { const [lx, lz] = B.toLocal(plan, o.x, o.z), r = Math.hypot(o.hw, o.hd); assert.ok(Math.abs(lx) > B.HW + r || Math.abs(lz) > B.HD + r, `another solid at ${lx.toFixed()},${lz.toFixed()}`); }
  for (const b of ours) assert.ok(w.solids.includes(b), `${b.base} is in a chunk`);
});

test('no street prop, tree or parked car inside it or in its way in', () => {
  for (const p of [...w.props, ...w.trees]) { const [x, z] = B.toLocal(plan, p.m.elements[12], p.m.elements[14]);
    assert.ok(!(Math.abs(x) < B.HW + 1 && Math.abs(z) < B.HD + 1), `${p.name} at ${x.toFixed(1)},${z.toFixed(1)}`);
    if (!/manhole|drain/.test(p.name)) assert.ok(!(Math.abs(x + 2) < 4 && z < 0 && z > -70), `${p.name} in the way in, ${x.toFixed(1)},${z.toFixed(1)}`); }
  for (const p of w.parked) { const [x, z] = B.toLocal(plan, p.x, p.z); assert.ok(!(Math.abs(x + 2) < 5.5 && z < 0 && z > -70), `parked across the gate ${x.toFixed(1)}`); }
});

test('what stops you is what you see', () => {
  const pts = [];
  for (const k of ['concrete', 'brick', 'metal', 'camo', 'plain', 'cloth', 'grass', 'timber', 'glass']) for (const g of parts[k]) each(g, (a, b, c) => { for (let u = 0; u <= 4; u++) for (let v = 0; v <= 4 - u; v++) pts.push([k, a.x + ((b.x - a.x) * u + (c.x - a.x) * v) / 4, a.y + ((b.y - a.y) * u + (c.y - a.y) * v) / 4, a.z + ((b.z - a.z) * u + (c.z - a.z) * v) / 4]); });
  const seen = new Set();
  for (const [k, x, y, z] of pts) {
    if (y < 0.4 || y > 1.7) continue;
    const s = solids.filter((b) => Math.abs(x - b.x) < b.hw + 0.35 && Math.abs(z - b.z) < b.hd + 0.35);
    s.forEach((b) => seen.add(b));
    if (!s.length) assert.ok(solids.some((b) => (b.what === 'bunker' && Math.abs(x - b.x) < b.hw + 1.4 && Math.abs(z - b.z) < b.hd + 1.4)), `${k} you can walk through at ${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`);
  }
  for (const b of solids) assert.ok(seen.has(b), `an invisible ${b.what} at ${b.x},${b.z}`);
});

test('the spots are standable and all reached on foot from the gate', () => {
  const R = 0.5, put = (o) => { const [x, z] = at(o.x, o.z); return { ...o, x, z, angle: plan.angle }; }, boxes = [...solids, B.ARM_SHUT].map(put), solve = makeSolver(() => boxes, () => []);      // the barrier down: the side gate alone must do
  const free = (x, z) => { const [a, b] = at(x, z), [c, e] = solve(a, b, R); return Math.hypot(a - c, b - e) < 1e-6; };
  const step = 0.25, key = (i, j) => i + ',' + j, tried = new Set(), stood = new Set(), q = [[-8, -232]];      // on the pavement, z -58
  for (let h = 0; h < q.length; h++) { const [i, j] = q[h]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = i + a, n = j + b, k = key(m, n); if (tried.has(k) || Math.abs(m * step) > 70 || n * step > 54 || n * step < -60) continue; tried.add(k); if (free(m * step, n * step)) { stood.add(k); q.push([m, n]); } } }
  assert.deepEqual(Object.keys(plan.spots), ['gate', 'yard', 'hangar', 'armoury', 'motorpool', 'helipad', 'tower']);
  for (const [k, s] of Object.entries(plan.spots)) {
    const [x, z] = B.toLocal(plan, s.x, s.z);
    assert.ok(free(x, z), `${k}: something stands there`); assert.ok(stood.has(key(Math.round(x / step), Math.round(z / step))), `${k}: no way there`);
    assert.ok(base.inside(s.x, s.z)); assert.equal(placeAt(d, null, s.x, s.z), B.NAME);
  }
  assert.equal(base.inside(...at(0, -B.HD - 1)), false); assert.notEqual(placeAt(d, null, ...at(0, -B.HD - 5)), B.NAME);
});

test('a car drives in through the gate, to the hangar and out again; the wall and a shut barrier hold it', () => {
  const near = (x, z) => w.solids.filter((b) => Math.hypot(b.x - x, b.z - z) < 60 + b.hw + b.hd);
  const drive = (x0, z0, x1, z1, v, watch) => {
    const [ax, az] = at(x0, z0), [bx, bz] = at(x1, z1), yaw = Math.atan2(-(bz - az), bx - ax);
    const car = { x: ax, z: az, yaw, vx: 0, vz: 0, yawRate: 0, speed: v, y: 0.6, impact: 0 };
    for (let i = 0; i < 120 * 20; i++) {
      if (watch) base.update(car.x, car.z, 1 / 120);
      car.vx = Math.cos(yaw) * v; car.vz = -Math.sin(yaw) * v; car.x += car.vx / 120; car.z += car.vz / 120;
      resolveBoxes(car, near(car.x, car.z)); resolveObstacles(car, w.parked);
      if (Math.hypot(car.x - bx, car.z - bz) < 1) return { ok: true, hit: car.impact };
    }
    return { ok: false, hit: car.impact, at: B.toLocal(plan, car.x, car.z) };
  };
  const reset = () => { for (let i = 0; i < 10; i++) base.update(plan.x + 5000, plan.z, 1); };
  reset(); assert.equal(base.open, 0);
  assert.equal(drive(-2, -68, -2, 0, 10, false).ok, false, 'the shut barrier');
  for (const v of [4, 10, 16]) { reset(); const r = drive(-2, -68, -2, 0, v, true); assert.ok(r.ok && r.hit === 0, `${v} m/s in: ${JSON.stringify(r)}`); }
  reset(); const out = drive(-2, 0, -2, -68, 12, true); assert.ok(out.ok && out.hit === 0, JSON.stringify(out));
  assert.ok(drive(-2, 0, 2, 33, 8, true).ok, 'into the hangar');
  assert.equal(drive(30, -60, 30, -40, 10, true).ok, false, 'the front fence');
  assert.equal(drive(-70, 40, -40, 40, 10, true).ok, false, 'the side wall');
  // driving past in the street leaves it shut
  reset(); base.update(...at(-2, -72), 1); assert.equal(base.open, 0);
});

test('/tp base lands on the apron, facing the gate', () => {
  const s = LANDMARKS.base, [x, z] = B.toLocal(plan, s.x, s.z), g = plan.spots.gate;
  assert.ok(Math.abs(x + 2) < 0.5 && z < -B.HD - 3 && z > -B.HD - 13 && d.wall.contains(s.x, s.z));
  const to = Math.atan2(-(g.z - s.z), g.x - s.x); assert.ok(Math.abs(Math.sin(to - s.yaw)) < 0.03 && Math.cos(to - s.yaw) > 0);
});

test('dispose takes everything back', () => {
  const scene = new THREE.Scene(), world = {}, D = { blocks: d.blocks }, b = new B.MilitaryBase(scene, D, world); b.finish();
  assert.ok(scene.children.length === 1 && world.extraSolids.length > 60); b.dispose();
  assert.equal(scene.children.length, 0); assert.equal(world.extraSolids.length, 0); assert.equal(D.landmarkKeepOut(plan.x, plan.z), false);
  const none = new B.MilitaryBase(scene, { blocks: [] }, {}); none.update(0, 0, 1); assert.equal(none.inside(0, 0), false); none.dispose();
});

test('it costs nothing at the spawn, is built in slices before it is seen, and is lighter on a phone', async () => {
  assert.ok(Math.hypot(2354 - plan.x, 1408 - plan.z) > B.BUILD_R + 40, 'the spawn is out of its reach');
  const count = (b) => { let tris = 0, draws = 0; b.group.traverse((o) => { if (o.isMesh) { draws++; tris += o.geometry.index.count / 3; } }); return { tris, draws }; };
  for (const lite of [false, true]) {
    const scene = new THREE.Scene(), b = new B.MilitaryBase(scene, { blocks: d.blocks }, {}, { lite });
    for (let i = 0; i < 100; i++) b.update(2354, 1408, 1 / 60);
    assert.ok(b.state === 'idle' && scene.children.length === 0 && b.group.children.length === 0, 'nothing at the spawn');
    // up to it at 40 m/s: complete before it would be drawn
    let r = b.reach, frames = 0; while (r > b.far && b.state !== 'showing') { b.update(plan.x + r, plan.z, 1 / 60); r -= 40 / 60; frames++; }
    assert.ok(b.state === 'showing' && frames > 3, `${b.state} after ${frames} frames`);
    for (let i = 0; i < 30; i++) b.update(plan.x + 100, plan.z, 1 / 60);
    assert.equal(b.state, 'ready'); assert.ok(b.group.children.every((m) => m.visible));
    const c = count(b); if (lite) assert.ok(c.draws <= 10 && c.tris < 50e3, JSON.stringify(c));
    const f = b.group.children.filter((m) => { b.update(plan.x + b.near + 20, plan.z, 1 / 60); return m.visible; }); assert.ok(f.length < b.group.children.length, 'small things go first');
    b.dispose(); assert.equal(scene.children.length, 0);
  }
  // no lump in the work: one step is a small part of the whole
  const g = B.baseSteps(); let steps = 0; while (!g.next().done) steps++; assert.ok(steps > 100, `${steps} steps`);
});

test('put down at the gate before it is modelled: the arm is drawn where the barrier is', () => {
  const b = new B.MilitaryBase(new THREE.Scene(), { blocks: d.blocks }, {}), [x, z] = B.toWorld(b.plan, -2, -58);
  b.open = 1; for (let i = 0; i < 5000 && b.state !== 'ready'; i++) b.update(x, z, 1 / 60);
  assert.equal(b.open, 1); assert.ok(b.armMesh.rotation.z < -1.4, `${b.armMesh.rotation.z}`);
  b.dispose();
});
