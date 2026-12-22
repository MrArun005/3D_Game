import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { District } from '../src/world/district.js';
import { bayPlan, bayAt, HL, WALLS, BLOCK, REACH, displayFile } from '../src/world/showroom.js';
import { CATALOGUE } from '../src/game/garage.js';
import { sedans } from '../src/vehicle/sedans.js';
import { LANDMARKS } from '../src/game/commands.js';
import { makePlayArea, COMPACT_POLY } from '../src/world/playArea.js';

const files = CATALOGUE.map((c) => c.file).filter((f) => f in sedans || f.startsWith('s-'));
const bays = bayPlan(files);

test('every player car has its own bay, clear of its neighbours, the walls and the aisle', () => {
  assert.equal(files.length, 17); assert.ok(files.length <= 25, 'one plate each in the atlas');
  assert.equal(new Set(bays.map((b) => b.x + ',' + b.z)).size, 17);
  for (const b of bays) {
    for (const o of bays) if (o !== b && o.row === b.row) assert.ok(Math.abs(o.x - b.x) >= 3.6, 'room to open a door');
    assert.ok(Math.abs(b.z) - 2.45 > 4.5, 'the nose stays out of the aisle');
    for (const w of WALLS) assert.ok(Math.abs(b.x - w.x) > w.hw + 1.1 || Math.abs(b.z - w.z) > w.hd + 2.45, 'not in a wall');
    // nose (+X, turned by yaw) points at the aisle
    assert.ok(-Math.sin(b.yaw) * b.row < -0.99);
  }
});

test('from the aisle you are offered the car beside you, never the one you are driving', () => {
  for (const b of bays) assert.equal(bayAt(bays, b.x, b.row * 2.6, null), b, b.file);
  assert.equal(bayAt(bays, bays[0].x, bays[0].z, bays[0].file)?.file === bays[0].file, false);
  assert.equal(bayAt(bays, 0, 0, null), null, `mid aisle is over ${REACH} m from every bay`);
});

test('the display copies are light and complete', () => {
  let total = 0;
  for (const f of files) {
    const p = 'public' + displayFile(f), b = readFileSync(p), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
    const prims = g.meshes.flatMap((m) => m.primitives), tris = prims.reduce((s, q) => s + g.accessors[q.indices].count / 3, 0);
    assert.ok(tris < 40e3 && prims.length <= 9, `${f}: ${tris} triangles, ${prims.length} draws`);
    for (const q of prims) assert.ok(q.attributes.TEXCOORD_0 !== undefined, `${f}: UVs`);
    total += statSync(p).size;
  }
  assert.ok(total < 10e6, `${total} bytes`);
});

test('the building stands on an empty lot in the compact city, off every road, and /tp garage lands on its apron', () => {
  const d = new District(JSON.parse(readFileSync('public/halstead-bay.district.json')), { play: 'compact' });
  const b = d.blocks.find((q) => q.id === BLOCK), ca = Math.cos(b.angle), sa = Math.sin(b.angle);
  assert.equal(d.buildingsOf(BLOCK).length, 0);
  const at = (x, z) => [b.x + (x - 26) * ca - (z - 25) * sa, b.y + (x - 26) * sa + (z - 25) * ca];
  const area = makePlayArea(COMPACT_POLY);
  for (const x of [-HL, 0, HL]) for (const z of [-10.8, 0, 10.8]) {
    const [wx, wz] = at(x, z);
    assert.ok(d.tarmacDepth(wx, wz) > 3 && area.contains(wx, wz), `${x},${z}`);
  }
  const g = LANDMARKS.garage, [wx, wz] = at(-25.5, 0);
  assert.ok(Math.hypot(g.x - wx, g.z - wz) < 1.5, `${wx} ${wz}`);
});

test('N in front of a car takes it, and its bay empties; pointing at nothing takes nothing', async () => {
  const { Garage } = await import('../src/game/garage.js');
  const said = [], g = Object.create(Garage.prototype);
  Object.assign(g, { hud: { flash: (t) => said.push(t) }, fitted: 's-camaro-350', owned: new Set(['riva-6']), cursor: 0, browsing: false });
  g.point('riva-6'); assert.equal(CATALOGUE[g.cursor].file, 'riva-6'); assert.ok(g.browsing); assert.match(said.at(-1), /N TO DRIVE/);
  g.point('s-monza'); assert.match(said.at(-1), /\$4,500 · N TO BUY/);
  g.point(null); assert.equal(g.browsing, false); assert.equal(CATALOGUE[g.cursor].file, 's-camaro-350');
});

test('the walls stop a car and the aisle does not', async () => {
  const { resolveBoxes } = await import('../src/vehicle/collision.js');
  const boxes = WALLS.map((w) => ({ ...w, angle: 0, height: 6 }));
  const drive = (x, z, yaw, v) => {
    const car = { x, z, yaw, vx: Math.cos(yaw) * v, vz: -Math.sin(yaw) * v, yawRate: 0, speed: v, y: 0.6, impact: 0 };
    for (let i = 0; i < 600; i++) { car.x += Math.cos(yaw) * v / 120; car.z -= Math.sin(yaw) * v / 120; resolveBoxes(car, boxes); }
    return car;
  };
  assert.ok(drive(0, 0, -Math.PI / 2, 15).z < 10.75, 'held by the brick wall');
  assert.ok(drive(-29, 0, 0, 15).x > 40, 'straight through the two openings');
});
