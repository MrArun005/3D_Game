import { mulberry32 } from '../core/rng.js';
import { BIKES, legOf, saddleFor } from '../vehicle/bikeSpecs.js';
import { G } from '../vehicle/bicycle.js';
import { signalState } from '../world/signals.js';
import { someBike } from '../world/bikePark.js';
import { RideBody } from './rideBody.js';

/**
 * People of the street on bicycles (2026-12-22). Each borrows one of the crowd's idle bodies
 * (`crowd.stepOut`, `p.scene`), so a round, a fist or a bumper finds them and nobody is added.
 *
 * They ride the outer pavement as in Tokyo, on the right of the way they go, 1.75 m off the kerb:
 * a line `half + o` from the centreline, `o` changing to go round what stands there. At a junction
 * they wait for their light, then cross. The bike is steered at a point ahead on that line, with a
 * wobble that grows as they slow, and leans as the turn wants. They ring at whoever is in the way
 * and stop behind them. Knocked down, they are an ordinary pedestrian who has fallen; the bike lies there.
 */
const NEAR = 42, FAR = 105, LANES = [1.75, 1.1, 2.5, 3.1, 0.5], LOOK = 8, R = 0.42;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** One stretch of the way: along edge `e` from its node `from`, on the right. */
export function leg(e, from) {
  const pts = e.a === from ? e.points : [...e.points].reverse(), at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { e, from, to: e.a === from ? e.b : e.a, pts, at, L: at.at(-1), half: e.width / 2 };
}
/** The point `s` metres along a leg and `o` outside its kerb, and the way it runs there. */
export function onLeg(g, s, o, out = {}) {
  let i = 1; while (i < g.pts.length - 1 && g.at[i] < s) i++; const [ax, az] = g.pts[i - 1], [bx, bz] = g.pts[i], l = g.at[i] - g.at[i - 1] || 1, ux = (bx - ax) / l, uz = (bz - az) / l, t = s - g.at[i - 1], w = g.half + o;
  out.x = ax + ux * t - uz * w; out.z = az + uz * t + ux * w; out.ux = ux; out.uz = uz; return out;
}

export class Cyclists {
  /** crowd, park (BikePark: the bike that falls), solids(x, z) -> [{x, z, radius}], cars(x, z) likewise, ring(x, z), ground(x, z), most */
  constructor(d) {
    Object.assign(this, { most: 5, seed: 71 }, d); this.on = []; this.rand = mulberry32(this.seed); this.t = 2; this.time = 0; const C = this.crowd; this.out = new Map();
    for (const e of C.edges) for (const n of [e.a, e.b]) (this.out.get(n) ?? this.out.set(n, []).get(n)).push(e);
    this.nodes = new Map(C.district.graph.nodes.map((n) => [n.id, n]));
  }
  #margin(g, node) { let w = 0; for (const e of this.out.get(node) ?? []) if (e !== g.e) w = Math.max(w, e.width / 2); return Math.min(w + 1.6, g.L * 0.45); }
  /** Where to from here: straight on by preference, never back unless there is no other way. */
  #next(g) {
    const n = g.pts.length, hx = g.pts[n - 1][0] - g.pts[n - 2][0], hz = g.pts[n - 1][1] - g.pts[n - 2][1], a = Math.atan2(-hz, hx); let best = null, top = -9;
    for (const e of this.out.get(g.to) ?? []) { if (e === g.e || e.width > 26) continue; const q = leg(e, g.to), t = Math.abs(wrap(Math.atan2(-(q.pts[1][1] - q.pts[0][1]), q.pts[1][0] - q.pts[0][0]) - a)), v = -t + this.rand() * 1.2; if (t < 2.4 && v > top) { top = v; best = q; } }
    return best;
  }
  #free(x, z, me) {
    const D = this.crowd.district; if (D.roadDepth(x, z) < 0.25) return false;
    if ((this.walls?.(x, z) ?? []).some((b) => { const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c + dz * s) < b.hw + R && Math.abs(dz * c - dx * s) < b.hd + R; })) return false;
    for (const b of this.solids(x, z)) { const c = Math.cos(b.yaw || 0), s = Math.sin(b.yaw || 0); for (const o of b.offsets ?? [0]) if (Math.hypot(b.x + c * o - x, b.z - s * o - z) < (b.radius ?? 0.3) + R) return false; }
    for (const o of this.on) if (o !== me && Math.hypot(o.bike.x - x, o.bike.z - z) < 1) return false;
    return true;
  }
  #spawn(you) {
    const C = this.crowd, B = C.bodies, r = this.rand, E = C.edges.filter((e) => e.width <= 26 && you.x > e._bb[0] - 80 && you.x < e._bb[2] + 80 && you.z > e._bb[1] - 80 && you.z < e._bb[3] + 80); if (!E.length) return;
    for (let k = 0; k < 14; k++) {
      const e = E[Math.floor(r() * E.length)], g = leg(e, r() < 0.5 ? e.a : e.b), a = this.#margin(g, g.from), z = g.L - this.#margin(g, g.to), s = a + r() * (z - a); if (z - a < 12) continue; const p = onLeg(g, s, LANES[0]), d = Math.hypot(p.x - you.x, p.z - you.z);
      if (d < NEAR || d > FAR - 15 || (C.tokyo && C.district.districtAt(p.x, p.z) !== 'LITTLE TOKYO' && r() < 0.7) || !this.#free(p.x, p.z)) continue;
      const yaw = Math.atan2(-p.uz, p.ux), body = C.stepOut(p.x, p.z, yaw, you); if (!body) return; const i = C.people.indexOf(body), id = B.ids[i], F = B.fleet, who = F.variants[F.variant[id]], size = F.sizeOf(id) || 1, m = someBike(r), spec = BIKES[m.kind];
      const bike = { kind: m.kind, x: p.x, y: this.ground(p.x, p.z), z: p.z, yaw, lean: 0, pitch: 0, steer: 0, wheel: 0, crank: r() * 6, seat: saddleFor(spec, legOf(who), size), stand: 0, lamps: true, color: this.tint(m.paint) }, rider = new RideBody(who, size, m.kind); rider.bike = bike; rider.foot = 0;
      const S = { kind: 'ride', body: rider, bike, spec, p: body, i, g, s, o: LANES[0], v: 2, pace: (m.kind === 'city' ? 3.6 : 4.9) + r() * 0.9, t: r() * 9, look: 0, wait: 0, ring: 0, flee: 0, under: (car) => Math.hypot(car.x - body.x, car.z - body.z) < 1.8, leave: () => this.#off(S, true) };
      Object.assign(body, { scene: S, want: 0, dir: 0, posture: 'normal', lift: 0, up: 0, lean: 0, headYaw: 0, headNod: 0, pin: true, panic: 0, watch: 0 }); this.on.push(S); return;
    }
  }
  /** `ran`: they are on foot now, and the bike lies here; else both are gone. */
  #off(S, ran) {
    this.on = this.on.filter((o) => o !== S); const { p, i, bike } = S; if (p.scene === S) { p.scene = null; p.posture = null; p.pin = false; p.lift = 0; this.crowd.bodies?.unstage(i); if (!ran) { p.live = false; this.crowd.gone(i); } else p.speed = 1.2; }
    if (ran) { p.hx = p.x; p.hz = p.z; const v = S.v * 0.7, vx = Math.cos(bike.yaw) * v + (p.vx || 0) * 0.5, vz = -Math.sin(bike.yaw) * v + (p.vz || 0) * 0.5; this.park.drop(bike, { vx, vz, spin: this.rand() * 3 - 1.5 }); }
  }

  /** `you`: { x, z, onFoot, speed }; `signal`: the lights' clock. */
  update(dt, you, signal) {
    if (!this.crowd.bodies) return; this.time = signal ?? this.time + dt; this.dt = dt;
    for (const S of [...this.on]) {
      const { p, bike } = S; if (p.scene !== S || !p.live) { this.#off(S, false); continue; } if (p.down) { this.#off(S, true); continue; }
      if (Math.hypot(bike.x - you.x, bike.z - you.z) > FAR || S.lost > 12) { this.#off(S, false); continue; } if (p.panic > 0) { p.panic = 0; S.flee = 6; }
      this.#ride(S, dt, you); p.x = bike.x; p.z = bike.z; p.yaw = bike.yaw; p.lift = bike.y - this.ground(bike.x, bike.z);
    }
    if ((this.t -= dt) <= 0) { this.t = 0.8; if (this.on.length < (this.crowd.tokyo ? this.most : Math.ceil(this.most / 3))) this.#spawn(you); }
  }
  put(fleet) { for (const S of this.on) fleet.put(S.bike); }

  #ride(S, dt, you) {
    const b = S.bike, B = S.spec, A = this._a ??= {}, end = S.g.L - this.#margin(S.g, S.g.to); S.t += dt; S.flee = Math.max(0, S.flee - dt); S.ring = Math.max(0, S.ring - dt); let want = S.flee > 0 ? S.pace * 1.7 : S.pace;
    /* ---- the way ahead ---- */
    const target = this.#target(S, end, A); const dist = Math.hypot(target.x - b.x, target.z - b.z);
    if (!S.cross) {
      if (S.s > end - 0.5) { S.next ??= this.#next(S.g) ?? leg(S.g.e, S.g.to); if (this.#may(S)) { const start = this.#margin(S.next, S.next.from); S.cross = { from: { x: b.x, z: b.z }, to: onLeg(S.next, start, S.o, {}), start }; } }
      const go = end - S.s; if (go < 9) { S.next ??= this.#next(S.g) ?? leg(S.g.e, S.g.to); if (!this.#may(S)) want = Math.min(want, Math.sqrt(2 * 1.6 * Math.max(0, go - 0.3))); else want = Math.min(want, 3.4); }
    }
    /* ---- what is in it ---- */
    if ((S.look -= dt) <= 0) { S.look = 0.3; this.#see(S, you, end); }
    if (S.block < 7) want = Math.min(want, Math.max(0, (S.block - 1.5) * 0.8)); if (S.who && S.ring === 0 && S.block < 6) { S.ring = 2.6 + this.rand() * 2; this.ring?.(b.x, b.z, this.rand() * 160); }
    S.lost = S.v < 0.1 && S.block < 7 ? (S.lost || 0) + dt : 0;
    S.v += clamp(want - S.v, -2.8 * dt, 1.1 * dt); if (S.v < 0.05 && want < 0.2) S.v = 0;
    /* ---- steer at a point ahead, and wobble ---- */
    const al = wrap(Math.atan2(-(target.z - b.z), target.x - b.x) - b.yaw), sway = 0.05 * (1 - clamp((S.v - 1) / 4, 0, 0.85)) * Math.sin(S.t * 4.6) + 0.012 * Math.sin(S.t * 1.7 + 2), tight = Math.min(0.55, (G * 0.4) / Math.max(1, S.v * S.v)), k = clamp((2 * Math.sin(al)) / Math.max(1.6, dist), -tight, tight) + sway;
    b.yaw += S.v * k * dt; const sin = Math.sin(b.yaw), cos = Math.cos(b.yaw); b.x += cos * S.v * dt; b.z -= sin * S.v * dt; S.s += S.cross ? 0 : S.v * dt * Math.max(0, cos * target.ux - sin * target.uz);
    const foot = S.v < 0.6 && want < 0.6 ? 1 : 0; S.body.foot += clamp(foot - S.body.foot, -2.4 * dt, 3 * dt); const lean = Math.atan((S.v * S.v * k) / G) + 0.1 * S.body.foot, e = 1 - Math.exp(-6 * dt);
    b.lean += (lean - b.lean) * e; b.steer += (clamp(Math.atan(k * B.base) / Math.sin(B.head), -0.8, 0.8) - b.steer) * e; b.wheel += (S.v * dt) / B.R; const push = S.v < want + 0.5 && want > 0.3;
    if (push) b.crank += Math.PI * 2 * (0.5 + 0.75 * Math.min(1, S.v / 5)) * dt; else { const g = Math.round((b.crank - Math.PI / 2) / (Math.PI * 2)) * Math.PI * 2 + Math.PI / 2; b.crank += clamp(g - b.crank, -3 * dt, 3 * dt); }
    const gf = this.ground(b.x + cos * 0.6, b.z - sin * 0.6), gr = this.ground(b.x - cos * 0.45, b.z + sin * 0.45), y = (gf + gr) / 2, up = 1 - Math.exp(-14 * dt); b.y = Math.abs(y - b.y) > 1.5 ? y : b.y + (y - b.y) * up; b.pitch += (Math.atan2(gf - gr, 1.05) - b.pitch) * up;
    const d = Math.hypot(you.x - b.x, you.z - b.z), l = d < 6 ? wrap(Math.atan2(-(you.z - b.z), you.x - b.x) - b.yaw) : 0; S.body.look += ((Math.abs(l) < 1.2 ? l : 0) - S.body.look) * Math.min(1, dt * 4);
  }
  /** May they cross? Where the road simply goes on, or round the corner on the same pavement, nobody waits. */
  #may(S) {
    if (S.flee > 0) return true; const n = S.g.to, N = this.nodes.get(n); if (!N || (this.out.get(n)?.length ?? 0) < 3) return true; const a = onLeg(S.g, S.g.L, 0, {}), q = onLeg(S.next, 0, 0, {}); if (a.ux * q.uz - a.uz * q.ux > 0.6) return true;      // a right turn
    return signalState(n, 0, Math.abs(a.ux) > Math.abs(a.uz) ? 0 : 1, this.time) === 'green';
  }
  #target(S, end, out) {
    const b = S.bike, ahead = 1.8 + S.v * 0.55;
    if (S.cross) {
      const c = S.cross, dx = c.to.x - b.x, dz = c.to.z - b.z, d = Math.hypot(dx, dz); if (d < ahead || dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw) < 0) { S.g = S.next; S.s = c.start + 0.01; S.next = S.cross = null; return onLeg(S.g, S.s + ahead, S.o, out); }
      out.x = b.x + (dx / d) * ahead; out.z = b.z + (dz / d) * ahead; out.ux = dx / d; out.uz = dz / d; return out;
    }
    return onLeg(S.g, Math.min(S.g.L, S.s + ahead), S.at = (S.at ?? S.o) + clamp(S.o - (S.at ?? S.o), -this.dt, this.dt), out);
  }
  /** What stands ahead: a lane without it, or stop behind it. */
  #see(S, you, end) {
    const b = S.bike, P = this._p ??= {}; S.block = 99; S.who = false;
    if (!S.cross && S.s < end - 2) {
      const reach = (o) => { for (let a = 1.2; a < LOOK; a += 0.6) { if (S.s + a > end) return 99; const p = onLeg(S.g, S.s + a, o, P); if (!this.#free(p.x, p.z, S)) return a; } return 99; };
      let best = reach(S.o); if (best < LOOK) { let to = S.o; for (const o of LANES) { const r = reach(o) - Math.abs(o - S.o) * 0.2; if (r > best + 0.8) { best = r; to = o; } } S.o = to; if (best < LOOK) S.block = best; }
    }
    /* People move: ring, brake, and lean towards the free side. */
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw), who = (x, z, r) => { const dx = x - b.x, dz = z - b.z, a = dx * c - dz * s, l = dx * s + dz * c; if (a > 0.3 && a < 7 && Math.abs(l) < r) { if (a < S.block) { S.block = a; S.who = true; } if (!S.cross) S.o = clamp(S.o + (l > 0 ? -0.35 : 0.35), 0.5, 3.1); } };
    if (Math.abs(you.x - b.x) < 8 && Math.abs(you.z - b.z) < 8) who(you.x, you.z, you.onFoot ? 0.7 : 1.7);
    for (const q of this.crowd.people) if (q.live && q !== S.p && !q.down && Math.abs(q.x - b.x) < 5 && Math.abs(q.z - b.z) < 5) who(q.x, q.z, 0.5);
    for (const q of this.cars?.(b.x, b.z) ?? []) if (Math.hypot(q.x - b.x, q.z - b.z) < 8) for (const o of q.offsets ?? [0]) who(q.x + Math.cos(q.yaw) * o, q.z - Math.sin(q.yaw) * o, q.radius + 0.35);
  }
}
