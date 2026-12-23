import { faceAhead } from '../world/eyeContact.js';
import { HumanFleet } from '../world/humans.js';
import { MotionLibrary, HumanMotion, motionInput } from './humanMotion.js';
import { umbrellaOpen } from '../world/umbrellas.js';
import { Habits, handsFree } from './habits.js';
import { scaredArms } from '../world/scaredArms.js';
import { Speaker } from './speech.js';

/**
 * The crowd's bodies (2026-12-22): MakeHuman people (world/humans.js) moved by
 * motion capture (humanMotion.js). crowd.js still decides where everybody goes;
 * this decides how it looks. Until the files are in -- or if they never come --
 * the crowd keeps drawing the built figures (world/figure.js).
 *
 * `pace()` runs BEFORE crowd.js moves a person and returns the speed they are
 * really doing: people take a step to start and a step to stop, and moving them
 * at any other speed slides their feet.
 */

/** Every motion clip, unpacked for the fleet, indexed like lib.clips. */
export function fleetClips(lib) {
  const q = new Float32Array(88), h = new Float32Array(3);
  return lib.clips.map((c) => {
    const rot = new Float32Array(c.frames * 88), hips = new Float32Array(c.frames * 3);
    for (let f = 0; f < c.frames; f++) { lib.sample(c, f / c.fps, q, h); rot.set(q, f * 88); hips.set(h, f * 3); }
    return { name: c.name, fps: c.fps, frames: c.frames, loop: c.loop, speed: c.speed, rot, hips };
  });
}

/** What the crowd's flags mean as a posture. Pure; tested. */
export function postureOf(p, moving) {
  if (p.scene && p.posture) return p.posture;
  if (p.panic > 0) return 'panic';
  if (p.fighting) return 'guard';
  if (!moving && p.mate?.live && p.mate.mate === p && !p.mate.down) return p.mate.talks ? 'listen' : 'talk';
  return 'normal';
}

/* The left arm holding an umbrella: from a T-pose arm along -Z, down and a
   little out, then the forearm forward, so the fist is where umbrellas.js puts
   the grip (0.30, 1.27, -0.21) times `reach[i]`, measured over the twelve
   bodies: fists 1.20-1.44 m up, within 3 cm of it in x and z. */
const ARM = quatTo(-0.12, -0.98, -0.16), FORE = mulConj(ARM, quatTo(0.86, 0.5, 0.06));
function quatTo(x, y, z) {               // the shortest turn from -Z to (x, y, z)
  const n = Math.hypot(x, y, z); x /= n; y /= n; z /= n;
  const q = [y, -x, 0, 1 - z], l = Math.hypot(...q);      // (0,0,-1) x v, 1 + dot
  return q.map((v) => v / l);
}
function mulConj([ax, ay, az, aw], [x, y, z, w]) {        // conj(a) * b
  ax = -ax; ay = -ay; az = -az;
  return [aw * x + ax * w + ay * z - az * y, aw * y - ax * z + ay * w + az * x, aw * z + ax * y - ay * x + az * w, aw * w - ax * x - ay * y - az * z];
}
const HABIT_R = 45;     // nobody scratches where you could not see it, metres
const HAND = 0.35;      // fingers at rest: half curled (1 = a fist)

/** The umbrella fist's height, metres, standing: up the spine to the shoulder, down the arm, out along the forearm. */
export function fistHeight({ hipHeight, offsets }) {
  let y = hipHeight;
  for (const j of [1, 2, 3, 6, 7]) y += offsets[j][1];
  return y - Math.abs(offsets[8][2]) * 0.98 + (Math.abs(offsets[9][2]) + 0.08) * 0.5;
}
export const umbrellaArm = (q) => {
  q[24] = q[25] = q[26] = 0; q[27] = 1;                   // LeftShoulder (joint 6) at rest
  for (let k = 0; k < 4; k++) { q[28 + k] = ARM[k]; q[32 + k] = FORE[k]; }
};

export class StreetPeople {
  constructor(scene, count, opts = {}) {
    this.fleet = new HumanFleet(scene, count + (opts.officers ?? 0), opts);   // the police stand in the same draws (world/officerHuman.js)
    this.count = count; this.ready = false;
    this.ids = new Int16Array(count).fill(-1);
    this.motion = new Array(count).fill(null);
    this.habits = new Array(count).fill(null);        // the scratching, yawning and stretching (habits.js)
    this.speech = new Array(count).fill(null);        // what their lips and hands are saying (speech.js)
    this.chats = new Uint8Array(count);               // standing and talking this frame
    this.calm = new Uint8Array(count);                // nothing on their mind this frame
    this.env = { rain: false, cold: false };          // main.js sets `cold`
    this.reach = new Float32Array(count).fill(1);     // how far up each one's umbrella fist is, over the grip's 1.27 m
    this.input = motionInput();
  }

  async load(renderer) {
    const [lib] = await Promise.all([MotionLibrary.load(), this.fleet.load(renderer)]);
    this.lib = lib;
    this.clips = fleetClips(lib).map((c) => this.fleet.addClip(c));
    const n = this.fleet.variants.length;
    for (let i = 0; i < this.count; i++) {
      const v = (i * 7 + (i / n | 0)) % n, who = this.fleet.variants[v];      // neighbours differ
      this.ids[i] = this.fleet.spawn(v, i + 1);
      const style = who.name === 'ruth' || who.name === 'walter' ? 'old' : who.sex === 'f' ? 'woman' : 'man';
      this.motion[i] = new HumanMotion(lib, i + 1, { style, hip: who.hipHeight });
      this.reach[i] = fistHeight(who) / 1.27;
      this.habits[i] = new Habits(who, i + 1); this.speech[i] = new Speaker(i + 1);
    }
    this.ready = true;
    return this;
  }

  /** Somebody new stands in slot i: start mid-stride, not from a standstill. */
  arrive(i, p) {
    const m = this.motion[i];
    if (!m) return;
    m.reset(p.speed); p.fell = false; this.habits[i].clear(); this.speech[i].hush();
    if (p.speed > 0.15 && p.speed < 2) p.speed = p.mate?.met ? p.mate.speed : m.pace;       // their own natural walk; a pair keeps one pace
  }

  /** `want` m/s asked for; the m/s they do this frame. */
  pace(i, p, want, dt) {
    const m = this.motion[i], I = this.input;
    if (p.fell) { p.fell = false; m.play('getup_back', { fade: 0.2, rate: 1.7 }); }
    I.speed = m.busy ? 0 : want; I.posture = postureOf(p, want > 0.15); I.dir = p.scene ? p.dir : 0; I.turn = 0;
    if (p.scene) this.staged(i, p);
    (this.fighting ??= new Uint8Array(this.count))[i] = I.posture === 'guard' ? 1 : 0;      // fists, not fingers
    this.calm[i] = I.posture === 'normal' && !m.busy ? 1 : 0; this.chats[i] = I.posture === 'talk' && !m.busy ? 1 : 0;
    m.update(dt, I);
    return m.speed;
  }

  /** What a scene (game/roadRage.js) wants of this body besides walking: where to look, bent under a door frame, hands up. */
  staged(i, p) {
    const id = this.ids[i], who = this.fleet.variants[this.fleet.variant[id]], S = (this.stage ??= new Map()).get(i) ?? { up: 0, lean: 0, nod: 0 };
    if (!this.stage.has(i)) {
      S.hook = (q, h) => {
        if (S.ride) { S.ride.apply(q, h); return; }                          // on a bicycle (cyclists.js): feet on the pedals, hands on the grips
        if (S.lean) for (const j of [1, 2, 3]) { const a = -S.lean / 6, s = Math.sin(a), c = Math.cos(a), o = j * 4, x = q[o], y = q[o + 1], z = q[o + 2], w = q[o + 3]; q[o] = c * x - s * y; q[o + 1] = c * y + s * x; q[o + 2] = c * z + s * w; q[o + 3] = c * w - s * z; }      // about Z: bent forward
        if (S.eyes > 0.01) faceAhead(q, S.eyes);
        if (S.up > 0.01) scaredArms(q, h, who.offsets, 'up', S.up); else if (this.habits[i].busy) this.habits[i].hook(q, h);
      };
      this.stage.set(i, S);
    }
    S.up = p.up; S.lean = p.lean; S.ride = p.scene.body ?? null; S.eyes = (S.eyes ?? 0) + ((p.eyes ? 1 : 0) - (S.eyes ?? 0)) * 0.12;
    if (p.pin) this.yawed(i, p.yaw);
    this.fleet.setLook(id, p.headYaw, p.headNod);
  }
  /** The scene is over: an ordinary pedestrian again. */
  unstage(i) { this.stage?.delete(i); this.fleet.setLook(this.ids[i], 0, 0); this.habits[i].clear(); this.speech[i].hush(); }
  /** Lay one movement of habits.js over whatever they are doing. */
  gesture(i, name) { return this.habits[i].start(name); }

  /** These words, up for `seconds`: the lips move with them, and the hands if they stand and talk. */
  say(i, text, seconds) { this.speech[i]?.say(text, seconds); }
  hush(i) { this.speech[i]?.hush(); }

  /** On the ground: knocked back, and staying there. */
  fall(i, p, dt) {
    const m = this.motion[i], I = this.input;
    if (!p.fell) {
      p.fell = true;
      if (Math.hypot(p.vx || 0, p.vz || 0) > 0.5) { p.yaw = Math.atan2(p.vz, -p.vx); this.yawed(i, p.yaw); }   // the clip falls backwards: face what hit you
      m.play('fall_back', { fade: 0.08, rate: 1.35, hold: true });
    }
    I.speed = 0; I.posture = 'normal'; this.calm[i] = this.chats[i] = 0;
    m.update(dt, I);
  }

  yawed(i, yaw) { (this.yaw ??= new Float32Array(this.count).fill(NaN))[i] = yaw; }

  /** Show slot i. Turns are eased: crowd.js flips people round in one frame. */
  write(i, x, y, z, yaw, dt, state, rain) {
    const m = this.motion[i], id = this.ids[i], Y = this.yaw ??= new Float32Array(this.count).fill(NaN);
    if (!(this.fleet.live[id] === 2) || Number.isNaN(Y[i])) Y[i] = yaw;
    const d = Math.atan2(Math.sin(yaw - Y[i]), Math.cos(yaw - Y[i]));
    Y[i] += d * (1 - Math.exp(-9 * dt));
    this.fleet.setPose(id, x, y, z, Y[i], this.clips[m.clipA], m.timeA, this.clips[m.clipB], m.timeB, m.mix);
    const holds = state < 3 && !this.stage?.get(i)?.ride && umbrellaOpen(i, rain);
    const H = this.habits[i], eye = this.fleet.eye?.position ?? this.fleet._focus, near = !eye || (eye.x - x) ** 2 + (eye.z - z) ** 2 < HABIT_R * HABIT_R;
    this.env.rain = rain > 0.15;
    /* Words: a scene says which, two people stopped for a chat have their own. */
    const T = this.speech[i], chat = this.chats[i] === 1, pair = chat && !this.stage?.has(i);
    if (pair && !near) T.hush(); const [open, round] = T.update(dt, pair && near); this.fleet.setMouth(id, open, round);
    if (chat && !holds && near && state < 2) { if (!H.busy) H.wait = 1e9; const g = T.hands(dt, H.busy); if (g) H.start(g); } else if (H.wait > 1e6 && !this.stage?.has(i)) H.wait = 3 + (i % 7);
    const fidgets = !holds && H.update(dt, (this.stage?.has(i) || (near && (chat || this.calm[i] === 1))) && state < 2 && handsFree(this.lib.clips[m.clipB].name), m.speed > 0.15, this.env);
    if (holds) H.clear();
    const S = this.stage?.get(i);
    if (S) { if (!H.busy) H.wait = 1e9; this.fleet.setHook(id, state < 3 ? S.hook : null); } else
    this.fleet.setHook(id, holds ? umbrellaArm : fidgets ? H.hook : null);
    this.fleet.setHands(id, holds || this.fighting?.[i] ? 1 : HAND);
  }

  /** One of each level on screen for the pipeline compile; nobody is posed yet, so nothing shows. */
  async warm(compile) {
    const L = [...this.fleet.drawn, ...this.fleet.casts].map((l) => l.mesh);
    for (const m of L) { m.count = 1; m.visible = true; }
    try { for (const m of L) await compile(m); } finally { for (const m of L) { m.count = 0; m.visible = false; } }
  }

  hide(i) { this.fleet.hide(this.ids[i]); }
  flush(focus) { this.fleet.flush(focus); }
  dispose() { this.fleet.dispose(); this.ready = false; }
}
