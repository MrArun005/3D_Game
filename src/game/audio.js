/**
 * Sampled engine: RPM-banded loops (on-load / off-load) plus a limiter layer
 * and a turbo bed. Tyre / wind / rain stay procedural noise.
 */
import {
  ENGINE_BANDS, engineLayerGains, renderEngineLoop, renderLimiterLoop, toAudioBuffer,
} from './engine-samples.js';
import { rumble } from './input.js';
import { WHEEL_R } from '../vehicle/config.js';
import { createSfx } from './sfx.js';

function makeNoise(ctx, seconds = 1.5) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function startLoop(ctx, buffer, dest, rate = 1) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.playbackRate.value = rate;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(gain);
  gain.connect(dest);
  src.start();
  return { src, gain };
}

export function createAudio() {
  let trainNode = null, sirenNode = null, alarmNode = null, tokyoNode = null, heartT = 0;
  let ctx = null;
  let master, engineBus;
  let layers = [];
  let limiter, turboGain, turboFilter;
  let tyreGain, tyreFilter, windGain, rainGain;
  let sprayGain, flapGain, flapOsc;
  let sfx = null;
  let sprayFilterFreq = () => {};
  let ready = false;
  let lastGear = 2;
  let quietTill = 0;                    // the engine says nothing before this (ignition)
  let lastImpact = 0;
  let level = 1, held = false;   // the menu's master volume; true while the game is paused
  let muted = false;   // U; also read by chatter/radio so the voices stop too

  function boot() {
    if (ready) return ctx.state === 'running';
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.24 * level;   // hb.muted may be restored before the first click
    master.connect(ctx.destination);

    engineBus = ctx.createGain();
    engineBus.gain.value = 0.72;
    const engineLp = ctx.createBiquadFilter();
    engineLp.type = 'lowpass';
    engineLp.frequency.value = 4200;
    engineLp.Q.value = 0.7;
    engineBus.connect(engineLp);
    /* The baked loops lean to one side (their pulses only push outwards): the
       audit measured a constant 0.028 at full throttle, which is headroom spent
       on nothing and a thump whenever the level moves. Nothing under 25 Hz. */
    const engineHp = ctx.createBiquadFilter(); engineHp.type = 'highpass'; engineHp.frequency.value = 25;
    engineLp.connect(engineHp); engineHp.connect(master);

    const sr = ctx.sampleRate;
    layers = ENGINE_BANDS.map((rpm) => ({
      rpm,
      off: startLoop(ctx, toAudioBuffer(ctx, renderEngineLoop(sr, rpm, 0)), engineBus),
      on: startLoop(ctx, toAudioBuffer(ctx, renderEngineLoop(sr, rpm, 1)), engineBus),
    }));
    limiter = startLoop(ctx, toAudioBuffer(ctx, renderLimiterLoop(sr)), engineBus);

    turboFilter = ctx.createBiquadFilter();
    turboFilter.type = 'bandpass';
    turboFilter.frequency.value = 2800;
    turboFilter.Q.value = 2.4;
    turboGain = ctx.createGain();
    turboGain.gain.value = 0;
    const turboSrc = ctx.createBufferSource();
    turboSrc.buffer = makeNoise(ctx, 1.2);
    turboSrc.loop = true;
    turboSrc.connect(turboFilter);
    turboFilter.connect(turboGain);
    turboGain.connect(master);
    turboSrc.start();

    const split = ctx.createGain();
    split.gain.value = 1;
    const noise = ctx.createBufferSource();
    noise.buffer = makeNoise(ctx);
    noise.loop = true;
    noise.connect(split);

    tyreFilter = ctx.createBiquadFilter();
    tyreFilter.type = 'bandpass';
    tyreFilter.frequency.value = 900;
    tyreFilter.Q.value = 0.7;
    tyreGain = ctx.createGain();
    tyreGain.gain.value = 0;
    split.connect(tyreFilter);
    tyreFilter.connect(tyreGain);
    tyreGain.connect(master);

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 380;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    split.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1800;
    rainGain = ctx.createGain();
    /* Starts silent. This bus used to boot at 0.028 and was never written to
       again -- a filtered noise loop running from page load to page close,
       which is the hiss you could hear before the engine even started. */
    rainGain.gain.value = 0;
    split.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);

    /* SPRAY off a wet road (2026-09-15). `car.wet` has been computed by the
       weather for a year and audio never read it -- 0 references in this file.
       It is not the rain bus: rain is what falls on you and runs whether you
       are moving or not, spray is what the TYRES throw and exists only with
       speed. Separate bus, higher and wetter, so a car standing still in the
       rain hisses and a car at 100 km/h through a puddle roars. */
    const sprayFilter = ctx.createBiquadFilter();
    sprayFilter.type = 'bandpass';
    sprayFilter.frequency.value = 2600;
    sprayFilter.Q.value = 0.5;
    sprayGain = ctx.createGain();
    sprayGain.gain.value = 0;
    split.connect(sprayFilter);
    sprayFilter.connect(sprayGain);
    sprayGain.connect(master);
    sprayFilterFreq = (f, t) => sprayFilter.frequency.setTargetAtTime(f, t, 0.2);

    /* A FLAT TYRE, the other signal nothing listened to. `car.flat[]` is set by
       dynamics (a puncture, or w.shot from the spike strip) and read by the
       physics for grip and drag -- but it made no sound at all, so the first
       you knew was the car pulling.
       The flap is amplitude modulation, not a loop: a flat tyre slaps the road
       once per wheel revolution, so the rate has to follow speed or it sounds
       like a machine rather than a wheel. rev/s = v / (2*pi*r), and WHEEL_R is
       0.34 m, so about 4.7 Hz at 10 m/s. */
    flapOsc = ctx.createOscillator();
    flapOsc.type = 'sawtooth';
    flapOsc.frequency.value = 0;
    /* The slap has a gain of its own, in front of the level: added to the level
       itself it went on slapping, at half volume, with four sound tyres. */
    const flapSlap = ctx.createGain(); flapSlap.gain.value = 0.5;
    const flapShape = ctx.createGain();      // osc -> gain modulation depth
    flapShape.gain.value = 0.5;
    const flapEdge = ctx.createBiquadFilter(); flapEdge.type = 'lowpass'; flapEdge.frequency.value = 90;      // rubber, not a switch
    flapOsc.connect(flapEdge); flapEdge.connect(flapShape);
    const flapFilter = ctx.createBiquadFilter();
    flapFilter.type = 'lowpass';
    flapFilter.frequency.value = 520;
    flapGain = ctx.createGain();
    flapGain.gain.value = 0;
    split.connect(flapFilter);
    flapFilter.connect(flapSlap); flapShape.connect(flapSlap.gain); flapSlap.connect(flapGain);
    flapGain.connect(master);
    flapOsc.start();

    // City ambience bed (Task 6.1): low rumble of distant traffic & urban air
    const cityFilter = ctx.createBiquadFilter();
    cityFilter.type = 'lowpass';
    cityFilter.frequency.value = 180;
    const cityGain = ctx.createGain();
    cityGain.gain.value = 0.024;
    split.connect(cityFilter);
    cityFilter.connect(cityGain);
    cityGain.connect(master);

    noise.start();

    /* The sound bank (game/sfx.js): every one-shot and ambience bed. Built here
       because it needs the live context, the master gain and the SAME noise
       buffer -- one buffer shared by both files rather than a second copy. */
    sfx = createSfx(ctx, master, noise.buffer);
    ready = true;
    return ctx.state === 'running';
  }

  /**
   * A car hitting something.
   *
   * The old one was a 48Hz sine with a 220Hz noise puff -- a soft boom, which
   * is what a drum sounds like, not what sheet metal sounds like. A crash is a
   * bright broadband crunch with a very fast attack, a low thump under it, and
   * almost no tail.
   */
  function thud(mag) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const v = Math.min(0.5, 0.06 + mag * 0.03);
    const hard = Math.min(1, mag / 9);          // how metallic it gets

    // the crunch: broadband, bright, gone in 90ms
    const crack = ctx.createBufferSource();
    crack.buffer = makeNoise(ctx, 0.18);
    const cf = ctx.createBiquadFilter();
    cf.type = 'highpass';
    cf.frequency.value = 900 + hard * 1800;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(v * (0.55 + hard * 0.5), t);
    cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.075 + hard * 0.05);
    crack.connect(cf); cf.connect(cg); cg.connect(master);
    crack.start(t); crack.stop(t + 0.2);

    // the body panel: a mid band that rings very briefly
    const mid = ctx.createBufferSource();
    mid.buffer = makeNoise(ctx, 0.2);
    const mf = ctx.createBiquadFilter();
    mf.type = 'bandpass';
    mf.frequency.value = 320 + hard * 260;
    mf.Q.value = 1.6;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(v * 0.8, t);
    mg.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
    mid.connect(mf); mf.connect(mg); mg.connect(master);
    mid.start(t); mid.stop(t + 0.2);

    // the thump you feel, pitched down as it decays
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120 + Math.random() * 30, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    const g = ctx.createGain();
    g.gain.setValueAtTime(v * 0.7, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.15);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + 0.17);

    rumble(Math.min(1, mag * 0.08), 90);
  }

  /** A shot. Short, loud, and unmistakably not a crash. */
  /**
   * gain 0..1 is distance: your own gun is 1, an officer 60 m away ~0.15. Far
   * shots also lose their crack -- the highpass drops and a lowpass comes in --
   * which is how a street tells you where the shooting is without a map.
   */
  /* Per-weapon voice: body pitch start/end, body length, noise length. A
     shotgun is a low, long boom; an SMG a short snap; a rifle a hard crack. */
  const VOICE = {
    pistol:  { f0: 180, f1: 60, body: 0.08, noise: 0.16 },
    smg:     { f0: 210, f1: 80, body: 0.05, noise: 0.10 },
    rifle:   { f0: 240, f1: 70, body: 0.10, noise: 0.18 },
    shotgun: { f0: 120, f1: 40, body: 0.16, noise: 0.26 },
  };
  /* The city answers a shot: a slap echo (190 ms, two repeats, low-passed)
     shared by every gunshot -- built once, lazily. A gun fired between
     buildings does not sound like a gun fired in a field. */
  let echo = null;
  function echoBus() {
    if (echo) return echo;
    const d = ctx.createDelay(1.0); d.delayTime.value = 0.19;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
    const out = ctx.createGain(); out.gain.value = 0.35;
    d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(out); out.connect(master);
    echo = d;
    return echo;
  }
  function gunshot(gain = 1, kind = 'pistol') {
    if (!ctx) return;
    const v = VOICE[kind] ?? VOICE.pistol;
    const k = Math.max(0.05, Math.min(1, gain));
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = makeNoise(ctx, v.noise);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 600 + 800 * k;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200 + 14000 * k;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.62 * k, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.09);
    n.connect(hp); hp.connect(lp); lp.connect(g); g.connect(master); g.connect(echoBus());   // dry, and the slap off the buildings
    n.start(t); n.stop(t + v.noise + 0.02);
    const body = ctx.createOscillator();
    body.type = 'square';
    body.frequency.setValueAtTime(v.f0, t);
    body.frequency.exponentialRampToValueAtTime(v.f1, t + v.body * 0.75);
    const bg2 = ctx.createGain();
    bg2.gain.setValueAtTime(0.3 * (0.5 + 0.5 * k), t);   // the low body carries further than the crack
    bg2.gain.exponentialRampToValueAtTime(0.0008, t + v.body);
    body.connect(bg2); bg2.connect(master);
    body.start(t); body.stop(t + 0.1);
  }

  function shiftClick() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 180;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + 0.07);
  }

  /* Spread the bank onto the public API so callers say audio.crunch(), not
     audio.sfx.crunch(). The spread is FIRST, so anything audio.js defines
     itself wins if a name ever collides.
     This block landed inside makeLayer() on the first attempt -- `return {` also
     matches `return { src, gain }` twenty lines from the top of the file, and a
     replace-first put 41 sounds on a gain node. exposed: 0 of 41. */
  const bank = (name) => (...a) => { if (ready && ctx && ctx.state === 'running' && sfx) sfx[name](...a); };
  const BANK_NAMES = ['skid','brakeSqueal','handbrake','suspension','bottomOut','starter','blowOff',
    'backfire','engineKnock','radiator','dragMetal','scrape','crunch','glass','propBreak','step',
    'jump','land','passBy','casing','dryFire','weaponSwitch','pin','throwArc','explosion',
    'checkpoint','countdown','raceStart','finish','missionAccept','missionFail','mapOpen','mapClose',
    'sit','stand','trainDoors','panic','hover','gull','bird','shipHorn','crane','railPass','place','tunnel'];
  const banked = {};
  for (const n of BANK_NAMES) banked[n] = bank(n);

  return {
    ...banked,
    /** Returns the resume promise: a first-key caller (radio L) can wait for the context to run. */
    resume() {
      if (held) return null;   // any key or tap asks for sound; not while paused
      boot();
      if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) return ctx.resume();
      return ctx ? Promise.resolve() : null;
    },
    /* A car horn: two detuned tones through a fast envelope. `pan` is -1..1
       across the stereo field, `far` 0..1 fades it with distance. Traffic
       sounds it at near misses (main.js); the city stops being silent. */
    close() { if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {}); },
    context() { return ready && ctx && ctx.state === 'running' ? ctx : null; },
    bus() { return master; },
    horn(pan = 0, far = 0) {
      if (!ready || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime, g = ctx.createGain(), p = ctx.createStereoPanner();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.28 * (1 - far * 0.7), now + 0.03);
      g.gain.setValueAtTime(0.28 * (1 - far * 0.7), now + 0.28);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      p.pan.value = Math.max(-1, Math.min(1, pan));
      for (const f of [415, 522]) {
        const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
        o.connect(lp); lp.connect(g); o.start(now); o.stop(now + 0.45);
      }
      g.connect(p); p.connect(master);
    },
    /* A round going past your head: a short band of noise sweeping down, panned
       to the side it passed on. The miss you hear is what makes the hit you
       take feel earned. */
    /* Hands at a till (game/robbery.js tillCue): a band of noise swept once,
       with a low knock under the ones that hit something. No samples. */
    till(cue) {
      if (!ready || !ctx || ctx.state !== 'running') return;
      const [f0, f1, len, gain, q, knock] = {
        open: [900, 2400, 0.26, 0.16, 1.2, 150], notes: [5200, 3000, 0.13, 0.1, 0.8, 0], drop: [1400, 500, 0.11, 0.13, 0.7, 95], shut: [2200, 600, 0.16, 0.2, 1, 120], zip: [1500, 4300, 0.8, 0.13, 5, 0],
      }[cue], now = ctx.currentTime, n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
      n.buffer = makeNoise(ctx, len + 0.02); bp.type = 'bandpass'; bp.Q.value = q;
      bp.frequency.setValueAtTime(f0, now); bp.frequency.exponentialRampToValueAtTime(f1, now + len);
      g.gain.setValueAtTime(0.0008, now); g.gain.exponentialRampToValueAtTime(gain, now + len * 0.2); g.gain.exponentialRampToValueAtTime(0.0008, now + len);
      if (cue === 'zip') { const o = ctx.createOscillator(), d = ctx.createGain(); o.type = 'square'; o.frequency.setValueAtTime(55, now); o.frequency.linearRampToValueAtTime(95, now + len); d.gain.value = gain * 0.45; o.connect(d); d.connect(g.gain); o.start(now); o.stop(now + len); }      // the teeth
      n.connect(bp); bp.connect(g); g.connect(master); n.start(now); n.stop(now + len + 0.02);
      if (knock) { const o = ctx.createOscillator(), k = ctx.createGain(), at = now + (cue === 'open' ? len * 0.8 : 0.01); o.frequency.setValueAtTime(knock, at); o.frequency.exponentialRampToValueAtTime(knock * 0.5, at + 0.09); k.gain.setValueAtTime(0.2, at); k.gain.exponentialRampToValueAtTime(0.0008, at + 0.1); o.connect(k); k.connect(master); o.start(at); o.stop(at + 0.11); }
    },
    whiz(pan = 0) {
      if (!ready || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime, n = ctx.createBufferSource();
      n.buffer = makeNoise(ctx, 0.14);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2;
      bp.frequency.setValueAtTime(3200, now); bp.frequency.exponentialRampToValueAtTime(500, now + 0.12);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
      n.connect(bp); bp.connect(g); g.connect(p); p.connect(master);
      n.start(now); n.stop(now + 0.15);
    },
    /* A parked car's alarm: a two-tone chirp cycle for `seconds`, panned and
       faded by distance. One at a time -- a second call restarts it. */
    alarm(pan = 0, far = 0, seconds = 5) {
      if (!ready || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (alarmNode) { try { alarmNode.o.stop(now); } catch { /* already stopped */ } alarmNode = null; }
      const o = ctx.createOscillator(); o.type = 'square';
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
      const g = ctx.createGain(); g.gain.value = 0;
      const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
      o.connect(lp); lp.connect(g); g.connect(p); p.connect(master);
      const k = 0.07 * (1 - far * 0.85);
      for (let t = 0; t < seconds; t += 0.5) {
        o.frequency.setValueAtTime(t % 1 < 0.5 ? 1180 : 880, now + t);
        g.gain.setValueAtTime(k, now + t); g.gain.setValueAtTime(0.0001, now + t + 0.38);
      }
      o.start(now); o.stop(now + seconds);
      alarmNode = { o };
    },
    /* The hit marker's sound: a short tick for a body hit, a higher two-note
       ding for a headshot. Quiet -- it confirms, it does not celebrate. */
    hitmark(head = false) {
      if (!ready || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      for (const [f, t0, len] of head ? [[1560, 0, 0.05], [2340, 0.05, 0.09]] : [[980, 0, 0.035]]) {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
        const g = ctx.createGain(); g.gain.setValueAtTime(head ? 0.06 : 0.04, now + t0); g.gain.exponentialRampToValueAtTime(0.0005, now + t0 + len);
        o.connect(g); g.connect(master); o.start(now + t0); o.stop(now + t0 + len + 0.01);
      }
    },
    /* Thunder, `delay` seconds after the flash (distance): a low noise rumble
       through a 140 Hz lowpass, 2.4 s, with a sharper crack up front when the
       strike is close (delay under a second). */
    thunder(delay = 1.2) {
      if (!ready || !ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + Math.max(0, delay);
      const n = ctx.createBufferSource(); n.buffer = makeNoise(ctx, 2.6);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(delay < 1 ? 900 : 140, t); lp.frequency.exponentialRampToValueAtTime(60, t + 2.2);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(delay < 1 ? 0.55 : 0.32, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0005, t + 2.4);
      n.connect(lp); lp.connect(g); g.connect(master); n.start(t); n.stop(t + 2.6);
    },
    /* Little Tokyo's ambience: a crowd murmur (band-passed noise, slow
       wander) that fades in while you are in the district, and every ~9 s the
       two-note pedestrian-crossing chime Japanese junctions play. Built once,
       silent at gain 0. */
    tokyo(on, chime = false) {   // `chime`: play the crossing melody now (main syncs it to the nearest junction's green man)
      if (!ready || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (!tokyoNode) {
        const n = ctx.createBufferSource(); n.buffer = makeNoise(ctx, 2.0); n.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.6;
        const g = ctx.createGain(); g.gain.value = 0;
        n.connect(bp); bp.connect(g); g.connect(master); n.start(now);
        tokyoNode = { g, bp, nextChime: now + 4 };
      }
      const t = tokyoNode;
      t.g.gain.setTargetAtTime(on ? 0.05 : 0, now, 0.8);
      t.bp.frequency.setTargetAtTime(380 + 90 * Math.sin(now * 0.37), now, 0.5);   // the murmur breathes
      if (on && (chime || now >= t.nextChime)) {
        t.nextChime = now + (chime ? 1e9 : 8 + Math.random() * 3);   // once main drives the chime, the fallback timer retires
        for (const [f, at] of [[1046.5, 0], [880, 0.42]]) {   // C6 then A5: the crossing
          const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
          const eg = ctx.createGain(); eg.gain.setValueAtTime(0.0001, now + at); eg.gain.exponentialRampToValueAtTime(0.028, now + at + 0.03); eg.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.38);
          o.connect(eg); eg.connect(master); o.start(now + at); o.stop(now + at + 0.4);
        }
      }
    },
    /* A siren somewhere else in the city: three seconds of a faint wail with
       a slow Doppler droop, panned to one side. Ambient, like the distant
       gunfire; nothing to do with you. */
    farSiren(pan = 0) {
      if (!ready || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime, o = ctx.createOscillator(); o.type = 'triangle';
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.018, now + 1.0); g.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
      const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
      for (let t = 0; t < 3.4; t += 1.3) { const k = 1 - t / 8; o.frequency.setValueAtTime(620 * k, now + t); o.frequency.linearRampToValueAtTime(880 * k, now + t + 0.65); o.frequency.linearRampToValueAtTime(620 * k, now + t + 1.3); }
      o.connect(lp); lp.connect(g); g.connect(p); p.connect(master); o.start(now); o.stop(now + 3.5);
    },
    /* Your heartbeat under a quarter health: a low double thump, 60 bpm at
       25% rising to 110 bpm near death, quiet. Call every frame with the
       health fraction; it schedules its own beats and is silent above 0.25. */
    heartbeat(health, dt) {
      if (!ready || !ctx || ctx.state !== 'running' || health > 0.25) { heartT = 0; return; }
      heartT -= dt;
      if (heartT > 0) return;
      const k = 1 - health / 0.25;   // 0 at 25%, 1 at death
      heartT = 60 / (60 + 50 * k);
      const now = ctx.currentTime;
      for (const [at, gain] of [[0, 0.16], [0.14, 0.11]]) {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(58, now + at); o.frequency.exponentialRampToValueAtTime(38, now + at + 0.12);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now + at); g.gain.exponentialRampToValueAtTime(gain * (0.6 + 0.4 * k), now + at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.16);
        o.connect(g); g.connect(master); o.start(now + at); o.stop(now + at + 0.2);
      }
    },
    cash() {
      if (!ready || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      for (const [freq, delay] of [[2200, 0], [2940, 0.07]]) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + delay);
        g.gain.setValueAtTime(0.001, now + delay);
        g.gain.exponentialRampToValueAtTime(0.22, now + delay + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.42);
        osc.connect(g); g.connect(master);
        osc.start(now + delay); osc.stop(now + delay + 0.45);
      }
    },
    victoryFanfare() {
      if (!ready || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const chord = [
        { f: 523.25, t: 0.00, dur: 0.25 },
        { f: 659.25, t: 0.10, dur: 0.25 },
        { f: 783.99, t: 0.20, dur: 0.32 },
        { f: 1046.50, t: 0.32, dur: 0.85 },
      ];
      for (const n of chord) {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.f, now + n.t);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2800, now + n.t);
        g.gain.setValueAtTime(0.001, now + n.t);
        g.gain.exponentialRampToValueAtTime(0.22, now + n.t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.dur);
        osc.connect(lp); lp.connect(g); g.connect(master);
        osc.start(now + n.t); osc.stop(now + n.t + n.dur + 0.02);
      }
      setTimeout(() => this.cash(), 340);
      rumble(0.6, 240);
    },
    /** `inIt`: you are in it. On foot its engine is off, as is everything the wheels do. */
    update(car, inIt = true) {
      if (!ready || !ctx || ctx.state !== 'running') return;
      if (!inIt) { const t = ctx.currentTime; for (const n of [engineBus, turboGain, tyreGain, windGain, sprayGain, flapGain]) n.gain.setTargetAtTime(0, t, 0.12); lastGear = car?.gear ?? lastGear; lastImpact = car?.impact || 0; return; }
      const now = ctx.currentTime;
      const rpm = car.rpm ?? (car.rotorRpm !== undefined ? 1200 + car.rotorRpm * 4200 : (car.speed ? 1800 + car.speed * 70 : 800));
      const load = car.gear === 1 ? (car.throttle || 0) * 0.35 : (car.throttle || 0);
      const layersNow = engineLayerGains(rpm, load), voice = car.profile?.voice, pitch = voice?.pitch ?? 1, still = now < quietTill ? 0 : 1;   // the street's cars each have a voice (config.js); silent until the starter has caught
      engineBus.gain.setTargetAtTime(still * (voice?.gain ?? 1) * 0.72 * Math.min(1, 0.34 + 0.4 * Math.max(0, (rpm - 900) / 5000) + 0.4 * load), now, 0.1);   // the loops are all baked to one peak: standing at a light was as loud as flat out
      for (let i = 0; i < layers.length; i++) {
        const g = layersNow.bands[i];
        const layer = layers[i];
        layer.off.gain.gain.setTargetAtTime(g.off, now, 0.045);
        layer.on.gain.gain.setTargetAtTime(g.on, now, 0.045);
        layer.off.src.playbackRate.setTargetAtTime(g.rate * pitch, now, 0.06);
        layer.on.src.playbackRate.setTargetAtTime(g.rate * pitch, now, 0.06);
      }
      limiter.gain.gain.setTargetAtTime(layersNow.limiter * 0.4, now, 0.05);
      turboFilter.frequency.setTargetAtTime(1600 + rpm * 0.35 + load * 900, now, 0.08);
      turboGain.gain.setTargetAtTime(still * (voice?.turbo ?? 1) * load * Math.min(1, rpm / 4200) * 0.045, now, 0.1);

      const speed = car.speed || 0;
      const tyre = Math.max(0, (car.slip || 0) - 0.08) * 0.55 + (car.kerb ? 0.04 * Math.min(1, speed / 12) : 0);
      tyreGain.gain.setTargetAtTime(tyre, now, 0.04);
      tyreFilter.frequency.setTargetAtTime(700 + (car.slip || 0) * 1400, now, 0.08);
      windGain.gain.setTargetAtTime(Math.min(0.07, (speed / 70) ** 2 * 0.09), now, 0.12);

      /* Spray: wetness TIMES speed. Either alone is silent -- a dry road at
         100 km/h is wind, a wet road at rest is rain. */
      const wet = Math.max(0, Math.min(1, car.wet ?? 0));
      sprayGain.gain.setTargetAtTime(wet * Math.min(1, speed / 26) * 0.055, now, 0.15);
      sprayFilterFreq(1700 + speed * 22, now);

      /* The flat: how many wheels are down, and the slap rate from road speed.
         rev/s = v / (2*pi*WHEEL_R), imported rather than typed: the radius is
         0.345 and a hardcoded 0.34 would drift from the physics. Silent below
         walking pace,
         because a flat tyre at 1 m/s does not slap, it just drags. */
      const flats = Array.isArray(car.flat) ? car.flat.reduce((n, f) => n + (f ? 1 : 0), 0) : 0;
      if (flats > 0 && speed > 1.5) {
        flapOsc.frequency.setTargetAtTime(speed / (2 * Math.PI * WHEEL_R), now, 0.05);
        flapGain.gain.setTargetAtTime(Math.min(0.75, 0.35 + flats * 0.12) * Math.min(1, speed / 8), now, 0.08);
      } else {
        flapGain.gain.setTargetAtTime(0, now, 0.12);
      }

      if (car.gear !== undefined && car.gear !== lastGear) { lastGear = car.gear; shiftClick(); }
      if ((car.impact || 0) > 2.4 && car.impact > lastImpact + 0.5) thud(car.impact);
      lastImpact = car.impact || 0;
    },
    /* One siren for the fleet: a two-tone wail (a square through a lowpass,
       sweeping 620-880 Hz on a 1.3 s cycle) that lives as long as the context
       does and is silent at gain 0. `far` 0..1 is distance (1 = inaudible),
       `pan` -1..1. Nearest cruiser only -- five sirens are one siren louder. */
    siren(pan = 0, far = 1) {
      if (!ready || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (!sirenNode) {
        const o = ctx.createOscillator(); o.type = 'square';
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1900;
        const g = ctx.createGain(); g.gain.value = 0;
        const p = ctx.createStereoPanner();
        o.connect(lp); lp.connect(g); g.connect(p); p.connect(master); o.start(now);
        sirenNode = { o, g, p, phase: now };
      }
      const s = sirenNode; s.phase = Math.max(s.phase, now);             // after a gap (another tab, a long loading): from here, not every wail that was missed
      // schedule the sweep a cycle ahead of where we are, once per cycle
      while (s.phase < now + 1.3) { s.o.frequency.setValueAtTime(620, s.phase); s.o.frequency.linearRampToValueAtTime(880, s.phase + 0.65); s.o.frequency.linearRampToValueAtTime(620, s.phase + 1.3); s.phase += 1.3; }
      const k = Math.max(0, 1 - far);
      s.g.gain.setTargetAtTime(0.2 * k * k, now, 0.08);
      s.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.1);
    },
    /** The nearest train (world/tokyoRail.js): `near` 0..1, `v` m/s. One low
        noise bed whose pitch and level follow the speed; silent at a stand. */
    train(near = 0, v = 0, kind = 'local', aboard = false) {
      if (!ready || !ctx || ctx.state !== 'running' || (!trainNode && near * v < 0.1)) return;
      const now = ctx.currentTime;
      if (!trainNode) {
        /* two seconds of brown noise with a pair of rail joints a second; its
           last quarter second is faded into what came before its first, or the
           loop ticks where it closes */
        const sr = ctx.sampleRate, n = sr * 2, x = sr >> 2, buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), raw = new Float32Array(n + x);
        let brown = 0; for (let i = 0; i < n + x; i++) raw[i] = brown = brown * 0.985 + (Math.random() * 2 - 1) * 0.12;
        const knock = (at) => (1 - Math.exp(-at * 400)) * Math.exp(-at * 26);
        for (let i = 0; i < n; i++) { const e = i - (n - x), k = e > 0 ? e / x : 0, joint = (i / sr) % 1; d[i] = (raw[i + x] * Math.cos(k * Math.PI / 2) + (e > 0 ? raw[e] * Math.sin(k * Math.PI / 2) : 0)) * (1 + 1.6 * knock(joint) + 1.2 * knock((joint + 0.84) % 1)); }
        const o = ctx.createBufferSource(); o.buffer = buf; o.loop = true;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
        const g = ctx.createGain(); g.gain.value = 0; o.connect(lp); lp.connect(g); g.connect(master); o.start(now);
        /* the motors: a thin note that climbs as it leaves and falls as it arrives */
        const w = ctx.createOscillator(), wl = ctx.createBiquadFilter(), wg = ctx.createGain(); w.type = 'sawtooth'; w.frequency.value = 90; wl.type = 'lowpass'; wl.frequency.value = 1100; wg.gain.value = 0; w.connect(wl); wl.connect(wg); wg.connect(master); w.start(now);
        trainNode = { o, lp, g, w, wg };
      }
      const k = Math.min(1, v / 14), metro = kind === 'metro', T = trainNode;
      T.o.playbackRate.setTargetAtTime((metro ? 0.62 : 0.5) + 0.7 * k, now, 0.2);
      T.lp.frequency.setTargetAtTime((metro ? 260 : 180) + (metro ? 1100 : 700) * k * near, now, 0.2);      // a tunnel throws the top of it back
      T.g.gain.setTargetAtTime((aboard ? 0.24 : 0.34) * near * near * Math.min(1, k * 1.6), now, 0.15);
      T.w.frequency.setTargetAtTime((metro ? 120 : 80) + v * (metro ? 38 : 26), now, 0.12);
      T.wg.gain.setTargetAtTime((metro ? 0.02 : 0.014) * near * near * Math.min(1, v / 3) * (1 - 0.6 * k), now, 0.15);
    },
    /** A station's two falling notes: the train is in, or its doors are closing. */
    chime() {
      if (!ready || !ctx) return;
      [[784, 0], [622, 0.32]].forEach(([f, at]) => { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.7); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.75); });
    },
    /** 0..1 -- how much rain there is to hear. */
    setRain(amount) {
      if (!ready || !ctx || !rainGain) return;
      rainGain.gain.setTargetAtTime(Math.max(0, Math.min(1, amount)) * 0.028,
        ctx.currentTime, 0.5);
    },
    gunshot,
    thud,
    /** Water: `k` 0..1 from a hand going in to a body off a bridge. A slap, then the wash after it. */
    splash(k = 0.2, pan = 0) {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime, p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(master);
      for (const [f0, f1, at, len, v] of [[2600, 700, 0, 0.09 + 0.12 * k, 0.05 + 0.16 * k], [900, 260, 0.03, 0.35 + 0.8 * k, 0.03 + 0.13 * k]]) {
        const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = makeNoise(ctx, len + 0.1);
        f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(f0 * (0.9 + Math.random() * 0.2), t + at); f.frequency.exponentialRampToValueAtTime(f1, t + at + len);
        g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(v, t + at + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + at + len);
        n.connect(f); f.connect(g); g.connect(p); n.start(t + at); n.stop(t + at + len + 0.05);
      }
    },
    /** Magazine out, magazine in: two short clicks 0.45 s apart, scaled to the weapon's reload. */
    reload(seconds = 1.5) {
      if (!ctx) return;
      const click = (at, f) => { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; const g = ctx.createGain(); g.gain.setValueAtTime(0.09, at); g.gain.exponentialRampToValueAtTime(0.0008, at + 0.04); o.connect(g); g.connect(master); o.start(at); o.stop(at + 0.05); };
      const t = ctx.currentTime; click(t + 0.05, 900); click(t + Math.max(0.3, seconds * 0.6), 1300);
    },
    /** A weapon coming up: one dry click. */
    click() { if (!ctx) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 700; const g = ctx.createGain(); g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.05); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.06); },   // impact thud, magnitude in m/s-ish; punches and blasts borrow it
    /** `muted` is read by chatter and the radio DJ (speechSynthesis is not on the master gain). Set before boot, it applies when the context is made. */
    get muted() { return muted; },
    /** Car door handle latch and open sound */
    doorOpen() {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      // Mechanical metallic handle unlatch click
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(480, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.06);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.08);
      // Soft rubber seal unstick whoosh
      const n = ctx.createBufferSource(); n.buffer = makeNoise(ctx, 0.12);
      const lp = ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 800; lp.Q.value = 1.2;
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.08, t + 0.02); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      n.connect(lp); lp.connect(ng); ng.connect(master); n.start(t + 0.02); n.stop(t + 0.14);
    },
    /** A leg or an arm through the air: a short rush of wind that rises and falls, `k` how hard. */
    swing(k = 1) {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime, n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = makeNoise(ctx, 0.26);
      bp.type = 'bandpass'; bp.Q.value = 1.6; bp.frequency.setValueAtTime(420, t); bp.frequency.exponentialRampToValueAtTime(1500, t + 0.11); bp.frequency.exponentialRampToValueAtTime(380, t + 0.24);
      g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(0.2 * k, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);
      n.connect(bp); bp.connect(g); g.connect(master); n.start(t); n.stop(t + 0.25);
    },
    /** The key: `wait` s from now the starter turns it over for 0.55 s, then it catches (the engine is silent until then). */
    ignition(wait = 0) {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + wait, D = 0.55; quietTill = t + D;
      const o = ctx.createOscillator(), beat = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(74, t); o.frequency.linearRampToValueAtTime(96, t + D);           // the whine of the starter ...
      beat.type = 'triangle'; beat.frequency.setValueAtTime(8.5, t); beat.frequency.linearRampToValueAtTime(12, t + D);   // ... heaving over each compression
      lp.type = 'lowpass'; lp.frequency.value = 900; depth.gain.value = 0.045;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.085, t + 0.03); g.gain.setValueAtTime(0.085, t + D - 0.05); g.gain.linearRampToValueAtTime(0, t + D);
      const cut = ctx.createGain(); cut.gain.setValueAtTime(0, t); cut.gain.setValueAtTime(1, t + 0.005); cut.gain.setValueAtTime(1, t + D - 0.02); cut.gain.linearRampToValueAtTime(0, t + D);
      beat.connect(depth); depth.connect(g.gain); o.connect(lp); lp.connect(g); g.connect(cut); cut.connect(master);
      o.start(t); beat.start(t); o.stop(t + D + 0.02); beat.stop(t + D + 0.02);
    },
    /** Heavy mechanical car door slam & latch */
    doorShut() {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      // Deep heavy chassis metal thump (28 was a crash: louder than a gun)
      thud(3);
      // Sharp mechanical striker latch click
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(850, t); o.frequency.exponentialRampToValueAtTime(220, t + 0.05);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.07);
    },
    /** Circuit countdown tone: low pitch for 3, 2, 1, high pitch for GO! */
    countdownBeep(isGo = false) {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = isGo ? 'sawtooth' : 'sine';
      o.frequency.setValueAtTime(isGo ? 880 : 440, t);
      if (isGo) {
        o.frequency.exponentialRampToValueAtTime(1320, t + 0.28);
      }
      g.gain.setValueAtTime(isGo ? 0.28 : 0.20, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (isGo ? 0.45 : 0.25));
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + (isGo ? 0.46 : 0.26));
    },
    /** Chequered flag victory fanfare */
    raceFinishFanfare() {
      if (!ctx || ctx.state !== 'running') return;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const at = ctx.currentTime + idx * 0.12;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, at);
        g.gain.setValueAtTime(0.22, at);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.38);
        o.connect(g);
        g.connect(master);
        o.start(at);
        o.stop(at + 0.4);
      });
    },
    mute(on) {
      muted = !!on;
      if (!master) return;
      master.gain.setTargetAtTime(on ? 0 : 0.24 * level, ctx.currentTime, 0.08);
    },
    /** Master volume 0..1. `level` is read by the voices too: speechSynthesis is not on the master gain. */
    volume(v) {
      level = Math.max(0, Math.min(1, v));
      if (master && !muted) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(0.24 * level, ctx.currentTime); }   // set, not eased: a paused context would ease after the menu has gone
    },
    get level() { return level; },
    /** Stop every sound where it is, and go on from there. */
    hold(on) {
      if (held === on) return;
      held = on;
      if (typeof speechSynthesis !== 'undefined') { if (on) speechSynthesis.pause(); else speechSynthesis.resume(); }
      if (!ctx || ctx.state === 'closed') return;
      if (on) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
    },
  };
}
