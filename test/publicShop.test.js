import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
/* The public edition (VITE_HOSTED=1): vite writes import.meta.env into a build, here a hook does. */
registerHooks({
  resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c),
  load(url, c, next) { const r = next(url, c); if (url.includes('/src/') && r.source) { const s = String(r.source); if (s.includes('import.meta.env')) r.source = s.replaceAll('import.meta.env', "({ VITE_HOSTED: '1' })"); } return r; },
});
let saved = {};
globalThis.localStorage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = String(v); } };
const { HOSTED, DEFAULT_BODY, tooHeavy, BODIES } = await import('../src/world/vendorCars.js');
const { Garage, CATALOGUE, PHONE_CARS, RACE_CAR, RACE_CLASS, RACE_NAME, inGarage, carTag, carName } = await import('../src/game/garage.js');
const { sedans } = await import('../src/vehicle/sedans.js');
const { street } = await import('../src/vehicle/bodySpecs.js');
const { CommandEngine } = await import('../src/game/commands.js');

const BRAND = /corvette|camaro|porsche|ferrari|f40|monza|gt3|c6\.?r|zr1|zl1/i;
const make = (cash = 0) => { const said = [], jobs = { cash, persist() {} }, hud = { flash: (t) => said.push(t) }, hero = { userData: {} }; return { said, jobs, hud, g: new Garage(jobs, {}, hero, null, hud) }; };

test('the public edition offers and names only cars it has', () => {
  assert.equal(HOSTED, true);
  for (const id of [...PHONE_CARS.map((c) => c.id), ...RACE_CLASS, RACE_CAR, DEFAULT_BODY]) {
    assert.ok(inGarage(id), `${id} is not in the garage`);
    assert.ok(Object.hasOwn(sedans, id) || (BODIES[id] && BODIES[id].src !== 's') || Object.hasOwn(street, id), `${id} has no body here`);
  }
  for (const c of PHONE_CARS) { assert.equal(c.name, CATALOGUE.find((k) => k.file === c.id).name); assert.equal(c.cost, CATALOGUE.find((k) => k.file === c.id).price, 'one price for a car'); }
  assert.ok(PHONE_CARS.some((c) => c.cost > 0) && PHONE_CARS.some((c) => c.cost === 0));
  for (const t of [RACE_NAME, ...PHONE_CARS.map((c) => c.name), ...CATALOGUE.flatMap((c) => [c.name, carTag(c.file)]), ...Object.keys(BODIES).flatMap((id) => [carTag(id), carName(id)])]) assert.ok(!BRAND.test(t), t);
});

test('a car it does not have costs nothing and changes nothing', async () => {
  const { g, jobs } = make(90000), was = g.fitted;
  for (const id of ['s-corvette-zr1', 's-camaro-patrol', 's-corvette-c6r', 's-porsche-gt3r', 'nonsense']) {
    assert.equal(await g.buyCar(id, null, 25000), false);
    assert.ok(!g.owned.has(id)); await g.wear(id); assert.equal(g.fitted, was);
  }
  assert.equal(jobs.cash, 90000);
});

test('an old save that owns one drives a real car, and gets the price back once', () => {
  saved = { 'hb.body': 's-corvette-zr1', 'hb.garage': JSON.stringify(['q-sports', 's-corvette-zr1', 's-camaro-patrol', 's-corvette-c6r', 'q-suv']) };
  assert.ok(tooHeavy('s-corvette-zr1'), 'main.js does not boot in it either');
  const a = make(100);
  assert.equal(a.g.fitted, DEFAULT_BODY); assert.equal(a.jobs.cash, 43100); assert.match(a.said[0], /^\+\$43,000/);
  assert.ok(a.g.owned.has('h-suv') && a.g.owned.has(DEFAULT_BODY)); assert.ok(![...a.g.owned].some((id) => id.startsWith('s-')));
  assert.equal(make(0).jobs.cash, 0, 'refunded again');
  saved = { 'hb.garage': JSON.stringify(['q-sports', 's-porsche-gt3r', 's-corvette-c6r']) };
  assert.equal(make(0).jobs.cash, 0, 'those two were given, not sold'); saved = {};
});

test('/car and /help know the same cars', () => {
  const posts = [], asked = [], e = new CommandEngine({ chat: { post: (c, t) => posts.push(t) }, switchCar: (id) => { asked.push(id); return true; } });
  for (const line of ['/help', '/racecar', '/gt3', '/car', '/car zr1', '/car vela', '/car h-suv']) e.execute(line);
  assert.deepEqual(asked, [RACE_CAR, RACE_CAR, 'vela-gt', 'h-suv']);
  for (const p of posts) assert.ok(!BRAND.test(p), p);
});

test('nothing sells a toy car any more, and a save that wears one gets the drawn car', () => {
  assert.ok(CATALOGUE.every((c) => !/^[qk]-/.test(c.file)));
  for (const [was, now] of [['q-sports', 'riva-6'], ['q-suv', 'h-suv'], ['k-truck', 'drayman'], ['q-cop', 'h-police']]) {
    saved = { 'hb.body': was, 'hb.garage': JSON.stringify([was]) }; const { g } = make(); assert.equal(g.fitted, now); assert.ok(g.owned.has(now) && !g.owned.has(was));
  } saved = {};
});
