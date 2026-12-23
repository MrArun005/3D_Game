import { mulberry32 } from '../core/rng.js';

/**
 * How people move: motion capture, chosen and timed per person.
 *
 * Three parts, all plain numbers (no three.js, no DOM):
 *
 *   MotionLibrary   the clips in public/models/humans/motion.{json,bin}
 *                   (built by tools/humans-motion/build.py)
 *   HumanMotion     one per person. update(dt, input) decides which two clips
 *                   to show, where in each, and how to mix them. That is all a
 *                   crowd on the GPU needs: clipA, timeA, clipB, timeB, mix.
 *   HumanPose       one per skinned person (the player, someone close by).
 *                   evaluate(motion, ...) turns the same choice into 22 local
 *                   rotations and adds what a clip cannot know: where to look,
 *                   which way to lean, how high the kerb is.
 *
 * Every gait clip starts on the left foot's strike and has the right foot's
 * exactly half way, so ONE phase drives them all and any two can be blended
 * without the legs crossing. The phase advances by distance / stride: feet stay
 * where they land.
 *
 * The rig: 22 joints (JOINTS), T-pose rest with identity rotations, facing +X,
 * left at -Z. Hips translation is in units of the person's own rest hip height.
 *
 * update() and evaluate() allocate nothing. Tested in test/humanMotion.test.js.
 */

export const JOINTS = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
export const PARENTS = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20];
const NJ = 22;
const HIPS = 0, SPINE = 1, SPINE1 = 2, SPINE2 = 3, NECK = 4, HEAD = 5, L_ARM = 7, R_ARM = 11, L_UP = 14, R_UP = 18;

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const frac = (x) => x - Math.floor(x);
const wrapPi = (a) => a - TAU * Math.round(a / TAU);
const toward = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

/* ---------------------------------------------------------------- the clips */

export class MotionLibrary {
  /** `json`: the parsed index. `bin`: the ArrayBuffer of motion.bin. */
  constructor(json, bin) {
    this.data = new Int16Array(bin);
    this.units = json.units;
    this.hipHeight = json.hipHeight;          // the adult the clips were cleaned on, metres
    this.offsets = Float32Array.from(json.offsets.flat());
    this.clips = json.clips.map((c, id) => ({ ...c, id }));
    this.byName = Object.create(null);
    for (const c of this.clips) this.byName[c.name] = c;
  }

  /** base: the folder the two files are in. Pass the game's own fetch/url helper if it has one. */
  static async load(base = '/models/humans/', get = (u) => fetch(u)) {
    const [j, b] = await Promise.all([get(base + 'motion.json'), get(base + 'motion.bin')]);
    if (!j.ok || !b.ok) throw new Error('human motion clips missing');
    return new MotionLibrary(await j.json(), await b.arrayBuffer());
  }

  clip(name) {
    const c = this.byName[name];
    if (!c) throw new Error('no motion clip ' + name);
    return c;
  }

  /** The two frames either side of `time`: writes [i, j, blend] into out. */
  frames(clip, time, out) {
    const n = clip.frames;
    let f = time * clip.fps;
    if (clip.loop) { f = f % n; if (f < 0) f += n; if (f >= n) f = 0; } else f = clamp(f, 0, n - 1);
    const i = Math.floor(f);
    out[0] = i; out[1] = clip.loop ? (i + 1) % n : Math.min(n - 1, i + 1); out[2] = f - i;
  }

  /** Local rotations (88 floats, xyzw) and hips (3, in rest hip heights) at `time` seconds. */
  sample(clip, time, rot, hips) {
    this.frames(clip, time, FR);
    const d = this.data, a = clip.rot + FR[0] * 88, b = clip.rot + FR[1] * 88, t = FR[2], s = 1 - t;
    for (let k = 0; k < 88; k += 4) {
      const x = d[a + k], y = d[a + k + 1], z = d[a + k + 2], w = d[a + k + 3];
      const X = d[b + k], Y = d[b + k + 1], Z = d[b + k + 2], W = d[b + k + 3];
      const u = x * X + y * Y + z * Z + w * W < 0 ? -t : t;
      const qx = x * s + X * u, qy = y * s + Y * u, qz = z * s + Z * u, qw = w * s + W * u;
      const m = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
      rot[k] = qx * m; rot[k + 1] = qy * m; rot[k + 2] = qz * m; rot[k + 3] = qw * m;
    }
    const h = clip.hips + FR[0] * 3, g = clip.hips + FR[1] * 3, q = 1 / this.units.hips;
    for (let k = 0; k < 3; k++) hips[k] = (d[h + k] * s + d[g + k] * t) * q;
  }

  /** The path a one-shot's body takes: [forward m, right m, turn rad] from where it began. False if it has none. */
  root(clip, time, out) {
    if (clip.root === undefined) { out[0] = out[1] = out[2] = 0; return false; }
    this.frames(clip, time, FR);
    const d = this.data, a = clip.root + FR[0] * 3, b = clip.root + FR[1] * 3, q = 1 / this.units.root;
    for (let k = 0; k < 3; k++) out[k] = (d[a + k] * (1 - FR[2]) + d[b + k] * FR[2]) * q;
    return true;
  }

  /** When a turning clip has turned by `angle` radians (monotone enough to search). */
  timeAtTurn(clip, angle) {
    const d = this.data, q = 1 / this.units.root, n = clip.frames, s = Math.sign(clip.turn), want = Math.abs(angle);
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s * d[clip.root + m * 3 + 2] * q < want) lo = m; else hi = m; }
    const a = s * d[clip.root + lo * 3 + 2] * q, b = s * d[clip.root + hi * 3 + 2] * q;
    return (lo + clamp((want - a) / Math.max(1e-4, b - a), 0, 1)) / clip.fps;
  }
}
const FR = [0, 0, 0];

/* ------------------------------------------------------------- who walks how */

/** Walks by character. `idles` are what they do while standing about. */
export const STYLES = {
  man: { walks: ['walk', 'walk_m2', 'walk_easy', 'walk_f3'], idles: ['idle', 'idle_look', 'idle_hips', 'idle_folded', 'phone'] },
  woman: { walks: ['walk_f', 'walk_f2', 'walk_f3'], idles: ['idle_shift', 'idle', 'idle_folded', 'phone', 'idle_look'] },
  old: { walks: ['walk_stoop'], idles: ['idle_shift', 'idle_hips', 'idle'] },
  frail: { walks: ['walk_old'], idles: ['idle_shift'] },      // 0.3 m/s: walk them at their own `pace`
};

/* A ladder is a stand and the gaits above it, slowest first. `rev` plays a clip
   backwards. `top` is the fastest a clip may be asked to go before the next rung
   starts to come in. */
const POSTURES = {
  normal: { rungs: ['walk_brisk', 'jog', 'run', 'sprint'] },
  panic: { stand: 'crouch', walk: 'walk_scared', rungs: ['jog', 'run', 'sprint'] },
  crouch: { stand: 'crouch', walk: 'crouch_walk', rungs: [] },
  cower: { stand: 'cower', rungs: [] },
  talk: { stand: 'idle', rungs: ['walk_brisk', 'jog'] },      // the hands are speech.js's: the captured `talk` holds both arms straight out, `talk_big` directs traffic
  listen: { stand: 'listen', rungs: ['walk_brisk', 'jog'] },
  phone: { stand: 'phone', rungs: ['walk_brisk', 'jog'] },
  guard: { stand: 'guard', rungs: ['walk_brisk', 'jog', 'run'] },
  aim: { stand: 'aim_rifle', rungs: ['walk_brisk', 'jog', 'run'] },
  sit: { stand: 'sit', rungs: [], enter: 'sit_down', leave: 'stand_up' },
  sit_crossed: { stand: 'sit_crossed', rungs: [], enter: 'sit_down', leave: 'stand_up' },
};

const FADE = 0.28;            // between ladders, seconds
const FEET_TOGETHER = 0.3;    // phase where the swinging leg passes the standing one: the walk that looks most like standing

/* Ladders are the same for everyone with the same walk: built once per library. */
function ladder(lib, posture, walk, dir) {
  const cache = lib.ladders || (lib.ladders = new Map());
  const key = posture + '|' + walk + '|' + dir;
  let l = cache.get(key);
  if (l) return l;
  const p = POSTURES[posture];
  const rung = (name, rev = false) => { const c = lib.clip(name); return { clip: c, rev, speed: c.speed, stride: c.speed * c.seconds, seconds: c.seconds }; };
  let list;
  if (dir === 'l' || dir === 'r') list = [rung(dir === 'l' ? 'strafe_l' : 'strafe_r')];
  else if (dir === 'b') list = [rung('back'), rung('jog', true)];
  else list = [...(p.stand && !p.walk && p.rungs.length === 0 ? [] : [rung(p.walk || walk)]), ...p.rungs.map((n) => rung(n))];
  list = list.filter((r, i) => i === 0 || r.speed > list[0].speed * 1.25);
  l = { key, posture, dir, stand: p.stand ? lib.clip(p.stand) : null, list };
  cache.set(key, l);
  return l;
}

/** Input to update(). Make one per person (or one shared) and reuse it. */
export function motionInput() {
  return {
    speed: 0,          // ground speed wanted (crowd) or measured (player), m/s
    dir: 0,            // travel direction relative to where the body faces, radians, + to the left (0 = forwards)
    turn: 0,           // how fast the body is turning, rad/s, + to the left
    posture: 'normal', // a key of POSTURES
  };
}

/* ------------------------------------------------------------- the controller */

export class HumanMotion {
  /**
   * @param {MotionLibrary} lib
   * @param {number} seed           same seed, same person
   * @param {object} [o]
   *   style   'man' | 'woman' | 'old' | 'frail'
   *   hip     the person's rest hip height in metres (longer legs, longer steps)
   *   follow  true when `speed` is measured movement (the player). Otherwise it is
   *           a wish, and the person speeds up and slows down like one: move them
   *           by `this.speed`, not by what you asked for, and the feet hold.
   *   idles   false keeps them on their first standing clip
   */
  constructor(lib, seed = 1, { style = 'man', hip = lib.hipHeight, follow = false, idles = true } = {}) {
    this.lib = lib; this.follow = follow; this.idles = idles;
    this.rand = mulberry32((seed * 2654435761) | 0);
    const r = this.rand, S = STYLES[style] || STYLES.man;
    this.scale = hip / lib.hipHeight;
    this.walk = S.walks[Math.floor(Math.pow(r(), 1.3) * S.walks.length)];
    this.idleSet = S.idles.map((n) => lib.clip(n));
    /** The pace this person would pick for themselves, m/s. */
    this.pace = lib.clip(this.walk).speed * this.scale * (0.94 + r() * 0.2);
    /** Small habits of posture for a skinned person: radians. */
    this.lean = (r() - 0.5) * 0.07; this.headTilt = (r() - 0.5) * 0.1;
    this.breathRate = 0.22 + r() * 0.07; this.breath = r();
    this.wobble = r() * TAU;

    this.phase = r();
    this.speed = 0;
    this.idle = this.idleSet[Math.floor(r() * this.idleSet.length)];
    this.idleTime = r() * this.idle.seconds;
    this.idleLeft = 4 + r() * 14;
    this.active = ladder(lib, 'normal', this.walk, 'f');
    /* Only two clips can show at once, and a pair already is two. So before
       anything new fades in, the pair is squashed onto its stronger clip, `hold`;
       that one clip is what the new thing fades over, and it stays the same clip
       however the speed changes meanwhile. */
    this.squash = 0;
    this.hold = { clip: null, gait: false, rev: false, time: 0 };
    this.from = { clip: null, gait: false, rev: false, time: 0 }; this.fade = 1;
    this.act = null; this.actTime = 0; this.actW = 0; this.actRate = 1; this.actHold = false; this.actIn = 0.12; this.actOut = 0.2; this.actDone = false;
    this.nextPosture = null;
    this.turned = 0; this.turnMix = 0; this.actOver = false;
    this._pair = { a: this.idle, ta: 0, b: this.idle, tb: 0, m: 0, aGait: false, bGait: false, aRev: false, bRev: false };

    /* What to show. Clips are indices into lib.clips, times are seconds into them. */
    this.clipA = this.idle.id; this.timeA = this.idleTime; this.clipB = this.idle.id; this.timeB = this.idleTime; this.mix = 0;
    /** Steps per second relative to how the clip was captured: 1 is real time. */
    this.rate = 1;
    /** How far the hips are turned towards the travel, for diagonals (evaluate() uses it). */
    this.hipYaw = 0;
    this.accel = 0;
  }

  /**
   * Play a one-shot over whatever is going on: 'wave', 'punch', 'block', 'jump',
   * 'fall_back', 'getup_back', 'duck' ... `hold` keeps the last frame until the
   * next play() or release(). Returns its length in seconds.
   */
  play(name, { fade = 0.12, out = 0.22, rate = 1, hold = false } = {}) {
    const c = this.lib.clip(name);
    this.actOver = this.act !== null && this.actW > 0;         // from one action into another (fall -> get up): the old one is what to fade from
    if (this.actOver) { this.from.clip = this.act; this.from.gait = false; this.from.time = Math.min(this.actTime, this.act.seconds); }
    this.act = c; this.actTime = 0; this.actW = 0; this.actRate = rate; this.actHold = hold; this.actIn = Math.max(0.01, fade); this.actOut = Math.max(0.01, out); this.actDone = false;
    return c.seconds / rate;
  }

  /** Let go of a held one-shot. */
  release() { this.actHold = false; }

  /** True while a one-shot is showing. */
  get busy() { return this.act !== null; }

  /** Put them somewhere mid-stride at once: a spawn, a teleport. */
  reset(speed = 0) {
    this.speed = speed; this.act = null; this.actW = 0; this.fade = 1; this.squash = 0; this.hold.clip = null; this.nextPosture = null; this.phase = this.rand();
  }

  update(dt, input) {
    const want = input.speed, turn = input.turn || 0;
    /* A person takes about a step to get going and a step to stop. */
    const before = this.speed;
    if (this.follow) this.speed = want;
    else this.speed = toward(this.speed, want, dt * (input.posture === 'panic' ? 6 : want > this.speed ? 1.9 : 2.6));
    if (dt > 0) this.accel += ((this.speed - before) / dt - this.accel) * Math.min(1, dt * 6);
    const v = this.speed;

    /* Which ladder: posture, and forwards, back or sideways. */
    const dir = this.active.dir, d = wrapPi(input.dir || 0), ad = Math.abs(d);
    let to = dir;
    if (v > 0.25) {
      const slack = dir === 'b' ? 0.3 : 0;
      if (ad > 2.2 - slack) to = 'b';
      else if (ad > (dir === 'l' || dir === 'r' ? 0.75 : 1.0) && v < (dir === 'f' ? 1.2 : 1.45)) to = d > 0 ? 'l' : 'r';
      else to = 'f';
    } else if (v < 0.05) to = 'f';
    const base = to === 'f' ? 0 : to === 'b' ? Math.PI : to === 'l' ? Math.PI / 2 : -Math.PI / 2;
    const hy = v > 0.25 ? clamp(wrapPi(d - base), -1.1, 1.1) : 0;
    this.hipYaw += (hy - this.hipYaw) * Math.min(1, dt * 8);

    const posture = POSTURES[input.posture] ? input.posture : 'normal';
    const goal = ladder(this.lib, posture, this.walk, to);

    this.#pair(dt, v, turn);
    const p = this._pair, hold = this.hold;
    if (hold.clip && !hold.gait) hold.time += dt;
    if (this.fade < 1) {
      if (!this.from.gait) this.from.time += dt;
      this.fade = Math.min(1, this.fade + dt / FADE);
    } else if (this.act) {
      if (this.actOver || this.#single(dt, 0.06)) this.#runAct(dt);
    } else if (goal !== this.active) {
      const old = POSTURES[this.active.posture], nw = POSTURES[posture], step = old === nw ? undefined : old.leave && !nw.enter ? old.leave : nw.enter && !old.enter ? nw.enter : undefined;
      if (step && this.nextPosture !== posture) { this.nextPosture = posture; this.play(step, { fade: 0.25, out: 0.25 }); }
      else if (this.#single(dt, 0.1)) this.#swap(goal, null);
    } else if (this.idles && v < 0.02 && !this.active.stand && (this.idleLeft -= dt) <= 0) {
      /* another way of standing */
      if (this.#single(dt, 0.2)) {
        this.idleLeft = 7 + this.rand() * 16;
        const next = this.idleSet[Math.floor(this.rand() * this.idleSet.length)];
        this.#swap(goal, next === this.idle ? this.idleSet[(this.idleSet.indexOf(next) + 1) % this.idleSet.length] : next);
      }
    } else if (hold.clip) {
      if (p.a === hold.clip || p.b === hold.clip) { this.squash -= dt / 0.12; if (this.squash <= 0) { this.squash = 0; hold.clip = null; } }
      else this.#swap(goal, null);          // the speed has moved on to other clips since
    }
    this.#show(p);
  }

  /** Squash the pair onto one clip over `seconds`; true once it is there. */
  #single(dt, seconds) {
    const p = this._pair;
    if (!this.hold.clip) { this.#dominant(this.hold); this.squash = p.a === p.b || p.m < 0.02 || p.m > 0.98 ? 1 : 0; }
    this.squash = Math.min(1, this.squash + dt / seconds);
    return this.squash >= 1;
  }

  #dominant(slot) {
    const p = this._pair, b = p.m > 0.5;
    slot.clip = b ? p.b : p.a; slot.gait = b ? p.bGait : p.aGait; slot.rev = b ? p.bRev : p.aRev; slot.time = b ? p.tb : p.ta;
  }

  /** Cross-fade from the one clip showing to the stronger clip of `goal`. */
  #swap(goal, idle) {
    const h = this.hold, f = this.from;
    f.clip = h.clip; f.gait = h.gait; f.rev = h.rev; f.time = h.time;
    if (idle) { this.idle = idle; this.idleTime = this.rand() * idle.seconds; }
    else if (goal !== this.active) this.idleTime = this.rand() * (goal.stand || this.idle).seconds;
    this.active = goal; this.nextPosture = null; this.fade = 0; this.squash = 1;
    this.#pair(0, this.speed, 0); this.#dominant(h);
  }

  #runAct(dt) {
    const c = this.act;
    this.actTime += dt * this.actRate;
    const left = (c.seconds - this.actTime) / this.actRate;
    if (!this.actDone && (left > 0 || this.actHold) && (left > this.actOut || this.actHold || this.actW < 1)) {
      this.actTime = Math.min(this.actTime, c.seconds);
      this.actW = Math.min(1, this.actW + dt / this.actIn);
      if (this.actW >= 1) this.actOver = false;
      return;
    }
    if (!this.actDone) {
      this.actDone = true; this.actOver = false;
      /* what comes next was hidden until now, so it can change posture without a fade */
      if (this.nextPosture) { this.active = ladder(this.lib, this.nextPosture, this.walk, 'f'); this.nextPosture = null; this.idleTime = 0; this.#pair(0, this.speed, 0); }
      this.#dominant(this.hold); this.squash = 1;
    }
    this.actTime = Math.min(this.actTime, c.seconds);
    this.actW -= dt / this.actOut;
    if (this.actW <= 0) { this.act = null; this.actW = 0; this.actDone = false; }
  }

  /** The active ladder at speed v: two clips, their times, their mix. */
  #pair(dt, v, turn) {
    const p = this._pair, L = this.active, list = L.list, stand = L.stand || this.idle, k = this.scale;
    this.idleTime += dt;
    if (this.idleTime > 1e4) this.idleTime %= stand.seconds;
    p.a = stand; p.ta = this.idleTime; p.aGait = p.aRev = false; p.b = stand; p.tb = this.idleTime; p.bGait = p.bRev = false;
    let m = 0;
    if (list.length && v > 0.01) {
      const first = list[0], walkFull = first.speed * k * 0.55;
      let lo = first, hi = null, w = 0;
      if (v >= walkFull) {
        /* the highest rung that has started, and how far the next has come in */
        for (let i = 0; i < list.length - 1; i++) {
          const a = list[i], b = list[i + 1], from = a.speed * k * 1.12, till = Math.max(from + 0.2, b.speed * k * 0.94);
          if (v > from) { lo = a; hi = b; w = smooth((v - from) / (till - from)); if (w >= 1) { lo = b; hi = null; w = 0; } }
        }
      }
      let stride, seconds;
      if (v < walkFull) {                   // shorter, slower steps: the walk fades into standing
        m = Math.sqrt(smooth(v / walkFull)); stride = first.stride * Math.max(0.25, m); seconds = first.seconds;
        p.b = first.clip; p.bGait = true; p.bRev = first.rev;
      } else {
        stride = hi ? lo.stride + (hi.stride - lo.stride) * w : lo.stride; seconds = hi ? lo.seconds + (hi.seconds - lo.seconds) * w : lo.seconds;
        p.a = lo.clip; p.aGait = true; p.aRev = lo.rev;
        if (hi) { p.b = hi.clip; p.bGait = true; p.bRev = hi.rev; m = w; } else { p.b = lo.clip; p.bGait = true; p.bRev = lo.rev; }
      }
      /* distance over stride: this is what keeps the planted foot planted */
      const hz = v / (stride * k);
      this.phase = frac(this.phase + hz * dt); this.rate = hz * seconds; this.turned = 0;
    } else {
      this.rate = 0; this.phase = this.phase < 0.55 ? FEET_TOGETHER : FEET_TOGETHER + 0.5;
      /* On the spot: step round, as far through the captured turn as the body has turned. */
      if (Math.abs(turn) > 0.4 && !L.stand) {
        const c = this.lib.byName[turn > 0 ? 'turn_l' : 'turn_r'], full = Math.abs(c.turn) * Math.PI / 180;
        if (Math.sign(this.turned) !== Math.sign(turn)) this.turned = 0;
        this.turned = Math.sign(turn) * ((Math.abs(this.turned) + Math.abs(turn) * dt) % full);
        const x = Math.abs(this.turned) / full;
        p.b = c; p.tb = this.lib.timeAtTurn(c, this.turned); m = smooth(Math.min(x, 1 - x) * 3.2);
        this.turnMix = m;
      } else if (this.turnMix > 0 && p.b === stand) {
        this.turnMix = Math.max(0, this.turnMix - dt * 5); m = this.turnMix;
        const c = this.lib.byName[this.turned >= 0 ? 'turn_l' : 'turn_r']; p.b = c; p.tb = this.lib.timeAtTurn(c, this.turned);
        if (m <= 0) this.turned = 0;
      }
    }
    if (p.aGait) p.ta = this.#gaitTime(p.a, p.aRev);
    if (p.bGait) p.tb = this.#gaitTime(p.b, p.bRev);
    p.m = m;
  }

  #gaitTime(c, rev) { return frac(rev ? 1.5 - this.phase : this.phase) * c.seconds; }

  #timeOf(slot) { return slot.gait ? this.#gaitTime(slot.clip, slot.rev) : slot.time; }

  #show(p) {
    const h = this.hold, f = this.from;
    if (this.act && (this.actW > 0 || this.actOver)) {
      const under = this.actOver ? f : h;
      this.clipA = under.clip.id; this.timeA = this.#timeOf(under);
      this.clipB = this.act.id; this.timeB = Math.min(this.actTime, this.act.seconds); this.mix = smooth(this.actW);
    } else if (this.fade < 1) {
      this.clipA = f.clip.id; this.timeA = this.#timeOf(f); this.clipB = h.clip.id; this.timeB = this.#timeOf(h); this.mix = smooth(this.fade);
    } else if (h.clip && (this.squash >= 1 || (p.a !== h.clip && p.b !== h.clip))) {
      this.clipA = this.clipB = h.clip.id; this.timeA = this.timeB = this.#timeOf(h); this.mix = 0;
    } else {
      this.clipA = p.a.id; this.timeA = p.ta; this.clipB = p.b.id; this.timeB = p.tb;
      this.mix = h.clip ? p.m + ((p.a === h.clip ? 0 : 1) - p.m) * smooth(this.squash) : p.m;
    }
  }
}

/* ------------------------------------------------------- a pose for a skeleton */

const G = new Float64Array(NJ * 4), P = new Float64Array(NJ * 3);      // world rotations and positions of the pose at hand
const RB = new Float32Array(88), HB = new Float32Array(3);
const Q = new Float64Array(4), V = new Float64Array(3);

function mul(o, oi, a, ai, b, bi) {
  const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
  o[oi] = aw * bx + ax * bw + ay * bz - az * by; o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw; o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
function mix4(a, ai, b, bi, t) {
  const u = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3] < 0 ? -t : t, s = 1 - t;
  const x = a[ai] * s + b[bi] * u, y = a[ai + 1] * s + b[bi + 1] * u, z = a[ai + 2] * s + b[bi + 2] * u, w = a[ai + 3] * s + b[bi + 3] * u;
  const m = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  a[ai] = x * m; a[ai + 1] = y * m; a[ai + 2] = z * m; a[ai + 3] = w * m;
}
function rotate(q, qi, x, y, z, o, oi) {
  const a = q[qi], b = q[qi + 1], c = q[qi + 2], w = q[qi + 3];
  const tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  o[oi] = x + w * tx + b * tz - c * ty; o[oi + 1] = y + w * ty + c * tx - a * tz; o[oi + 2] = z + w * tz + a * ty - b * tx;
}

export class HumanPose {
  /**
   * `offsets`: 66 floats, each joint's rest offset from its parent in metres
   * (Hips: its rest height) -- the body model's own skeleton. Defaults to the
   * adult the clips were cleaned on.
   */
  constructor(lib, offsets = lib.offsets) {
    this.lib = lib; this.offsets = offsets; this.hip = offsets[1];
    this.rot = new Float32Array(88); this.hips = new Float32Array(3);   // hips in metres here, ready for the bone
    this.old = new Float32Array(88); this.oldHips = new Float32Array(3); this.snap = 0; this.snapFor = 0.2;
    this.look = { yaw: 0, pitch: 0, w: 0 };
    this.roll = 0; this.pitch = 0;
    this.drop = 0; this.liftL = 0; this.liftR = 0;
    this.feet = new Float32Array(6);         // ankles after evaluate(), body space, metres: L xyz, R xyz
    for (let j = 0; j < NJ; j++) this.rot[j * 4 + 3] = 1;
    this.first = true;
  }

  /** Keep the pose showing now and ease away from it over `seconds`: hides any cut (a new clip set, leaving a ragdoll). */
  cut(seconds = 0.2) { this.old.set(this.rot); this.oldHips.set(this.hips); this.snap = 1; this.snapFor = seconds; }

  /**
   * The pose for `motion` as it stands. Layers, all optional, in `o`:
   *   dt          seconds since the last call (for the eased layers)
   *   lookYaw, lookPitch   where to look, radians from straight ahead (+ left, + up); undefined: nowhere
   *   turn        rad/s, leans into the bend
   *   breathe     false turns breathing off
   *   upper       {clip, time, weight}: another clip from the waist up (aim or wave while walking)
   *   groundL, groundR     ground height under each foot relative to the body's own, metres
   * Results: this.rot (88 floats, local xyzw), this.hips (metres, body space), this.feet.
   */
  evaluate(motion, o = NONE) {
    const lib = this.lib, rot = this.rot, hips = this.hips, dt = o.dt || 0;
    lib.sample(lib.clips[motion.clipA], motion.timeA, rot, hips);
    if (motion.mix > 0.001) {
      lib.sample(lib.clips[motion.clipB], motion.timeB, RB, HB);
      for (let k = 0; k < 88; k += 4) mix4(rot, k, RB, k, motion.mix);
      for (let k = 0; k < 3; k++) hips[k] += (HB[k] - hips[k]) * motion.mix;
    }
    for (let k = 0; k < 3; k++) hips[k] *= this.hip;
    if (o.upper && o.upper.weight > 0) this.#upper(o.upper);
    if (motion.hipYaw > 0.01 || motion.hipYaw < -0.01) this.#warp(motion.hipYaw, motion.mix);
    const speed = motion.speed;

    /* Lean: into a bend (the faster, the more), and with the push or the brake. */
    const wantRoll = clamp((o.turn || 0) * speed * 0.055, -0.22, 0.22), wantPitch = clamp(motion.accel * 0.018, -0.1, 0.12);
    const e = this.first ? 1 : 1 - Math.exp(-dt * 7);
    this.roll += (wantRoll - this.roll) * e; this.pitch += (wantPitch - this.pitch) * e;
    /* + roll is to the left (-Z), + pitch is forwards */
    if (Math.abs(this.roll) + Math.abs(this.pitch) > 0.002) { 
      axisQ(-this.roll, 0, -this.pitch); this.#world(HIPS);          // about the feet, not the waist
      rotate(Q, 0, hips[0], hips[1], hips[2], V, 0); hips[0] = V[0]; hips[1] = V[1]; hips[2] = V[2];
    }
    if (!motion.busy) { axisQ(0, 0, -motion.lean * 0.5); this.#local(SPINE1); }

    if (o.breathe !== false) {
      motion.breath = frac(motion.breath + dt * motion.breathRate * (1 + speed * 0.35));
      const b = Math.sin(motion.breath * TAU) * (0.012 + Math.min(0.016, speed * 0.004));
      axisQ(0, 0, b); this.#local(SPINE2);
      axisQ(0, 0, -b * 0.8); this.#local(NECK);
      axisQ(b * 0.8, 0, 0); this.#local(L_ARM); axisQ(-b * 0.8, 0, 0); this.#local(R_ARM);
    }

    const L = this.look, on = o.lookYaw !== undefined;
    L.w = toward(L.w, on ? 1 : 0, dt * 3);
    if (on) {
      const k = 1 - Math.exp(-dt * 8);
      L.yaw += (clamp(wrapPi(o.lookYaw), -1.35, 1.35) - L.yaw) * k; L.pitch += (clamp(o.lookPitch || 0, -0.7, 0.6) - L.pitch) * k;
    }
    if (L.w > 0.001) this.#lookAt(L.yaw, L.pitch, smooth(L.w));

    if (this.snap > 0) {
      this.snap = Math.max(0, this.snap - dt / this.snapFor);
      const w = smooth(this.snap);
      for (let k = 0; k < 88; k += 4) mix4(rot, k, this.old, k, w);
      for (let k = 0; k < 3; k++) hips[k] += (this.oldHips[k] - hips[k]) * w;
    }
    if (o.groundL !== undefined || Math.abs(this.liftL) + Math.abs(this.liftR) > 1e-3) this.#ground(o.groundL || 0, o.groundR || 0, this.first ? 1 : 1 - Math.exp(-dt * 14));
    this.first = false;
    this.fk();
    for (let k = 0; k < 3; k++) { this.feet[k] = P[(L_UP + 2) * 3 + k]; this.feet[3 + k] = P[(R_UP + 2) * 3 + k]; }
    return this;
  }

  /** World (body-space) position of a joint after evaluate(). Shared scratch: read it before the next evaluate(). */
  joint(j, out) { this.fk(); out[0] = P[j * 3]; out[1] = P[j * 3 + 1]; out[2] = P[j * 3 + 2]; return out; }

  fk() {
    const r = this.rot, o = this.offsets;
    for (let k = 0; k < 4; k++) G[k] = r[k];
    for (let k = 0; k < 3; k++) P[k] = this.hips[k];
    for (let j = 1; j < NJ; j++) {
      const p = PARENTS[j];
      mul(G, j * 4, G, p * 4, r, j * 4);
      rotate(G, p * 4, o[j * 3], o[j * 3 + 1], o[j * 3 + 2], P, j * 3);
      P[j * 3] += P[p * 3]; P[j * 3 + 1] += P[p * 3 + 1]; P[j * 3 + 2] += P[p * 3 + 2];
    }
  }

  /** rot[j] = rot[j] * Q */
  #local(j) { mul(this.rot, j * 4, this.rot, j * 4, Q, 0); }

  /** Turn joint j by Q about the body's own axes. */
  #world(j) {
    if (j === 0) { mul(this.rot, 0, Q, 0, this.rot, 0); return; }
    let p = PARENTS[j];
    /* Q in the parent's frame: inv(Gp) Q Gp */
    U[0] = U[1] = U[2] = 0; U[3] = 1;
    while (p >= 0) { mul(U, 0, this.rot, p * 4, U, 0); p = PARENTS[p]; }
    W[0] = -U[0]; W[1] = -U[1]; W[2] = -U[2]; W[3] = U[3];
    mul(W, 0, W, 0, Q, 0); mul(W, 0, W, 0, U, 0);
    mul(this.rot, j * 4, W, 0, this.rot, j * 4);
  }

  #upper(u) {
    this.lib.sample(u.clip, u.time, RB, HB);
    /* the other clip's trunk, stood on our hips: aim it by the body, not by a swinging pelvis */
    const r = this.rot, w = u.weight;
    mul(U, 0, RB, 0, RB, SPINE * 4);
    W[0] = -r[0]; W[1] = -r[1]; W[2] = -r[2]; W[3] = r[3];
    mul(W, 0, W, 0, U, 0);
    mix4(r, SPINE * 4, W, 0, w);
    for (let j = SPINE1; j < L_UP; j++) mix4(r, j * 4, RB, j * 4, w);
  }

  /** Diagonals: point the hips along the travel and take most of it back through the spine. */
  #warp(yaw) {
    axisQ(0, yaw, 0); this.#world(HIPS); rotate(Q, 0, this.hips[0], this.hips[1], this.hips[2], V, 0);
    this.hips[0] = V[0]; this.hips[2] = V[2];
    axisQ(0, -yaw * 0.3, 0); this.#world(SPINE); this.#world(SPINE1); this.#world(SPINE2);
    axisQ(0, -yaw * 0.1, 0); this.#world(NECK);
  }

  #lookAt(yaw, pitch, w) {
    /* the eyes do the last fifth; chest, neck and head share the rest */
    const y = yaw * w * 0.85, p = pitch * w * 0.85;
    lookQ(y * 0.2, p * 0.1); this.#world(SPINE2);
    lookQ(y * 0.35, p * 0.35); this.#world(NECK);
    lookQ(y * 0.45, p * 0.55); this.#world(HEAD);
  }

  /** Stand on uneven ground: the pelvis follows the lower foot, each leg folds to reach its own. */
  #ground(gl, gr, e) {
    this.liftL += (clamp(gl, -0.45, 0.45) - this.liftL) * e; this.liftR += (clamp(gr, -0.45, 0.45) - this.liftR) * e;
    const low = Math.min(this.liftL, this.liftR);
    this.fk();
    this.hips[1] += low;
    this.#leg(L_UP, this.liftL, low); this.#leg(R_UP, this.liftR, low);
  }

  #leg(t, lift, low) {
    const o = this.offsets, a = len(o, t + 1), b = len(o, t + 2);
    const hx = P[t * 3], hy = P[t * 3 + 1] + low, hz = P[t * 3 + 2];
    const kx = P[t * 3 + 3] - P[t * 3], ky = P[t * 3 + 4] - P[t * 3 + 1], kz = P[t * 3 + 5] - P[t * 3 + 2];     // hip -> knee as posed
    let dx = P[t * 3 + 6] - hx, dy = P[t * 3 + 7] + lift - hy, dz = P[t * 3 + 8] - hz;
    let D = Math.sqrt(dx * dx + dy * dy + dz * dz); const R = clamp(D, Math.abs(a - b) + 0.02, (a + b) * 0.9995);
    dx /= D; dy /= D; dz /= D;
    let nx = kx, ny = ky, nz = kz; const s = nx * dx + ny * dy + nz * dz;
    nx -= dx * s; ny -= dy * s; nz -= dz * s; D = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (D < 1e-4) { rotate(G, t * 4, 1, 0, 0, V, 0); nx = V[0]; ny = V[1]; nz = V[2]; D = 1; }
    const x = (a * a - b * b + R * R) / (2 * R), h = Math.sqrt(Math.max(0, a * a - x * x)) / D;
    const Kx = dx * x + nx * h, Ky = dy * x + ny * h, Kz = dz * x + nz * h;
    /* thigh onto the new knee, shin onto the ankle, foot keeps the slope it had */
    const f = (t + 2) * 4;
    F[0] = G[f]; F[1] = G[f + 1]; F[2] = G[f + 2]; F[3] = G[f + 3];
    between(kx, ky, kz, Kx, Ky, Kz); mul(G, t * 4, Q, 0, G, t * 4);
    between(P[t * 3 + 6] - P[t * 3 + 3], P[t * 3 + 7] - P[t * 3 + 4], P[t * 3 + 8] - P[t * 3 + 5], dx * R - Kx, dy * R - Ky, dz * R - Kz);
    mul(G, t * 4 + 4, Q, 0, G, t * 4 + 4);
    this.#fromWorld(t, 0); this.#fromWorld(t + 1, t);
    U[0] = -G[t * 4 + 4]; U[1] = -G[t * 4 + 5]; U[2] = -G[t * 4 + 6]; U[3] = G[t * 4 + 7];
    mul(this.rot, f, U, 0, F, 0);
  }

  #fromWorld(j, p) {
    U[0] = -G[p * 4]; U[1] = -G[p * 4 + 1]; U[2] = -G[p * 4 + 2]; U[3] = G[p * 4 + 3];
    mul(this.rot, j * 4, U, 0, G, j * 4);
  }
}
const U = new Float64Array(4), W = new Float64Array(4), F = new Float64Array(4), NONE = Object.freeze({});
const len = (o, j) => Math.sqrt(o[j * 3] ** 2 + o[j * 3 + 1] ** 2 + o[j * 3 + 2] ** 2);

/** Q = a small rotation of x about X, y about Y, z about Z (together, as one axis). */
function axisQ(x, y, z) {
  const a = Math.sqrt(x * x + y * y + z * z), s = a > 1e-6 ? Math.sin(a / 2) / a : 0.5;
  Q[0] = x * s; Q[1] = y * s; Q[2] = z * s; Q[3] = Math.cos(a / 2);
}
/** Q = yaw about the vertical after pitching up. */
function lookQ(yaw, pitch) {
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
  Q[0] = sy * sp; Q[1] = sy * cp; Q[2] = cy * sp; Q[3] = cy * cp;
}
/** Q = the smallest rotation from one direction to another. */
function between(ax, ay, az, bx, by, bz) {
  const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
  const w = Math.sqrt((ax * ax + ay * ay + az * az) * (bx * bx + by * by + bz * bz)) + ax * bx + ay * by + az * bz;
  const m = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1);
  Q[0] = x * m; Q[1] = y * m; Q[2] = z * m; Q[3] = w * m;
}
