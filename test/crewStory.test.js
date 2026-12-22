import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const saved = {}; globalThis.localStorage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } };
const { StoryManager, STORY_MISSIONS } = await import('../src/game/storyMissions.js');
const { STORES, toWorld } = await import('../src/world/stores.js');
const { District } = await import('../src/world/district.js');
const { Holdup } = await import('../src/game/robbery.js');

const crew = STORY_MISSIONS.filter((m) => m.id.startsWith('crew_'));
const make = () => { const t = { wanted: 0 }, bank = [], s = new StoryManager(null, t, { flash() {} }, { addCash: (n) => bank.push(n) }); s.robbery = { restock() {} }; return { s, t, bank }; };

test('the crew story plays through in order: each job opens the next, pays once, and is remembered', () => {
  const { s, t, bank } = make();
  for (const [i, m] of crew.entries()) {
    if (i) assert.equal(s.lockedBy(m), null); 
    for (const later of crew.slice(i + 1)) assert.equal(s.startMission(later.id), false, `${later.id} starts too early`);
    assert.equal(s.startMission(m.id), true);
    for (let k = 0; k < 40 && s.active; k++) {
      const step = s.active.steps[s.stepIdx], me = { ...step.target, speed: 0 };
      if (step.enter) { s.update(me, 0.1); assert.equal(s.active.steps[s.stepIdx], step, 'parked outside is not walking in'); s.robbery.inside = true; s.robbery.store = { block: 1 }; s.update(me, 0.1); assert.equal(s.active.steps[s.stepIdx], step, 'another store'); s.robbery.store = { block: step.enter }; }
      if (step.rob) { s.update(me, 0.1); assert.equal(s.active.steps[s.stepIdx], step, 'standing there is not robbing it'); s.onTake(1, 1e6); s.update(me, 0.1); assert.equal(s.active.steps[s.stepIdx], step, 'another store does not count'); s.onTake(step.rob, step.take); }
      if (step.needZeroHeat) { t.wanted = 2; s.update(me, 0.1); assert.equal(s.active.steps[s.stepIdx], step); t.wanted = 0; }
      s.update(me, 0.1);
    }
    assert.equal(s.active, null, `${m.id} never ends`);
  }
  assert.deepEqual(bank, crew.map((m) => m.payout));
  assert.equal(make().s.lockedBy(crew[3]), null, 'progress is saved');
});
test('every job sends you to the store it means, and asks for no more than that store holds', () => {
  const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url))));
  for (const step of crew.flatMap((m) => m.steps).filter((q) => q.rob)) {
    const st = STORES.find((q) => q.block === step.rob), b = d.blocks.find((q) => q.id === step.rob), c = Math.cos(b.angle), q = Math.sin(b.angle);
    assert.ok(Math.hypot(b.x + st.x * c - st.y * q - step.target.x, b.y + st.x * q + st.y * c - step.target.z) < 6, step.text);
    for (let seed = 0; seed < 300; seed++) { const h = new Holdup(st.kind, seed); assert.ok(h.till + h.cases.reduce((a, n) => a + n, 0) >= step.take, `${step.text}: ${h.till}`); }
  }
});
test('without the stores the crew jobs are not offered', () => { const { s } = make(); s.robbery = null; assert.ok(!s.playable(crew[0])); assert.ok(s.playable(STORY_MISSIONS.find((m) => m.id === 'race_1'))); });

test('every step you drive to has a road well inside its ring, and none of them is where a new game starts', async () => {
  const { registerHooks } = await import('node:module'), { readFileSync } = await import('node:fs'); registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
  const { District } = await import('../src/world/district.js'), { STORY_MISSIONS: all } = await import('../src/game/storyMissions.js'), { firstTrain, firstPlaces } = await import('../src/game/firstTrain.js');
  const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url)))), first = firstTrain(firstPlaces(d));
  const road = (t, r) => { for (let a = 0; a < 72; a++) for (let k = 0; k < r; k++) if (d.tarmacDepth(t.x + Math.cos(a * Math.PI / 36) * k, t.z + Math.sin(a * Math.PI / 36) * k) < -1) return true; return false; };
  for (const m of [...all, { ...first, steps: first.steps.slice(0, 2) }]) m.steps.forEach((s, i) => { if (!s.target || s.needDowned) return; const r = s.radius || 24; assert.ok(road(s.target, r - 6), `${m.id}:${i} cannot be driven to`); if (i === 0) assert.ok(Math.hypot(s.target.x - 2354, s.target.z - 1408) > r, `${m.id} begins where you stand`); });
});
