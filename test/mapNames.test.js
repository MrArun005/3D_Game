import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const { northMark } = await import('../src/ui/hud.js');
const { placeAt } = await import('../src/world/placeNames.js');
const { District } = await import('../src/world/district.js');
const { railRoute, sandsPoly } = await import('../src/world/railRoute.js');

test('the N keeps clear of the clock and of the place name all the way round, and never jumps', () => {
  let was = northMark(0, 210);
  for (let a = 0; a <= 6.3; a += 0.01) {
    const [x, y] = northMark(a, 210); assert.ok(y - 6 > 20 && y + 6 < 192, `${x},${y}`); assert.ok(Math.hypot(x - was[0], y - was[1]) < 2); was = [x, y];
  }
});

test('the place is the one you are in, to the end of the railway', () => {
  const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url)))), route = railRoute(d), rail = { route, at: null, place: null };
  d.railEnd = sandsPoly(route); const at = (s, o = 0) => { const p = route.line.at(s, o); return placeAt(d, rail, p.x, p.z); };
  assert.equal(at(100), 'LITTLE TOKYO');
  for (let s = 620; s < route.line.length - 130; s += 20) assert.notEqual(at(s), 'LITTLE TOKYO', `at ${s}`);
  assert.equal(at(1500, 60), 'HARBOUR LINE'); assert.equal(at(route.line.length + 20), 'HALSTEAD SANDS');
  const [bx, bz] = [3712 + 30 * route.sands.c - 60 * route.sands.s, 2160.1 + 30 * route.sands.s + 60 * route.sands.c]; assert.equal(placeAt(d, rail, bx, bz), 'HALSTEAD SANDS', 'the sand');
  rail.place = { name: 'KINGSWAY NORTH' }; assert.equal(at(100), 'KINGSWAY NORTH'); rail.place = null; rail.at = 'car'; rail.ride = { id: 'metro' }; assert.equal(at(1500), 'BAY METRO');
  assert.equal(placeAt(d, null, 2230, 1441), 'LITTLE TOKYO', 'without a railway');
});
