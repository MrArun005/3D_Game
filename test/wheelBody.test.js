import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NB, NJ, restPositions, writePalette } from '../src/world/humanSkeleton.js';
import { RideBody } from '../src/game/rideBody.js';
import { isOpen, wheelSpec } from '../src/game/wheelBody.js';
import { classics } from '../src/vehicle/bodySpecs.js';
const { people } = JSON.parse(readFileSync(new URL('../public/models/humans/skeleton.json', import.meta.url)));
test('the open car has somebody at the wheel: sat in the seat, both hands on the rim, eyes over the bonnet, whoever you are and whichever way you steer', () => {
  const id = 'lumen-t', s = classics[id]; assert.ok(isOpen(id)); assert.ok(!isOpen('riva-6')); assert.ok(!isOpen('nothing'));
  for (const who of people) for (const steer of [-0.9, 0, 0.6]) {
    const B = wheelSpec(id), R = new RideBody(who, 1, B), q = new Float32Array(96), h = new Float32Array(3), J = new Float32Array(NJ * 3), at = (j) => [J[j * 3], J[j * 3 + 1], J[j * 3 + 2]]; for (let i = 3; i < 96; i += 4) q[i] = 1;
    Object.assign(R.bike, { steer, lean: 0, pitch: 0, crank: 0 }); R.apply(q, h); writePalette(q, who.offsets, restPositions(who.offsets), h[0], h[1], h[2], new Float32Array(NB * 12), 0, J); const n = `${who.name} ${steer}`;
    assert.ok(q.every(Number.isFinite) && h.every(Number.isFinite), n);
    const [ax, ay] = B.axis, [wx, wy] = B.top; for (const j of [9, 13]) { const [x, y, z] = at(j), d = [x - wx, y - wy, z], along = d[0] * ax + d[1] * ay, r = Math.hypot(d[0] - along * ax, d[1] - along * ay, d[2]); assert.ok(r > 0.1 && r < 0.27 && Math.abs(along) < 0.17, `${n}: wrist ${r.toFixed(2)} from the column, ${along.toFixed(2)} off the wheel`); }
    const head = at(5), hip = at(0), chest = at(3); assert.ok(hip[1] > 0.45 && hip[1] < 0.75, `${n}: hips at ${hip[1]}`); assert.ok(head[1] > s.fit.cowl[1] + 0.12 && head[1] < s.roof + 0.05, `${n}: head at ${head[1]}`); assert.ok(chest[0] < wx - 0.2, `${n}: chest in the wheel`); assert.ok(Math.abs(head[0]) < 0.35, `${n}: head ${head[0]} from the seat`);
    for (const j of [16, 20]) assert.ok(at(j)[1] > 0.2, `${n}: a foot through the floor at ${at(j)[1]}`);
    for (const j of [15, 19]) assert.ok(at(j)[1] < wy + 0.02, `${n}: a knee through the wheel, ${at(j)}`);
  }
});
