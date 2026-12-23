/**
 * A bicycle, heard (2026-12-22): the freewheel's tick, the chain, air and tyres, the bell, a
 * brake, a kerb, a fall. All synthesised on game/audio.js's own context and master. Nobody has
 * listened to it yet: the levels are set beside the horn's (0.28) and the steps'.
 */
export class BikeSound {
  constructor(audio) { this.audio = audio; this.next = 0; this.bed = null; this.ctx = null; }
  #ready() { const c = this.audio.context?.(); if (!c) return null; if (this.ctx !== c) { this.ctx = c; this.bed = null; this.next = 0; const n = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); let a = 12345; for (let i = 0; i < d.length; i++) { a = (a * 1103515245 + 12345) & 0x7fffffff; d[i] = a / 0x3fffffff - 1; } const t = this.tick = c.createBuffer(1, Math.floor(c.sampleRate * 0.012), c.sampleRate), e = t.getChannelData(0); for (let i = 0; i < e.length; i++) { const s = i / c.sampleRate; e[i] = (Math.sin(s * 2 * Math.PI * 3900) * 0.6 + d[i] * 0.4) * Math.exp(-s * 620); } } return c; }
  #start(c) {
    const mk = (type, f, q) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.audio.bus()); s.start(); return { s, b, g }; };
    this.bed = { air: mk('lowpass', 420, 0.4), tyre: mk('bandpass', 900, 0.8), chain: mk('bandpass', 2600, 2.2), brake: mk('bandpass', 2350, 14) };
  }
  /** Each frame while you ride: bicycle.js's object. */
  ride(b, dt) {
    const c = this.#ready(); if (!c) return; if (!this.bed) this.#start(c);
    const now = c.currentTime, v = Math.abs(b.v), set = (n, g) => this.bed[n].g.gain.setTargetAtTime(g, now, 0.05), on = b.air ? 0 : 1;
    set('air', Math.min(0.22, 0.0016 * v * v)); set('tyre', on * (Math.min(0.05, 0.006 * v) + (b.sliding ? 0.1 * Math.min(1, v / 5) : 0))); this.bed.tyre.b.frequency.setTargetAtTime(500 + 70 * v, now, 0.1);
    set('chain', b.cadence > 0 ? 0.012 + 0.016 * b.effort + 0.008 * Math.abs(Math.sin(b.crank)) : 0); set('brake', on * (b.braking > 0.4 && v > 1 && b.kind === 'city' ? 0.05 * Math.min(1, v / 5) : 0));
    /* the pawls: eighteen a turn of the wheel, scheduled a little ahead so a slow frame does not stutter */
    if (b.coasting && v > 0.7) { const gap = (2 * Math.PI * b.spec.R) / v / (b.kind === 'city' ? 14 : 22); if (this.next < now) this.next = now + 0.004; for (let n = 0; this.next < now + Math.max(0.05, dt * 1.5) && n < 24; n++) { this.#click(c, this.next, b.kind === 'city' ? 0.045 : 0.075); this.next += gap; } }
  }
  #click(c, at, g, rate = 1) { const s = c.createBufferSource(), a = c.createGain(); s.buffer = this.tick; s.playbackRate.value = rate; a.gain.value = g; s.connect(a).connect(this.audio.bus()); s.start(at); }
  /** Off the bike. */
  stop() { if (!this.bed) return; const now = this.ctx.currentTime; for (const n of Object.values(this.bed)) { n.g.gain.setTargetAtTime(0, now, 0.04); n.s.stop(now + 0.3); } this.bed = null; }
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
