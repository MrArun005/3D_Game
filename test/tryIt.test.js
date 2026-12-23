import { registerHooks } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
/** "Try it now" on the pause menu: somebody who does only what the line says does a backflip, and swims. */
const { TryIt, SAY, THUMB, TRIES, RIVER, RUN_UP, besideRunUp } = await import('../src/game/tryIt.js');
const { Bicycle } = await import('../src/vehicle/bicycle.js');
const { BikeRamps, RAMPS } = await import('../src/world/bikeRamps.js');
const { District } = await import('../src/world/district.js');
const { inBuilding } = await import('../src/world/frontage.js');
const D = 1 / 60, district = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url))));
const F = { foot: true, riding: false, air: false, flip: 0, crashed: false, wet: false, speed: 0, fast: false, gone: 0 };

/** Does what it reads, `late` seconds after reading it. */
function follow(late) {
  const R = new BikeRamps(null, () => 0, [{ x: RUN_UP, z: 0, yaw: 0 }]), W = { ground: () => 0, ramp: R.at }, b = new Bicycle('trail'), t = new TryIt(), said = [], queue = [];
  b.reset(0, 0, 0, 0); t.start('stunts'); assert.equal(t.update(D, F), 'geton');
  let doing = null;
  for (let s = 0; s < 14 && t.kind; s += D) {
    const step = t.update(D, { ...F, riding: !b.crashed, ramp: b.rf > 0.02, air: !!b.air, flip: b.flip, crashed: !!b.crashed }); if (step !== said.at(-1)) { said.push(step); queue.push([s + late, step]); }
    while (queue.length && queue[0][0] <= s) doing = queue.shift()[1];
    if (['landed', 'crash', 'flat'].includes(step)) break;
    const go = doing === 'ride'; b.update(D, { pedal: go ? 1 : 0, sprint: go, steer: b.v > 1.5 && !b.air ? R.aim(b.x, b.z, b.yaw) : 0, brake: doing === 'flip' ? 1 : 0 }, W);
  }
  return said;
}
test('reading the line and doing it, as fast as people do, lands a backflip', () => {
  for (const late of [0, 0.15, 0.3, 0.45, 0.6]) assert.deepEqual(follow(late), ['ride', 'flip', 'landed'], `${late}`);
});
test('swimming: the keys in turn, each until you have done it; the line goes when you climb out', () => {
  const t = new TryIt(); t.start('swim'); assert.equal(t.update(D, F), null); const wet = { ...F, wet: true }, go = (f, s) => { let r; for (let i = 0; i < s / D; i++) r = t.update(D, f); return r; };
  assert.equal(go(wet, 1), 'swim'); assert.equal(go({ ...wet, speed: 1.5 }, 3), 'fast'); assert.equal(go({ ...wet, speed: 3, fast: true }, 2.5), 'out'); assert.equal(go(F, 1), null); assert.equal(t.kind, null);
});
test('getting in a car or going far away ends it', () => { for (const f of [{ foot: false }, { gone: 200 }]) { const t = new TryIt(); t.start('stunts'); assert.equal(t.update(D, { ...F, ...f }), null); assert.equal(t.kind, null); } });
test('every step has words for keys and for a thumb', () => { for (const k in SAY) { assert.ok(THUMB[k], k); for (const l of SAY[k]) assert.equal(l.length, 2); } assert.equal(TRIES.length, 3); });
test('where it puts you is a free place: the run-up is open ground, the river is water', () => {
  const r = RAMPS[0], p = besideRunUp(r); assert.ok(!inBuilding(district, p.x, p.z)); assert.ok(Math.hypot(p.x - r.x, p.z - r.z) < RUN_UP + 1.5);
  for (let d = 0; d <= RUN_UP + 1; d++) assert.ok(!inBuilding(district, r.x - Math.cos(r.yaw) * d, r.z + Math.sin(r.yaw) * d), `${d}`);
  for (let a = 0; a < 6.3; a += 0.8) assert.ok(district.inWater(RIVER.x + 3 * Math.cos(a), RIVER.z + 3 * Math.sin(a)));
});
