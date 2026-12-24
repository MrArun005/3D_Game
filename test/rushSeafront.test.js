import { test } from 'node:test';
import assert from 'node:assert/strict';
import { street } from '../tools/sim/police.mjs';
import { rushLine, onLine, findOn, purse } from '../src/game/rush.js';
import { HOTELS, hotelSolids, kerb, onFront } from '../src/world/seafront.js';
import { railRoute } from '../src/world/railRoute.js';
import { firstPlaces } from '../src/game/firstTrain.js';
import { darkAt, glowGeometry } from '../src/world/seafrontGlow.js';
import { into } from '../src/world/railPlan.js';
const d = street().district, S = railRoute(d).sands, inside = (h, u, v) => { const c = Math.cos(h.a), s = Math.sin(h.a), x = u - h.u, y = v - h.v; return Math.abs(x * c + y * s) < h.hw && Math.abs(-x * s + y * c) < h.hd; };

test('Bike Rush: the lap lies on the road from end to end, and you are found on it wherever you ride', () => {
  const L = rushLine(d); assert.ok(L.length_ > 1500, `${L.length_}`);
  let off = 0, n = 0; for (let s = 0; s < L.length_; s += 12) { const p = onLine(L, s, 0); n++; off += d.tarmacDepth(p.x, p.z) > 0; const q = findOn(L, p.x, p.z, s, 70, {}); assert.ok(Math.abs(q.s - s) < 6, `${s} found at ${q.s}`); assert.ok(q.far < 3); }
  assert.ok(off / n < 0.03, `${off} of ${n} points are off the road`);
});
test('Bike Rush pays more for a better place, and never nothing', () => {
  const p = [1, 2, 3, 4].map((k) => purse(k, 1000)); for (let i = 1; i < 4; i++) assert.ok(p[i - 1] > p[i], p.join()); assert.ok(p[3] > 0); assert.ok(purse(1, 5000) > p[0]);
});
test('the seafront: no two hotels in each other, every door on the terrace, and the story stands in the open', () => {
  const H = hotelSolids(); assert.equal(H.length, HOTELS.length); assert.ok(HOTELS.length >= 14); assert.equal(new Set(HOTELS.map((h) => h.name)).size, HOTELS.length);
  for (let i = 1; i < H.length; i++) assert.ok(H[i].u - H[i - 1].u > (H[i].hw + H[i - 1].hw) * 0.97, `${HOTELS[i - 1].name} and ${HOTELS[i].name}`);
  for (const h of HOTELS) assert.ok(onFront(h.u, h.v - 1), h.name);
  const P = firstPlaces(d); for (const k of ['cafe', 'meridian', 'hut']) { const [u, v] = into(S, P[k].x, P[k].z); assert.ok(!H.some((h) => inside(h, u, v)), `${k} is in a hotel`); assert.ok(v > kerb(u), `${k} is not on the front`); }
});
test('the neon lights the walls it hangs on: every pool on a wall lies just in front of that wall, round the bend too, and only after dark', () => {
  const p = glowGeometry().attributes.position, n = glowGeometry().attributes.normal; let walls = 0;
  for (let i = 0; i < p.count; i++) if (Math.abs(n.getY(i)) < 0.5) { walls++; const u = p.getX(i), v = p.getZ(i), d = Math.min(...HOTELS.map((h) => { const c = Math.cos(h.a), s = Math.sin(h.a), x = u - h.u, y = v - h.v; return Math.abs(x * c + y * s) < h.w / 2 ? Math.abs(-x * s + y * c - 0.05) : 9; })); assert.ok(d < 0.03, `${d} m off the wall at ${u}`); }
  assert.equal(walls, HOTELS.length * 12); assert.equal(darkAt(12), 0); assert.equal(darkAt(23), 1); assert.equal(darkAt(3), 1); assert.equal(darkAt(8), 0);
});
