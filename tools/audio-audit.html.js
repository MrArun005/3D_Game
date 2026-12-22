/**
 * The sound audit's page half (2026-12-22): every sound of game/audio.js
 * rendered through an OfflineAudioContext and measured. Nobody listens here;
 * it finds what is silent, clipping, far louder than the rest, or never stops.
 * tools/audio-audit.mjs bundles and runs it.
 */
import { createAudio } from '../src/game/audio.js';
const RATE = 44100, db = (v) => (v > 1e-7 ? +(20 * Math.log10(v)).toFixed(1) : -140);

/** One rendering: `at` is [[seconds, fn(audio)], ...], `every` runs 20 times a second, `secs` long. */
async function render(secs, at, every = null) {
  let made = null; const later = [];
  class Ctx extends OfflineAudioContext { constructor() { super(2, Math.ceil(secs * RATE), RATE); made = this; } get state() { return 'running'; } resume() { return Promise.resolve(); } go() { return super.resume(); } }
  const real = [window.AudioContext, window.setTimeout]; window.AudioContext = Ctx; const a = createAudio(); a.resume(); window.AudioContext = real[0];
  window.setTimeout = (f, ms = 0) => { later.push([made.currentTime + ms / 1000, f]); return 0; };
  const step = 128 / RATE, tick = 0.05, jobs = at.map(([t, f]) => [t, f]); let next = 0;
  const run = () => { const now = made.currentTime + 1e-6; for (const list of [jobs, later]) for (let i = list.length - 1; i >= 0; i--) if (list[i][0] <= now) { const [, f] = list.splice(i, 1)[0]; f(a); } if (every) every(a, now, tick); };
  run(); const plan = () => { next += tick; const t = Math.ceil(next / step) * step; if (t >= secs - 0.01) return; made.suspend(t).then(() => { run(); plan(); made.go(); }); }; plan();
  const buf = await made.startRendering(); window.setTimeout = real[1]; return buf;
}
/** Peak, the loudest 400 ms (K-weighted, dB), the last 200 ms, when it falls silent, and the worst click. */
async function measure(buf, from = 0) {
  const o = new OfflineAudioContext(2, buf.length, RATE), s = o.createBufferSource(), hp = o.createBiquadFilter(), sh = o.createBiquadFilter(); s.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 38; hp.Q.value = 0.5; sh.type = 'highshelf'; sh.frequency.value = 1500; sh.gain.value = 4; s.connect(hp); hp.connect(sh); sh.connect(o.destination); s.start();
  const k = await o.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), KL = k.getChannelData(0), KR = k.getChannelData(1), i0 = Math.floor(from * RATE), W = Math.floor(0.05 * RATE), win = []; let peak = 0, dc = 0;
  for (let i = i0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); dc += L[i]; }
  for (let i = i0; i + W <= L.length; i += W) { let e = 0; for (let j = i; j < i + W; j++) e += KL[j] ** 2 + KR[j] ** 2; win.push(e / W); }
  let loud = 0; for (let i = 0; i + 8 <= win.length; i++) loud = Math.max(loud, win.slice(i, i + 8).reduce((a, b) => a + b, 0) / 8);
  let last = 0; win.forEach((e, i) => { if (e > 1e-9) last = i + 1; }); const tail = win.slice(-4).reduce((a, b) => a + b, 0) / 4;
  /* a click: one sample's step far above what the 20 ms round it do */
  let click = 0, where = 0; const B = 882; for (let i = i0 + 1; i + B < L.length; i += B) { let m = 0, e = 0, at = 0; for (let j = i; j < i + B; j++) { const q = Math.abs(L[j] - L[j - 1]); e += q; if (q > m) { m = q; at = j; } } const c = m / (e / B + 1e-6); if (m > 0.002 && c > click) { click = c; where = at / RATE; } }
  return { peak: db(peak), loud: db(Math.sqrt(loud)), tail: db(Math.sqrt(tail)), secs: +(last * 0.05).toFixed(2), click: +click.toFixed(1), clickAt: +where.toFixed(2), dc: +(dc / (L.length - i0)).toFixed(5) };
}

const car = (o = {}) => ({ rpm: 900, throttle: 0, gear: 2, speed: 0, slip: 0, flat: [], wet: 0, ...o });
const shots = {
  gunshot: (a) => a.gunshot(1, 'pistol'), shotgun: (a) => a.gunshot(1, 'shotgun'), rifle: (a) => a.gunshot(1, 'rifle'), gunshotFar: (a) => a.gunshot(0.15, 'pistol'), reload: (a) => a.reload(1.5), click: (a) => a.click(), hitmark: (a) => a.hitmark(true), whiz: (a) => a.whiz(0),
  thud6: (a) => a.thud(6), thud28: (a) => a.thud(28), doorOpen: (a) => a.doorOpen(), doorShut: (a) => a.doorShut(), horn: (a) => a.horn(0, 0), alarm: (a) => a.alarm(0, 0, 3), thunder: (a) => a.thunder(0.5), farSiren: (a) => a.farSiren(0), heartbeat: (a) => a.heartbeat(0.1, 1), cash: (a) => a.cash(), victoryFanfare: (a) => a.victoryFanfare.call(a), raceFinishFanfare: (a) => a.raceFinishFanfare(), countdownBeep: (a) => a.countdownBeep(true), chime: (a) => a.chime(),
  ...Object.fromEntries(['open', 'notes', 'drop', 'shut', 'zip'].map((c) => ['till_' + c, (a) => a.till(c)])),
  ...Object.fromEntries('skid brakeSqueal handbrake suspension bottomOut starter blowOff backfire engineKnock radiator dragMetal scrape crunch glass propBreak step jump land passBy casing dryFire weaponSwitch pin throwArc explosion checkpoint countdown raceStart finish missionAccept missionFail mapOpen mapClose hover gull bird shipHorn crane railPass'.split(' ').map((n) => [n, (a) => a[n]()])),
  ...Object.fromEntries('sit stand trainDoors panic'.split(' ').map((n) => [n, (a) => a[n]?.()])),
};
const loops = {
  boot_nothing: [4, [], null], engineIdle: [4, [], (a) => a.update(car())], engineFull: [4, [], (a) => a.update(car({ rpm: 6200, throttle: 1, speed: 45 }))], slide: [4, [], (a) => a.update(car({ rpm: 4000, slip: 0.5, speed: 20 }))], flat: [6, [], (a) => a.update(car({ rpm: 2500, speed: 15, flat: [true] }))],
  flatThenFixed: [8, [], (a, t) => a.update(car({ rpm: 1000, speed: t < 3 ? 15 : 0, flat: t < 3 ? [true] : [] }))], sameSpeedNoFlat: [6, [], (a) => a.update(car({ rpm: 2500, speed: 15 }))], onFootParked: [6, [], (a, t) => a.update(car({ rpm: 900 }), t < 1)],
  rain: [4, [[0, (a) => a.setRain(1)]]], siren: [6, [], (a) => a.siren(0, 0.1)], sirenFar: [6, [], (a) => a.siren(0, 0.8)], sirenAfterGap: [14, [], (a, t) => { if (t < 2 || t > 10) a.siren(0, 0.1); }], sirenGone: [6, [], (a, t) => a.siren(0, t < 2 ? 0.1 : 1)],
  tokyo: [6, [], (a) => a.tokyo(true)], beach: [12, [], (a) => a.place('', { onBeach: true, dt: 0 })], street: [6, [], (a) => a.place('LITTLE TOKYO', { crowd: 0.6, dt: 0 })], bridge: [12, [], (a) => a.place('', { elevated: true, dt: 0 })], bedsOff: [12, [], (a) => a.place('', { dt: 0 })],
  trainFull: [9, [], (a) => a.train(1, 22)], trainAboard: [9, [], (a) => a.train(0.8, 22, 'local', true)], metroAboard: [9, [], (a) => a.train(0.8, 24, 'metro', true)], trainStop: [9, [], (a, t) => a.train(0.8, Math.max(0, 14 - t * 3))],
  chaseMix: [6, [[2, shots.gunshot], [2.2, shots.explosion], [2.4, shots.crunch]], (a) => { a.update(car({ rpm: 6200, throttle: 1, speed: 45, slip: 0.3 })); a.siren(0, 0.05); a.tokyo(true); }],
};
window.audit = async (only) => {
  const out = {}; const loudOf = async (secs, at, every, from) => measure(await render(secs, at, every), from);
  for (const [n, f] of Object.entries(shots)) if (!only || only.includes(n)) try { out[n] = await loudOf(n === 'explosion' || n === 'thunder' || n === 'railPass' || n === 'shipHorn' || n === 'alarm' || n === 'farSiren' ? 5 : 3, [[0.2, f]], null, 0.2); } catch (e) { out[n] = { error: e.message }; }
  for (const [n, [s, at, every]] of Object.entries(loops)) if (!only || only.includes(n)) try { out[n] = { loop: true, ...(await loudOf(s, at, every, Math.min(1.5, s / 4))) }; } catch (e) { out[n] = { error: e.message }; }
  return out;
};
