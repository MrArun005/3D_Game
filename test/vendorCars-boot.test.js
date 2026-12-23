/* The street cars are built in code since 2026-12-22, so a default boot
   fetches no car at all; `?oldcars` still fetches the CC0 fleet, and only that.

   These tests record every URL the loaders are asked for (each load fails at once). */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { loadVendorCars, preloadBody, loadHeroSkin, bootBodyIds, bootStyles, BODIES } from '../src/world/vendorCars.js';

const urls = [], seen = new Set();   // this test's requests; every request in the file (the fetch caches keep a failed promise, so a body asks once)
const fail = (url, onError) => { urls.push(url); seen.add(url); onError?.(new Error('offline (test)')); };
GLTFLoader.prototype.load = function (url, _onLoad, _onProgress, onError) { fail(url, onError); };
OBJLoader.prototype.load = function (url, _onLoad, _onProgress, onError) { fail((this.path || '') + url, onError); };
MTLLoader.prototype.load = function (url, _onLoad, _onProgress, onError) { fail((this.path || '') + url, onError); };

const quietly = async (fn) => {
  const warn = console.warn, info = console.info;
  console.warn = () => {}; console.info = () => {};
  try { return await fn(); } finally { console.warn = warn; console.info = info; }
};
const stubAssets = () => ({ geo: { stunt: { sedan: { occupant: {} } } }, mat: {} });
const fileOf = (id) => BODIES[id].file;

globalThis.location = { search: '?oldcars' };
const old = await import('../src/world/vendorCars.js?oldcars');   // the same file with the switch on
delete globalThis.location;

test('a default boot downloads no car and builds every style that can spawn, the cruiser included', async () => {
  assert.deepEqual(bootBodyIds(), []);
  const styles = bootStyles().map(([k]) => k);
  for (const k of ['sedan', 'hatch', 'suv', 'van', 'wagon', 'pickup', 'taxi', 'police', 'sports', 'sports2', 'cab', 'bus']) assert.ok(styles.includes(k), k);
  urls.length = 0;
  const assets = stubAssets(), got = await quietly(() => loadVendorCars(assets));
  assert.deepEqual(urls, []); assert.equal(got.length, styles.length);
  for (const k of styles) assert.ok(assets.geo.stunt[k].body?.attributes && assets.geo.stunt[k].lodBody, k);
});

test('?oldcars: the spawnable CC0 fleet, no file of a style that cannot spawn', async () => {
  const ids = old.bootBodyIds();
  assert.ok(ids.includes(old.KENNEY_CARS.police) && ids.includes('q-normal1'));
  urls.length = 0;
  await quietly(() => old.loadVendorCars(stubAssets()));
  assert.ok(urls.length > 0, 'it asked for the fleet');
  const allowed = new Set(ids.map(fileOf));
  for (const u of urls) assert.ok(allowed.has(u.split('/').pop().replace(/\.(glb|obj|mtl)$/, '')), `${u} belongs to a spawnable style`);
});

test('the hero skin shares its single request with the preload', async () => {
  urls.length = 0;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 1.9));
  new THREE.Group().add(hull);
  const hero = { userData: { hull } };
  await assert.rejects(preloadBody('k-sedan'), /offline/);
  assert.equal(urls.length, 1);
  const ok = await quietly(() => loadHeroSkin(stubAssets(), hero, 'k-sedan'));
  assert.equal(ok, false, 'the stub loader fails it');
  assert.deepEqual(urls, ['/models/vendor/kenney/cars/sedan.glb']);
});

test('a garage fit keeps the old body on while the new one loads (here it never lands: the load fails)', async () => {
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  try {
    const { Garage } = await import('../src/game/garage.js');
    const root = new THREE.Group(), shell = new THREE.Group(), hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 1.9));
    shell.add(hull); root.add(shell);
    const skin = new THREE.Group(); root.add(skin);
    const hero = { userData: { hull, skin } };
    const flashes = [];
    const garage = new Garage({ cash: 0, persist() {} }, stubAssets(), hero, null, { flash: (m) => flashes.push(m) });
    await quietly(() => garage.wear('k-suv-x'));
    assert.equal(hero.userData.skin, skin, 'the old skin is still the skin');
    assert.equal(skin.parent, root, 'and still on the car');
    assert.deepEqual(flashes, ['GARAGE CLOSED']);
  } finally { delete globalThis.localStorage; }
});

test('nothing from the model site is left: no body, no file, no name for sale', async () => {
  const { existsSync, readFileSync, readdirSync } = await import('node:fs'), { CATALOGUE } = await import('../src/game/garage.js');
  assert.ok(!existsSync('public/models/vendor/sketchfab')); assert.ok(!Object.keys(BODIES).some((id) => id.startsWith('s-'))); assert.ok(!CATALOGUE.some((c) => c.file.startsWith('s-')));
  for (const f of readdirSync('src', { recursive: true })) if (/\.js$/.test(f)) assert.ok(!readFileSync('src/' + f, 'utf8').includes('vendor/sketchfab'), f);
});
