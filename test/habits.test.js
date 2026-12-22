import test from 'node:test';
import assert from 'node:assert/strict';
import { Habits, HABITS, HABIT_NAMES, channel } from '../src/game/habits.js';
import { BODY_MARKS } from '../src/game/bodyMarks.js';
import { bodies } from '../tools/sense/body.mjs';
import { measure, faults, clips } from '../tools/sense/motion.mjs';
import { samplePose, NJ } from '../src/world/humanSkeleton.js';

const { people } = await bodies(), who = (n) => people.find((p) => p.name === n);
const pose = () => { const q = new Float32Array(NJ * 4), h = new Float32Array(3); for (let i = 3; i < q.length; i += 4) q[i] = 1; samplePose(clips.idle, 0.7, null, 0, 0, q, h); return [q, h]; };

test('every body has every mark a habit reaches for', () => {
  assert.equal(people.length, 12);
  for (const p of people) for (const n of HABIT_NAMES) for (const g of [HABITS[n].R, HABITS[n].L].flat()) if (typeof g?.at === 'string') assert.ok(BODY_MARKS[p.name]?.[g.at], `${p.name} ${g.at}`);
});

/* The hand arrives, on the skin and not through it, at a speed a person moves at.
   All thirty on all twelve bodies: node tools/sense/motion.mjs --all (about two minutes). */
const HARD = { marcus: ['scratch_crotch', 'hitch_trousers', 'stretch', 'scratch_head'], yuki: ['scratch_crotch', 'sore_back', 'yawn'], raj: ['scratch_ribs', 'hands_on_hips'] };
for (const [n, list] of Object.entries(HARD)) test(`what a person can do: ${n}`, () => {
  for (const h of list) assert.deepEqual(faults(measure(who(n), h, { step: 1 / 60 })), [], h);
});

test('it starts from the clip and gives the body back exactly', () => {
  for (const n of HABIT_NAMES) {
    const H = new Habits(who('marcus'), 4); H.start(n);
    for (const t of [0, H.T]) { const [q, h] = pose(), was = [...q, ...h]; H.t = t; H.apply(q, h); const now = [...q, ...h]; for (let j = 0; j < 24; j++) { let same = 0, flip = 0; for (let k = 0; k < 4; k++) { same = Math.max(same, Math.abs(now[j * 4 + k] - was[j * 4 + k])); flip = Math.max(flip, Math.abs(now[j * 4 + k] + was[j * 4 + k])); } assert.ok(Math.min(same, flip) < 1e-3, `${n} joint ${j} at ${t}`); } }
  }
});

test('called away: the hand is off within a third of a second, and a walker keeps walking', () => {
  const H = new Habits(who('emma'), 2); H.start('scratch_head');
  for (let i = 0; i < 30; i++) H.update(1 / 60, true);
  let n = 0; while (H.update(1 / 60, false) && n < 100) n++;
  assert.ok(n < 20, `${n} frames`);
  H.start('hands_on_hips'); for (let i = 0; i < 20; i++) H.update(1 / 60, true, true);
  assert.equal(H.busy, false);
});

test('picked by what fits: no rain, no looking up; cold hands only in the cold; never twice running', () => {
  const H = new Habits(who('omar'), 9), seen = new Set();
  for (let i = 0; i < 900; i++) { const n = H.pick(false, {}); assert.notEqual(n, H.last); seen.add(n); H.last = n; }
  assert.ok(!seen.has('look_up') && !seen.has('rub_hands'));
  assert.equal(seen.size, HABIT_NAMES.filter((n) => !HABITS[n].when && HABITS[n].w).length);
  for (let i = 0; i < 300; i++) assert.ok(HABITS[H.pick(true, { rain: true, cold: true })].walk);
});

test('same seed, same nerves', () => {
  const run = () => { const H = new Habits(who('leo'), 5), out = []; for (let i = 0; i < 6000; i++) { const b = H.name; H.update(1 / 30, true); if (H.name && H.name !== b) out.push(H.name); } return out; };
  const a = run(); assert.deepEqual(a, run()); assert.ok(a.length > 8, `${a.length} in 200 s`);
});

test('a body channel comes back to nothing', () => { for (const n of HABIT_NAMES) for (const k of Object.values(HABITS[n].body ?? {})) { assert.equal(channel(k, 0), 0); assert.ok(Math.abs(channel(k, 1)) < 1e-9); } });
