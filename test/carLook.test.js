import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { BEAM, LAMP, beamAt, beamPixels, lampLight, lampsOf } from '../src/world/headBeam.js';
import { buildCar, buildMaterials } from '../src/vehicle/model.js';
import * as look from '../src/vehicle/carLook.js';
import { streetKit } from '../src/vehicle/bodies.js';
import { roundCrown } from '../src/world/treeModels.js';

test('the light on the road has no edge anywhere', () => {
  const step = 0.18; let top = 0;
  for (let d = 0; d <= BEAM.length; d += step) for (let z = -BEAM.width / 2; z <= BEAM.width / 2; z += step) {
    const v = beamAt(d, z); top = Math.max(top, v);
    assert.ok(v >= 0 && v <= 1); assert.ok(Math.abs(v - beamAt(d + step, z)) < 0.13 && Math.abs(v - beamAt(d, z + step)) < 0.13, `a step at ${d.toFixed(1)}, ${z.toFixed(1)}`);
  }
  assert.ok(top > 0.5, `and it is there: ${top}`);
  assert.ok(beamAt(24, 3) > beamAt(24, -3), 'more throw to the kerb than into oncoming eyes');
  const w = 32, h = 64, px = beamPixels(w, h);
  for (let y = 0; y < h; y++) assert.ok(px[(y * w) * 4 + 3] < 6 && px[(y * w + w - 1) * 4 + 3] < 6, 'nothing at the sides of the quad');
  for (let x = 0; x < w; x++) assert.ok(px[x * 4 + 3] < 6 && px[((h - 1) * w + x) * 4 + 3] < 6, 'nor at its ends');
});

test('a lamp does not bleach the tarmac under the nose: near and far are within reach of each other', () => {
  const road = (d) => LAMP.dipped * d ** -LAMP.decay * 0.76 / d;
  assert.ok(road(3) < 25, `${road(3)}`);
});

test('dipped lamps light what is low and near: a bridge ahead and people down the street keep their colour', () => {
  const chest = (d) => 2 * lampLight(d, 0.6);
  assert.ok(chest(10) > 4 && chest(10) < 16, `somebody at 10 m: ${chest(10)}`);
  assert.ok(chest(30) < 9 && chest(40) < 2, `at 30 and 40 m: ${chest(30)}, ${chest(40)}`);
  assert.equal(lampLight(46, 0), 0, 'and gone by 45 m');
  for (let d = 14; d < 60; d++) assert.ok(2 * lampLight(d, 4.5) < 1.5, `a girder 5 m up, ${d} m ahead: ${2 * lampLight(d, 4.5)}`);
  assert.ok(lampLight(60, 1, true) > 5, 'high beam still reaches');
});

test('the dazzle sits on the lamps of the car you wear', () => {
  const hero = buildCar(buildMaterials(), 0xffffff), at = lampsOf(hero);
  assert.ok(at.x > 1.4 && at.x < 2.6 && at.y > 0.4 && at.y < 1 && at.z > 0.3 && at.z < 0.9, JSON.stringify(at));
  assert.equal(lampsOf(hero), at, 'worked out once');
  assert.ok(lampsOf({ userData: {} }).x > 1);
});

test('what the paint reflects changes with the hour, and only then', () => {
  const bands = new Set(); for (let h = 0; h < 24; h += 0.25) bands.add(look.streetHour(h));
  assert.ok(bands.size >= 3 && bands.size <= 8, `${bands.size} pictures a day`);
});

/* Counted on the build before this one: the street must not cost more than it did. */
const WAS = { 'h-saloon': [10492, 2708], 'h-hatch': [10092, 2274], 'h-estate': [10862, 2570], 'h-suv': [10702, 3110], 'h-van': [11634, 3078], 'h-taxi': [10516, 2732], 'h-police': [10540, 2760] };
const tris = (l) => ['paint', 'detail', 'head', 'tail'].reduce((s, k) => s + (l[k] ? (l[k].index?.count ?? l[k].attributes.position.count) / 3 : 0), 0);
for (const [id, [near, mid]] of Object.entries(WAS)) test(`${id}: no more triangles than before the plates, seams and rooms went on`, () => {
  const k = streetKit(id); assert.ok(tris(k.near) <= near, `near ${tris(k.near)} > ${near}`); assert.ok(tris(k.mid) <= mid, `mid ${tris(k.mid)} > ${mid}`);
  const uv = k.near.detail.attributes.uv; for (let i = 0; i < uv.array.length; i++) assert.ok(uv.array[i] >= -0.001 && uv.array[i] <= 1.001, 'on the sheet');
});

test('a crown is lit as one round mass: its leaves face out, whichever way each card lay', () => {
  const g = new T.BufferGeometry(), P = [], N = []; let k = 1; const r = () => ((k = (k * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < 300; i++) { P.push(r() * 3, 6 + r() * 2, r() * 3); const n = new T.Vector3(r(), r(), r()).normalize(); N.push(n.x, n.y, n.z); }
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); roundCrown(g);
  const n = g.attributes.normal; let right = 0;
  for (let i = 0; i < n.count; i++) { assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-4); if (Math.abs(P[i * 3]) > 1) right += n.getX(i) * P[i * 3] > 0 ? 1 : -1; }
  assert.ok(right > 150, `${right}`);
});
