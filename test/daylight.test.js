import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYS, SUNRISE, SUNSET, lampsAt, lightAt, lightFrom } from '../src/game/daylight.js';

const flat = (o) => Object.entries(o).filter(([k]) => !['h', 'moon', 'sun'].includes(k)).flatMap(([k, v]) => [].concat(v).map((x, i) => [k + i, x]));
test('nothing jumps: a game minute never changes the light by more than an eye would forgive', () => {
  let was = flat(lightAt(0));
  for (let m = 1; m <= 1440; m++) { const now = flat(lightAt(m / 60)); now.forEach(([k, v], i) => assert.ok(Number.isFinite(v) && Math.abs(v - was[i][1]) < 0.09, `${k} at ${(m / 60).toFixed(2)}: ${was[i][1]} -> ${v}`)); was = now; }
  assert.deepEqual(Object.keys(KEYS[3]), Object.keys(KEYS[0]));
});
test('the light turns round only while it is out, and is never level with the road after dark', () => {
  assert.ok(lightAt(SUNSET).sunI < 1e-6 && lightAt(SUNRISE).sunI < 1e-6);
  let a = lightFrom(0, {}), n = 0;
  for (let m = 1; m < 1440; m++) {
    const h = m / 60, b = lightFrom(h, {}), l = lightAt(h), len = (v) => Math.hypot(v.x, v.y, v.z), turn = Math.acos(Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / len(a) / len(b)));
    if (turn > 0.06) { n++; assert.ok(l.sunI < 0.08, `turned ${turn.toFixed(2)} at ${h.toFixed(2)} with ${l.sunI.toFixed(2)} on`); }
    if (l.moon) assert.ok(b.y / len(b) > 0.7, 'the moon is high'); else assert.ok(b.y > 0);
    a = b;
  }
  assert.equal(n, 2);
});
test('a road can be seen at every hour, and the night is still the darkest of them', () => {
  const lum = (c) => 0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2], road = (h) => { const l = lightAt(h), v = lightFrom(h, {}); return lum(l.sun) * l.sunI * v.y / Math.hypot(v.x, v.y, v.z) + lum(l.sky) * l.fillI; };
  for (let h = 0; h < 24; h += 0.1) assert.ok(road(h) > 0.2, `${h.toFixed(1)}: ${road(h).toFixed(3)}`);
  assert.ok(road(0) < road(12) / 4 && road(0) < road(18.6) && road(0) < road(7));
});
test('blue overhead and fire on the skyline at sunset; ink at night; the lamps follow', () => {
  const s = lightAt(19.3), m = lightAt(6.2), n = lightAt(23);
  for (const l of [s, m]) { assert.ok(l.zen[2] > l.zen[0] * 2, 'blue overhead'); assert.ok(l.hor[0] > l.hor[2] * 2, 'warm at the edge'); }
  assert.ok(Math.max(...n.zen) < 0.035 && Math.max(...n.hor) < 0.09);
  assert.equal(lampsAt(12), 0); assert.equal(lampsAt(0), 1); assert.equal(lampsAt(22), 1); assert.ok(lampsAt(19) > 0.4 && lampsAt(6) > 0.4);
});
