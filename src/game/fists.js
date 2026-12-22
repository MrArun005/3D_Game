/**
 * Your own bare hands (2026-12-22; Arun: "people dont fight, i can throw hands
 * at people?"). What a press does, when the fist gets there, and what a raised
 * guard is worth. Pure: main.js feeds it where you are and who is about, and is
 * told when a punch lands. What the person at the other end does about it is
 * game/roadRage.js.
 *
 * A press starts a swing at the nearest person in front of you. During the wind
 * up you turn to them and step in; at the moment the clip's arm is straight the
 * fist is put where it really is, and only then is it asked whether anybody is
 * there. Left and right alternate. Press again while the last one is still out
 * and the next follows at once; the third in a row is slower and lands harder.
 */

/** Seconds into each clip at which the arm is straight, and how far ahead of the hips the knuckles are then (measured on motion.bin, plus a hand). */
export const CLIPS = {
  punch: { at: 0.38, seconds: 1.2, far: 0.83 },         // the right
  punch_l: { at: 0.55, seconds: 1.3333, far: 0.9 },     // the left comes up from the hip, so it needs longer
};
export const FIST = {
  wind: 0.22, windHard: 0.31,      // press to contact, seconds
  chain: 0.13, chainHard: 0.42,    // contact to when the next may start
  keep: 0.6,                       // how long after that the combination is still alive
  see: 2.1, side: 1.25,            // who you turn to: metres, and radians off the camera
  gap: 0.92, step: 3.4, stepT: 0.7, // where the step in stops, its top speed, and the most it can add (metres)
  body: 0.32, off: 0.5,            // a body's radius, and how far off your fist's line it may be (radians)
  up: 5,                           // the hands stay up this long after the last punch, given or taken
  blocked: 0.18, front: 1.2,       // the share of a punch that gets through a guard, and how far round it covers
};
/** How the arms feel with nothing in them and the right button held (the shape of shooting.js ADS). */
export const GUARD_VIEW = { fov: 56, back: 3.1, speed: 0.6, spread: 1 };

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const yawTo = (dx, dz) => Math.atan2(-dz, dx);

/** The one a punch is meant for: the nearest, with being off to the side counted as distance. `list`: { x, z }. */
export function pick(list, x, z, look, R = FIST.see) {
  let best = null, bs = Infinity;
  for (const o of list) {
    const d = Math.hypot(o.x - x, o.z - z), a = d < 0.3 ? 0 : Math.abs(wrap(yawTo(o.x - x, o.z - z) - look));
    if (d > R || a > FIST.side) continue;
    const s = d + a * 0.7; if (s < bs) { bs = s; best = o; }
  }
  return best;
}

/** Would a fist thrown from (x, z) along `yaw`, reaching `far`, be in somebody at (tx, tz)? */
export function lands(x, z, yaw, far, tx, tz, body = FIST.body) {
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
  return d < far + body && (d < 0.35 || Math.abs(wrap(yawTo(dx, dz) - yaw)) < FIST.off);
}

export class Fists {
  constructor() { this.reset(); }
  reset() { this.swing = null; this.n = 0; this.idle = 9; this.queued = false; this.left = true; this.blocking = false; this.hot = 0; }

  /** Are the hands up: blocking, swinging, or not long after. */
  get up() { return this.blocking || !!this.swing || this.hot > 0; }

  /** One press. While a swing is out it is kept for the moment the next may start. */
  press() { this.queued = true; }

  /**
   * One frame. `me`: { x, z, yaw, look }. `block`: the guard button. `io`:
   *   people()             everybody a fist could meet: [{ x, z, who?, ref? }] (`who` is where they are from now on; `ref.down`: too late), asked for only when a swing starts
   *   play(clip, rate)     start the arm
   *   land(target, power)  it arrived: power 1, or 2 for the third in a row
   *   miss?(x, z)          it arrived where nobody is; (x, z) is the fist
   * Returns the step this frame wants: { vx, vz, yaw } while you turn to them and close in, else null.
   */
  update(dt, me, block, io) {
    this.hot = Math.max(0, this.hot - dt);
    const s = this.swing;
    if (s) {
      s.t += dt;
      if (!s.done && s.t >= s.wind) {
        s.done = true; this.hot = FIST.up; const o = s.on;
        if (o && !o.ref?.down && lands(me.x, me.z, me.yaw, s.far, (o.who ?? o).x, (o.who ?? o).z)) io.land(o, s.hard ? 2 : 1);
        else io.miss?.(me.x + Math.cos(me.yaw) * s.far, me.z - Math.sin(me.yaw) * s.far);
      }
      if (s.t >= s.wind + s.after) { this.swing = null; this.idle = 0; if (s.hard) this.n = 0; }
    } else if ((this.idle += dt) > FIST.keep) this.n = 0;

    this.blocking = !!block && !this.swing;
    if (this.queued && !this.swing) { this.queued = false; this.blocking = false; this.#start(me, io); }
    const w = this.swing; if (!w || w.done || !w.on) return null;
    /* turning to them and stepping in, until the arm is straight. They move too, so it is asked afresh */
    const { x: tx, z: tz } = w.on.who ?? w.on, dx = tx - me.x, dz = tz - me.z, d = Math.hypot(dx, dz) || 1, turn = wrap(yawTo(dx, dz) - me.yaw), left = Math.max(dt, w.wind - w.t);
    const v = d > FIST.gap && w.room > 0 ? Math.min(FIST.step, (d - FIST.gap) / left, w.room / dt) : 0; w.room -= v * dt;
    return { vx: dx / d * v, vz: dz / d * v, yaw: me.yaw + turn * Math.min(1, dt / left * 1.6) };
  }

  #start(me, io) {
    this.n++; this.left = !this.left;
    const clip = this.left ? 'punch_l' : 'punch', C = CLIPS[clip], hard = this.n >= 3, wind = hard ? FIST.windHard : FIST.wind;
    this.swing = { clip, hard, wind, far: C.far, after: hard ? FIST.chainHard : FIST.chain, t: 0, done: false, room: FIST.stepT, on: pick(io.people(), me.x, me.z, me.look) };
    this.hot = FIST.up;
    io.play(clip, C.at / wind);
  }

  /** What is left of a punch thrown at you from (x, z): all of it, or a little when your guard was up and facing it. */
  taken(share, me, x, z) {
    this.hot = FIST.up;
    const off = Math.abs(wrap(yawTo(x - me.x, z - me.z) - me.yaw));
    return this.blocking && off < FIST.front ? share * FIST.blocked : share;
  }
}
