import { pageStorage } from './fixtures/storage.js';
import { saves } from '../src/core/saves.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { street, Chase } from '../tools/sim/police.mjs';
let saved = {}; pageStorage(() => saved);
const { StoryManager, STORY_MISSIONS } = await import('../src/game/storyMissions.js');
const { campaign, resolve, opensAfter, CAST, CREW_LINES, NO_BASE, MAX_LINE } = await import('../src/game/campaign.js');
const { Dialogue } = await import('../src/game/dialogue.js');
const { firstPlaces, firstTrain } = await import('../src/game/firstTrain.js');
const { COMPACT_POLY, RACEWAY_POLY, makePlayArea } = await import('../src/world/playArea.js');
const { sandsPoly, railRoute } = await import('../src/world/railRoute.js');
const { inBuilding } = await import('../src/world/frontage.js');
const city = street(), d = city.district, rail = firstPlaces(d), crew = STORY_MISSIONS.filter((m) => m.id.startsWith('crew_'));
const jobs = campaign({ rail }), plain = campaign(), GO = { x: 2354, z: 1408 }, get = (id) => jobs.find((m) => m.id === id);
const linesOf = (m) => [...['ring', 'call', 'end', 'lost'].flatMap((k) => m[k] ?? []), ...(Array.isArray(m.steps) ? m.steps : Object.values(m.steps ?? {})).flatMap((s) => ['say', 'hot', 'drive', 'near'].flatMap((k) => s[k] ?? []))];

test('the graph: every job can be reached from the crew, nothing goes round, one end, and each choice shuts out the other', () => {
  const all = [...crew, ...jobs], ids = new Set(all.map((m) => m.id)); assert.equal(ids.size, all.length);
  const depth = (m, seen = []) => { assert.ok(!seen.includes(m.id), `${m.id} waits for itself`); return Math.max(0, ...opensAfter(m).map((id) => { assert.ok(ids.has(id), id); return 1 + depth(all.find((q) => q.id === id), [...seen, m.id]); })); };
  for (const m of all) depth(m);
  assert.deepEqual(jobs.filter((m) => !jobs.some((q) => opensAfter(q).includes(m.id))).map((m) => m.id), ['camp_11']);
  for (const m of jobs) if (m.unless) assert.equal(get(m.unless).unless, m.id);
  for (const m of jobs) for (const o of [...m.steps, ...linesOf(m).map((l) => l[2] ?? {})]) for (const k of ['if', 'not']) if (o[k]) assert.ok(ids.has(o[k]), o[k]);
});
test('every speaker is in the cast, every line fits, nobody says the same thing twice, everybody has something to say', () => {
  const seen = new Set(), talked = new Set();
  for (const m of [...jobs, ...Object.values(CREW_LINES)]) for (const [who, text] of linesOf(m)) { assert.ok(CAST[who], who); talked.add(who); assert.ok(text.length <= MAX_LINE, `${text.length}: ${text}`); assert.doesNotMatch(text, /[^\x20-\x7e]/, text); if (!seen.has(text)) seen.add(text); else assert.match(text, /circling back|crates twice|bring down costs/, `twice: ${text}`); }
  assert.equal(talked.size, Object.keys(CAST).length); assert.ok(seen.size > 130, `${seen.size}`);
  for (const m of jobs) { assert.ok(m.call?.length && m.end?.length && (m.ring?.length || m.unless), m.id); assert.ok(m.steps.some((s) => s.drive || s.say), m.id); }
});
test('the targets: inside the wall, dry, out of buildings, with a road in the ring, and time enough', () => {
  const area = makePlayArea([COMPACT_POLY, RACEWAY_POLY, sandsPoly(railRoute(d))]);
  for (const m of [...jobs, ...plain]) m.steps.forEach((s, i) => {
    const t = s.target, id = `${m.id}:${i}`; assert.ok(area.contains(t.x, t.z), `${id} outside`); assert.ok(!d.inWater(t.x, t.z), `${id} wet`); assert.ok(s.rob || !inBuilding(d, t.x, t.z), `${id} in a building`); assert.ok(d.elevationAt(t.x, t.z) < 0.5, `${id} under a deck`);
    if (Object.values(rail).includes(t)) { if (s.within) assert.ok(Math.hypot(m.steps[i - 1].target.x - t.x, m.steps[i - 1].target.z - t.z) * 1.4 / s.within < 3, `${id} is too tight on foot`); return; }     // the front has no road: train and feet
    if (s.onFoot && s.needCar) assert.fail(id);
    let road = false; for (let a = 0; a < 36; a++) for (let k = 0; k < s.radius - 4; k++) road ||= d.tarmacDepth(t.x + Math.cos(a * Math.PI / 18) * k, t.z + Math.sin(a * Math.PI / 18) * k) < -1; assert.ok(road, `${id} cannot be driven to`);
    if (s.within) { assert.ok(i, `${id}: from where?`); const p = m.steps[i - 1].target; assert.ok(Math.hypot(p.x - t.x, p.z - t.z) * 1.4 / s.within < 9, `${id} is too tight`); }
    if (i === 0) assert.ok(Math.hypot(t.x - GO.x, t.z - GO.z) > s.radius, `${id} is where you start`);
  });
});
test('the base jobs go to the base when there is one, and to its missing spots safely when there is not', () => {
  const base = Object.fromEntries(Object.keys(NO_BASE).map((k, i) => [k, { x: 9000 + i, z: 9000 }])), at = (list) => list.flatMap((m) => m.steps.map((s) => s.target)), there = at(campaign({ base }));
  for (const k of Object.keys(NO_BASE)) assert.ok(there.includes(base[k]), `${k} is not used`);
  assert.ok(at(campaign({ base: { gate: base.gate } })).includes(NO_BASE.hangar)); assert.ok(at(plain).every((t) => t.x < 3000));
  const s = new StoryManager(null, { wanted: 0 }, { flash() {} }, { addCash() {} }); s.useCampaign(campaign({ base })); s.useArea(makePlayArea([COMPACT_POLY]), d.graph.nodes); s.done.add('camp_4'); s.startMission('camp_5', GO); assert.equal(s.active.steps[0].target, base.gate, 'the compact map moved the base');
});
test('the real base has every spot the jobs ask for: inside the wall, on level dry ground, clear of its own buildings, each ring apart from the last', async () => {
  const { basePlan, baseSolids, SPOTS } = await import('../src/world/militaryBase.js'), P = basePlan(d), area = makePlayArea([COMPACT_POLY, RACEWAY_POLY, sandsPoly(railRoute(d))]);
  const list = campaign({ base: P.spots, rail }), hit = (o, t) => { const c = Math.cos(o.angle ?? 0), k = Math.sin(o.angle ?? 0), x = t.x - o.x, z = t.z - o.z; return Math.abs(x * c - z * k) < o.hw + 0.3 && Math.abs(x * k + z * c) < o.hd + 0.3; };
  for (const k of Object.keys(NO_BASE)) { const t = P.spots[k]; assert.ok(t, `no ${k}`); assert.ok(area.contains(t.x, t.z), k); assert.ok(!d.inWater(t.x, t.z), k); assert.ok(!inBuilding(d, t.x, t.z), k); for (const o of baseSolids()) if (!(o.baseY > 2)) assert.ok(!hit(o, { x: SPOTS[k][0], z: SPOTS[k][1] }), `${k} is inside a wall`); }
  for (const m of list) m.steps.forEach((s, i) => { const p = m.steps[i - 1]; if (p && Object.values(P.spots).includes(s.target) && s.target !== p.target) assert.ok(Math.hypot(s.target.x - p.target.x, s.target.z - p.target.z) > 8, `${m.id}:${i}`); });
});

/* The whole of it, with a player who does what each step asks and nothing else. */
const make = (list = jobs, fresh = true) => {
  if (fresh) saved = {}; const t = { wanted: 0 }, bank = [], said = [], heard = [], mission = { active: false, route(p, l) { this.active = true; this.label = l; }, stop() { this.active = false; }, setMarkerColor() {}, setRadius() {} };
  const s = new StoryManager(mission, t, { flash: (x) => said.push(x) }, { addCash: (n) => bank.push(n) }); s.robbery = { restock() {} }; s.useCampaign(list); s.talk = new Dialogue({ show: (l) => l && heard.push(`${l.who}: ${l.text}`) });
  const w = { free: true, onFoot: false, damage: 0.1, at: null, wanted: 0 }, me = { ...GO, speed: 0 };
  const tick = (n = 1, dt = 0.1) => { for (let i = 0; i < n; i++) { w.wanted = t.wanted; s.update(me, dt, w); } };
  const step = () => s.active?.steps[s.stepIdx];
  return { s, t, bank, said, heard, w, me, mission, tick, step };
};
function play(g, id) {
  const { s, t, w, me } = g; assert.ok(s.startMission(id, me), `${id} does not start`); const steps = s.active.steps;
  for (let i = 0; i < steps.length; i++) {
    const q = steps[i]; assert.equal(g.step(), q, `${id}:${i}`);
    Object.assign(me, q.target, { speed: 0 }); w.onFoot = !!(q.onFoot || q.ride || q.rob || q.enter);
    if (q.needZeroHeat) { t.wanted = Math.max(1, t.wanted); g.tick(3); assert.equal(g.step(), q, `${id}:${i} done with police on you`); t.wanted = 0; }
    if (q.needDowned) { g.tick(3); assert.ok(t.wanted > 2); assert.equal(g.step(), q); for (let k = 0; k < q.needDowned; k++) t.onOfficerDown(me.x, me.z); }
    if (q.onFoot) { w.onFoot = false; g.tick(3); assert.equal(g.step(), q, `${id}:${i} done from the car`); w.onFoot = true; }
    if (q.needCar) { w.onFoot = true; g.tick(3); assert.equal(g.step(), q, `${id}:${i} done without a car`); w.onFoot = false; }
    if (q.enter) s.robbery = { ...s.robbery, inside: true, store: { block: q.enter } };
    if (q.rob) { g.tick(3); assert.equal(g.step(), q); s.onTake(q.rob, q.take); }
    if (q.ride) { g.tick(3); w.at = 'el'; g.tick(3); w.at = 'car'; g.tick(3); assert.equal(g.step(), q); w.at = q.ride; }
    if (q.hold) { g.tick(q.hold * 10 - 10); assert.equal(g.step(), q, `${id}:${i} too soon`); if (q.keepHeat) assert.ok(t.wanted >= q.keepHeat); while (g.step() === q) g.tick(); } else g.tick();
    w.at = null;
  }
  assert.equal(s.active, null, `${id} never ends`); assert.ok(s.done.has(id)); g.tick(800);
}
const open = (g) => g.s.missions.filter((m) => m.campaign && !g.s.done.has(m.id) && !g.s.lockedBy(m) && g.s.playable(m)).map((m) => m.id);

for (const [pick, other, money, word] of [['camp_9a', 'camp_9b', 75000, /Sit, Teddy/], ['camp_9b', 'camp_9a', 100000, /cell has character/]]) test(`the whole story, ${pick}: every step in order, the talk with it, the ending that goes with the choice`, () => {
  let g = make(); assert.deepEqual(open(g), []); for (const m of crew) play(g, m.id); assert.ok(g.heard.some((l) => l === `mika: ${CREW_LINES.crew_4.end[1][1]}`));
  for (let n = 0; n < 20 && open(g).length; n++) {
    const now = open(g); if (now.length === 2) assert.deepEqual(now, ['camp_9a', 'camp_9b']); else assert.equal(now.length, 1);
    const id = now.length === 2 ? pick : now[0]; g.heard.length = 0; play(g, id);
    for (const [who, text, o] of get(id).end) if (!o || g.s.done.has(o.if)) assert.ok(g.heard.includes(`${who}: ${text}`), `${id}: unheard: ${text}`);
    if (id !== 'camp_11') { const bank = g.bank; g = make(jobs, false); g.bank.push(...bank); }           // a reload after every job
  }
  assert.equal(g.s.done.size, crew.length + jobs.length - 1); assert.ok(!g.s.done.has(other)); assert.equal(g.s.startMission(other, g.me), false, 'both ways'); assert.ok(!open(g).includes(other)); assert.ok(g.bank.includes(money)); assert.ok(g.heard.some((l) => word.test(l)));
  assert.ok(g.s.startMission('camp_11', g.me), 'can be played again');
});
test('the choice changes the way back into the base', () => {
  const a = resolve(get('camp_10'), new Set(['camp_9a'])), b = resolve(get('camp_10'), new Set(['camp_9b'])); assert.equal(a.steps[0].target, NO_BASE.motorpool); assert.equal(b.steps[0].target, NO_BASE.gate); assert.equal(b.steps.length, a.steps.length + 1); assert.ok(b.payout > a.payout); assert.ok(!JSON.stringify(b.call).includes('my key')); assert.equal(get('camp_10').steps.length, 6, 'the table itself is untouched');
});
test('without the railway or the shops the story still has a way through, or says it is not open', () => {
  const g = make(plain); g.s.done.add('camp_2'); play(g, 'camp_3'); assert.ok(g.s.done.has('camp_3')); g.s.robbery = null; g.s.done.add('camp_1'); g.s.done.delete('camp_2'); assert.equal(g.s.startMission('camp_2', g.me), false);
});
test('failing: arrested, too late, the car wrecked. The job is over, the talk stops, nothing is lost, and it starts again after a reload', () => {
  const g = make(); for (const id of ['crew_4', 'camp_1']) g.s.done.add(id); saves.setItem('hb.story', JSON.stringify([...g.s.done]));
  g.s.startMission('camp_2', g.me); g.tick(15); assert.ok(g.s.talk.line); assert.equal(g.s.fail(true), false); assert.equal(g.s.active, null); assert.equal(g.s.talk.line, null); g.tick(70); assert.match(g.heard.at(-1), /It's glue/); assert.equal(g.bank.length, 0);
  assert.equal(g.s.fail(), true, 'nothing left to fail');
  const h = make(jobs, false); assert.deepEqual(open(h), ['camp_2']); assert.ok(h.s.startMission('camp_2', h.me)); Object.assign(h.me, h.step().target); h.tick(2); h.s.onTake(292, 500); h.tick(2); assert.equal(h.step().within, 150); h.tick(400); assert.match(h.mission.label, /1:(50|49)$/); h.tick(1200); assert.equal(h.s.active, null); assert.ok(h.said.some((x) => /TOO LATE/.test(x)));
  assert.ok(h.s.startMission('camp_1', h.me)); Object.assign(h.me, h.step().target); h.tick(2); h.w.damage = 0.3; h.tick(1); assert.ok(h.s.active, 'old dents count from here'); h.w.damage = 0; h.tick(1); h.w.damage = 0.3; h.tick(1); assert.match(h.mission.label, /CAR 14%/); h.w.damage = 0.4; h.tick(1); assert.equal(h.s.active, null); assert.ok(h.said.some((x) => /WRECK/.test(x)));
});
test('they ring when you are idle, once, and not with police on you or a fare aboard', () => {
  const g = make(); g.tick(400); assert.deepEqual(g.heard, []); g.s.done.add('crew_4'); g.t.wanted = 1; g.tick(400); assert.deepEqual(g.heard, []); g.t.wanted = 0; g.w.free = false; g.tick(400); assert.deepEqual(g.heard, []); g.w.free = true; g.tick(300); assert.match(g.heard[0], /^teddy/); g.tick(3000); assert.equal(g.heard.length, get('camp_1').ring.length);
});
test('the phone lists what is open, not the plot', () => {
  const g = make(), camp = () => g.s.missions.filter((m) => m.campaign).map((m) => m.id); assert.deepEqual(camp(), ['camp_1']); assert.equal(g.s.lockedBy(get('camp_1')), crew[3].title); g.s.useFirst(firstTrain(rail)); assert.equal(g.s.missions[0].id, 'first_train');
  for (const id of ['crew_4', 'camp_1']) g.s.done.add(id); assert.deepEqual(camp(), ['camp_2', 'camp_1']);
});
test('every fight of the campaign has open ground, a road, and officers enough, on easy and on hard', () => {
  const fights = jobs.flatMap((m) => m.steps.filter((s) => s.needDowned).map((s) => ({ m, s }))); assert.equal(fights.length, 4);
  for (const { m, s } of fights) {
    let n = 0, ok = 0; for (let x = -s.radius; x <= s.radius; x += 3) for (let z = -s.radius; z <= s.radius; z += 3) if (Math.hypot(x, z) < s.radius) { n++; ok += !inBuilding(d, s.target.x + x, s.target.z + z); } assert.ok(ok / n > 0.5, `${m.id}: ${ok} of ${n} open`);
    for (const hard of [false, true]) {
      const c = new Chase(city, { hard, ...s.target }), sm = new StoryManager(null, c.traffic, { flash() {} }, { addCash() {} }); c.traffic.onBust = () => {}; sm.active = { ...m, steps: [s, { ...s, needDowned: 0 }] }; sm.stepIdx = 0; let gun = 0;
      c.run(300, (c, dt) => { sm.update(c.me, dt); gun -= dt; const o = c.officers.find((q) => q.d < 30); if (o && gun <= 0) { gun = 0.7; c.shoot(); c.traffic.officerHit(o.c, 26); } return sm.stepIdx > 0; });
      assert.equal(sm.stepIdx, 1, `${m.id} ${hard ? 'hard' : 'easy'}: ${sm.downed}/${s.needDowned} after ${c.t | 0} s`);
    }
  }
});
