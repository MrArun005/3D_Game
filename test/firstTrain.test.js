import { pageStorage } from './fixtures/storage.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
let saved = {}; pageStorage(() => saved);
const { StoryManager, STORY_MISSIONS } = await import('../src/game/storyMissions.js');
const { Mission } = await import('../src/game/mission.js');
const { firstTrain, firstPlaces, STORE } = await import('../src/game/firstTrain.js');
const { District } = await import('../src/world/district.js');
const { TokyoRail } = await import('../src/world/tokyoRail.js');
const P = await import('../src/world/railPlan.js');
const { COMPACT_POLY, RACEWAY_POLY, makePlayArea } = await import('../src/world/playArea.js');
const { sandsPoly, railRoute } = await import('../src/world/railRoute.js');
const { STORES } = await import('../src/world/stores.js');
const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url))));
const places = firstPlaces(d), def = firstTrain(places), GO = { x: 2354, z: 1408 };

/* a player, the manager, and no renderer */
const make = (fresh = true) => {
  if (fresh) saved = {}; const t = { wanted: 0 }, bank = [], said = [];
  const m = new Mission({ add() {} }, d), s = new StoryManager(m, t, { flash: (x) => said.push(x) }, { addCash: (n) => bank.push(n) });
  s.robbery = { restock() {} }; s.useFirst(def); s.guide = true;
  const w = { ...GO, free: true, onFoot: false, speed: 0, wanted: 0, inside: false, at: null, rolling: false, to: '', wait: 40 };
  const step = (o = {}, dt = 0.1) => { Object.assign(w, o); t.wanted = w.wanted; s.update(w, dt, w); return s.active?.steps[s.stepIdx].key ?? null; };
  return { s, m, w, step, bank, said, wait: (n) => { for (let i = 0; i < n * 10; i++) step(); return s.active?.steps[s.stepIdx].key ?? null; } };
};
const rob = (g) => { g.step({ x: STORE.x, z: STORE.z, onFoot: true, inside: true, wanted: 2.4 }); g.s.onTake(STORE.block, 240); return g.step(); };

test('it finds a new player seconds after the start, plays through, pays once and names the next job', () => {
  const g = make(); assert.equal(g.wait(3), null); assert.equal(g.wait(2), 'drive'); assert.match(g.s.objective(), /DRIVE TO BAY MART/); assert.match(g.s.objective(), /BACKSPACE/); assert.equal(g.m.marker.position.x, STORE.x);
  assert.equal(g.step({ x: STORE.x + 20, z: STORE.z, speed: 14 }), 'drive', 'driving past is not arriving'); assert.equal(g.step({ speed: 2 }), 'rob');
  g.s.onTake(STORE.block, 90); assert.equal(g.step({ onFoot: true, inside: true, wanted: 2.4 }), 'rob', '$90 is not the till'); g.s.onTake(312, 9000); assert.equal(g.step(), 'rob', 'some other shop'); g.s.onTake(STORE.block, 150);
  assert.equal(g.step(), 'station'); assert.match(g.s.objective(), /POLICE ON YOU/); assert.ok(!g.s.objective().includes('$'));
  assert.equal(g.step({ inside: false, ...places.stairs, at: 'el' }), 'board'); assert.match(g.s.objective(), /IN 40 s/); assert.equal(g.m.marker.position.y, P.EL.y);
  assert.equal(g.step({ at: 'car', to: 'HALSTEAD SANDS' }), 'board', 'the doors are still open'); assert.equal(g.step({ rolling: true }), 'ride'); assert.match(g.s.objective(), /STAY ON TO HALSTEAD/);
  assert.equal(g.step({ rolling: false }), 'ride'); assert.equal(g.step({ at: 'sands', x: places.sands.x, z: places.sands.z }), 'beach');
  assert.equal(g.step({ at: null, ...places.beach }), 'beach', 'still wanted'); assert.match(g.s.objective(), /LOSE THE POLICE/); assert.deepEqual(g.bank, []);
  assert.equal(g.step({ wanted: 0 }), null); assert.deepEqual(g.bank, [def.payout]); assert.equal(g.s.objective(), null); assert.ok(g.said.some((x) => x.includes(STORY_MISSIONS[0].title)));
  assert.equal(g.wait(20), null, 'offered again'); const again = make(false); assert.equal(again.wait(20), null, 'offered again after a reload'); assert.ok(again.s.startMission(def.id, GO), 'still on the phone'); assert.equal(again.step(), 'drive');
});
test('arrest and death: the takings gone means the shop again, otherwise the station', () => {
  const g = make(); g.wait(5); g.step({ x: STORE.x, z: STORE.z }); assert.ok(g.s.fail(false)); assert.equal(g.step(GO), 'drive');
  assert.equal(g.step({ x: STORE.x, z: STORE.z }), 'rob'); assert.equal(rob(g), 'station'); g.m.stop('BUSTED'); assert.ok(g.s.fail(true)); assert.ok(g.s.fail(true), 'main asks twice for a death on foot');
  assert.equal(g.step({ ...GO, inside: false, wanted: 0 }), 'drive'); assert.ok(g.said.some((x) => /MONEY IS GONE/.test(x))); assert.ok(g.m.active && g.m.points[0].x === STORE.x, 'the marker is back'); assert.match(g.s.objective(), /GET IN AND DRIVE/);
  assert.equal(g.step({ x: STORE.x, z: STORE.z }), 'rob'); assert.equal(rob(g), 'station', 'and the shop pays again'); g.step({ at: 'el', inside: false }); g.step({ at: 'car', rolling: true, to: 'HALSTEAD SANDS' }); assert.ok(g.s.fail(false)); assert.equal(g.step({ ...GO, at: null }), 'station');
});
test('a wrecked car: every step can be done on foot, and the line says what to do', () => {
  const g = make(); g.wait(5); g.step({ onFoot: true }); assert.match(g.s.objective(), /F BY A CAR/); assert.equal(g.step({ x: STORE.x, z: STORE.z + 15 }), 'rob'); assert.match(g.s.objective(), /WALK INTO BAY MART/);
  assert.equal(rob(g), 'station'); assert.equal(g.step({ inside: false, ...places.stairs }), 'station'); assert.match(g.s.objective(), /UP THE STAIRS/);
});
test('a missed train is only the next one; leaving the platform or riding the wrong way finds its way back', () => {
  const g = make(); g.wait(5); g.step({ x: STORE.x, z: STORE.z }); rob(g); g.step({ at: 'el', inside: false, wait: 3 }); g.step({ wait: 0 }); assert.match(g.s.objective(), /TRAIN IS IN/); assert.equal(g.step({ wait: 70 }), 'board'); assert.ok(g.said.some((x) => /MISSED IT · THE NEXT ONE IS 70 s/.test(x)));
  assert.equal(g.step({ at: null }), 'station'); assert.equal(g.step({ at: 'hall0' }), 'board', 'the metro goes there too'); g.step({ at: 'car', rolling: true, to: 'KINGSWAY NORTH' }); assert.match(g.s.objective(), /WRONG WAY/);
  assert.equal(g.step({ at: 'hall1', rolling: false }), 'board'); g.step({ at: 'car', rolling: true, to: 'HALSTEAD SANDS' }); assert.equal(g.step({ at: 'sands' }), 'beach'); assert.equal(g.step({ at: 'car' }), 'beach'); assert.equal(g.step({ at: 'el', x: 2420, z: 1438 }), 'board', 'rode back without going to the beach');
});
test('saving and reloading: on from the shop or the station, never twice, never for someone who said no', () => {
  let g = make(); g.wait(5); g = make(false); assert.equal(g.wait(5), 'drive'); g.step({ x: STORE.x, z: STORE.z }); g = make(false); assert.equal(g.wait(5), 'drive', 'reloaded outside the shop: you are at the start'); g.step({ x: STORE.x, z: STORE.z }); rob(g); g.step({ at: 'el' }); g.step({ at: 'car', rolling: true });
  g = make(false); assert.equal(g.wait(5), 'station'); g.s.abandon(); assert.equal(g.s.objective(), null); assert.equal(g.wait(30), null); assert.equal(g.m.active, false);
  g = make(false); assert.equal(g.wait(30), null, 'said no'); assert.ok(g.s.startMission(def.id, GO)); assert.equal(g.step(), 'station', 'started again from the phone');
});
test('it never stands in the way: other jobs, other modes, players who are past it', () => {
  const g = make(); g.step({ free: false }); assert.equal(g.wait(20), null); g.step({ free: true }); assert.equal(g.wait(5), 'drive');
  g.m.route([{ x: 1, z: 2 }], 'A FARE'); assert.equal(g.step({ free: false, x: STORE.x, z: STORE.z }), 'drive'); assert.equal(g.m.points[0].x, 1, 'took the fare\'s marker'); g.m.stop(''); g.step({ free: true, ...GO }); assert.equal(g.m.points[0], def.steps[0].target);
  assert.ok(g.s.startMission('race_1', GO)); assert.equal(g.s.objective(), null); g.s.abandon(); assert.equal(g.wait(5), 'drive', 'comes back after the other job');
  assert.equal(g.s.fail(false), true); const o = make(); o.s.done.add('race_1'); assert.equal(o.wait(20), null, 'not new'); const h = make(); h.s.guide = false; assert.equal(h.wait(20), null); const n = make(); n.s.robbery = null; assert.equal(n.wait(20), null, 'no shops');
  const c = make(); c.s.startMission('crew_1', GO); assert.equal(c.s.fail(true), false, 'the other jobs still end with an arrest'); assert.equal(c.s.active, null); assert.equal(c.s.fail(true), true, 'and nothing to fail says nothing');
});
test('the places are real: the shop, the foot of the stairs, sand you can stand on, inside the play area', () => {
  const s = STORES.find((q) => q.block === STORE.block), b = d.blocks.find((q) => q.id === STORE.block), c = Math.cos(b.angle), n = Math.sin(b.angle); assert.ok(Math.hypot(b.x + s.x * c - s.y * n - STORE.x, b.y + s.x * n + s.y * c - STORE.z) < 6);
  const area = makePlayArea([COMPACT_POLY, RACEWAY_POLY, sandsPoly(railRoute(d))]); for (const p of [STORE, places.stairs, places.beach]) assert.ok(area.contains(p.x, p.z) && !d.inWater(p.x, p.z)); assert.ok(Math.hypot(places.stairs.x - GO.x, places.stairs.z - GO.z) < 130);
  const r = new TokyoRail({ add() {} }, Object.create(d), {}), me = { active: true, ...places.stairs, y: 0.15, vx: 0, vz: 0, yaw: 0, camYaw: 0, isGrounded: true }; assert.match(r.prompt(me), /UP THE STAIRS/);
});

test('on foot both maps and the route are drawn from you, and there is no street route on the railway', async () => {
  const { readFileSync } = await import('node:fs'), read = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), hud = read('ui/hud.js'), main = read('main.js');
  assert.equal(hud.match(/car = this\.you \?\? car;/g).length, 3); assert.match(main, /hud\.you = onFoot\.active \? \{ x: onFoot\.x/); assert.match(main, /if \(rail\?\.at && navigation\) \{ navigation\.routePoints = \[\]/);
});
test('somebody gives it to you: Mika says why, waits for the scene, goes on by phone, and nothing is said twice', async () => {
  const { MEET, addMeetings } = await import('../src/game/storyCast.js'), { MAX_LINE } = await import('../src/game/campaign.js');
  const lines = [...def.call, ...def.again, ...def.end, ...def.steps.flatMap((s) => [...(s.say ?? []), ...(s.drive ?? [])])];
  assert.ok(def.call.length >= 3 && def.end.length >= 3); for (const [who, text] of lines) { assert.equal(who, 'mika'); assert.ok(text.length <= (MAX_LINE ?? 84), text); assert.match(text, /^[\x20-\x7e]+$/); }
  assert.equal(MEET.first_train.last, 'mika'); addMeetings([def]);
  const heard = [], talk = { say: (l) => heard.push(...(l ?? []).map((x) => x[1])), interrupt: (l) => heard.push(...(l ?? []).map((x) => x[1])), drop() {}, skip() {}, stop() {}, aside() {}, update() {}, hold() {}, busy: false, matters: false };
  const g = make(); let there = false; g.s.talk = talk; g.s.cast = { met: () => there, face: () => there };
  assert.equal(g.wait(8), null, 'on the way over'); there = true; assert.equal(g.wait(1), 'drive'); assert.ok(heard.includes(def.call[0][1]));
  const late = make(); late.s.cast = { met: () => false, face: () => false }; assert.equal(late.wait(13), null); assert.equal(late.wait(2), 'drive', 'nobody came: it starts all the same');
  g.step({ x: STORE.x, z: STORE.z }); rob(g); g.step({ at: 'el', inside: false, wanted: 0 }); g.step({ at: null, x: 2354, z: 1408 }); g.step({ at: 'el' });
  assert.equal(new Set(heard).size, heard.length, 'said twice: ' + heard.filter((x, i) => heard.indexOf(x) !== i));
});
