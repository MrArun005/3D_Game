/* The car you take is the car that stood there, the one you came in stays, and
   each drives like what it is (game/takeCar.js, game/leftCars.js, config.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildCar, buildMaterials } from '../src/vehicle/model.js';
import { wayRound, doorPlan, toWorld, toCar, specOf, TakeCar } from '../src/game/takeCar.js';
import { levelAt, KEEP } from '../src/game/leftCars.js';
import { middleOf, KENNEY_CARS } from '../src/world/vendorCars.js';
import { plateOf } from '../src/vehicle/bodies.js';
import { PLATE_TEXTS, PLATES } from '../src/vehicle/streetArt.js';
import { drawn } from '../src/vehicle/bodySpecs.js';
import { BODY_TYPES, getVehicleProfile } from '../src/vehicle/config.js';
import { Garage, carTag } from '../src/game/garage.js';
import { Damage } from '../src/game/damage.js';
import { measureDrive } from '../tools/car-table.mjs';

// a canvas that swallows everything: colours and plates are read off the objects, not off pixels
const nothing = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : nothing()), apply: () => nothing(), set: () => true });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => nothing() }) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} against ${b}`);
const mk = () => {
  const carMats = buildMaterials(), hero = buildCar(carMats, 0xffffff), scene = new THREE.Scene(); scene.add(hero);
  const assets = { carMats, geo: { stunt: {} }, mat: { parked: new THREE.MeshPhysicalMaterial(), parkedFar: new THREE.MeshStandardMaterial({ vertexColors: true }) } };
  const damage = new Damage(new THREE.Scene()), car = { x: 0, z: 0, yaw: 0, flat: [0, 0, 0, 0] };
  const garage = new Garage({ cash: 0, persist() {} }, assets, hero, damage, { flash() {} }, car); garage.assets = assets; garage.hero = hero; garage.damage = damage; garage.car = car;
  return { hero, scene, assets, damage, car, garage };
};
const boxOf = (hero) => { hero.updateMatrixWorld(true); const b = new THREE.Box3(), v = new THREE.Vector3(); hero.userData.skin.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); }); return b; };

test('the way to the door goes round the car, not through it', () => {
  const plan = { long: 2.3, half: 0.88 }, door = [0.1, -1.5];
  for (let a = 0; a < 6.28; a += 0.3) {
    const from = [Math.cos(a) * 3.8, Math.sin(a) * 3.2], way = [from, ...wayRound(from, door, plan)];
    assert.deepEqual(way.at(-1), door);
    for (let i = 1; i < way.length; i++) for (let k = 0; k <= 1; k += 0.02) {
      const x = way[i - 1][0] + (way[i][0] - way[i - 1][0]) * k, z = way[i - 1][1] + (way[i][1] - way[i - 1][1]) * k;
      assert.ok(Math.abs(x) > 2.55 || Math.abs(z) > 1.2, `through the car at ${x.toFixed(2)}, ${z.toFixed(2)} from ${a.toFixed(1)}`);
    }
  }
  const round = wayRound([0, 2], door, plan), other = wayRound([0.4, 2], door, plan, (x) => x > 2.4);
  assert.ok(round.length >= 3 && other[0][0] < 0, 'the shut end is not taken');
  assert.equal(wayRound([0, 2], door, plan, (x) => Math.abs(x) > 2.4), null);
});
test('car space and back', () => { const c = { x: 5, z: -3, yaw: 0.7 }; const [x, z] = toWorld(c, 1.2, -0.8), p = toCar(c, x, z); near(p[0], 1.2, 1e-9, 'x'); near(p[1], -0.8, 1e-9, 'z'); });
test('your old car thins out with distance and does not flicker at a line', () => {
  assert.deepEqual([5, 60, 200, 400].map((d) => levelAt(d)), [0, 1, 2, 3]);
  assert.equal(levelAt(28, 1), 1); assert.equal(levelAt(25, 1), 0); assert.ok(KEEP >= 1);
});
test('every street plate is known, and a car can be told its own', () => {
  assert.equal(PLATE_TEXTS.length, PLATES); for (const t of PLATE_TEXTS) assert.match(t, /^[A-Z]{2}·\d{4}$/);
  assert.equal(plateOf({ id: 5, userData: {} }), 35 % PLATES); assert.equal(plateOf({ id: 5, userData: { plate: 0 } }), 0);
});

test('taken: same place, size, colour, finish and plate; the old one stays as it was, and comes back so', async () => {
  const { hero, scene, damage, car, garage } = mk(); garage.fitted = 'riva-6';
  let kit = await garage.build('riva-6'); garage.takeOver({ file: 'riva-6', kit, paint: 0x336699 }); assert.equal(garage.left.list.length, 0);
  damage.value = 0.3; damage.update(car, hero.userData.paint, 0.016); hero.position.set(10, 0, 4); hero.rotation.y = 0.5; const mine = hero.userData.skin;
  for (const id of ['h-saloon', 'h-van', 'l-cab']) {
    kit = await garage.build(id); assert.ok(kit, id);
    garage.takeOver({ file: id, kit, paint: 0xaa2211, finish: { r: 0.2, m: 0.3 }, plate: PLATE_TEXTS[3] });
    damage.update(car, hero.userData.paint, 0.016);
    assert.equal(hero.userData.finish.color.getHex(), 0xaa2211, id); near(hero.userData.finish.roughness, 0.2, 1e-6, id);
    if (kit.plate) assert.equal(kit.plate.text, PLATE_TEXTS[3]);
    hero.position.set(0, 0, 0); hero.rotation.y = 0; const b = boxOf(hero), L = drawn[id]?.length ?? 4.58;
    near((b.max.x + b.min.x) / 2, middleOf(id), 0.09, `${id} stands where the street's stood`); near(b.max.x - b.min.x, L, 0.15, `${id} length`);
    if (id === 'h-saloon') {
      const [old] = garage.left.list; assert.equal(old.kit.group, mine); assert.equal(old.group.parent, scene); near(old.x, 10, 0, 'x');
      const at = new THREE.Vector3(); mine.updateWorldMatrix(true, false); at.setFromMatrixPosition(mine.matrixWorld); assert.ok(Math.hypot(at.x - 10, at.z - 4) < 4);
      const world = {}; garage.left.join(world); assert.equal(world.leftSolids.length, 1); assert.equal(world.leftSolids[0].tag, 'parked'); assert.equal(world.leftSolids[0].index, undefined);
      const back = garage.left.take(old); assert.equal(world.leftSolids.length, 0);
      garage.takeOver({ file: back.file, kit: back.kit, wear: back.wear });
      assert.equal(hero.userData.skin, mine); assert.equal(damage.value, 0.3); assert.equal(damage.basePaint.getHex(), 0x336699); assert.equal(garage.fitted, 'riva-6');
    }
  }
  assert.equal(garage.left.list.length, KEEP); garage.left.forget('riva-6');
});

test('a whole carjack, a break-in cut short, and an arrest half way', async () => {
  const { hero, car, garage, damage } = mk(); garage.fitted = 'riva-6'; garage.takeOver({ file: 'riva-6', kit: await garage.build('riva-6') });
  const calls = [], me = { x: 12, z: 2.6, y: 0, yaw: 0, active: true, vx: 0, vz: 0, script: null, door: null }, audio = new Proxy({}, { get: (_, k) => () => calls.push(k) });
  const v = { x: 12, z: 0, yaw: 0, speed: 0, live: true, style: 'saloon', spec: BODY_TYPES.sedan, mesh: new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x224488 })) };
  v.style = Object.keys(KENNEY_CARS).find((k) => KENNEY_CARS[k] === 'h-hatch');
  let dead = false, placed = null, locked = 0;
  const take = new TakeCar({ onFoot: me, car, hero, garage, damage, audio, world: { takeParked: () => 0x445566 }, solid: (x, z) => [x, z], rage: () => null, lock: (ms) => { locked = ms; }, dead: () => dead, flash() {}, place: (x, z, yaw) => { placed = [x, z, yaw]; } });
  const run = async (until = () => !me.script, most = 60 * 30) => { for (let i = 0; i < most && !until(); i++) { if (me.push) { me.x += me.push.vx / 60; me.z += me.push.vz / 60; me.push = null; } if (me.script?.next(1 / 60).done) me.script = null; if (i % 6 === 0) await new Promise((r) => setTimeout(r, 1)); } };
  let out = 0; take.traffic(v, { out: () => { out++; assert.ok(v.live && v.mesh.visible, 'his car is still there'); assert.ok(me.z < -1, 'at the driver door'); } }); assert.ok(v.held);
  await run();
  assert.equal(out, 1); assert.equal(garage.fitted, 'h-hatch'); assert.ok(!v.live && !v.mesh.visible && !v.held); assert.equal(damage.basePaint.getHex(), 0x224488);
  near(placed[0], 12 - middleOf('h-hatch'), 1e-9, 'moved by the difference of the middles'); assert.ok(me.door?.entering && me.door.time >= me.door.dur && !me.door.wait); assert.ok(calls.includes('ignition') && locked > 1000);
  me.door = null; me.x = 20; me.z = 2.5; let taken = 0;
  const bay = { x: 20, z: 0, yaw: 0, body: v.style, index: 1 };
  take.g.world.takeParked = () => { taken++; };
  take.parked(bay, BODY_TYPES.sedan, { broke() {} }); await run(() => me.z < 0); me.script.return(); me.script = null; assert.equal(taken, 0); assert.equal(garage.fitted, 'h-hatch');
  take.parked(bay, BODY_TYPES.sedan, { broke() {} }); dead = true; await run(); assert.equal(me.script, null); assert.equal(taken, 0);
});

test('they drive like what they are', () => {
  const band = { 'h-saloon': [7, 9, 180, 215], 'h-hatch': [8.7, 11, 168, 195], 'h-estate': [7.4, 9.5, 180, 210], 'h-suv': [7.5, 9.8, 178, 205], 'h-van': [11.5, 14.5, 145, 168], 'h-taxi': [9, 11.5, 165, 190], 'h-police': [5.8, 7.1, 205, 245], 'l-cab': [13, 16.5, 128, 150] };
  const all = {};
  for (const [id, [a, b, c, d]] of Object.entries(band)) {
    const m = all[id] = measureDrive(id); assert.ok(m.t100 > a && m.t100 < b, `${id} 0-100 ${m.t100}`); assert.ok(m.vmax > c && m.vmax < d, `${id} top ${m.vmax}`);
    assert.ok(m.stop > 33 && m.stop < 49, `${id} stops in ${m.stop}`); assert.ok(m.latG > 0.72 && m.latG < 1.2, `${id} ${m.latG} g`); assert.ok(m.planted, id);
    const p = getVehicleProfile(id); near(p.springK / p.sprungMass, 37.1, 0.1, `${id} sits at its height`); assert.notEqual(carTag(id), 'CAR');
  }
  assert.ok(all['h-police'].latG > all['h-saloon'].latG && all['h-saloon'].latG > all['h-van'].latG); assert.ok(all['h-van'].rollDeg > all['h-saloon'].rollDeg * 1.4);
});
test('the driver door of every street car can be stood at', () => { for (const id of ['h-saloon', 'h-van']) { const p = doorPlan(specOf(id)); assert.ok(p.stand[1] < -1.4 && Math.abs(p.stand[0]) < p.long); } });
