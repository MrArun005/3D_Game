/* The cars drawn in vehicle/bodies.js: three for the garage, seven shapes for
   the street, each one skin with its gaps and lamps cut into it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import * as T from 'three';
import { classics, street, drawn } from '../src/vehicle/bodySpecs.js';
import { streetKit, headOf } from '../src/vehicle/bodies.js';
import { shapeOf } from '../src/vehicle/bodyShapes.js';
import { sedans, isBuilt } from '../src/vehicle/sedans.js';
import { doorBox, cutBox, seatOf } from '../src/vehicle/trafficDoor.js';
import { getVehicleProfile } from '../src/vehicle/config.js';
import { CATALOGUE, carTag, carName, inGarage } from '../src/game/garage.js';
import { displayFile } from '../src/world/showroom.js';
import { CAR, openField, settled, H } from '../tools/sim/handling.mjs';
import { HANDLING, VEHICLE_PROFILES } from '../src/vehicle/config.js';
import { stepVehicle } from '../src/vehicle/dynamics.js';
import { measureBody, measureDrive } from '../tools/car-table.mjs';
import { District } from '../src/world/district.js';
import { COMPACT_POLY } from '../src/world/playArea.js';
import { Traffic } from '../src/game/traffic.js';
import { buildStuntGeometries, buildMaterials } from '../src/vehicle/model.js';
import { loadVendorCars } from '../src/world/vendorCars.js';

const tris = (g) => (g.index?.count ?? g.attributes.position.count) / 3;
const HEAVIEST = { tris: 37212, draws: 49 };            // riva-6, alpine-rs: the built cars there were before
const ids = Object.keys(classics), all = Object.keys(drawn);
const worn = new Map(); const body = async (id) => { if (!worn.has(id)) worn.set(id, await measureBody(id)); return worn.get(id); };

/** Share of a mesh's area whose corners' normals look the same way as its winding. */
function agree(g) {
  const p = g.attributes.position, n = g.attributes.normal, at = (i) => (g.index ? g.index.getX(i) : i), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), f = new T.Vector3(), m = new T.Vector3();
  let good = 0, sum = 0;
  for (let i = 0; i < tris(g) * 3; i += 3) {
    const [x, y, z] = [at(i), at(i + 1), at(i + 2)]; a.fromBufferAttribute(p, x); b.fromBufferAttribute(p, y).sub(a); c.fromBufferAttribute(p, z).sub(a); f.crossVectors(b, c);
    m.fromBufferAttribute(n, x); m.x += n.getX(y) + n.getX(z); m.y += n.getY(y) + n.getY(z); m.z += n.getZ(y) + n.getZ(z);
    const w = f.length(); sum += w; if (f.dot(m) >= 0) good += w;
  }
  return good / sum;
}

test('every car as it is worn: turned the right way out, real UVs, within the heaviest car there was', async () => {
  for (const id of all) {
    const m = await body(id), skin = m.hero.userData.skin;
    assert.ok(m.tris <= HEAVIEST.tris, `${id}: ${m.tris} triangles`); assert.ok(m.draws <= HEAVIEST.draws, `${id}: ${m.draws} draws`);
    skin.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.normal) return;
      const g = o.geometry, uv = g.attributes.uv; assert.ok(uv && uv.count === g.attributes.position.count, `${id}: UVs`);
      assert.ok(uv.array.some((v) => v !== uv.array[0]), `${id} ${o.name}: UVs that say something`);
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      assert.ok(agree(g) > 0.985, `${id} ${o.name || o.material.name}: ${agree(g).toFixed(3)} of it faces outwards`);
    });
    // the paint of the outside: what is on the left looks left, the roof looks up
    const hull = m.hero.userData.hull; m.hero.updateMatrixWorld(true);
    const p = hull.geometry.attributes.position, n = hull.geometry.attributes.normal, k = new T.Matrix3().getNormalMatrix(hull.matrixWorld), v = new T.Vector3(), q = new T.Vector3(); let out = 0, seen = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(hull.matrixWorld); if (Math.abs(v.z) < drawn[id].half * 0.93) continue; q.fromBufferAttribute(n, i).applyMatrix3(k); seen++; if (q.z * v.z > -0.02) out++; }
    assert.ok(seen > 50 && out / seen > 0.97, `${id}: ${out} of ${seen} on the flank look out`);
  }
});

test('wheels: at the axles the plan gives, inside the arches, on the road, with air under the floor', async () => {
  for (const id of all) {
    const m = await body(id), s = drawn[id], [fl, fr, rl] = m.wheels;
    assert.equal(m.wheels.length, 4);
    assert.ok(Math.abs(fl.x - rl.x - (s.rear - s.front)) < 0.02, `${id}: wheelbase`); assert.ok(Math.abs(fl.z + fr.z) < 0.01);
    const wide = Math.min(-m.box.min.z, m.box.max.z);
    for (const w of m.wheels) {
      assert.ok(Math.abs(w.bottom) < 0.02, `${id}: stands on the road, ${w.bottom.toFixed(3)}`);
      assert.ok(w.outer <= wide + 0.012, `${id}: ${(w.outer - wide).toFixed(3)} m past the body`); assert.ok(w.outer > wide - 0.24, `${id}: a wheel lost under the car`);
    }
    // no painted skin in the space the front wheel or the rear one turns in
    const hull = m.hero.userData.hull, p = hull.geometry.attributes.position, v = new T.Vector3(); let caught = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(hull.matrixWorld); for (const w of m.wheels) if (Math.sign(v.z) === Math.sign(w.z) && Math.abs(v.z) > Math.abs(w.z) - 0.05 && Math.hypot(v.x - w.x, v.y - w.y) < w.radius + 0.01) caught++; }
    assert.equal(caught, 0, `${id}: ${caught} points of paint inside a wheel`); assert.ok(m.clearance > 0.11 && m.clearance < 0.42, `${id}: ${m.clearance.toFixed(3)} m clear`);
  }
  assert.ok((await body('bracken')).clearance > (await body('morrow-v8')).clearance + 0.05, 'the 4x4 stands higher');
});

test('you cannot look through a car by its wheel arches, from either side', () => {
  const m = new T.MeshBasicMaterial();
  for (const id of all) {
    const k = streetKit(id), s = drawn[id], parts = [k.near.paint, k.near.detail].map((g) => new T.Mesh(g, m));
    for (const side of [-1, 1]) for (const [axle, r] of [[s.front, s.tyre[0]], [s.rear, s.tyre[1]]]) for (let a = 20; a <= 160; a += 10) for (const up of [0.015, 0.03]) {
      const x = s.length / 2 - axle + (r + up) * Math.cos(a * Math.PI / 180), y = r + (r + up) * Math.sin(a * Math.PI / 180), hit = new T.Raycaster(new T.Vector3(x, y, side * 9), new T.Vector3(0, 0, -side)).intersectObjects(parts)[0];
      assert.ok(hit && hit.point.z * side > 0.3, `${id}: daylight over a wheel at ${a} degrees, side ${side}`);
    }
  }
});

test('doors: they swing out by their own hinge, with a lining and glass', async () => {
  for (const id of all) {
    const u = (await body(id)).hero.userData, box = (d) => new T.Box3().setFromObject(d.pivot, true);
    assert.ok(u.doors.doorFL && u.doors.doorFR, id);
    for (const [key, d] of Object.entries(u.doors)) {
      const side = key.endsWith('L') ? -1 : 1, reach = (b) => (side > 0 ? b.max.z : -b.min.z);
      const shut = reach(box(d)); d.pivot.rotation.y = d.open; u.skin.updateMatrixWorld(true); const open = reach(box(d)); d.pivot.rotation.y = 0; u.skin.updateMatrixWorld(true);
      assert.ok(open > shut + 0.5, `${id} ${key}: ${(open - shut).toFixed(2)} m out`);
      assert.ok(d.pivot.children.length >= 2, `${id} ${key}: more than a skin`);
    }
  }
});

test('a feel of its own: the 4x4 leans and grips, the pickup is slow to stop, the coupe goes sideways', () => {
  const b = measureDrive('bracken'), d = measureDrive('drayman'), m = measureDrive('morrow-v8');
  const within = (x, lo, hi, what) => assert.ok(x >= lo && x <= hi, `${what}: ${x}`);
  within(b.t100, 4.9, 5.7, '4x4 0-100'); within(b.latG, 1.28, 1.5, '4x4 g'); within(b.rollDeg, 2.7, 3.8, '4x4 lean'); within(b.vmax, 165, 190, '4x4 top');
  within(d.t100, 5, 5.8, 'pickup 0-100'); within(d.stop, 31, 35, 'pickup 100-0'); within(d.latG, 1.05, 1.25, 'pickup g');
  within(m.t100, 4, 4.6, 'coupe 0-100'); within(m.hand, 50, 65, 'coupe handbrake'); within(m.latG, 1.15, 1.36, 'coupe g');
  assert.ok(m.slip > b.slip + 3, 'the coupe hangs its tail further than the 4x4 at the same lock'); assert.ok(b.rollDeg > m.rollDeg * 1.5);
  for (const [k, v] of Object.entries({ b, d, m })) assert.ok(v.planted, `${k}: all four on the road`);
});

/* Where each car that was here before ends up after fifteen seconds of throttle,
   lock, handbrake and brake: x, z, yaw, speed. Taken before config.js and
   dynamics.js were touched; the three new knobs must not move a digit of it. */
const BEFORE = {
  'riva-6/gta': [237.42614241268723, -147.03266832734332, -0.33478284530968394, 0.052747756709085145],
  'riva-6/sim': [260.1503843423756, -102.02379002033476, 0.4175578186983089, 0.008706511425702845],
  'kestrel-r/gta': [253.56265830793802, -177.08425527640944, -0.3728958976879016, 0.060876994974296376],
  'kestrel-r/sim': [287.32886816713034, -120.98848790350527, 0.4173022613426524, 0.03179048275935526],
  'lumen-t/gta': [226.4568311386619, -138.933439650347, -0.2847592718356236, 0.04702598046512879],
  'lumen-t/sim': [246.41782085746974, -95.86917047505682, 0.4051553355994594, 0.008094006034921934],
  'alpine-rs/gta': [231.6381714910238, -143.2844965969751, -0.3204897016764155, 0.05087359991516171],
  'alpine-rs/sim': [254.7218524200715, -99.07255166068649, 0.39413387858605814, 0.007434949387993811],
  'alpine-s/gta': [244.81626806600255, -142.61275244340268, -0.33745003707774907, 0.04845145513780092],
  'alpine-s/sim': [254.15255767212653, -97.31643591486893, 0.3760463031558524, 0.005380937843905933],
  'vela-gt/gta': [207.53454723298825, -126.02618595835054, -0.31836591811208215, 0.034430047200660285],
  'vela-gt/sim': [215.0961447817065, -90.26495814032285, 0.42997383008018397, 0.010536962703409805],
  'muscle/gta': [226.84025760956172, -132.24264582697262, -0.2871459961851538, 0.04084314099164343],
  'muscle/sim': [233.24077828797374, -91.34705195834312, 0.3920868498237493, 0.004034400870548037],
  'gt3_race/gta': [237.4120781927656, -190.18055824364387, -0.361582407017094, 0.06631873501376673],
  'gt3_race/sim': [288.3612373964545, -138.85442226054317, 0.5041314667051816, 0.02550038464310394],
  'supercar/gta': [237.5029443593343, -166.37474240931394, -0.33934861596628013, 0.05837763065962637],
  'supercar/sim': [276.3649963160489, -115.34952420095446, 0.388493876991778, 0.023388483616579223],
  'q-sports/gta': [203.24683055884122, -124.3332327582984, -0.23062718848813565, 0.03779021972264383],
  'q-sports/sim': [225.5298885443094, -87.75999197360166, 0.36825043864494783, 0.07053945410912192],
};
test('the cars that were here before drive exactly as they did', () => {
  openField();
  for (const [key, want] of Object.entries(BEFORE)) {
    const [id, a] = key.split('/'); CAR.assist = HANDLING[a]; CAR.profile = VEHICLE_PROFILES[id] ?? getVehicleProfile(id);
    for (const k of ['cgH', 'rearGrip', 'betaMax']) assert.equal(CAR.profile[k], undefined, `${id} carries no ${k}`);
    const c = settled(); c.wantsForward = true;
    for (let i = 0; i < 1800; i++) { c.throttle = i < 900 ? 1 : i < 1200 ? .6 : 0; c.steerTarget = i > 600 && i < 1000 ? 1 : i >= 1000 && i < 1200 ? -1 : 0; c.hand = i > 1200 && i < 1320 ? 1 : 0; c.brake = i > 1500 ? 1 : 0; stepVehicle(c, H); }
    [c.x, c.z, c.yaw, c.speed].forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 1e-6, `${key} ${'x z yaw speed'.split(' ')[i]}: ${v} was ${want[i]}`));
  }
});

test('the shop knows them: a name, a tag, a price, a display copy, in every edition', () => {
  for (const id of ids) {
    const c = CATALOGUE.filter((k) => k.file === id); assert.equal(c.length, 1, id); assert.equal(c[0].price, 0);
    assert.ok(sedans[id] && isBuilt(id) && inGarage(id)); assert.notEqual(carTag(id), 'SALOON'); assert.equal(carName(id), classics[id].name);
    const f = 'public' + displayFile(id); assert.ok(existsSync(f) && statSync(f).size < 7e5, f);
  }
  for (const id of Object.keys(street)) { assert.ok(isBuilt(id) && !sedans[id]); assert.ok(CATALOGUE.find((k) => k.file === id)?.price > 0, `${id} can be bought`); }
});

test('street cars: three levels, within their triangles, the glass last, tyres on the road', () => {
  for (const id of all) {
    const k = streetKit(id), s = drawn[id], n = (l) => ['paint', 'detail', 'head', 'tail'].reduce((a, q) => a + tris(l[q]), 0);
    assert.ok(n(k.near) > 7500 && n(k.near) < 12700, `${id} near ${n(k.near)}`); assert.ok(n(k.mid) < 3700, `${id} mid ${n(k.mid)}`); assert.ok(tris(k.far) < 1000, `${id} far ${tris(k.far)}`);
    for (const g of [k.near.paint, k.near.detail, k.mid.paint, k.mid.detail, k.far, ...k.drivers]) {
      const a = g.attributes; assert.ok(a.uv?.count === a.position.count, id); for (const q of Object.values(a)) assert.equal(q.itemSize * q.array.BYTES_PER_ELEMENT % 4, 0, `${id}: WebGPU wants four bytes`);
      assert.ok(agree(g) > 0.97, `${id}: ${agree(g).toFixed(3)} outwards`);
    }
    const box = new T.Box3(); for (const g of [k.near.paint, k.near.detail]) { g.computeBoundingBox(); box.union(g.boundingBox); }
    assert.ok(Math.abs(box.min.y) < 0.02, `${id}: on the road, ${box.min.y}`); assert.ok(Math.abs(box.max.x + box.min.x) < 0.2 && box.max.x > s.length / 2 - 0.12, `${id}: centred`);
    // glass you see through is drawn after all that lies behind it
    const d = k.near.detail, c = d.attributes.color; let clear = false; for (let i = 0; i < d.index.count; i++) { const see = c.getW(d.index.getX(i)) < 0.9; assert.ok(see || !clear, `${id}: something solid after the glass`); clear = see; } assert.ok(clear);
  }
});

test('whoever drives sits inside: head, shoulders and hands under the skin of every body', () => {
  for (const id of all) {
    const s = drawn[id], k = streetKit(id), section = shapeOf(id, s, 1).sweep.section, h = headOf(s);
    assert.ok(h.y + 0.13 < s.roof, `${id}: a head at ${h.y.toFixed(2)} under a roof at ${s.roof}`);
    // the outline of the car at each x, from the real skin, against every corner of the driver
    for (const g of k.drivers) {
      const p = g.attributes.position, cut = new Map(); let worst = Infinity;
      for (let i = 0; i < p.count; i++) {
        const x = Math.round((s.length / 2 - p.getX(i)) * 50) / 50, sec = cut.get(x) ?? cut.set(x, section(x)).get(x), y = p.getY(i), z = Math.abs(p.getZ(i));
        let half = 0; for (let j = 1; j < sec.length; j++) { const [z0, y0] = sec[j - 1], [z1, y1] = sec[j]; if ((y0 - y) * (y1 - y) <= 0 && y0 !== y1) half = Math.max(half, z0 + (z1 - z0) * (y - y0) / (y1 - y0)); }
        if (s.open && y > s.fit.belt) continue;                            // out in the air: nothing to be under
        worst = Math.min(worst, half - z);
      }
      assert.ok(worst > 0.01, `${id}: the driver is ${(-worst).toFixed(3)} m through the skin`); assert.ok(new T.Box3().setFromBufferAttribute(p).max.z < 0, `${id}: on the left`);
    }
  }
});

test('the driver\'s door can be cut out of them: nothing lost, none of the wheel or the wing taken along', () => {
  const area = (g) => { const p = g.attributes.position, at = (i) => (g.index ? g.index.getX(i) : i); let a = 0; for (let i = 0; i < tris(g) * 3; i += 3) a += new T.Triangle(...[0, 1, 2].map((q) => new T.Vector3().fromBufferAttribute(p, at(i + q)))).getArea(); return a; };
  for (const id of all) {
    const k = streetKit(id), b = doorBox(k.spec), seat = seatOf(k.spec), c = cutBox(k.near.paint, b), t = cutBox(k.near.detail, b);
    assert.ok(Math.abs(area(c.door) + area(c.rest) - area(k.near.paint)) < 2e-3, id);
    assert.ok(area(c.door) > 0.55, `${id}: ${area(c.door).toFixed(2)} m2 of door`); assert.ok(area(t.door) > 0.15, `${id}: with its window`);
    assert.ok(b.x1 < k.spec.L / 2 - k.spec.axleF - k.spec.wheelR + 0.03, `${id}: behind the wheel`); assert.ok(seat.x > b.x0 && seat.x < b.x1, `${id}: the seat is in the opening`);
    c.door.computeBoundingBox(); assert.ok(c.door.boundingBox.max.z < 0);
  }
});

test('traffic runs on them: five draws near, fewer far, one bar on the real roof of a cruiser', async () => {
  const mat = buildMaterials(), assets = { geo: { stunt: buildStuntGeometries() }, mat: { parked: mat.stunt, tailDim: new T.MeshStandardMaterial(), carGlass: mat.glass } };
  const info = console.info; console.info = () => {}; try { await loadVendorCars(assets); } finally { console.info = info; }
  const t = new Traffic(new T.Scene(), assets, 18, 0), own = t.cars.filter((c) => c.street);
  assert.ok(own.length >= 14, `${own.length} of 18`); assert.ok(new Set(own.map((c) => c.street.kit.id)).size >= 4, 'more than one shape');
  const count = (m) => { let n = 0, d = 0; m.traverseVisible((o) => { if (o.isMesh && o.material.visible !== false) { n += tris(o.geometry); d++; } }); return [n, d]; };
  for (const c of own) { c.mesh.visible = true; const [n, d] = count(c.mesh); assert.ok(d <= 5, `${c.style}: ${d} draws`); assert.ok(n < 13500, `${c.style}: ${n}`); }
  const g = new Proxy({ measureText: () => ({ width: 9 }) }, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => g }) };   // the livery is painted on a canvas
  // two stars on the real streets, for the cruisers
  t.useGraph(new District(JSON.parse(readFileSync('public/halstead-bay.district.json')), { play: COMPACT_POLY })); t.wanted = 2;
  const you = { x: 2300, z: 1590, y: 0.6, yaw: 0, speed: 0, vx: 0, vz: 0, onFoot: false }; for (let i = 0; i < 30; i++) t.update(you, 1 / 60, i / 60);
  assert.ok(t.police.length);
  for (const c of t.police) {
    assert.equal(c.bar.length, 2); const seen = new T.Box3(); let lenses = 0;
    c.mesh.updateMatrixWorld(true); const inv = c.mesh.matrixWorld.clone().invert();
    c.mesh.traverse((o) => { if (!o.isMesh || !c.bar.includes(o.material)) return; lenses++; o.geometry.computeBoundingBox(); seen.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv)); });
    assert.equal(lenses, 2, 'a red and a blue, and no second bar');
    const roof = drawn['h-police'].roof; assert.ok(seen.min.y > roof - 0.06 && seen.max.y < roof + 0.16, `the bar at ${seen.min.y.toFixed(2)}-${seen.max.y.toFixed(2)}, the roof at ${roof}`);
  }
  const k = streetKit('h-police'), sw = shapeOf('h-police', drawn['h-police'], 1); assert.ok(k.near.livery && sw, 'the livery is a panel of the skin');
  k.near.livery.computeBoundingBox(); assert.ok(k.near.livery.boundingBox.max.z <= drawn['h-police'].half + 0.02, 'and lies on it');
});
