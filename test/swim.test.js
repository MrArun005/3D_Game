import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { SwimBody, handAt, OUT_OF_WATER } from '../src/game/swim.js';
import { PARENTS } from '../src/world/humanSkeleton.js';
import { OnFoot } from '../src/game/onfoot.js';
import { WATER_Y } from '../src/world/spans.js';

const skeleton = JSON.parse(readFileSync(new URL('../public/models/humans/skeleton.json', import.meta.url)));
const PEOPLE = Array.isArray(skeleton) ? skeleton : skeleton.variants ?? skeleton.people ?? Object.values(skeleton);
/** World joints of a pose in the body frame. */
function joints(off, set) {
  const q = new Float64Array(24 * 4); for (let i = 0; i < 24; i++) q[i * 4 + 3] = 1; const h = [...off[0]];
  const W = Object.assign(new SwimBody(), { on: 1, go: 1, surface: .46 }, set); W.apply(q, h, off);
  const R = [], P = [];
  for (let j = 0; j < 22; j++) { const l = new Quaternion().fromArray(q, j * 4); if (PARENTS[j] < 0) { R[j] = l; P[j] = new Vector3(...h); } else { const p = PARENTS[j]; R[j] = R[p].clone().multiply(l); P[j] = new Vector3(...off[j]).applyQuaternion(R[p]).add(P[p]); } }
  return { P, q };
}
test('a hand goes round without a jump, and is in the air only on the way back', () => {
  let b = handAt(0); for (let i = 1; i <= 400; i++) { const c = handAt(i / 400); assert.ok(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) < 0.03, `at ${i / 400}`); b = c; }
  assert.ok(handAt(.79)[1] > 0.2 && handAt(.4)[1] < -.6); assert.ok(OUT_OF_WATER[0] < .79 && OUT_OF_WATER[1] > .79);
});
test('every body lies along the water at the crawl and stands in it when it stops', () => {
  assert.ok(PEOPLE.length >= 12);
  for (const who of PEOPLE) for (let i = 0; i < 16; i++) {
    const c = joints(who.offsets, { u: i / 16, t: i }), head = c.P[5], foot = c.P[16];
    for (const v of c.q) assert.ok(Number.isFinite(v));
    assert.ok(head.x - foot.x > 1.1 && Math.abs(head.y - foot.y) < 0.45, `flat: ${head.y} ${foot.y}`);
    assert.ok(Math.abs(head.y - .46) < 0.3, `head at the surface ${head.y}`);
    for (const j of [16, 20]) assert.ok(c.P[j].y < .46 + .2, `foot in the water ${c.P[j].y}`);
    const t = joints(who.offsets, { go: 0, t: i * .3 }); assert.ok(t.P[5].y > .46 - .02 && t.P[5].y - t.P[16].y > 0.9, 'upright, chin out'); assert.ok(t.P[2].y < .46, 'chest under');
  }
});
test('the arms take turns: one is ahead while the other is behind', () => {
  const o = PEOPLE[0].offsets; const a = joints(o, { u: 0 }), b = joints(o, { u: .5 });
  assert.ok(a.P[13].x - a.P[9].x > .4 && b.P[9].x - b.P[13].x > .4);
});
test('a hand goes in twice a stroke, and only at the crawl', () => {
  const W = new SwimBody(), seen = []; for (let i = 0; i < 600; i++) { const h = W.update(1 / 60, true, 1.45, false, .46); if (h) seen.push(h); }
  assert.ok(seen.length >= 8 && seen.length <= 14); for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1]);
  for (let i = 0; i < 300; i++) W.update(1 / 60, true, 0, false, .46); assert.ok(W.go < 0.02); assert.equal(W.update(1 / 60, true, 0, false, .46), null);
});
test('off a bridge: one splash, under, and up again', () => {
  const f = Object.assign(Object.create(OnFoot.prototype), new OnFoot({ add() {} }, { character: { ready: false, update() {} } })); f.active = true; f.x = f.z = 0; f.y = 6; f.vy = 0; f.isGrounded = false;
  const splashes = []; f.onSplash = (x, z, v) => splashes.push(v); let low = 9;
  for (let i = 0; i < 480; i++) { f.update({}, 1 / 60, null, null, () => 0, () => true); low = Math.min(low, f.y); }
  assert.equal(splashes.length, 1); assert.ok(splashes[0] > 6); assert.ok(low < WATER_Y - .8 && low > WATER_Y - 2.2, `${low}`); assert.ok(Math.abs(f.y - (WATER_Y - .46)) < .05, `${f.y}`);
});
