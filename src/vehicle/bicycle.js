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
 */
export const G = 9.81, H = 1.08;                             // height of the common centre of mass
export const THROW = 4.2;                                    // m/s straight into something, and you are off
const AIR = 1.2, OMEGA = 5.4, ZETA = 0.95, AGAINST = 0.2, TIGHT = 1 / 1.75, HOP = 2.45, BRAKE = { city: 4.4, road: 6.2, trail: 6.4 };
export const SPRINT_S = 14, REST_S = 21;                     // seconds of sprint in full legs, seconds to get them back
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
    Object.assign(this, { x, y, z, yaw, v: 0, bal: 0, balRate: 0, steer: 0, ask: 0, pitch: 0, crank: Math.PI / 2, wheel: 0, legs: 1, spent: false, up: 0, foot: 1, effort: 0, power: 0, yf: y, yr: y, vf: 0, vr: 0, air: false, airT: 0, jolt: 0, t: 0, stand: 0, lamps: false, rock: 0, coasting: false, braking: 0, crashed: null, walked: 0 });
    return this;
  }
  /** What the eye sees: the balance and the rocking under a sprinter. */
  get lean() { return this.bal + this.rock; }
  get speed() { return Math.abs(this.v); }

  /**
   * input: { pedal 0..1, brake 0..1, sprint, steer -1..1, hop }
   * world: { ground(x, z, y) -> height, solve(x, z, r, y) -> [x, z] (pushed out of walls), wet 0..1, soft 0..1 }
   */
  update(dt, input, world) { const n = Math.max(1, Math.ceil(dt * 120 - 1e-6)); for (let i = 0; i < n && !this.crashed; i++) this.#step(dt / n, input, world, i === 0); return this.crashed; }

  #step(dt, I, W, first) {
    const b = this.spec, wet = W.wet || 0; this.t += dt;
    /* ---- legs ---- */
    const pedal = this.air ? 0 : I.pedal || 0; if (this.spent && this.legs > 0.25) this.spent = false;
    const sprint = !!I.sprint && pedal > 0.1 && !this.spent;
    this.legs = clamp(this.legs + (sprint ? -dt / SPRINT_S : dt / (pedal > 0.1 ? REST_S * 1.5 : REST_S)), 0, 1); if (this.legs <= 0) this.spent = true;
    this.effort += ((sprint ? 1 : 0) - this.effort) * Math.min(1, dt * 2.5);
    this.up += clamp((sprint && this.v > 2 ? 1 : 0) - this.up, -dt * 1.9, dt * 1.7);
    const start = 1.5 * Math.max(0, 1 - Math.max(0, this.v) / (this.easy ??= cruiseOf(b, b.cruise)));                  // anybody pushes harder until the bike rolls
    const watts = pedal * (b.cruise * (1 + start) + (b.sprint - b.cruise) * this.effort), most = pedal * (b.force[0] + (b.force[1] - b.force[0]) * this.effort);
    /* ---- along ---- */
    const v = this.v, a = Math.abs(v), brake = (I.brake || 0) > 0 && v > 0.05 ? I.brake : 0; this.braking = brake;
    let f = 0;
    if (pedal > 0 && v > -0.2) f += Math.min(watts / Math.max(a, 0.6), most) * (brake ? 0 : 1);
    this.power = f * v;
    f -= Math.sign(v) * (0.5 * AIR * b.cda * v * v + b.crr * (1 + 5 * (W.soft || 0)) * b.mass * G * Math.min(1, a * 4)); f -= b.mass * G * Math.sin(this.pitch) * (this.foot > 0.5 && a < 0.4 && !pedal ? 0 : 1);
    let acc = f / b.mass; if (this.air) acc = 0;
    if (brake && !this.air) acc -= BRAKE[b.id] * brake * (1 - 0.35 * wet);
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
      this.balRate += (g + (free - g) * s) * dt; this.bal = clamp(this.bal + this.balRate * dt, -1.2, 1.2); this.yaw += nv * kk * dt;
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
    if (first && I.hop && !this.air && nv > 1) { this.vf = HOP; this.vr = HOP * 0.86; this.air = true; this.airT = 0; }
    const gf = W.ground ? W.ground(x1 + c * b.front[0], z1 - z * b.front[0], this.yf) : 0, gr = W.ground ? W.ground(x1 + c * b.rear[0], z1 - z * b.rear[0], this.yr) : 0, was = this.air; this.airT += dt;
    this.on = 0; const slow = this.#end('yf', 'vf', gf, dt, a), slow2 = this.#end('yr', 'vr', gr, dt, a); this.air = this.on === 0;
    if (slow + slow2 > 0) this.v *= 1 - slow - slow2;
    if (was && !this.air && this.airT > 0.12) { this.landed = Math.max(this.landed || 0, this.hit || 0); if (this.hit > 9) this.crashed = { speed: this.hit * 0.8, nx: -c, nz: z, why: 'fall' }; } this.hit = 0;
    const span = b.base; this.y = this.yr + (this.yf - this.yr) * (-b.rear[0] / span); this.pitch += (Math.atan2(this.yf - this.yr, span) - this.pitch) * Math.min(1, dt * 30);
    this.jolt = Math.max(0, this.jolt - dt * 3);
  }
  /** One wheel over the ground: it rolls up a step no faster than its radius lets it, and falls by itself. Returns the speed a kerb takes. */
  #end(y, vy, g, dt, v) {
    const over = this[y] - g; let lost = 0;
    if (over > 0.004 || this[vy] > 0) { this[vy] -= G * dt; this[y] += this[vy] * dt; if (this[y] <= g && this[vy] <= 0) { this.hit = Math.max(this.hit || 0, -this[vy]); this.jolt = Math.max(this.jolt, -this[vy] / 7); this[y] = Math.max(g - 0.1, this[y]); this[vy] = 0; this.on++; } else if (over < 0.03 && this[vy] <= 0) this.on++; }
    else { this[vy] = 0; this.on++; if (over < -0.03) { if (over < -0.09 && !this['c' + y]) { lost = (1 - this.spec.kerb) * Math.min(1, v / 3) * 0.6; this.jolt = Math.max(this.jolt, Math.min(1, v / 9)); this['c' + y] = true; } this[y] = Math.min(g, this[y] + (0.35 + 0.62 * v) * dt); } else { this['c' + y] = false; this[y] = g; } }
    return lost;
  }
}
