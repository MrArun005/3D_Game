import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { street, Chase } from '../tools/sim/police.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { StoryManager, STORY_MISSIONS } = await import('../src/game/storyMissions.js');
const { Jobs } = await import('../src/game/jobs.js');
const { CommandEngine } = await import('../src/game/commands.js');
const { RaceCircuit, PURSE } = await import('../src/game/raceCircuit.js');
const { getSampledTrack } = await import('../src/world/raceTrack.js');
const police = await import('../src/game/policeAi.js');

/* No race starts while the police are after you (Arun, 2026-12-24), and losing them is all it takes. */
const src = readFileSync('src/main.js', 'utf8'), WHY = /^NO RACE WHILE YOU ARE WANTED · LOSE THE POLICE FIRST$/;
/** A piece of main.js run as it is written: every name it uses that is not in `scope` is a stand-in that notes being touched. */
function piece(code, scope) {
  const touched = [], any = (name) => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any(`${name}.${String(k)}`)), set: (_, k) => (touched.push(`${name}.${String(k)} =`), true), apply: () => (touched.push(`${name}()`), 0) });
  const world = new Proxy({}, { has: (_, k) => typeof k === 'string' && !['Math', 'undefined'].includes(k), get: (_, k) => (k === Symbol.unscopables ? undefined : k in scope ? scope[k] : k in police ? police[k] : any(k)), set: (_, k, v) => { touched.push(`${k} =`); scope[k] = v; return true; } });
  return { go: new Function('world', `with (world) { return (${code}); }`)(world), touched };
}
const cut = (from, to) => { const i = src.indexOf(from); assert.ok(i >= 0, from); return src.slice(i, src.indexOf(to, i) + to.length); };
const calm = () => ({ wanted: 0, bustT: 0 });

test('START, the Mile and the checkpoint run refuse, say why, and touch nothing; without stars they go', () => {
  const ways = { START: cut('function startCircuitRace(', '\n}'), MILE: cut('function startHalsteadMile(', '\n}'), RUN: cut('window.__startRun = () => {', '\n  }').replace('window.__startRun = ', '') };
  for (const [name, code] of Object.entries(ways)) for (const [wanted, bustT] of [[0.02, 0], [1, 0], [2.4, 0], [5, 3], [0, 1.5], [0, 0]]) {
    const said = [], traffic = { ...calm(), startRace: () => 5, wanted, bustT }, car = { x: 1, z: 2, vx: 3, type: 'car' };
    const p = piece(code, { traffic, car, hud: { flash: (t) => said.push(t) }, rail: { at: null }, robbery: { inside: null }, dying: 0, wastedAnim: 0, onFoot: { active: false }, mission: { active: false, start: () => { car.x = 99; }, route() {} }, jobs: { job: null }, districtRef: { play: null }, HALSTEAD_MILE: [{ x: 9, z: 9 }], missionPoints: () => [{ x: 1, y: 1 }] });
    const went = p.go(), what = `${name}, ${wanted} stars, arrest ${bustT} s`;
    if (wanted || bustT) { assert.ok(!went, what); assert.equal(said.length, 1, what); assert.match(said[0], WHY); assert.deepEqual(p.touched, [], what); assert.deepEqual(car, { x: 1, z: 2, vx: 3, type: 'car' }, what); assert.equal(traffic.wanted, wanted); }
    else { assert.equal(went, true, what); assert.ok(!said.some((t) => WHY.test(t)), what); assert.notEqual(car.x, 1, what); }
  }
});
test('every key, card and command that starts a race goes through those', () => {
  assert.equal(src.match(/raceCircuit\.startCircuitRace\(/g).length, 1); assert.equal(src.match(/traffic\.startRace\?\.\(/g).length, 1);
  for (const m of src.matchAll(/mission\.start\(car/g)) assert.match(src.slice(m.index - 170, m.index), /raceRefused\(/, src.slice(m.index - 60, m.index + 20));
  for (const [ok, n] of [[undefined, 0], [true, 1]]) for (const line of ['/track', '/race'.replace('race', 'raceway'), '/mile']) { const posts = []; new CommandEngine({ chat: { post: (_, t) => posts.push(t) }, startTrackRace: () => ok, mile: () => ok }).execute(line); assert.equal(posts.length, n, `${line}: the chat says it is staging only when it is`); }
});
test('a room that starts while you are wanted races without you, and its end does not stop what you are on', () => {
  const said = [], calls = [], traffic = { wanted: 2 }, scope = { traffic, hud: { flash: (t) => said.push(t) }, car: {}, sitOut: false, mission: { start: () => calls.push('start'), stop: () => calls.push('stop') } };
  const { go } = piece(cut('net.onRace = (msg) => {', '\n  }').replace('net.onRace = ', ''), scope);
  go({ k: 'start', seed: 1 }); go({ k: 'stop', t: 3 }); assert.deepEqual(calls, []); assert.match(said[0], WHY); traffic.wanted = 0; go({ k: 'start', seed: 1 }); go({ k: 'stop', t: 3 }); assert.deepEqual(calls, ['start', 'stop']);
});
test('the phone\'s race jobs refuse while wanted and leave the job you are on alone; the others start as before', () => {
  for (const m of STORY_MISSIONS.filter((m) => !m.after && !m.steps.some((s) => s.rob))) {
    const said = [], t = { wanted: 1.3 }, s = new StoryManager(null, t, { flash: (q) => said.push(q) }, { addCash() {} }), on = STORY_MISSIONS.find((q) => q.id === 'heist_1'); s.active = on; s.stepIdx = 1;
    const went = s.startMission(m.id, { x: 0, z: 0 });
    if (m.type !== 'race') { assert.equal(went, true, m.id); continue; }
    assert.equal(went, false, m.id); assert.equal(s.active, on); assert.equal(s.stepIdx, 1); assert.deepEqual(said.filter((q) => !WHY.test(q)), []); assert.equal(said.length, 1); assert.equal(t.wanted, 1.3);
    t.wanted = 0; assert.equal(s.startMission(m.id, { x: 0, z: 0 }), true); assert.equal(s.active.id, m.id);
  }
});
test('G hands out no street race while you are wanted, and still hands out the rest', () => {
  const nodes = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) nodes.push({ x: 2000 + i * 150, y: 1000 + j * 150, kind: 'cross' });
  const kinds = (wanted) => { const seen = {}; for (let i = 0; i < 600; i++) { const j = new Jobs({ addListener() {}, route() {}, stop() {} }, { wanted }, { flash() {}, setJob() {} }, { graph: { nodes }, blocks: [] }); j.toggle({ x: 2400, z: 1400 }); if (j.job) seen[j.job.kind] = (seen[j.job.kind] ?? 0) + 1; } return Object.keys(seen).sort(); };
  assert.deepEqual(kinds(2), ['courier', 'fare', 'getaway']); assert.deepEqual(kinds(0), ['courier', 'fare', 'getaway', 'race']);
});
test('a real chase: refused from the crime until the last star is gone, allowed in that frame; an arrest clears it too', () => {
  const city = street(), s = city.stores.list[0], ask = (c) => police.raceRefused(c.traffic, null);
  const c = new Chase(city, { x: s.x, z: s.z, y: s.y, settle: 12 }); assert.equal(ask(c), false, 'a patrol about is no reason'); c.crime(2.4); let cooling = 0;
  c.run(150, (c, dt) => { c.me.x -= Math.sin(s.angle) * 6 * dt; c.me.z += Math.cos(s.angle) * 6 * dt; const w = c.traffic.wanted; assert.equal(ask(c), w > 0 || c.traffic.bustT > 0); if (w > 0 && w < 1) cooling++; return w <= 0; });
  assert.ok(cooling > 10, `${cooling} frames with less than a star`); assert.equal(c.arrests, 0); assert.equal(ask(c), false, 'lost them');
  const a = new Chase(city, { x: 2355, z: 1408, wanted: 2 }); let under = 0; a.run(60, (a) => { if (a.traffic.bustT > 0) { under++; assert.ok(ask(a)); } return a.arrests > 0; }); assert.ok(under > 10); assert.equal(a.arrests, 1); assert.equal(ask(a), false, 'the station lets you go');
});
test('stars that come during a race change nothing: it is run, won and paid', () => {
  const path = getSampledTrack(4), traffic = { ...calm(), makeCar: () => ({}) }, paid = [], car = {}, rc = new RaceCircuit({}, { flash() {} }, traffic, null, { addCash: (n) => paid.push(n) }); rc.startCircuitRace(car);
  let s = 0, lap = 0; for (let i = 0; i < path.length; i++) lap += Math.hypot(path[(i + 1) % path.length].x - path[i].x, path[(i + 1) % path.length].z - path[i].z);
  for (let t = 0; t < 400 && rc.state !== 'finished'; t += 1 / 30) { if (rc.state === 'racing') { s += 45 / 30; if (s > lap / 2) traffic.wanted = 3; const q = path[Math.floor((s % lap) / lap * path.length)]; car.x = q.x; car.z = q.z; } rc.update(1 / 30, car); }
  assert.equal(rc.state, 'finished'); assert.deepEqual(paid, [PURSE[1]]);
});
test('every other job of the phone still runs to its end and pays, stars and all', () => {
  for (const m of STORY_MISSIONS.filter((m) => !m.steps.some((s) => s.rob || s.enter))) {
    const t = { wanted: 0 }, paid = [], s = new StoryManager(null, t, { flash() {}, showVictoryBanner() {} }, { addCash: (n) => paid.push(n) }); assert.ok(s.startMission(m.id, { x: 0, z: 0 }), m.id); let stars = 0;
    for (let i = 0; i < 4000 && s.active; i++) { const q = s.active.steps[s.stepIdx]; stars = Math.max(stars, t.wanted); if (q.needDowned && i % 5 === 0) s.onOfficerDown(q.target.x, q.target.z); if (m.type === 'race') t.wanted = 2; else if (!q.needDowned) t.wanted = Math.max(0, t.wanted - 0.02); s.update({ ...q.target, speed: 0 }, 0.1); }
    assert.equal(s.active, null, `${m.id} stuck at step ${s.stepIdx}`); assert.equal(paid.length, 1, m.id); assert.ok(stars > 0 || !(m.heat > 0), m.id);
  }
});
test('the raceway\'s panel gives the same reason while you are wanted, and the key when you are not', () => {
  const hud = readFileSync('src/ui/hud.js', 'utf8'), i = hud.indexOf('st.inRaceway && !this.rail?.at'), tpl = hud.slice(hud.indexOf('innerHTML = `', i) + 12, hud.indexOf('`;', i) + 1);
  const panel = (traffic, phone) => new Function('policeAfter', 'NO_RACE', 'traffic', `return ${tpl}`).call({ phone }, police.policeAfter, police.NO_RACE, traffic);
  for (const phone of [null, {}]) { assert.match(panel({ wanted: 0.3 }, phone), /NO RACE WHILE YOU ARE WANTED<br>LOSE THE POLICE FIRST/); assert.doesNotMatch(panel({ wanted: 0.3 }, phone), /\[G\]|START RACE/); assert.match(panel({ wanted: 0 }, phone), phone ? /START RACE/ : /\[G\]/); }
  assert.match(hud, /#drawCircuitRace\(car, traffic\);/);
});
