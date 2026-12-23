import test from 'node:test';
import assert from 'node:assert/strict';
import { Speaker, SAY, mouthAt, speakingFor, track } from '../src/game/speech.js';
import { HABITS } from '../src/game/habits.js';
import { lineSeconds } from '../src/game/dialogue.js';
import { mouthCode, mouthDecode, openMouth, slitOf } from '../src/world/humanMouth.js';
import { bodies } from '../tools/sense/body.mjs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { measure as motion, faults } from '../tools/sense/motion.mjs';
import { bodyOf, measure } from '../src/world/humanParts.js';

const run = (text, T = lineSeconds(text), n = 120) => Array.from({ length: Math.ceil(T * n) }, (_, i) => [...mouthAt(text, i / n, T)]);

test('a mouth opens and shuts with the words, and is shut before, after and for a full stop', () => {
  const text = 'Park it there. Nobody looks twice at a bad paint job.', M = run(text), open = M.map((m) => m[0]);
  assert.ok(Math.max(...open) > 0.55); assert.ok(open.every((o) => o >= 0 && o <= 1)); assert.ok(M.every((m) => Math.abs(m[1]) <= 1));
  assert.equal(open[0], 0); assert.equal(mouthAt(text, lineSeconds(text), lineSeconds(text))[0], 0);
  let beats = 0; for (let i = 1; i < open.length - 1; i++) if (open[i] > open[i - 1] && open[i] >= open[i + 1] && open[i] > 0.2) beats++;
  const rate = beats / speakingFor(text, 9); assert.ok(rate > 1.5 && rate < 8, `${rate} a second`);
  for (let i = 1; i < open.length; i++) assert.ok(Math.abs(open[i] - open[i - 1]) < 0.55, 'no jump');
});
test('lips meet on m, b and p; an o is round, an ee is wide', () => {
  const mid = (w) => { const T = speakingFor(w, 9); let best = [9, 0]; for (let i = 5; i < 95; i++) { const m = mouthAt(w, T * i / 100, 9); if (m[0] < best[0]) best = [m[0], i]; } return best[0]; };
  assert.ok(mid('mama') < 0.1); assert.ok(mid('papa') < 0.1);
  const most = (w, s) => run(w, 9).reduce((a, m) => Math.max(a, m[1] * s), 0); assert.ok(most('boo', 1) > 0.5); assert.ok(most('see', -1) > 0.4);
});
test('never longer than the line is up, any text', () => { for (const t of ['', '...', '42', 'Go.', 'x'.repeat(300)]) { assert.ok(speakingFor(t, 3) <= 2.75); run(t, 3).flat().forEach((v) => assert.ok(Number.isFinite(v))); } });

test('hands: not all the time, never the same twice, over by the end of the line', () => {
  const S = new Speaker(4), used = []; let busy = 0, moving = 0, t = 0;
  for (let k = 0; k < 40; k++) { const line = 'I told you, nobody goes down that street now. What do you want me to do?'; S.say(line, lineSeconds(line)); while (S.talking) { const g = S.hands(1 / 60, busy > 0); if (g) { used.push(g); busy = 2.4; } busy -= 1 / 60; S.update(1 / 60); t++; if (busy > 0) moving++; } busy = 0; }
  assert.ok(used.length > 40); for (let i = 1; i < used.length; i++) assert.notEqual(used[i], used[i - 1]); assert.ok(new Set(used).size >= 5); assert.ok(moving / t < 0.92);
  assert.ok(SAY.every((n) => HABITS[n]?.w === 0 && HABITS[n].fit));
});
test('two people chatting go on chatting, with pauses; hushed, a mouth is shut', () => {
  const S = new Speaker(2); let open = 0, still = 0; for (let i = 0; i < 3600; i++) S.update(1 / 60, true)[0] > 0.1 ? open++ : still++;
  assert.ok(open > 900 && still > 400, `${open} ${still}`); S.hush(); assert.deepEqual([...S.update(1 / 60)], [0, 0]); assert.ok(track('a').units > 0);
});

const { people } = await bodies(), doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(new URL('../public/models/humans/humans.glb', import.meta.url).pathname);
const lookOf = (name, n) => { const p = doc.getRoot().listNodes().find((x) => x.getName() === name).getMesh().listPrimitives()[0], a = p.getAttribute(p.listSemantics().find((s) => /LOOK/i.test(s))), o = new Uint8Array(n * 4); for (let i = 0; i < n; i++) o.set(a.getElement(i, []), i * 4); return o; };
const blank = (n) => ({ n, pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), uv: new Float32Array(n * 2), joints: new Uint8Array(n * 4), weights: new Uint8Array(n * 4), look: new Uint8Array(n * 4), anchor: 0 });
test('all twelve have a mouth: the lower lip goes with the jaw, the upper stays, the corners, eyes and throat too', () => {
  for (const p of people) {
    const m = p.lods[0], g = { ...m, look: lookOf(p.name + '_l0', m.n), nrm: new Float32Array(m.n * 3), uv: new Float32Array(m.n * 2) }, eye = measure(g, p.rest, p.sex).eye, S = slitOf(g, eye); assert.ok(S, p.name);
    const inside = openMouth(g, eye, blank); assert.ok(inside.n < 220 && inside.index.length / 3 < 260, `${p.name} ${inside.index.length / 3}`); assert.ok(inside.index.every((i) => i < inside.n));
    const jaw = (v) => g.look[v * 4 + 2], mid = (l) => l[l.length >> 1];
    assert.ok(jaw(mid(S.low)) > 240, `${p.name} low ${jaw(mid(S.low))}`); for (const v of S.up) assert.ok(jaw(v) < 26, `${p.name} up ${jaw(v)}`);
    for (let i = 0; i < g.n; i++) if (g.pos[i * 3 + 1] > eye[1] - 0.03 || g.pos[i * 3 + 1] < eye[1] - 0.2) assert.equal(jaw(i) + g.look[i * 4 + 3], 0, p.name);
    const beard = bodyOf(g); assert.equal(beard.look.length, beard.n * 4);
  }
});
test('two numbers in one, near enough', () => { for (const j of [0, 60, 255]) for (const l of [0, 100, 255]) { const c = mouthCode(j, l), [a, b] = mouthDecode(Math.fround(c)); assert.ok(c < 1); assert.ok(Math.abs(a - j / 255) < 0.02 && Math.abs(b - l / 255) < 0.01, `${j} ${l} ${a} ${b}`); } });

for (const n of ['emma', 'ruth', 'marcus']) test(`talking hands are what a person can do, and no arm is held straight out: ${n}`, () => {
  const P = people.find((p) => p.name === n);
  for (const h of SAY) { const r = motion(P, h, { step: 1 / 60 }); assert.deepEqual(faults(r), [], h); assert.ok(r.elbow < 125, `${h} elbow ${r.elbow}`); assert.ok(r.wrist < 62, `${h} wrist ${r.wrist}`); }
});
