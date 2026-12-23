import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
let saved = {};
globalThis.localStorage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = String(v); } };
const { Garage, carTag, CATALOGUE } = await import('../src/game/garage.js');
const { KENNEY_CARS } = await import('../src/world/vendorCars.js');
const { clockText } = await import('../src/game/commands.js');

test('every car you can take from the street has its own name over the speedometer', () => {
  for (const [style, id] of Object.entries(KENNEY_CARS)) { const t = carTag(id); assert.ok(t && t !== 'CAR', style); if (id !== 's-camaro-350') assert.notEqual(t, carTag('s-camaro-350'), style); }
  assert.ok(carTag('h-saloon').startsWith(CATALOGUE.find((c) => c.file === 'h-saloon').name)); assert.ok(carTag('l-cab').startsWith('BLACK CAB'));
  const hud = { flash() {} }, g = new Garage({ cash: 0, persist() {} }, {}, { userData: {} }, null, hud);
  assert.equal(hud.garage, g, 'the HUD reads what is fitted');
  assert.ok(CATALOGUE.every((c) => carTag(c.file)));
});

test('money taken reads -$500, money given +$500', () => {
  const said = [], g = new Garage({ cash: 900, persist() {} }, {}, { userData: {} }, null, { flash: (t) => said.push(t) });
  g.addCash(-500, 'HOSPITAL'); g.addCash(1500, 'X'); assert.deepEqual(said, ['-$500 · HOSPITAL', '+$1,500 · X']);
});

test('the city clock is written as a time', () => {
  assert.deepEqual([13, 13.5, 0, 24, 6.25, 23.999].map(clockText), ['13:00', '13:30', '00:00', '00:00', '06:15', '00:00']);
});
