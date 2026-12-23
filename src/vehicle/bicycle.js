import { BIKES, SADDLE0 } from './bikeSpecs.js';

/**
 * How a bicycle moves (2026-12-22). Pure: no three, no world, node tests run it.
 *
 * It is an inverted pendulum that is steered to stay under itself:
 *     lean'' = (g / h) sin(lean) - (v^2 k / h) cos(lean)        k: how tightly it turns
 * and the rider only holds the bars. You ask for a turn (A / D); that is a lean
 * (atan(v^2 k / g)); the hands then turn the bars so the bike goes to that lean,
 * which from upright means turning them the WRONG way first. That much of the
 * counter-steer is kept as looks right and still goes where you point it (AGAINST);
 * the rest of the lean is the rider's weight.
 * Under walking pace nothing balances: the bars steer directly, a foot goes down.
 *
 * Forward: watts (never more than the legs' force), rolling drag, air drag, the
 * slope, brakes. Both wheels stand on the ground under them by themselves, so a
 * kerb lifts the front first and costs speed; Space hops it for nothing.
 *
 * Signs: lean, steer and yaw are positive to the left; +X ahead at yaw 0.
 *
 * Stunts (2026-12-23). `yaw` stays the way you TRAVEL; what the bike does on top of it is
 *     tilt   on one wheel: up about the back hub (+, wheelie, manual) or the front one (-, stoppie)
 *     flip   head over heels, twist  round like a top (a spin in the air, the tail in a skid), whip  laid flat
 * and `stance(b)` turns them into where it is drawn. One wheel is a pendulum the wrong way up: past
 * the balance point it goes over by itself, and W and S are all that holds it. In the air a key turns
 * you, letting go levels you out if you are near enough; what is left over when the wheels touch
 * decides between a push and a fall. What came off is in `did`, for game/stunts.js to count.
 */
export const G = 9.81, H = 1.08;                             // height of the common centre of mass
export const THROW = 4.2;                                    // m/s straight into something, and you are off
const AIR = 1.2, OMEGA = 5.4, ZETA = 0.95, AGAINST = 0.2, TIGHT = 1 / 1.75, HOP = 2.45, BRAKE = { city: 4.4, road: 6.2, trail: 6.4 };
export const SPRINT_S = 14, REST_S = 21;                     // seconds of sprint in full legs, seconds to get them back
export const HOP_MOST = 4.6;                                 // m/s up from a hop held to the full: 1.08 m, 0.94 s
const FAST = 15, TURN = 8.6, SPIN = 8.2, BALANCE = 0.62, NOSE = 0.85, OVER = 1.22, CROOKED = 0.65, CLEAN = 0.24, HOLD = { nohander: 1, superman: 1 };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), s01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

/** The turn a bike may make at this speed, 1/m. */
export const tightest = (b, v, wet = 0) => Math.min(TIGHT, (G * Math.tan(b.maxLean * (1 - 0.3 * wet))) / Math.max(0.01, v * v));
/** The lean that balances a turn: tan(lean) = v^2 k / g. */
export const leanFor = (v, k) => Math.atan((v * v * k) / G);
/** Steady speed on the flat for this many watts. */
export function cruiseOf(b, watts) { let lo = 0, hi = 30; for (let i = 0; i < 40; i++) { const v = (lo + hi) / 2; if ((0.5 * AIR * b.cda * v * v + b.crr * b.mass * G) * v < watts) lo = v; else hi = v; } return lo; }

export class Bicycle {
  constructor(kind = 'city', seat = SADDLE0) { this.kind = kind; this.spec = BIKES[kind]; this.seat = seat; this.color = null; this.reset(0, 0, 0, 0); }
  reset(x, z, yaw, y = 0) {
    Object.assign(this, { x, y, z, yaw, v: 0, bal: 0, balRate: 0, steer: 0, ask: 0, pitch: 0, crank: Math.PI / 2, wheel: 0, legs: 1, spent: false, up: 0, foot: 1, effort: 0, power: 0, yf: y, yr: y, vf: 0, vr: 0, air: false, airT: 0, jolt: 0, t: 0, stand: 0, lamps: false, rock: 0, coasting: false, braking: 0, crashed: null, walked: 0,
      tilt: 0, tiltV: 0, wheel1: null, wheelT: 0, wheelD: 0, flip: 0, flipV: 0, twist: 0, twistV: 0, whip: 0, pose: null, poseK: 0, jump: null, sliding: 0, slidT: 0, slid: 0, trickHeld: false, lip: null, rf: 0, rr: 0, rise: 0, riseR: 0, gf: y, gr: y, did: [] });
    return this;
  }
  /** What the eye sees: the balance and the rocking under a sprinter. */
  get lean() { return this.bal + this.rock; }
  get speed() { return Math.abs(this.v); }

  /**
   * input: { pedal 0..1, brake 0..1, sprint, steer -1..1, hop (true: a tap; 0..1: how long it was held), trick }
   * world: { ground(x, z, y) -> height, solve(x, z, r, y) -> [x, z] (pushed out of walls), wet 0..1, soft 0..1, ramp(x, z) -> a kicker's height there, or 0 }
   */
  update(dt, input, world) { const n = Math.max(1, Math.ceil(dt * 120 - 1e-6)); for (let i = 0; i < n && !this.crashed; i++) this.#step(dt / n, input, world, i === 0); return this.crashed; }

  #step(dt, I, W, first) {
    const b = this.spec, wet = W.wet || 0; this.t += dt; this.#stunts(dt, I); if (this.crashed) return;
    /* ---- legs ---- */
    const pedal = this.air ? 0 : I.pedal || 0; if (this.spent && this.legs > 0.25) this.spent = false;
    const sprint = !!I.sprint && pedal > 0.1 && !this.spent;
    this.legs = clamp(this.legs + (sprint ? -dt / SPRINT_S : dt / (pedal > 0.1 ? REST_S * 1.5 : REST_S)), 0, 1); if (this.legs <= 0) this.spent = true;
    this.effort += ((sprint ? 1 : 0) - this.effort) * Math.min(1, dt * 2.5);
    this.up += clamp((sprint && this.v > 2 ? 1 : 0) - this.up, -dt * 1.9, dt * 1.7);
    const start = 1.5 * Math.max(0, 1 - Math.max(0, this.v) / (this.easy ??= cruiseOf(b, b.cruise)));                  // anybody pushes harder until the bike rolls
    const watts = pedal * (b.cruise * (1 + start) + (b.sprint - b.cruise) * this.effort), most = pedal * (b.force[0] + (b.force[1] - b.force[0]) * this.effort);
    /* ---- along ---- */
    const v = this.v, a = Math.abs(v), brake = (I.brake || 0) > 0 && v > 0.05 && !((this.rf > 0.02 || this.rr > 0.02) && Math.max(this.rise, this.riseR) > 0.3 && v > 3.5) && !this.air ? I.brake : 0;       // S going up a kicker is the flip to come, not the brake
    this.braking = brake;
    let f = 0;
    if (pedal > 0 && v > -0.2) f += Math.min(watts / Math.max(a, 0.6), most) * (brake ? 0 : 1);
    this.power = f * v;
    f -= Math.sign(v) * (0.5 * AIR * b.cda * v * v + b.crr * (1 + 5 * (W.soft || 0)) * b.mass * G * Math.min(1, a * 4)); f -= b.mass * G * Math.sin(this.pitch) * (this.foot > 0.5 && a < 0.4 && !pedal ? 0 : 1);
    let acc = f / b.mass; if (this.air) acc = 0;
    if (brake && !this.air) acc -= BRAKE[b.id] * brake * (1 - 0.35 * wet) * (this.wheel1 === 'back' ? 0.3 : this.sliding ? 0.6 : 1);
    let nv = v + acc * dt; if (brake && nv < 0) nv = 0;
    if (!pedal && !brake && (I.brake || 0) > 0 && v <= 0.05) nv = Math.max(-0.9, v - 1.8 * dt);        // walked back, feet on the ground
    else if (v < 0 && !(I.brake > 0)) nv = Math.min(0, v + 3 * dt) + (pedal ? 0.02 : 0);
    if (!pedal && a < 0.35 && !(I.brake > 0)) nv *= Math.max(0, 1 - 4 * dt);
    this.v = nv;
    /* ---- balance ---- */
    const s = this.air ? 0 : s01((nv - 1.1) / 1.7), max = tightest(b, Math.max(nv, 1.2), wet);
    this.ask += clamp((I.steer || 0) - this.ask, -dt * 4.5, dt * 4.5);
    const sway = (1 - s01((nv - 1) / 3.2)) * (nv > 0.4 ? 1 : 0) * 0.028 * (Math.sin(this.t * 5.1) + 0.6 * Math.sin(this.t * 8.3 + 1));      // slow is hard
    const want = this.ask * max, lean = leanFor(nv, want) + sway;
    let k = want + sway * 1.2;
    if (s > 0) { const go = clamp(OMEGA * OMEGA * (lean - this.bal) - 2 * ZETA * OMEGA * this.balRate, -5, 5), kb = (G * Math.sin(this.bal) - H * go) / (Math.max(nv * nv, 1.6) * Math.cos(this.bal)); const o = AGAINST * max; k += (clamp(kb, want > 0 ? -o : -max * 1.1, want < 0 ? o : max * 1.1) - k) * s; this.go = go; }
    const bars = Math.atan(k * b.base) / Math.sin(b.head); this.steer += clamp(clamp(bars, -0.95, 0.95) - this.steer, -dt * 3.4, dt * 3.4);
    const kk = Math.tan(this.steer * Math.sin(b.head)) / b.base; this.turn = kk;
    if (!this.air) {
      const held = this.foot > 0.3 ? 0.1 * this.foot : 0, g = OMEGA * OMEGA * (held + lean * (1 - s) - this.bal) - 2 * OMEGA * this.balRate, free = s > 0 ? this.go : 0;
      this.balRate += (g + (free - g) * s) * dt; this.bal = clamp(this.bal + this.balRate * dt, -1.2, 1.2); this.yaw += nv * kk * dt * (this.sliding ? 0.35 : this.tilt > 0.1 ? 0.6 : 1);
    } else this.bal += this.balRate * 0.3 * dt;
    /* ---- feet and cranks ---- */
    const down = !this.air && nv < 0.9 && !(pedal > 0.05); this.foot += clamp((down ? 1 : 0) - this.foot, -dt * 3.2, dt * 3.4);
    const top = 1.32 + 0.55 * this.effort, turns = pedal > 0.05 && nv > -0.1 ? top * (1 - Math.exp(-Math.max(nv, 0.25) / (b.id === 'city' ? 5.0 : 4.6) / top)) * (0.55 + 0.45 * pedal) : 0;      // a second, through the gears
    this.coasting = turns === 0 && nv > 0.6; this.cadence = turns;
    if (turns) this.crank += turns * Math.PI * 2 * dt;
    else { const T = Math.PI * (nv > 2.2 ? 1 : 2), goal = Math.round((this.crank - Math.PI / 2) / T) * T + Math.PI / 2; this.crank += clamp(goal - this.crank, -dt * 3.5, dt * 3.5); }        // level pedals; the right one ahead for stopping
    this.rock = this.up * 0.065 * Math.sin(this.crank); this.wheel += (nv * dt) / b.R;
    /* ---- move ---- */
    const c = Math.cos(this.yaw), z = Math.sin(this.yaw); let x1 = this.x + c * nv * dt, z1 = this.z - z * nv * dt;
    if (W.solve) {
      let bx = 0, bz = 0; for (const [o, r] of [[b.front[0], 0.24], [-0.12, 0.32]]) { const px = x1 + c * o, pz = z1 - z * o, q = W.solve(px, pz, r, this.y); let dx = q[0] - px, dz = q[1] - pz; const d = Math.hypot(dx, dz); if (d < 1e-5) continue;
        const nx = dx / d, nz = dz / d, into = -(c * nx - z * nz) * nv; if (into > THROW) { this.crashed = { speed: into, nx, nz, why: 'wall' }; return; }
        if (into > 0) { this.v *= Math.max(0, 1 - dt * 14 * (into / Math.max(0.1, nv)) ** 2); if (into > 0.8) this.jolt = Math.max(this.jolt, into / 5); if (o > 0) this.yaw += clamp((-z * dx - c * dz) / b.base, -2.5 * dt, 2.5 * dt); }      // turned along the wall
        if (Math.hypot(dx, dz) > Math.hypot(bx, bz)) { bx = dx; bz = dz; } }
      x1 += bx; z1 += bz;
    }
    this.walked = Math.hypot(x1 - this.x, z1 - this.z); this.x = x1; this.z = z1;
    /* ---- up and down: each wheel on its own ---- */
    const xf = x1 + c * b.front[0], zf = z1 - z * b.front[0], xr = x1 + c * b.rear[0], zr = z1 - z * b.rear[0], hf = W.ramp ? W.ramp(xf, zf) : 0, hr = W.ramp ? W.ramp(xr, zr) : 0;
    if (first && I.hop && !this.air && nv > 1) { const p = I.hop === true ? 0 : clamp(I.hop, 0, 1), up = hr > 0.05 ? Math.max(0, this.riseR) : 0, v0 = Math.min(6.2, HOP + (HOP_MOST - HOP) * p + up * 0.9); this.vf = v0; this.vr = v0 * (p > 0 || up ? 0.96 : 0.86); this.lip = null; this.#leave(I, p > 0.15 || up > 1); }
    const gf = (W.ground ? W.ground(xf, zf, this.yf) : 0) + hf, gr = (W.ground ? W.ground(xr, zr, this.yr) : 0) + hr, was = this.air; this.airT += dt; this.gf = gf; this.gr = gr;
    this.#kicker(I, hf, hr, dt, nv);
    this.on = 0; let slow = 0; if (this.lip !== null) { this.vf = this.lip; this.yf = Math.max(gf, this.yf + this.lip * dt); } else slow = this.#end('yf', 'vf', gf, dt, a); const slow2 = this.#end('yr', 'vr', gr, dt, a); this.air = this.on === 0;
    if (this.tilt > 0.12) slow = 0;                                                          // that wheel is over it
    if (slow + slow2 > 0) this.v *= 1 - slow - slow2;
    if (this.air && !was && !this.jump) this.#leave(I, false);
    if (was && !this.air && this.airT > 0.12) { this.landed = Math.max(this.landed || 0, this.hit || 0); if (this.hit > 9) this.crashed = { speed: this.hit * 0.8, nx: -c, nz: z, why: 'fall' }; } if (was && !this.air) this.#land(c, z); this.hit = 0;
    const span = b.base; this.y = this.yr + (this.yf - this.yr) * (-b.rear[0] / span); this.pitch += (Math.atan2(this.yf - this.yr, span) - this.pitch) * Math.min(1, dt * 30);
    this.jolt = Math.max(0, this.jolt - dt * 3);
  }
  /** Up a kicker and off its lip: the front wheel flies on along the ramp until the back one has left it too. */
  #kicker(I, hf, hr, dt, v) {
    const up = (h, was) => (h > 0.02 && was > 0.02 ? Math.max(0, (h - was) / dt) : 0);
    if (hf > 0.02) this.rise = up(hf, this.rf); if (hr > 0.02) this.riseR = up(hr, this.rr);
    if (!this.air && this.lip === null && hf === 0 && this.rf > 0.25 && this.rise > 0.8 && v > 2.4) this.lip = Math.min(5.4, this.rise);
    if (this.lip !== null && hr === 0) { if (this.rr > 0.25 && !this.air) { const u = Math.min(5.4, Math.max(this.riseR, this.lip * 0.8)); this.vf = u - 0.35; this.vr = u; this.yr = Math.max(this.yr, this.gr + this.rr); this.#leave(I, true); } this.lip = null; }
    this.rf = hf; this.rr = hr;
  }
  /** Both wheels are off. What you were holding for the road does not turn you: only a key pressed since, or held through a long hop. */
  #leave(I, big) {
    this.air = true; this.airT = 0; this.wheel1 = null; this.sliding = 0;
    this.posing = false; this.jump = { big, w: (I.pedal || 0) > 0.35, s: !big && (I.brake || 0) > 0.35, a: !big && Math.abs(I.steer || 0) > 0.35, poses: {}, top: 0 }; this.flipV = this.twistV = 0;
  }
  #land(c, z) {
    const j = this.jump, P = Math.PI; this.jump = null; if (!j) return;
    const nf = Math.round(this.flip / (2 * P)), ns = Math.round(this.twist / P), ef = this.flip - nf * 2 * P, es = this.twist - ns * P, off = Math.max(Math.abs(ef), Math.abs(es)), late = HOLD[this.pose] && this.poseK > 0.6;
    if (this.crashed) return; if (late || off > CROOKED) { this.crashed = { speed: Math.max(4.5, this.v * 0.75), nx: -c, nz: z, why: late ? 'late' : Math.abs(ef) > CROOKED ? 'flip' : 'crooked' }; return; }
    const did = { kind: 'land', flips: nf, halves: ns, poses: Object.keys(j.poses).filter((k) => j.poses[k] > 0.22), air: this.airT, big: j.big, clean: off < CLEAN };
    this.flip = ef; this.twist = ns % 2 ? es - Math.sign(ns) * P : es; if (ns % 2) this.v *= 0.94;      // backwards: the bike swings on round under you
    if (nf || ns || did.poses.length) { if (did.clean) this.v += Math.max(0, Math.min(1.3, 13 - this.v)); this.did.push(did); } else if (j.big && this.airT > 0.75) this.did.push(did);
  }
  /** What W, S, A, D and the trick key do to the bike apart from riding it. */
  #stunts(dt, I) {
    const w = I.pedal || 0, s = I.brake || 0, a = Math.abs(I.steer || 0) > 0.35 ? I.steer : 0, trick = !!I.trick, fresh = trick && !this.trickHeld, near = (k, to, r) => { this[k] += clamp(to - this[k], -r * dt, r * dt); }; this.trickHeld = trick;
    let pose = null;
    if (this.air && this.jump) {
      const j = this.jump; if (!trick && this.posing) { j.w = w > 0.2; j.s = s > 0.2; j.a = !!a; } this.posing = trick; if (w < 0.2) j.w = false; if (s < 0.2) j.s = false; if (!a) j.a = false; const W = w > 0.35 && !j.w, S = s > 0.35 && !j.s, A = j.a ? 0 : a;
      if (Math.min(this.yf - this.gf, this.yr - this.gr) > 0.7) j.big = true;
      if (trick) { pose = A ? 'tabletop' : W ? 'superman' : 'nohander'; if (this.poseK > 0.55 && this.pose === pose) j.poses[pose] = (j.poses[pose] || 0) + dt; if (A) j.side = Math.sign(A); }
      const turn = (k, v, dir, rate, step) => { if (dir && j.big) this[v] += clamp(dir * rate - this[v], -46 * dt, 46 * dt); else { const to = Math.round((this[k] + this[v] * 0.12) / step) * step; this[v] += clamp(90 * (to - this[k]) - 19 * this[v], -130, 130) * dt; } this[k] += this[v] * dt; };
      /* A flip is as quick as this jump needs, and only begun if there is time to finish it: hold the key and it comes round
         and levels out. */
      const d = trick ? 0 : S ? 1 : W ? -1 : 0, all = 2 * Math.PI, p = d * this.flip; let rate = 0; if (d !== j.dir) { j.dir = d; j.goal = 0; }
      if (d) {
        const h = Math.max(0, Math.min(this.yf - this.gf, this.yr - this.gr)), v = (this.vf + this.vr) / 2, T = (v + Math.sqrt(Math.max(0, v * v + 2 * G * h))) / G, next = (Math.floor((p + 0.35) / all) + 1) * all;
        const need = (next - p) / Math.max(0.01, T - 0.06 - (FAST - Math.min(FAST, Math.abs(this.flipV))) / 92); if (need <= FAST) j.goal = next; if (p < (j.goal || 0) - 0.35) rate = clamp(need, TURN, FAST);
      }
      turn('flip', 'flipV', rate ? d : 0, rate, all); turn('twist', 'twistV', trick ? 0 : A, SPIN, Math.PI);
      near('tilt', 0, 3);
    } else {
      near('flip', 0, 5);
      /* ---- one wheel ---- */
      if (!this.wheel1 && trick && this.foot < 0.4 && !this.sliding && Math.abs(this.tilt) < 0.1) {
        if (s > 0.35 && !a && this.v > 2.5) { this.wheel1 = 'front'; this.tiltV = -1.45; } else if (fresh && s < 0.35 && this.v > 1.8) { this.wheel1 = 'back'; this.tiltV = 1.55; this.drove = false; }
        if (this.wheel1) this.wheelT = this.wheelD = 0;
      }
      if (this.wheel1) {
        const back = this.wheel1 === 'back', d = back ? 1 : -1, th = this.tilt * d, slow = this.v < (back ? 1 : 0.5); if (back && w > 0.35) this.drove = true; this.wheelT += dt; this.wheelD += this.v * dt;
        const lift = back ? 2.6 * w - 4.2 * s : 3.3 * s - 4 * w; let q = 4.2 * Math.sin(th - (back ? BALANCE : NOSE)) + lift - 1.4 * this.tiltV * d + 0.25 * Math.sin(this.t * 3.1); 
        /* You keep the balance yourself for a while: W held the whole time is a long wheelie, not a fall in a second. Past that you tire, and it goes over unless you ease off. */
        const own = (back ? w > 0.35 && s < 0.1 : s > 0.35 && w < 0.1) ? clamp((back ? 4.2 : 0.9) - this.wheelT, 0, 0.8) / 0.8 : 0; if (own) q += (26 * ((back ? BALANCE : NOSE - 0.12) + 0.05 * Math.sin(this.t * 2.3) - th) - 8 * this.tiltV * d - q) * own;
        if (!trick || slow) q = Math.min(q, -9);
        this.tiltV += q * d * dt; this.tilt += this.tiltV * dt;
        if (this.tilt * d > OVER) { this.crashed = { speed: back ? 4.5 : Math.max(5.8, this.v), nx: back ? Math.cos(this.yaw) : 0, nz: back ? -Math.sin(this.yaw) : 0, why: back ? 'loop' : 'over' }; return; }
        if (this.tilt * d <= 0) { this.jolt = Math.max(this.jolt, Math.min(0.6, Math.abs(this.tiltV) / 6)); this.tilt = this.tiltV = 0; if (this.wheelT > 0.6) this.did.push({ kind: back ? (this.drove ? 'wheelie' : 'manual') : 'stoppie', t: this.wheelT, far: this.wheelD }); this.wheel1 = null; }
      } else near('tilt', 0, 5);
      /* ---- the tail, on the back brake ---- */
      if (trick && s > 0.35 && a && this.v > (this.sliding ? 1.2 : 3.2) && !this.wheel1) { const d = Math.sign(a); if (this.sliding !== d) { this.sliding = d; this.slidT = this.slid = 0; } this.slidT += dt; near('twist', d * 0.95, 4.2); const g = d * 2.1 * dt * Math.min(1, Math.abs(this.twist) / 0.5); this.yaw += g; this.slid += Math.abs(g); }
      else if (this.sliding) { const t = clamp(-this.twist, -6 * dt, 6 * dt); this.twist += t; this.yaw -= t; this.slid += Math.abs(t); if (Math.abs(this.twist) < 0.01) { if (this.slidT > 0.35) this.did.push({ kind: 'skid', t: this.slidT, deg: (this.slid * 180) / Math.PI }); this.sliding = 0; this.twist = 0; } }      // it grips the way it points
      else near('twist', 0, 7.5);
    }
    if (pose && this.pose !== pose && this.poseK > 0.05) near('poseK', 0, 7); else { if (pose) this.pose = pose; near('poseK', pose ? 1 : 0, pose ? 5.5 : 7); if (!pose && this.poseK === 0) this.pose = null; }
    const flat = this.pose === 'tabletop' ? this.poseK * 1.15 * (this.jump?.side ?? Math.sign(this.whip)) : 0; near('whip', flat, 9);
  }
  /** One wheel over the ground: it rolls up a step no faster than its radius lets it, and falls by itself. Returns the speed a kerb takes. */
  #end(y, vy, g, dt, v) {
    const over = this[y] - g; let lost = 0;
    if (over > 0.004 || this[vy] > 0) { this[vy] -= G * dt; this[y] += this[vy] * dt; if (this[y] <= g && this[vy] <= 0) { this.hit = Math.max(this.hit || 0, -this[vy]); this.jolt = Math.max(this.jolt, -this[vy] / 7); this[y] = Math.max(g - 0.1, this[y]); this[vy] = 0; this.on++; } else if (over < 0.03 && this[vy] <= 0) this.on++; }
    else { this[vy] = 0; this.on++; if (over < -0.03) { if (over < -0.09 && !this['c' + y]) { lost = (1 - this.spec.kerb) * Math.min(1, v / 3) * 0.6; this.jolt = Math.max(this.jolt, Math.min(1, v / 9)); this['c' + y] = true; } this[y] = Math.min(g, this[y] + (0.35 + 0.62 * v) * dt); } else { this['c' + y] = false; this[y] = g; } }
    return lost;
  }
}

const CORE = 0.72;                                           // it turns in the air about this height
/**
 * Where to draw it: { x, y, z, yaw, pitch, lean } of its origin, everything above taken in, the
 * lowest wheel never under the ground. Without a stunt on, the bicycle's own numbers.
 */
export function stance(B, out = {}) {
  out.x = B.x; out.y = B.y; out.z = B.z; out.yaw = B.yaw; out.pitch = B.pitch; out.lean = B.lean;
  if (!B.tilt && !B.flip && !B.twist && !B.whip) return out;
  const b = B.spec, p0 = B.pitch, p1 = p0 + B.tilt, p2 = p1 + B.flip, l0 = B.lean, l1 = l0 + B.whip, h = B.tilt > 0 ? b.rear : b.front, rx = (a, x, y) => x * Math.cos(a) - y * Math.sin(a), ry = (a, x, y) => x * Math.sin(a) + y * Math.cos(a);
  let ox = rx(p0, h[0], h[1]) - rx(p1, h[0], h[1]), oy = ry(p0, h[0], h[1]) - ry(p1, h[0], h[1]);
  /* the middle of it, then the rest of the turns about that */
  const cy = CORE * Math.cos(l0), cz = CORE * -Math.sin(l0), mx = ox + rx(p1, 0, cy), my = oy + ry(p1, 0, cy), ey = CORE * Math.cos(l1), ez = CORE * -Math.sin(l1); ox = mx - rx(p2, 0, ey); oy = my - ry(p2, 0, ey); let oz = cz - ez;
  const c = Math.cos(B.twist), s = Math.sin(B.twist), dx = ox - mx, dz = oz - cz; ox = mx + dx * c + dz * s; oz = cz - dx * s + dz * c;
  let low = 0; for (const [q, g] of [[b.front, B.gf], [b.rear, B.gr]]) low = Math.max(low, Math.min(g, B.y + 0.4) - (B.y + oy + ry(p2, q[0], q[1] * Math.cos(l1)) - b.R * Math.cos(l1)));
  if (B.wheel1 && !B.flip) low = 0;                          // it stands on that wheel: a pivot, not a fall
  const C = Math.cos(B.yaw), S = Math.sin(B.yaw); out.x += C * ox + S * oz; out.z += -S * ox + C * oz; out.y += oy + Math.min(0.7, low); out.yaw += B.twist; out.pitch = p2; out.lean = l1;
  return out;
}
