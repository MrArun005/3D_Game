import { test } from 'node:test';
import assert from 'node:assert/strict';
import { street } from '../tools/sim/police.mjs';
let saved = {}; Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } } });
const { StoryManager, STORY_MISSIONS } = await import('../src/game/storyMissions.js');
const { campaign } = await import('../src/game/campaign.js');
const { firstPlaces, firstTrain, FIRST_ID } = await import('../src/game/firstTrain.js');
const { NextStory, nextStory, storySpots, spotFor, RING, NEAR, CALM_S, STOP_S } = await import('../src/game/nextStory.js');
const { ringGeometry, createStoryRing } = await import('../src/world/storyRing.js');
const { Robbery, GRAB_S, TILL_R } = await import('../src/game/robbery.js');
const { Hands, PRESS_S } = await import('../src/game/grab.js');
const { Coach, ENOUGH, PATIENCE_S, MOST } = await import('../src/game/coach.js');
const { OnFoot, makeSolver } = await import('../src/game/onfoot.js');
const { TILL, HD, furniture, toWorld, toLocal } = await import('../src/world/stores.js');
const { inBuilding } = await import('../src/world/frontage.js');

const city = street(), d = city.district, GO = { x: 2351.5, z: 1356 }, places = firstPlaces(d), spots = storySpots(d);
const make = (save = {}) => {
  saved = Object.fromEntries(Object.entries(save).map(([k, v]) => [k, JSON.stringify(v)]));
  const said = [], s = new StoryManager(null, { wanted: 0 }, { flash: (t) => said.push(t) }, { addCash() {} });
  s.robbery = { restock() {} }; s.useFirst(firstTrain(places)); s.useCampaign(campaign({ rail: places })); s.said_ = said;
  const n = new NextStory(s, spots), w = { free: true, onFoot: false, wanted: 0, speed: 0, at: null, x: GO.x, z: GO.z };
  const tick = (sec, o = {}) => { Object.assign(w, o); for (let t = 0; t < sec; t += 0.1) { s.guide = true; s.update({ ...w, vx: 0, vz: 0 }, 0.1, w); if (n.update(0.1, w)) { s.startMission(n.begin(), w); return true; } } return false; };
  return { s, n, w, tick, said };
};

/* ------------------------------------------------------------ the story */
test('whatever is in an old save, a story is out in the street within seconds', () => {
  const saves = {
    'one crew job done': { 'hb.story': ['crew_1'] }, 'a side job done, never the first': { 'hb.story': ['tokyo_1'] },
    'the first one turned down': { 'hb.first': { off: true } }, 'turned down half way': { 'hb.first': { off: true, step: 'station' } },
    'the first one done': { 'hb.story': [FIRST_ID] }, 'the crew done': { 'hb.story': ['crew_1', 'crew_2', 'crew_3', 'crew_4'] }, 'rubbish': { 'hb.story': ['nothing_like_this'] },
  };
  const want = { 'one crew job done': FIRST_ID, 'the first one turned down': 'crew_1', 'the first one done': 'crew_1', 'the crew done': FIRST_ID };
  for (const [name, save] of Object.entries(saves)) {
    const { n, s, tick } = make(save); tick(6);
    assert.equal(s.active, null, name); assert.ok(n.shown, name); assert.match(n.line(false), /^STORY · /, name); assert.ok(n.d >= NEAR && n.d < 120, `${name}: ${n.d}`);
    if (want[name]) assert.equal(n.def.id, want[name], name);
  }
});
test('somebody new is met by the first job as before, with no ring beside it', () => {
  const { n, s, tick } = make(); tick(6); assert.equal(s.active?.id, FIRST_ID); assert.ok(!n.shown);
  s.abandon(); tick(4); assert.ok(n.shown); assert.equal(n.def.id, 'crew_1', 'turned down: the crew is next');
});
test('there is a next story after every story, in order, to the last', () => {
  const { s } = make(); const seen = [];
  for (let m; (m = nextStory(s)); s.done.add(m.id)) { assert.ok(!seen.includes(m.id)); seen.push(m.id); assert.equal(s.lockedBy(m), null); }
  assert.deepEqual(seen.slice(0, 6), [FIRST_ID, 'crew_1', 'crew_2', 'crew_3', 'crew_4', 'camp_1']);
  for (const m of STORY_MISSIONS) assert.ok(seen.includes(m.id), m.id);
});
test('stop in the ring, on wheels or on foot, or press F in it; driving through does nothing', () => {
  const old = { 'hb.story': [FIRST_ID] };
  for (const onFoot of [true, false]) {
    const { n, s, tick } = make(old); tick(4); const p = n.spot;
    assert.ok(!tick(2, { ...p, onFoot, speed: onFoot ? 3 : 9 })); assert.ok(n.inRing); assert.match(n.line(onFoot), /^F · START THE CREW I/);
    assert.ok(tick(STOP_S + 0.3, { speed: 0 })); assert.equal(s.active.id, 'crew_1'); tick(5); assert.ok(!n.shown, 'gone while the job runs');
  }
  const { n, tick } = make(old); tick(4); assert.ok(!tick(3, { ...n.spot, speed: 0, aloft: true }), 'not from a helicopter overhead');
});
test('quiet in a chase, a fight, a job, a race and on a train; failing brings the same one back, elsewhere', () => {
  const { n, s, w, tick } = make({ 'hb.story': [FIRST_ID] });
  for (const [o, back] of [[{ wanted: 1 }, { wanted: 0 }], [{ hot: true }, { hot: false }], [{ free: false }, { free: true }], [{ at: 'el' }, { at: null }]]) {
    tick(4); assert.ok(n.shown); tick(0.1, o); assert.ok(!n.shown, JSON.stringify(o)); assert.equal(n.line(true), null); tick(0, back);
    tick(CALM_S + 0.3); assert.ok(n.shown);
  }
  tick(3, { ...n.spot }); assert.equal(s.active.id, 'crew_1'); s.fail(); assert.equal(s.active, null);
  assert.ok(!tick(20), 'it does not start itself where you stand'); assert.ok(n.shown); assert.equal(n.def.id, 'crew_1'); assert.ok(Math.hypot(n.spot.x - w.x, n.spot.z - w.z) >= NEAR);
});
test('it can be turned off: for now with Backspace, for good in the menu', () => {
  const { n, w, tick } = make({ 'hb.story': [FIRST_ID] }); tick(4); assert.ok(n.hide()); tick(9); assert.ok(!n.shown); assert.ok(!n.hide());
  const m = make({ 'hb.story': [FIRST_ID] }); for (let i = 0; i < 90; i++) m.n.update(0.1, w, false); assert.ok(!m.n.shown);
});
test('the rings lie on the road, on the ground, in the open, and clear of the job they start', () => {
  assert.ok(spots.length >= 9, `${spots.length}`);
  for (const p of spots) { const t = d.tarmacDepth(p.x, p.z); assert.ok(t < -2.5 && t > -4.6); assert.ok(!inBuilding(d, p.x, p.z) && !d.inWater(p.x, p.z)); }
  const { s } = make();
  for (const m of s.all) for (const at of [GO, ...spots]) { const p = spotFor(m, spots, at.x, at.z); assert.ok(p && Math.hypot(p.x - at.x, p.z - at.z) >= NEAR, m.id); assert.ok(Math.hypot(p.x - m.steps[0].target.x, p.z - m.steps[0].target.z) > 30, m.id); }
});
test('the ring is one draw of a few hundred triangles, and nothing when there is no story', () => {
  const kids = [], r = createStoryRing({ add: (o) => kids.push(o) }, RING, () => 0.2); assert.equal(kids.length, 1); assert.ok(!r.mesh.visible);
  assert.ok(ringGeometry(RING).index.count / 3 <= 400); assert.ok(r.mesh.material.forceSinglePass); for (const k of ['uv', 'normal', 'color']) assert.ok(r.mesh.geometry.attributes[k]);
  r.show({ x: 5, z: 6 }, 0.1); assert.ok(r.mesh.visible); assert.deepEqual(r.mesh.position.toArray(), [5, 0.2, 6]); r.show(null, 0.1); assert.ok(!r.mesh.visible);
});

/* ------------------------------------------------------------- the till */
/* A visit, wired as main.js wires it: the real shop, the real legs, the real Hands. */
function visit(block, from, keys, { temper = 'meek', seconds = 12, armed = false } = {}) {
  const hands = new Hands(), log = [];
  const rob = new Robbery(city.stores, { flash: (t) => log.push(t), wanted: () => 0, cash() {}, sound() {}, shatter() {}, alarm() {}, reach: (y, s) => hands.begin(s), stand: (x, z, y, s, view) => hands.begin(s, { x, z, view }), letGo: () => hands.end() });
  const store = city.stores.list.find((s) => s.block === block); store.hold.restock(); store.hold.temper = temper; const till = store.hold.till;
  const me = new OnFoot({ add() {} }); me.character = { ready: false, show() {}, update() {} }; me.active = true;
  [me.x, me.z] = toWorld(store, ...from.at); me.camYaw = store.yaw(from.yaw); me.y = store.y;
  const solid = makeSolver(() => furniture(store.kind).map((f) => { const [x, z] = toWorld(store, f.x, f.z); return { x, z, hw: f.hw, hd: f.hd, angle: Math.atan2(store.sa, store.ca), height: f.height }; }), () => []);
  let pressed = null;
  for (let t = 0, dt = 1 / 60; t < seconds; t += dt) {
    const k = keys(t, pressed === null ? null : t - pressed), c = { throttle: 0, brake: 0, steer: 0, ...k };
    hands.settle(dt, me); rob.update(dt, { x: me.x, z: me.z, yaw: me.camYaw, onFoot: true, armed, aiming: !!k.aim, fired: false });
    if (pressed === null && /^F · OPEN THE TILL/.test(rob.prompt() ?? '') && t > (from.wait ?? 0)) { log.push(rob.prompt()); assert.ok(rob.use(me.x, me.z)); pressed = t; }
    if (hands.broken(dt, c, !!k.aim)) { rob.cancel(); hands.end(); log.push('BROKEN OFF'); }
    me.update(hands.busy ? {} : c, dt, null, solid, () => store.y);
  }
  return { rob, till, log, me, store, at: toLocal(store, me.x, me.z), pressed };
}
const UP = { at: [TILL.x + 5, TILL.z + 0.6], yaw: Math.PI };          // from the middle of the shop, looking at the counter

test('walk up to the counter with W held, press F, never let go: the till ends up in your bag', () => {
  for (const block of city.stores.list.map((s) => s.block)) {
    const v = visit(block, UP, () => ({ throttle: 1, hold: true }), { seconds: GRAB_S + 6 });
    assert.ok(v.pressed !== null, `${block}: no prompt`); assert.match(v.log.find((l) => l.startsWith('F · ')), /^F · OPEN THE TILL/); assert.ok(!v.log.includes('BROKEN OFF'), block);
    assert.equal(v.rob.loot, v.till, `${block}`); assert.ok(v.rob.loot >= 400);
  }
});
test('the same with the sights still up from the walk in', () => {
  const v = visit(311, UP, (t) => ({ throttle: t < 1.5 ? 1 : 0, aim: true }), { seconds: GRAB_S + 6, armed: false }); assert.equal(v.rob.loot, v.till);
});
test('let go and step away and it stops, with the handfuls you had; a brushed key does not', () => {
  const v = visit(311, UP, (t, since) => (since === null || since < 0.5 ? { throttle: 1 } : since > 4 && since < 5 ? { brake: 1 } : {}), { seconds: 12 });
  assert.ok(v.log.includes('BROKEN OFF')); assert.ok(v.rob.loot > 0 && v.rob.loot < v.till, `${v.rob.loot} of ${v.till}`);
  const b = visit(311, UP, (t, since) => (since === null ? { throttle: 1 } : since > 3 && since < 3 + PRESS_S * 0.6 ? { steer: 1 } : {}), { seconds: GRAB_S + 6 }); assert.equal(b.rob.loot, b.till);
});
test('from behind the counter too, on the clerk\'s side of it', () => {
  const v = visit(311, { at: [TILL.x - 1.2, TILL.z + 2.6], yaw: Math.PI / 2 }, (t) => (t < 0.5 ? { throttle: 1 } : {}), { seconds: GRAB_S + 3 });
  assert.equal(v.rob.loot, v.till); assert.ok(v.at[0] < TILL.x - 0.4, `${v.at}`);
});
test('F reaches the till from anywhere along the counter, and not from the door', () => {
  const h = city.stores.list[0].hold; h.restock();
  for (const z of [-0.9, 0, 0.9, 1.8, 2.7]) assert.equal(h.reach(TILL.x + 0.8, z), 'till', `${z}`);
  assert.equal(h.reach(0, HD - 0.5), null); assert.ok(TILL_R < 3);
});
test('a brave clerk lets you have a few handfuls before drawing', () => {
  const v = visit(307, UP, () => ({ throttle: 1 }), { temper: 'brave' }); assert.ok(v.log.includes('THE CLERK HAS A GUN!')); assert.ok(v.rob.loot > 0 && v.rob.loot < v.till);
});

/* ------------------------------------------------------------- the keys */
const mem = () => { const m = {}; return { m, getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const go = (c, s, f) => { let l; for (let t = 0; t < s; t += 0.1) l = c.update(0.1, f); return l; };
const keys = (l) => l.map((o) => o[0]);
test('the bottom line: what F does, then what you have not used yet, three at most', () => {
  const c = new Coach(mem()), foot = { foot: true, verb: null, speed: 3, moving: true, run: false, armed: true };
  assert.deepEqual(keys(go(c, 1, { foot: false, verb: null, speed: 0 })), ['TAB', 'M']);
  assert.deepEqual(keys(go(c, 1, foot)), ['SHIFT', '0', 'TAB']); assert.equal(go(c, 1, foot), go(c, 0.1, foot), 'the same list, so the DOM is left alone');
  assert.deepEqual(go(c, 0.1, { ...foot, verb: 'OPEN THE TILL', busy: true, moving: false }), [['F', 'OPEN THE TILL']]);
  assert.deepEqual(keys(go(c, 0.1, { ...foot, moving: false, armed: false })), ['1', 'TAB', 'M']);
  assert.deepEqual(go(c, 0.1, { ...foot, verb: 'GET IN', quiet: true }), []); assert.ok(MOST === 3);
});
test('a bike in reach says F · RIDE; on it Shift is a sprint and the guns are not mentioned', () => {
  const c = new Coach(mem()), foot = { foot: true, speed: 3, moving: true, run: false, armed: false };
  assert.deepEqual(go(c, 0.1, { ...foot, moving: false, verb: 'RIDE' })[0], ['F', 'RIDE']);
  const on = go(c, 1, { ...foot, verb: null, bike: true }); assert.deepEqual(on[0], ['SHIFT', 'SPRINT']); assert.deepEqual(keys(on), ['SHIFT', 'TAB', 'M']);
});
test('each goes away once you have used it, or after long enough, and stays away', () => {
  const s = mem(), c = new Coach(s), foot = { foot: true, verb: 'GET IN', speed: 6, moving: true, run: true, armed: true };
  for (let i = 0; i < ENOUGH.run; i++) { go(c, 2, foot); go(c, 0.2, { ...foot, run: false, speed: 3 }); }
  for (let i = 0; i < 4; i++) for (const a of ['map', 'phone', 'weapon0', 'use']) c.action(a);
  for (const q of [c, new Coach(s)]) { assert.deepEqual(go(q, 2, { ...foot, run: false }), []); assert.deepEqual(keys(go(q, 0.1, { ...foot, verb: 'TAKE THE BAG' })), ['F']); }
  const lazy = new Coach(mem()); go(lazy, PATIENCE_S + 5, { foot: false, verb: null }); assert.deepEqual(go(lazy, 1, { foot: false, verb: null }), []);
});

/* ----------------------------------------------------------- the running */
test('Shift is a run: nearly twice the pace, on the sprint clip, from a stand in half a second', async () => {
  const me = new OnFoot({ add() {} }); me.character = { ready: false, show() {}, update() {} }; me.active = true;
  const pace = (c, s) => { for (let t = 0; t < s; t += 1 / 60) me.update(c, 1 / 60, null, null, () => 0); return me.speed; };
  const walk = pace({ throttle: 1 }, 1); me.vx = me.vz = 0; const run = pace({ throttle: 1, hold: true }, 0.5);
  assert.ok(run > 5.8 && run / walk > 1.8, `${walk} -> ${run}`);
  const { readFileSync } = await import('node:fs'), { MotionLibrary, HumanMotion, motionInput } = await import('../src/game/humanMotion.js'), at = new URL('../public/models/humans/', import.meta.url), b = readFileSync(new URL('motion.bin', at));
  const lib = new MotionLibrary(JSON.parse(readFileSync(new URL('motion.json', at))), b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), m = new HumanMotion(lib, 11, { follow: true }), i = motionInput();
  i.speed = run; for (let k = 0; k < 120; k++) m.update(1 / 60, i); assert.equal(lib.clips[m.clipA].name, 'sprint'); assert.ok(m.rate < 1.3);
});
