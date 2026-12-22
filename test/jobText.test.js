import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
let saved = {};
globalThis.localStorage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = String(v); } };
const { Jobs } = await import('../src/game/jobs.js');
const { missionLine } = await import('../src/ui/hud.js');

test('a getaway never talks of a package or a stop; a race names its purse in dollars', () => {
  const nodes = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) nodes.push({ id: nodes.length, x: i * 150, y: j * 150, kind: 'cross' });
  const run = (first) => {
    const said = [], lines = [], real = Math.random; let n = 0, st = 7;
    const mission = { addListener() {}, route(p) { this.points = p; this.index = 0; }, stop() {}, setMarkerColor() {}, index: 0 };
    const jobs = new Jobs(mission, { wanted: 0 }, { flash: (t) => said.push(t), setJob: (t) => lines.push(t) }, { graph: { nodes }, blocks: [] });
    Math.random = () => (n++ ? (st = (st * 16807) % 2147483647) / 2147483647 : first); try { jobs.toggle({ x: 375, z: 375 }); } finally { Math.random = real; }
    const j = jobs.job, fast = (p) => ({ x: p.x, z: p.y, fwdSpeed: 20 });
    jobs.update(fast(j.a), 0.1); const early = lines.at(-1); mission.index = 1; jobs.update(fast(j.a), 0.1); jobs.traffic.wanted = 0; jobs.update(fast(j.b), 0.1);
    return { kind: j.kind, said: said.join('\n'), early, late: lines.at(-1) };
  };
  const g = run(0.6); assert.equal(g.kind, 'getaway'); assert.ok(!/PACKAGE|STOP/.test(g.said), g.said);
  const c = run(0.1); assert.equal(c.kind, 'courier'); assert.match(c.said, /STOP TO LOAD PACKAGE/); assert.match(c.early, /PICK UP$/); assert.match(c.late, /DROP OFF$/);
  const r = run(0.8); assert.equal(r.kind, 'race'); assert.match(r.said, /RACE · \$\d+ · PAR/); assert.ok(!/COME TO A STOP/.test(r.said), r.said);
});

test('a count and a clock only where they mean something', () => {
  const m = (o) => ({ active: true, points: [1], label: 'GO THERE', message: '', messageFor: 0, status: () => ({ line: '1/8', time: 12.34, best: 50 }), ...o });
  assert.equal(missionLine(m({ points: Array(8) })), 'CHECKPOINT 1/8   12.3s   BEST 50.0s');
  assert.equal(missionLine(m({ isJob: true, isStory: true })), 'GO THERE');
  assert.equal(missionLine(m({ isJob: true, isStory: true, message: 'GO THERE', messageFor: 2 })), null, 'said twice');
  assert.equal(missionLine(m({ isJob: true, points: [1, 2] })), null);
  assert.equal(missionLine(m({ isJob: true, points: [1, 2, 3] })), 'CHECKPOINT 1/8');
  assert.equal(missionLine(m({ status: () => null })), null); assert.equal(missionLine(null), null);
});
