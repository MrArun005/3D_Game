// node --test docs/audit/13-hardware-suite/tools/suite.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process'; import { mkdtempSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import * as S from '../suite/stats.js'; import { plan, flagsOf, optionsOf, seriesOrder, seriesMinutes, wrongOption } from '../suite/plan.js'; import { textureBytes, wholeFrame } from '../suite/count.js'; import { patched, read as readPatch } from './patch.mjs'; import { readFileSync } from 'node:fs'; import { rail, orderOf, QUICK, SCENES, SPEED } from '../suite/scenes.js'; import { blob, gameDigest } from './same-game.mjs'; import { fileFor } from './serve.mjs'; import { byFrame } from '../suite/probe.js'; 

import { certificate, isLocal } from './serve.mjs'; import { gameName } from '../suite/report.js'; import { X509Certificate, createPrivateKey } from 'node:crypto'; import { readdirSync } from 'node:fs';

test('the phone\'s certificate: three days, own addresses only, and no key left on the disk', () => {
  const left = () => readdirSync(tmpdir()).filter((f) => f.startsWith('nightfall-bench-')).length, was = left();
  const c = certificate(['192.168.1.20', '10.0.0.7']), x = new X509Certificate(c.cert);
  assert.ok(x.checkPrivateKey(createPrivateKey(c.key))); assert.equal(x.subjectAltName, 'IP Address:192.168.1.20, IP Address:10.0.0.7'); assert.equal(x.ca, false);
  assert.equal(Math.round((new Date(x.validTo) - new Date(x.validFrom)) / 864e5), 3); assert.equal(left(), was);
  assert.throws(() => certificate(['10.0.0.7'], 'no-such-program')); assert.equal(left(), was);
  assert.deepEqual(['192.168.0.2', '10.1.1.1', '172.20.10.2', '169.254.3.3', '172.32.0.1', '8.8.8.8', '100.64.0.1'].map(isLocal), [true, true, true, true, false, false, false]);
});
test('the report names the game, also when the commit is not known', () => {
  assert.equal(gameName(null), 'unknown'); assert.equal(gameName({ commit: null, samePinnedGame: true }), 'commit unknown · same game files as a23e3a4');
  assert.equal(gameName({ commit: 'a'.repeat(40), prototype: '12-fog' }), 'commit aaaaaaa · the haze test build'); assert.equal(gameName({ commit: null, game: 'b'.repeat(40) }), 'commit unknown · game files bbbbbbb');
});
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
test('WebGPU, a game with the old counter: a chunk counts each time it is replayed, a mipmap level too', () => {
  const info = { render: { drawCalls: 0, triangles: 0 }, update(o, n, k) { this.render.drawCalls++; this.render.triangles += n * k; } }, r = { info, _currentRenderBundle: null, backend: { beginBundle() {}, finishBundle() {}, addBundle() {}, textureUtils: { _generateMipmaps() {} } } }, b = r.backend, chunk = {}, group = {};
  assert.equal(wholeFrame(r, [group]), true); assert.equal(group.needsUpdate, true, 'recorded once more, so that there is a note'); wholeFrame(r, []);                 // twice is once
  r._currentRenderBundle = chunk; info.update({}, 10, 3); info.update({}, 5, 1); r._currentRenderBundle = null; b.finishBundle({}, chunk); b.addBundle({}, chunk);
  assert.deepEqual(info.render, { drawCalls: 2, triangles: 35 }, 'the frame that records: counted already'); info.render = { drawCalls: 0, triangles: 0 };
  b.addBundle({}, chunk); b.addBundle({}, chunk); assert.deepEqual(info.render, { drawCalls: 4, triangles: 70 }, 'the picture and a shadow map');
  b.textureUtils._generateMipmaps({ mipLevelCount: 10, depthOrArrayLayers: 1 }); assert.equal(info.render.drawCalls, 13);
});
test('a mended game and WebGL count for themselves', () => {
  const update = () => {}, mended = { info: { update }, backend: { beginBundle() {}, __replays: {} } }, gl = { info: { update }, backend: {} }, g = {};
  wholeFrame(mended, [g]); wholeFrame(gl, [g]); assert.equal(mended.info.update, update); assert.equal(gl.info.update, update); assert.equal(g.needsUpdate, undefined);
});
test('texture bytes: levels, compressed files, the samples on top, and renderbuffers on WebGL', () => {
  const gpuTex = (o) => ({ width: 8, height: 8, depthOrArrayLayers: 1, mipLevelCount: 1, sampleCount: 1, format: 'rgba8unorm', ...o }), t = () => ({ isTexture: true }), map = new Map(), data = new Map();
  const put = (g) => { const x = t(); map.set(x, 1); data.set(x, g); }; map.set({ isAttribute: true }, 99);
  put({ texture: gpuTex({ mipLevelCount: 4 }) }); put({ texture: gpuTex({ format: 'bc7-rgba-unorm' }) }); put({ texture: gpuTex({ format: 'rgba16float' }), msaaTexture: gpuTex({ format: 'rgba16float', sampleCount: 4 }) }); put({ texture: gpuTex({ format: 'depth24plus', sampleCount: 4 }) });
  assert.deepEqual(textureBytes({ info: { memoryMap: map }, backend: { get: (x) => data.get(x) } }), { textures: (64 + 16 + 4 + 1) * 4 + 64 + 512 + 256, picture: 2048 + 768 });
  let bound = null, on = null; const target = {}, a = { RENDERBUFFER_WIDTH: 10, RENDERBUFFER_HEIGHT: 10, RENDERBUFFER_INTERNAL_FORMAT: 0x881A, RENDERBUFFER_SAMPLES: 4 }, d = { ...a, RENDERBUFFER_INTERNAL_FORMAT: 0x81A6 };
  const file = { levels: 4 }, gl = { TEXTURE_2D: 5, TEXTURE_BINDING_2D: 6, TEXTURE_IMMUTABLE_LEVELS: 7, getParameter: () => 'before', bindTexture: (_, x) => { on = x; }, getTexParameter: () => on.levels, RENDERBUFFER: 1, bindRenderbuffer: (_, r) => { bound = r; }, getRenderbufferParameter: (_, k) => bound[k] }; for (const k of Object.keys(a)) gl[k] = k;
  const two = new Map([[{ isTexture: true, renderTarget: target }, 1], [{ isTexture: true, renderTarget: target }, 1], [{ isTexture: true, isCompressedTexture: true, mipmaps: [], image: { width: 8, height: 8 } }, 1], [{ isTexture: true, image: { width: 512, height: 512 }, late: true }, 1]]);
  assert.deepEqual(textureBytes({ info: { memoryMap: two }, backend: { gl, get: (x) => (x === target ? { msaaRenderbuffers: [a], depthRenderbuffer: d } : x.late ? { textureGPU: {} } : { textureGPU: x.isCompressedTexture ? file : { levels: 1 }, glTextureType: 5, glInternalFormat: x.isCompressedTexture ? 0x8E8C : 0x8058 }) } }), { textures: 4 + 4 + 85, picture: 3200 + 1600 }, 'the levels were dropped after the upload (ultra), and a file that is not in yet costs nothing'); assert.equal(bound, null); assert.equal(on, 'before');
});
test('compare: figures counted in two ways are left out, times are not', () => {
  const gl = (counts) => run({ about: { ...run().about, backend: 'WebGL2', counts } }), has = (a, b) => S.compare(a, b).rows.map((r) => r.metric);
  assert.ok(has(gl('counter alone'), gl('counter alone')).includes('tris')); const old = has(gl(undefined), gl('counter alone')); assert.ok(!old.includes('tris') && !old.includes('draws') && old.includes('mean'));
  assert.ok(!has(run(), run({ about: { ...run().about, counts: 'whole frame' } })).includes('tris'), 'WebGPU results of c2bc409 and before lack the shadow maps\' chunks');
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
  assert.deepEqual(Object.keys(SCENES), [...QUICK, 'harbour', 'mountain']);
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

const LIST = JSON.parse(readFileSync(new URL('../../12-fog/prototype/options.json', import.meta.url)));
test('the list of haze options: every one twice, the base at both ends and in the middle', () => {
  const o = optionsOf(LIST); assert.equal(o.options.length, 14); assert.equal(o.short.length, 5); assert.equal(o.options[0].id, 'none'); assert.ok(['tokyo-rain', 'drive-chunks', 'harbour', 'mountain'].every((s) => o.scenes.includes(s)));
  for (const ids of [o.short, o.options.map((x) => x.id)]) {
    const l = seriesOrder(ids); assert.deepEqual(l, [...l].reverse()); for (const id of ids.slice(1)) assert.equal(l.filter((x) => x === id).length, 2, id); assert.equal(l[0], 'none'); assert.equal(l[(l.length - 1) / 2], 'none');
    const p = plan('series-x', { ids, scenes: o.scenes }); assert.equal(p.length, l.length * o.scenes.length); for (let i = 0; i < l.length; i++) assert.deepEqual(p.filter((s) => s.boot === i).map((s) => s.scene), o.scenes); assert.deepEqual([...new Set(p.map((s) => s.boot))].length, l.length); assert.ok(seriesMinutes(p) > 10 && seriesMinutes(p) < 75, String(seriesMinutes(p)));
  }
  assert.equal(optionsOf(null), null); assert.equal(optionsOf({ kind: 'nightfall-options', options: [{ id: 'a' }] }), null); assert.equal(optionsOf({ ...LIST, options: [...LIST.options, LIST.options[1]] }), null);
});
test('an option that is not really on is refused', () => {
  const on = (air, fog = false) => ({ can: true, air, fog });
  for (const [f, s] of [['air=none', on(null)], ['haze', on(null, true)], ['air=froxel', on('froxel')], ['quality=low&air=mix', on('mix')], ['air=height&airstage=material', on(null, true)], ['', { can: false, air: null, fog: false }]]) assert.equal(wrongOption(f, s), null, f);
  for (const [f, s] of [['air=froxel', on(null)], ['air=froxel', on('mix')], ['haze', on(null)], ['air=none', on('fog')], ['air=none', on(null, true)], ['air=height&airstage=material', on('height')], ['air=mix', { can: false, air: null }]]) assert.ok(wrongOption(f, s), f);
});
test('options on a machine that gets warm: the heat is not blamed on them', () => {
  const ids = ['none', 'a', 'b', 'c'], cost = { none: 0, a: 0, b: 4, c: 0 }, warm = (i) => 10 + 6 * (1 - Math.exp(-i / 3));                 // quickly at first, then slower
  const v = seriesOrder(ids).map((option, boot) => ({ ok: true, option, boot, scene: 's', frames: { mean: 16.7 }, gpu: { pass: { p50: warm(boot) + cost[option] } } })), r = S.series(ids, v), g = (o) => r.rows.find((x) => x.option === o && x.metric === 'gpu');
  assert.equal(g('b').verdict, 'worse'); assert.ok(Math.abs(g('b').more - 4) < 1, String(g('b').more)); assert.equal(g('a').verdict, 'same'); assert.equal(g('c').verdict, 'same'); assert.ok(r.drift.s.gpu > 0.3); assert.ok(g('b').noiseKnown);
  assert.equal(S.series(ids, v.slice(0, 2)).rows.find((x) => x.option === 'a').verdict, 'unsure'); assert.deepEqual(S.series(ids, []).rows, []); assert.deepEqual(S.series(ids, v.map((x) => (x.option === 'none' ? { ...x, ok: false } : x))).rows, []);
});
test('chip time: compute work counts with the frame it belongs to', () => {
  const r = byFrame([['render', new Map([['0~r:1:5:f7', 3], ['1~r:2:6:f7', 2], ['2~r:1:5:f8', 4]])], ['compute', new Map([['0~c:1:9:f7', 1.5], ['1~c:2:9:f7', 0.5], ['2~c:1:9:f9', 8]])]]);
  assert.deepEqual(r.all, [7, 4]); assert.deepEqual(r.compute, [2]); assert.deepEqual(byFrame([['render', new Map([['a:f1', 2]])]]), { all: [2], compute: [] });
});
test('the patch goes in exactly, or not at all', () => {
  const p = '--- a/x\n+++ b/x\n@@ -2,2 +2,3 @@\n b\n-c\n+C\n+D\n', [f] = readPatch(p); assert.equal(f.path, 'x'); assert.equal(patched('a\nb\nc\nd\n', f.hunks), 'a\nb\nC\nD\nd\n');
  assert.throws(() => patched('a\nb\nx\nd\n', f.hunks), /line 3/); assert.throws(() => readPatch('hello')); assert.throws(() => readPatch('--- a/x\n+++ b/x\n@@ -1,3 +1,3 @@\n a'));
});
