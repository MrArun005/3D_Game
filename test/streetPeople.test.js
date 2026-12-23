import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MotionLibrary, HumanMotion } from '../src/game/humanMotion.js';
import { Habits, HABIT_NAMES } from '../src/game/habits.js';
import { Speaker } from '../src/game/speech.js';
import { StreetPeople, fleetClips, postureOf, fistHeight } from '../src/game/streetPeople.js';

const DIR = 'public/models/humans/', bin = readFileSync(DIR + 'motion.bin');
const lib = new MotionLibrary(JSON.parse(readFileSync(DIR + 'motion.json')), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));

/** StreetPeople with the GPU half replaced by a recorder. */
function people(n = 4) {
  const s = Object.create(StreetPeople.prototype);
  Object.assign(s, { count: n, ready: true, lib, clips: lib.clips, ids: Int16Array.from({ length: n }, (_, i) => i), input: { speed: 0, dir: 0, turn: 0, posture: 'normal' },
    motion: Array.from({ length: n }, (_, i) => new HumanMotion(lib, i + 1)), habits: Array.from({ length: n }, (_, i) => new Habits({ name: 'marcus' }, i + 1)), calm: new Uint8Array(n), chats: new Uint8Array(n), speech: Array.from({ length: n }, (_, i) => new Speaker(i + 1)), env: {},
    fleet: { live: new Uint8Array(n), poses: [], setPose(...a) { this.live[a[0]] = 2; this.poses[a[0]] = a; }, setMouth(id, o, r) { (this.mouths ??= [])[id] = Math.max(this.mouths[id] ?? 0, o); }, setHook(id, h) { this.hook = h; }, setHands() {}, hide(id) { this.live[id] = 1; } } });
  return s;
}

test('every clip reaches the fleet in its format', () => {
  const clips = fleetClips(lib);
  assert.equal(clips.length, lib.clips.length);
  for (const c of clips) { assert.equal(c.rot.length, c.frames * 88); assert.equal(c.hips.length, c.frames * 3); assert.ok(c.rot.every(Number.isFinite), c.name); }
});

test('people take a step to start and to stop, and walk at their own pace', () => {
  const s = people(), p = { speed: 1.2, live: true };
  s.arrive(0, p); assert.ok(p.speed > 0.7 && p.speed < 1.8);
  let v = 0; for (let i = 0; i < 120; i++) v = s.pace(0, p, p.speed, 1 / 60);
  assert.ok(Math.abs(v - p.speed) < 1e-6);
  const first = s.pace(0, p, 0, 1 / 60); assert.ok(first > 0 && first < p.speed, 'no dead stop');
  for (let i = 0; i < 90; i++) v = s.pace(0, p, 0, 1 / 60);
  assert.equal(v, 0);
});

test('someone knocked down faces what hit them, stays down, then gets up before walking on', () => {
  const s = people(), p = { speed: 1.2, live: true, down: 0.1, vx: 6, vz: 0, yaw: 1 };
  s.arrive(0, p);
  for (let i = 0; i < 180; i++) s.fall(0, p, 1 / 60);
  assert.ok(Math.abs(Math.cos(p.yaw) + 1) < 1e-6, 'thrown along +X, facing -X');
  assert.equal(lib.clips[s.motion[0].clipB].name, 'fall_back'); assert.equal(s.motion[0].mix, 1);
  p.down = 0; p.panic = 5;
  assert.equal(s.pace(0, p, 2.8, 1 / 60), 0, 'on the ground');
  let v = 0; for (let i = 0; i < 300; i++) v = s.pace(0, p, 2.8, 1 / 60);
  assert.ok(v > 2.5, 'running');
});

test('postures: panic beats talking, a pair only talks to each other', () => {
  const a = { live: true, talks: true }, b = { live: true, mate: a }; a.mate = b;
  assert.equal(postureOf(a, false), 'talk'); assert.equal(postureOf(b, false), 'listen');
  assert.equal(postureOf(a, true), 'normal'); assert.equal(postureOf({ ...a, panic: 2 }, false), 'panic');
  a.mate = null; assert.equal(postureOf(b, false), 'normal', 'the other one was respawned elsewhere');
});

test('a person turned round in one frame turns over several', () => {
  const s = people(); s.write(1, 0, 0, 0, 0, 1 / 60, 1, 0); s.write(1, 0, 0, 0, 3, 1 / 60, 1, 0);
  const yaw = s.fleet.poses[1][4]; assert.ok(yaw > 0.1 && yaw < 1.5);
});

test('the umbrella fist is where the umbrella is, for all twelve bodies', () => {
  for (const p of JSON.parse(readFileSync(DIR + 'skeleton.json')).people) { const y = fistHeight(p); assert.ok(y > 1.15 && y < 1.48, `${p.name} ${y}`); }
});

test('left standing they fidget; an umbrella, a fright or a phone in the hand and they do not', () => {
  const s = people(1), p = { speed: 0, live: true }; s.reach = [1]; s.arrive(0, p);
  const run = (n, state, rain, q = p) => { let k = 0; for (let i = 0; i < n; i++) { s.pace(0, q, 0, 1 / 30); s.write(0, 0, 0, 0, 0, 1 / 30, state, rain); if (s.habits[0].busy) { k++; if (s.fleet.hook !== s.habits[0].hook) assert.fail('hook'); assert.ok(HABIT_NAMES.includes(s.habits[0].name)); if (!s.habits[0].over) assert.ok(!/phone|folded/.test(lib.clips[s.motion[0].clipB].name)); } } return k; };
  assert.ok(run(3600, 0, 0) > 200);
  p.panic = 5; run(30, 0, 0); assert.equal(run(900, 0, 0), 0);
});

test('two people stopped for a chat: the one whose turn it is moves lips and hands, the other listens; walking on, the hands are their own again', () => {
  const s = people(2), a = { speed: 0, live: true, talks: true }, b = { speed: 0, live: true, mate: a }; a.mate = b; s.reach = [1, 1];
  let hands = 0; const said = new Set();
  for (let i = 0; i < 1800; i++) { for (const [k, p] of [[0, a], [1, b]]) { s.pace(k, p, 0, 1 / 60); s.write(k, 0, 0, 0, 0, 1 / 60, 0, 0); } if (s.habits[0].name?.startsWith('say_')) { hands++; said.add(s.habits[0].name); } assert.ok(!s.habits[1].name?.startsWith('say_')); }
  assert.ok(s.fleet.mouths[0] > 0.5); assert.equal(s.fleet.mouths[1], 0); assert.ok(hands > 500 && hands < 1750, `${hands}`); assert.ok(said.size > 3);
  a.mate = null; for (let i = 0; i < 300; i++) { s.pace(0, a, 0, 1 / 60); s.write(0, 0, 0, 0, 0, 1 / 60, 0, 0); } assert.ok(s.habits[0].wait < 100 || s.habits[0].busy);
});
