import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

/* The cockpit view of every car the public edition offers, on the real files. */
const ROOT = fileURLToPath(new URL('..', import.meta.url)), realFetch = globalThis.fetch;
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class { constructor(type, o) { Object.assign(this, { type }, o); } };
globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1 });
const RealRequest = globalThis.Request;
globalThis.Request = class { constructor(url) { this.url = String(url?.url ?? url); } };
globalThis.fetch = async (r, o) => { const u = String(r?.url ?? r); return u.startsWith('/') ? new Response(readFileSync(ROOT + 'public' + u.split('?')[0])) : realFetch(u, o); };
const px = { data: new Uint8ClampedArray(4 * 512 * 512).fill(200) };
globalThis.document ??= { createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: () => px, fillRect() {}, fillText() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {}, clearRect() {}, strokeRect() {}, createLinearGradient: () => ({ addColorStop() {} }) }), style: {} }) };

const { buildCar, buildMaterials } = await import('../src/vehicle/model.js');
const { loadHeroSkin } = await import('../src/world/vendorCars.js');
const { seatView, seatEye } = await import('../src/vehicle/cabin.js');
const { sedans } = await import('../src/vehicle/sedans.js');
const { CATALOGUE } = await import('../src/game/garage.js');
const { ChaseCamera, RIGS } = await import('../src/game/camera.js');

const cars = CATALOGUE.map((c) => c.file);
const seen = (u) => { const on = []; u.body.traverseVisible((o) => { if (o.isMesh) on.push(o); }); return on; };
const quiet = async (fn) => { const w = console.warn, i = console.info; console.warn = console.info = () => {}; try { return await fn(); } finally { console.warn = w; console.info = i; } };
const assets = { mat: {}, carMats: buildMaterials() }, hero = buildCar(assets.carMats, 0x888888), u = hero.userData;
const car = { x: 0, z: 0, y: 0.62, yaw: 0, speed: 0, fwdSpeed: 0, impact: 0, rpm: 900, steer: 0 };

test('the public edition offers these cars', () => { assert.ok(cars.length >= 16 && Object.keys(sedans).every((s) => cars.includes(s))); });

for (const file of cars) test(`${file}: a dash below, the road above it, a roof, a floor, no driver, no glass`, async () => {
  assert.equal(await quiet(() => loadHeroSkin(assets, hero, file)), true);
  const before = seen(u);
  if (u.driver.visible) assert.fail('a driver whose head is through the roof');
  seatView(hero, false, car); seatView(hero, true, car);
  const eye = seatEye(hero), cam = new ChaseCamera(new THREE.PerspectiveCamera(72, 16 / 9, 0.12, 4000));
  assert.ok(eye); cam.hero = hero; cam.mode = 4; hero.updateMatrixWorld(true);
  for (let i = 0; i < 5; i++) cam.update(car, 1 / 60);
  assert.ok(cam.camera.position.distanceTo(new THREE.Vector3(eye.x, eye.y, eye.z)) < 0.02, 'the lens is in the seat');
  hero.updateMatrixWorld(true); cam.camera.updateMatrixWorld();
  const f = u.seat.cabin.fit, cabin = u.seat.cabin.group, ray = new THREE.Raycaster();
  ray.near = 0.12; ray.far = 60;
  const inCabin = (o) => { while (o) { if (o === cabin) return true; o = o.parent; } return false; };
  /* What a pixel shows: the first face turned to the lens. ndc in -1..1. */
  const hit = (nx, ny, look = null) => {
    const c = look ? Object.assign(cam.camera.clone(), {}) : cam.camera;
    if (look) { c.lookAt(eye.x + look[0], eye.y + look[1], eye.z + look[2]); c.updateMatrixWorld(); }
    ray.setFromCamera(new THREE.Vector2(nx, ny), c); ray.near = 0.12;
    return ray.intersectObjects(seen(u), false)[0] ?? null;
  };
  // the road ahead: a band above the middle with nothing in it, clear of the pillars and the mirror
  let clear = 0, n = 0;
  for (let x = -0.45; x <= 0.45; x += 0.1) for (const y of [0.0, 0.08, 0.16]) { n++; if (!hit(x, y)) clear++; }
  assert.ok(clear / n > 0.75, `${clear} of ${n} rays reach the road`);
  // below: the cabin, all the way across, down to the floor
  for (let x = -0.9; x <= 0.95; x += 0.15) for (const y of [-0.62, -0.95]) {
    const h = hit(x, y), o = ray.ray, t = ((o.direction.z < 0 ? -1 : 1) * f.half - o.origin.z) / o.direction.z;
    if (o.origin.y + o.direction.y * t > f.belt - 0.02) continue;                                     // out of the side window: that is what it is for
    assert.ok(inCabin(h?.object), `a hole at ${x.toFixed(2)}, ${y}`);
  }
  for (const d of [[0.5, -1, 0], [0.9, -0.8, 0.5], [0.01, -1, 0.1], [-0.4, -1, 0.3], [0.3, -0.7, -0.6], [0.3, -0.7, 0.9]]) assert.ok(inCabin(hit(0, 0, d)?.object), `road through the floor looking ${d}`);
  for (const d of [[0.02, 1, 0.1], [-0.3, 1, 0.2]]) if (f.open) assert.equal(hit(0, 0, d), null, 'the sky over you'); else assert.ok(inCabin(hit(0, 0, d)?.object), 'a roof over you');
  // the wheel is in the picture, below the road
  const w = u.seat.cabin.wheel.getWorldPosition(new THREE.Vector3()).project(cam.camera);
  assert.ok(Math.abs(w.x) < 0.25 && w.y < -0.5 && w.y > -1.35, `wheel at ${w.x.toFixed(2)}, ${w.y.toFixed(2)}`);
  let tris = 0, draws = 0; cabin.traverse((o) => { if (o.isMesh) { draws++; tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; assert.ok(o.geometry.attributes.uv); } });
  assert.ok(draws <= 5 && tris < 12000, `${draws} draws, ${tris} triangles`);
  // and out again: exactly what was there
  seatView(hero, false, car);
  assert.deepEqual(new Set(seen(u)), new Set(before));
});

test('changing car from the seat frees the old cabin and hides nothing for good', async () => {
  await quiet(() => loadHeroSkin(assets, hero, 'riva-6')); seatView(hero, true, car); const old = u.seat.cabin.group;
  await quiet(() => loadHeroSkin(assets, hero, 'q-sports')); seatView(hero, true, car);
  assert.equal(old.parent, null); assert.notEqual(u.seat.cabin.group, old);
  seatView(hero, false, car);
  assert.ok(u.hull.visible && !u.driver.visible && !u.seat.cabin.group.visible);
});
test('only the cockpit rig counts as inside, and a film angle over it does not', () => {
  const c = new ChaseCamera(new THREE.PerspectiveCamera());
  for (const m of RIGS.keys()) { c.mode = m; assert.equal(c.inside(car), m === 4); }
  assert.equal(c.inside({ customRig: RIGS[0] }), false);
});
