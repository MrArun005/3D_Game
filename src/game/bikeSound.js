/**
 * A bicycle, heard (2026-12-22): the freewheel's tick, the chain, air and tyres, the bell, a
 * brake, a kerb, a fall. All synthesised on game/audio.js's own context and master. Nobody has
 * listened to it yet: the levels are set beside the horn's (0.28) and the steps'.
 */
/** Six gears: where each runs out, m/s. */
const TOPS = [13, 21, 29, 37, 46, 62];
export const gearAt = (v) => { const i = TOPS.findIndex((t) => v < t); return i < 0 ? 6 : i + 1; };
/** Revolutions a minute at this speed in that gear; `slip` while the clutch bites. */
export const revsAt = (v, gear) => Math.max(1350, 2600 + 7900 * Math.max(0, (v - (gear > 1 ? TOPS[gear - 2] * 0.55 : 0)) / (TOPS[gear - 1] - (gear > 1 ? TOPS[gear - 2] * 0.55 : 0))) - (v < 3 ? 1200 * (1 - v / 3) : 0));
/** A four-cylinder engine out of oscillators: two firing notes, the half note under them and a rasp of noise through one filter the throttle opens. */
class Motor {
  constructor(c, noise, out) {
    this.out = c.createGain(); this.out.gain.value = 0; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 1.1; this.lp.connect(this.out).connect(out); this.osc = [];
    for (const [type, k, g] of [['sawtooth', 1, 0.42], ['sawtooth', 0.503, 0.3], ['square', 0.25, 0.2], ['triangle', 2.01, 0.16]]) { const o = c.createOscillator(), a = c.createGain(); o.type = type; a.gain.value = g; o.connect(a).connect(this.lp); o.start(); this.osc.push([o, k]); }
    const s = c.createBufferSource(), b = c.createBiquadFilter(); this.rasp = c.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = 950; b.Q.value = 0.7; s.connect(b).connect(this.rasp).connect(this.lp); s.start(); this.src = s;
  }
  set(now, rpm, load) { const f = rpm / 30; for (const [o, k] of this.osc) o.frequency.setTargetAtTime(f * k, now, 0.035); this.lp.frequency.setTargetAtTime(420 + rpm * 0.16 + 1900 * load, now, 0.05); this.rasp.gain.setTargetAtTime(0.1 + 0.3 * load, now, 0.05); this.out.gain.setTargetAtTime(0.05 + 0.055 * load + 0.03 * Math.min(1, rpm / 10000), now, 0.06); }
  quiet(now) { this.out.gain.setTargetAtTime(0, now, 0.12); for (const [o] of this.osc) o.stop(now + 0.8); this.src.stop(now + 0.8); }
}
export class BikeSound {
  constructor(audio) { this.audio = audio; this.next = 0; this.bed = null; this.ctx = null; }
  #ready() { const c = this.audio.context?.(); if (!c) return null; if (this.ctx !== c) { this.ctx = c; this.bed = null; this.next = 0; const n = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); let a = 12345; for (let i = 0; i < d.length; i++) { a = (a * 1103515245 + 12345) & 0x7fffffff; d[i] = a / 0x3fffffff - 1; } const t = this.tick = c.createBuffer(1, Math.floor(c.sampleRate * 0.012), c.sampleRate), e = t.getChannelData(0); for (let i = 0; i < e.length; i++) { const s = i / c.sampleRate; e[i] = (Math.sin(s * 2 * Math.PI * 3900) * 0.6 + d[i] * 0.4) * Math.exp(-s * 620); } } return c; }
  #start(c) {
    const mk = (type, f, q) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.audio.bus()); s.start(); return { s, b, g }; };
    this.bed = { air: mk('lowpass', 420, 0.4), tyre: mk('bandpass', 900, 0.8), chain: mk('bandpass', 2600, 2.2), brake: mk('bandpass', 2350, 14) };
  }
  /** Each frame while you ride: bicycle.js's object. */
  ride(b, dt) {
    this.gear = gearAt(Math.abs(b.v)); const c = this.#ready(); if (!c) return; if (b.spec.engine) this.#engine(c, b, dt); if (!this.bed) this.#start(c);
    const now = c.currentTime, v = Math.abs(b.v), set = (n, g) => this.bed[n].g.gain.setTargetAtTime(g, now, 0.05), on = b.air ? 0 : 1;
    set('air', Math.min(0.22, 0.0016 * v * v)); set('tyre', on * (Math.min(0.05, 0.006 * v) + (b.sliding ? 0.1 * Math.min(1, v / 5) : 0))); this.bed.tyre.b.frequency.setTargetAtTime(500 + 70 * v, now, 0.1);
    set('chain', b.cadence > 0 ? 0.012 + 0.016 * b.effort + 0.008 * Math.abs(Math.sin(b.crank)) : 0); set('brake', on * (b.braking > 0.4 && v > 1 && b.kind === 'city' ? 0.05 * Math.min(1, v / 5) : 0));
    /* the pawls: eighteen a turn of the wheel, scheduled a little ahead so a slow frame does not stutter */
    if (b.coasting && v > 0.7) { const gap = (2 * Math.PI * b.spec.R) / v / (b.kind === 'city' ? 14 : 22); if (this.next < now) this.next = now + 0.004; for (let n = 0; this.next < now + Math.max(0.05, dt * 1.5) && n < 24; n++) { this.#click(c, this.next, b.kind === 'city' ? 0.045 : 0.075); this.next += gap; } }
  }
  #engine(c, b, dt) {
    this.motor ??= new Motor(c, this.noise, this.audio.bus()); const load = b.power > 100 ? 0.45 + 0.55 * b.effort : 0; this.load = (this.load ?? 0) + (load - (this.load ?? 0)) * Math.min(1, dt * 9);
    if (this.gear !== this.was) { this.was = this.gear; this.cut = 0.11; } this.cut = Math.max(0, (this.cut ?? 0) - dt); this.motor.set(c.currentTime, revsAt(Math.abs(b.v), this.gear) * (b.wheel1 === 'back' ? 1.08 : 1), this.cut ? 0 : this.load);
  }
  #click(c, at, g, rate = 1) { const s = c.createBufferSource(), a = c.createGain(); s.buffer = this.tick; s.playbackRate.value = rate; a.gain.value = g; s.connect(a).connect(this.audio.bus()); s.start(at); }
  /** Off the bike. */
  stop() { this.motor?.quiet(this.ctx.currentTime); this.motor = null; if (!this.bed) return; const now = this.ctx.currentTime; for (const n of Object.values(this.bed)) { n.g.gain.setTargetAtTime(0, now, 0.04); n.s.stop(now + 0.3); } this.bed = null; }
  /** Ring-ring. `far` 0..1, `pan` -1..1: somebody else's. */
  bell(pan = 0, far = 0, high = 0) {
    const c = this.#ready(); if (!c) return; const now = c.currentTime, p = c.createStereoPanner(), vol = 0.17 * (1 - 0.8 * far); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(this.audio.bus());
    for (const t of [0, 0.13]) for (const [f, a, d] of [[2090 + high, 1, 0.9], [5230 + high * 2, 0.35, 0.35], [2114 + high, 0.6, 0.9]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, now + t); g.gain.exponentialRampToValueAtTime(vol * a, now + t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, now + t + d); o.connect(g).connect(p); o.start(now + t); o.stop(now + t + d + 0.02); }
  }
  /** Wheels coming down, or up a kerb: `k` 0..1. */
  thump(k) { this.#burst(0.05 + 0.16 * Math.min(1, k), 170, 0.11, 0, 0); if (k > 0.35) this.#burst(0.05 * k, 2700, 0.09, 0, 0, 5); }
  /** A bicycle on its side. */
  clatter(pan = 0, far = 0) { for (const [t, f, g] of [[0, 1400, 0.2], [0.06, 3100, 0.12], [0.17, 1900, 0.1], [0.3, 2600, 0.05]]) this.#burst(g * (1 - far), f, 0.16, pan, t, 3); }
  /** The stand going up or down. */
  stand() { this.#burst(0.08, 3000, 0.05, 0, 0, 5); }
  #burst(vol, f, d, pan, t, q = 0.9) { const c = this.#ready(); if (!c || vol < 0.002) return; const now = c.currentTime + t, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; p.pan.value = Math.max(-1, Math.min(1, pan)); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + d); s.connect(b).connect(g).connect(p).connect(this.audio.bus()); s.start(now, (f % 97) / 100); s.stop(now + d + 0.02); }
}
