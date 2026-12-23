// node --test docs/audit/13-hardware-suite/tools/suite.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process'; import { mkdtempSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import * as S from '../suite/stats.js'; import { plan, flagsOf } from '../suite/plan.js'; import { rail, orderOf, QUICK, SCENES, SPEED } from '../suite/scenes.js'; import { blob, gameDigest } from './same-game.mjs'; import { fileFor } from './serve.mjs'; import { countOf, replays } from '../suite/probe.js';

test('frame numbers: known input, known output', () => {
  const ms = [...Array(98).fill(16), 40, 60], f = S.frames(ms, 16.667);
  assert.equal(f.n, 100); assert.equal(f.over16, 2); assert.equal(f.over33, 2); assert.equal(f.late, 2);
  assert.equal(f.p50, 16); assert.equal(f.p95, 16); assert.equal(f.p99, 40); assert.equal(f.worst, 60);
  assert.equal(f.low1, 16.7); assert.equal(f.fps, S.round(100000 / (98 * 16 + 100), 1));           // the slowest one of a hundred: 60 ms
  assert.equal(S.frames([5]), null);
});
test('refresh rate: found through a hiccup, and Low Power Mode is 30', () => {
  const at = (hz, n = 90) => Array.from({ length: n }, (_, i) => i * 1000 / hz + (i > 40 ? 70 : 0));
  assert.equal(S.refreshOf(at(60)).hz, 60); assert.equal(S.refreshOf(at(120)).hz, 120); assert.equal(S.refreshOf(at(30)).hz, 30); assert.equal(S.refreshOf([1, 2]), null);
  assert.equal(S.refreshOf(at(60).map(Math.round)).hz, 60);                                         // Safari's whole milliseconds
});
test('the middle visit speaks, and the noise is known', () => {
  const v = (m) => ({ ok: true, frames: { mean: m, fps: 1000 / m, n: 10, over16: 1, over33: 0, late: 0 }, cpu: { p50: 5 }, draws: 700 });
  const c = S.combine([v(10), v(12), v(11), { ok: false }]); assert.equal(c.mean, 11); assert.equal(c.noise.mean, S.round(2 / 11, 4)); assert.equal(c.good, 3); assert.equal(c.n, 30); assert.equal(c.long, null);
  assert.equal(S.combine([{ ok: false }]).good, 0); assert.equal(S.combine([v(10)]).noise.mean, null);
});
test('heat: slower work is seen, steady work is not', () => {
  const rows = (f) => Array.from({ length: 10 }, (_, i) => ({ mean: f(i), cpu: 5, p95: 20 }));
  assert.equal(S.heat(rows(() => 16.7)).verdict, 'no slowing seen'); assert.equal(S.heat(rows((i) => 16 + i)).verdict, 'slower when warm');
  assert.equal(S.heat(rows((i) => 16 + i).slice(0, 2)).verdict, 'too few minutes to say');
  const wander = (probe) => S.heat(Array.from({ length: 10 }, (_, i) => ({ mean: 16.7, cpu: 5 + i, probe: probe(i) }))).verdict;
  assert.equal(wander(() => 3), 'no slowing seen'); assert.equal(wander((i) => 3 + i), 'slower when warm');
});
const run = (o = {}, scene = {}) => ({ kind: 'nightfall-bench', version: 1, status: 'done', software: false, device: { browser: 'Chrome 141.0.1', os: 'macOS', refresh: { hz: 60 }, clockMs: 0.1 }, about: { backend: 'WebGPU', gpu: 'apple', quality: 'balanced', drawn: [2040, 1147], view: [1440, 810] }, scenes: { 'tokyo-day': { good: 2, mean: 17, p95: 18, p99: 20, low1: 45, cpu: 8, draws: 700, tris: 3e6, noise: { mean: 0.02, p95: 0.03 }, ...scene } }, ...o });
test('compare: the same is the same, slower is a regression, small is noise', () => {
  assert.equal(S.compare(run(), run()).worse, 0); assert.equal(S.compare(run(), run({}, { mean: 17.3 })).worse, 0);
  const r = S.compare(run(), run({}, { mean: 20 })); assert.equal(r.worse, 1); assert.ok(r.comparable);
  assert.equal(S.compare(run({}, { noise: { mean: 0.3 } }), run({}, { mean: 20 })).worse, 0);        // the two visits lay further apart than that
  assert.equal(S.compare(run({}, { mean: 20 }), run()).better, 1); assert.equal(S.compare(run(), run({}, { low1: 30 })).worse, 1);
  assert.equal(S.compare(run(), run({ scenes: { 'tokyo-day': { good: 0 } } })).lost.length, 1);
});
test('compare: another backend, size, chip or a software picture is refused', () => {
  const about = (o) => run({ about: { ...run().about, ...o } });
  for (const other of [about({ backend: 'WebGL2' }), about({ drawn: [800, 450] }), about({ quality: 'low' }), run({ software: true })]) assert.equal(S.compare(run(), other).comparable, false);
  assert.equal(S.compare(run({ software: true }), run({ software: true })).comparable, false);
  assert.ok(S.compare(run(), run({ device: { ...run().device, browser: 'Chrome 141.0.9' } })).comparable);
});
test('draws and triangles: the recorded chunks are added on WebGPU only', () => {
  const snap = { draws: 500, tris: 2e6, bundledDraws: 400, bundledTris: 1e6 }, gpu = { backend: { beginBundle() {} } }, gl = { backend: {} }, rec = new Map([['a', {}], ['b', { isBundleGroup: true }]]);
  const see = (r, chunks) => countOf(snap, replays(r, chunks));
  assert.deepEqual(see(gpu, rec), { draws: 900, tris: 3e6 }); assert.deepEqual(see(gl, rec), { draws: 500, tris: 2e6 });     // WebGL draws them itself: once is enough
  assert.deepEqual(see(gpu, new Map([['a', {}]])), { draws: 500, tris: 2e6 });                                               // ?nobundles
  assert.deepEqual(countOf({ draws: 5, tris: 6 }, true), { draws: 5, tris: 6 });
});
test('compare: figures counted in two ways are left out, times are not', () => {
  const gl = (counts) => run({ about: { ...run().about, backend: 'WebGL2', counts } }), has = (a, b) => S.compare(a, b).rows.map((r) => r.metric);
  assert.ok(has(gl('counter alone'), gl('counter alone')).includes('tris')); const old = has(gl(undefined), gl('counter alone')); assert.ok(!old.includes('tris') && !old.includes('draws') && old.includes('mean'));
  assert.ok(has(run(), run({ about: { ...run().about, counts: 'chunks added' } })).includes('tris'));
});
test('the same game is known by its files, without git', () => {
  const d = mkdtempSync(join(tmpdir(), 'nf13-')); writeFileSync(join(d, 'x'), 'hello\n'); writeFileSync(join(d, '.DS_Store'), 'mac');
  assert.equal(blob(join(d, 'x')), 'ce013625030ba8dba906f756967f9e9ca394464a');                    // what git hash-object says
  const one = gameDigest(d, ['x']); assert.equal(gameDigest(d, ['x', '.DS_Store']), one); writeFileSync(join(d, 'x'), 'hello!\n'); assert.notEqual(gameDigest(d, ['x']), one);
});
test('compare.mjs answers with its exit code', () => {
  const d = mkdtempSync(join(tmpdir(), 'nf13-')), f = (n, r) => { const p = join(d, n); writeFileSync(p, JSON.stringify(r)); return p; }, go = (...a) => spawnSync(process.execPath, [new URL('./compare.mjs', import.meta.url).pathname, ...a], { encoding: 'utf8' });
  const a = f('a.json', run()), slow = f('b.json', run({}, { mean: 25, p95: 33 })), soft = f('c.json', run({ software: true })), junk = f('d.json', { hello: 1 });
  assert.equal(go(a, a).status, 0); const r = go(a, slow); assert.equal(r.status, 1); assert.match(r.stdout, /WORSE/); assert.equal(go(a, soft).status, 2); assert.equal(go(a, junk).status, 2); assert.equal(go(a).status, 2); assert.equal(go().status, 2);
  const ab = f('e.json', { ...run(), mode: 'ab', variants: { A: { about: run().about, scenes: run().scenes }, B: { about: { ...run().about, quality: 'low' }, scenes: run({}, { mean: 30 }).scenes } } }); assert.equal(go(ab).status, 1);
});
test('the plan: every scene in every pass, in another order, B between two As', () => {
  const q = plan('quick'); assert.equal(q.length, 16); assert.notDeepEqual(q.slice(0, 8).map((s) => s.scene), q.slice(8).map((s) => s.scene)); for (let p = 0; p < 6; p++) assert.deepEqual([...orderOf(QUICK, p)].sort(), [...QUICK].sort());
  assert.deepEqual([...new Set(plan('ab').map((s) => s.boot + s.variant))], ['0A', '1B', '2B', '3A']); assert.equal(plan('full').filter((s) => s.part === 'soak').length, 20); assert.equal(plan('soak60').length, 120);
  for (const m of ['quick', 'full', 'ab', 'soak60']) { const b = plan(m).map((s) => s.boot); assert.deepEqual(b, [...b].sort((x, y) => x - y)); }
  assert.deepEqual(Object.keys(SCENES), QUICK);
});
test('typed settings are cleaned', () => {
  assert.deepEqual(flagsOf('?quality=low&nopost px=1.5'), { flags: 'quality=low&nopost', mp: 1.5 }); assert.deepEqual(flagsOf('debug&time=3&<b>=1&haze'), { flags: 'haze', mp: null }); assert.deepEqual(flagsOf(null), { flags: '', mp: null });
});
test('the rail: no jump, never faster than asked, the same every time', () => {
  const route = [[0, 0], [200, 0], [205, 1], [209, 4], [212, 8], [213, 13], [213, 400], [900, 400]], R = rail(route, 5000); let p = R.at(0);
  for (let t = 0.02; t < R.seconds; t += 0.02) { const q = R.at(t), d = Math.hypot(q.x - p.x, q.z - p.z); assert.ok(d <= SPEED * 0.02 + 0.05, `${d} at ${t}`); assert.ok(q.v <= SPEED + 1e-6); p = q; }
  assert.deepEqual(rail(route, 5000).at(7.3), R.at(7.3)); assert.ok(Math.abs(R.at(1).yaw) < 1e-6); assert.ok(R.at(1e9).v === 0);
});
test('the server gives nothing outside its two folders', () => {
  assert.equal(fileFor('/', '/s', '/g'), '/s/index.html'); assert.equal(fileFor('/app.js', '/s', '/g'), '/s/app.js'); assert.equal(fileFor('/game/a/b.png', '/s', '/g'), '/g/a/b.png');
  for (const u of ['/..%2f..%2fetc/passwd', '/game/..%2f..%2fetc/passwd', '/%2e%2e%2fx', '/game/%2e%2e%2fsecret', '/a%00b', '/%zz']) { const f = fileFor(u, '/s', '/g'); assert.ok(f === null || f.startsWith('/s/') || f.startsWith('/g/'), `${u} -> ${f}`); }
});
