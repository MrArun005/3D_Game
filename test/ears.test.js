import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const { Ears, pace, HUSH } = await import('../src/game/ears.js');
const { createSfx } = await import('../src/game/sfx.js');
const { createAudio } = await import('../src/game/audio.js');
const heard = () => { const log = []; return [log, new Proxy({}, { get: (_, n) => (...a) => log.push([n, ...a]) })]; };
const w = (o) => ({ x: 0, z: 0, look: 0, foot: true, speed: 0, grounded: true, land: 0, sat: false, surface: 'pavement', ...o });
/* a stand-in context that remembers every node, its links and when it stops */
function fake() {
  const nodes = [], param = (value = 0) => ({ value, set: [], setValueAtTime(v) { this.set.push(v); }, linearRampToValueAtTime(v) { this.set.push(v); }, exponentialRampToValueAtTime(v) { assert.ok(v > 0, 'an exponential ramp to nothing throws'); this.set.push(v); }, setTargetAtTime(v) { this.set.push(v); } });
  const node = (kind) => { const n = { kind, to: [], gain: param(1), frequency: param(440), Q: param(1), pan: param(), delayTime: param(), playbackRate: param(1), connect(q) { this.to.push(q); return q; }, disconnect() { this.to = []; }, start() { this.on = true; }, stop() { this.off = true; } }; nodes.push(n); return n; };
  const ctx = { nodes, sampleRate: 8000, currentTime: 0, state: 'running', destination: { out: true }, resume: () => Promise.resolve(), createBuffer: (c, n) => { const d = new Float32Array(n); return { getChannelData: () => d }; }, createDelay: () => node('delay') };
  for (const k of ['Gain', 'BiquadFilter', 'BufferSource', 'Oscillator', 'StereoPanner']) ctx['create' + k] = () => node(k); return ctx;
}
const boot = () => { const ctx = fake(); globalThis.window = { AudioContext: function () { return ctx; } }; const a = createAudio(); a.resume(); return [ctx, a]; };

test('steps follow the distance walked, on the ground only, and a landing is one sound', () => {
  const [log, audio] = heard(), e = new Ears(audio); const run = (s, o) => { for (let t = 0; t < s; t += 0.02) e.update(0.02, w(o)); };
  run(10, { speed: 1.6 }); const n = log.length; assert.ok(Math.abs(n - 16 / pace(1.6)) < 2, `${n} steps`); assert.ok(log.every((q) => q[0] === 'step')); log.length = 0;
  run(5, { speed: 6 }); assert.ok(log.length > 22 && log.length < 32, `${log.length} running`); log.length = 0; run(3, { speed: 4, grounded: false }); run(3, {}); run(3, { speed: 4, foot: false }); assert.equal(log.length, 0);
  for (const land of [0.9, 0.8, 0.5, 0.1, 0]) e.update(0.02, w({ land })); assert.deepEqual(log.map((q) => q[0]), ['land']);
});
test('sitting down and getting up are heard once each, and no steps between', () => {
  const [log, audio] = heard(), e = new Ears(audio); for (let i = 0; i < 40; i++) e.update(0.05, w({ sat: true, speed: 1 })); for (let i = 0; i < 4; i++) e.update(0.05, w({})); assert.deepEqual(log.map((q) => q[0]), ['sit', 'stand']);
});
test('a crowd is heard once per fright, from where it is, and not across the town', () => {
  const [log, audio] = heard(), e = new Ears(audio); e.update(0.02, w({})); e.fright(5, 0, 20); e.fright(5, 0, 20); assert.equal(log.length, 1); assert.ok(log[0][2] > 0.9, 'z is to the right of somebody looking along x'); e.update(HUSH + 0.1, w({})); e.fright(3, 0, 500); e.fright(0, 1, 1); assert.equal(log.length, 1); e.fright(3, 0, -10); assert.ok(log[1][2] < -0.9);
});
test('a bed that is off is silent: its swell is a share of its level, not something added to it', () => {
  const ctx = fake(), out = {}; createSfx(ctx, out, {}); for (const g of ctx.nodes.filter((n) => n.kind === 'Gain' && n.to.includes(out))) { assert.equal(g.gain.value, 0); assert.ok(!ctx.nodes.some((n) => n.to.includes(g.gain)), 'something writes past a bed\'s level'); }
  assert.equal(ctx.nodes.filter((n) => n.kind === 'Oscillator').length, 2);
});
test('on foot the engine and the wheels go quiet; the flat tyre only slaps through its own level', () => {
  const [ctx, a] = boot(), car = { rpm: 900, throttle: 0, gear: 2, speed: 0, flat: [], slip: 0 }; a.update(car); a.update(car, false);
  const osc = ctx.nodes.find((n) => n.kind === 'Oscillator' && n.type === 'sawtooth'), depth = osc.to[0].to[0], slap = ctx.nodes.find((n) => depth.to.includes(n.gain)); assert.equal(slap.to.length, 1); assert.equal(slap.to[0].gain.value, 0, 'the level behind the slap starts at nothing');
  a.update({ ...car, speed: 15, flat: [true] }); assert.ok(slap.to[0].gain.set.at(-1) > 0.3); a.update(car, false); assert.equal(slap.to[0].gain.set.at(-1), 0); assert.doesNotThrow(() => a.update(null, false));
});
test('every one-shot stops what it started, and the siren does not wail through what it missed', () => {
  const [ctx, a] = boot(), before = ctx.nodes.length, real = globalThis.setTimeout; globalThis.setTimeout = (f) => { f(); return 0; };
  try { for (const n of ['sit', 'stand', 'trainDoors', 'panic', 'step', 'land', 'explosion', 'pin', 'throwArc', 'dryFire', 'missionAccept', 'missionFail', 'doorShut', 'gunshot', 'cash', 'chime']) a[n](); } finally { globalThis.setTimeout = real; }
  for (const n of ctx.nodes.slice(before)) if (n.on) assert.ok(n.off, 'left running');
  a.siren(0, 0.1); const s = ctx.nodes.filter((n) => n.kind === 'Oscillator' && n.type === 'square').at(-1), was = s.frequency.set.length; ctx.currentTime = 600; a.siren(0, 0.1); assert.ok(s.frequency.set.length - was <= 6, `${s.frequency.set.length - was} changes at once`);
});
test('the train closes its loop without a step, and says which train it is', () => {
  const [ctx, a] = boot(), n = ctx.nodes.length; a.train(1, 20, 'metro', true); const src = ctx.nodes.slice(n).find((q) => q.kind === 'BufferSource'), d = src.buffer.getChannelData(0); let typical = 0; for (let i = 1; i < d.length; i++) typical = Math.max(typical, Math.abs(d[i] - d[i - 1])); assert.ok(Math.abs(d[0] - d.at(-1)) < typical * 1.2, `${Math.abs(d[0] - d.at(-1))} of ${typical}`);
  const w1 = ctx.nodes.slice(n).find((q) => q.kind === 'Oscillator').frequency.set.at(-1); a.train(1, 20, 'local'); assert.notEqual(ctx.nodes.slice(n).find((q) => q.kind === 'Oscillator').frequency.set.at(-1), w1); a.train(0, 0); assert.ok(ctx.nodes.slice(n).filter((q) => q.kind === 'Gain').every((g) => g.gain.set.at(-1) === 0));
});
test('main.js: nothing sets the rain but the weather, and you hear from where you stand', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'); assert.equal(src.match(/audio\.setRain\(/g).length, 1); assert.match(src, /audio\.update\(currentVehicle, !onFoot\.active\)/); assert.match(src, /ears\.place\(sx, sz, 260\)/);
});
