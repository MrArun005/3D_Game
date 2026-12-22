import test from 'node:test';
import assert from 'node:assert/strict';
import { street, Chase } from '../tools/sim/police.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { StoryManager, STORY_MISSIONS } = await import('../src/game/storyMissions.js');
const { inBuilding } = await import('../src/world/frontage.js');
const city = street(), fights = STORY_MISSIONS.flatMap((m) => m.steps.map((s, i) => ({ m, s, i }))).filter((q) => q.s.needDowned);

test('every fight is on open ground with a road in its ring', () => {
  const d = city.district; assert.equal(fights.length, 3);
  for (const { m, s } of fights) {
    assert.ok(!inBuilding(d, s.target.x, s.target.z), `${m.id} is inside a building`); let open = 0, n = 0, road = Infinity;
    for (let x = -s.radius; x <= s.radius; x += 3) for (let z = -s.radius; z <= s.radius; z += 3) { const r = Math.hypot(x, z); if (r > s.radius) continue; n++; if (!inBuilding(d, s.target.x + x, s.target.z + z)) open++; if (d.tarmacDepth(s.target.x + x, s.target.z + z) < -1) road = Math.min(road, r); }
    assert.ok(road < 12, `${m.id}: ${road} m to the road`); assert.ok(open / n > 0.5, `${m.id}: ${open} of ${n} open`);
  }
});
test('a fight step always has somebody to fight, on easy too, and ends', () => {
  for (const { m, s, i } of fights) for (const hard of [false, true]) {
    const c = new Chase(city, { hard, ...s.target }), sm = new StoryManager(null, c.traffic, { flash() {} }, { addCash() {} });
    c.traffic.onBust = () => {}; sm.active = m; sm.stepIdx = i - 1; sm.update({ ...m.steps[i - 1].target, speed: 0 }, 0.03); assert.equal(sm.stepIdx, i);
    c.traffic.wanted = 0;                                                   // as it was when the meter had drained
    let gun = 0; c.run(240, (c, dt) => { sm.update(c.me, dt); gun -= dt; const o = c.officers.find((q) => q.d < 30); if (o && gun <= 0) { gun = 0.7; c.shoot(); c.traffic.officerHit(o.c, 26); } return sm.stepIdx !== i; });
    assert.equal(sm.stepIdx, i + 1, `${m.id} ${hard ? 'hard' : 'easy'}: ${sm.downed}/${s.needDowned} after ${c.t | 0} s`);
  }
});
test('walk away from a fight and they are not on you for ever; come back and it goes on', () => {
  const { m, s, i } = fights[0], t = { wanted: 0 }, sm = new StoryManager(null, t, { flash() {} }, { addCash() {} }); sm.active = m; sm.stepIdx = i;
  sm.update({ x: s.target.x + 300, z: s.target.z }, 0.1); assert.equal(t.wanted, 0);
  sm.update({ x: s.target.x + 10, z: s.target.z }, 0.1); assert.ok(t.wanted >= 2);
  t.onOfficerDown(s.target.x, s.target.z); assert.equal(sm.downed, 1, 'traffic tells the job itself, whatever did it');
});
