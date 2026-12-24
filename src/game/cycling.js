import * as THREE from 'three';
import { Bicycle, REST_S, THROW, stance } from '../vehicle/bicycle.js';
import { BIKES, legOf, saddleFor } from '../vehicle/bikeSpecs.js';
import { RideBody, beside } from './rideBody.js';
import { Stunts } from './stunts.js';
import { lookAlong, jointsOf } from './eyes.js';

/**
 * You, on a bicycle (2026-12-22). A way of being on foot, not a vehicle: `onFoot.bike` is this
 * object while you ride, onfoot.js hands its frame over, and the floor, the walls, the maps and
 * the police go on asking onFoot where you are.
 *
 *   walk   up to its left side     mount  the leg goes over (or through)
 *   ride   vehicle/bicycle.js      off    the leg comes back, the stand goes down
 *   crash  thrown, on your back    up     getting to your feet
 *
 * `hooks` is what the game does for it: { hurt(share, x, z), dead(), flash(text), people(x, z, r) -> [...],
 * knock(person, vx, vz, speed), wet(), soft(x, z), inWater(x, z), stunt(event), ramp(x, z) }.
 *
 * Stunts: Space held and let go hops higher; the trick key (E, R1, TRICK) lifts the front wheel, with S the back
 * one, with S and a turn the tail slides; in the air A / D spin, S / W flip, and the trick key lets go of the bike.
 */
/** The three lines that name the keys, each shown once; bikes.js has them in a thumb's words. */
export const HINTS = {
  ride: 'W PEDAL · SHIFT SPRINT · SPACE HOP, HOLD IT TO GO HIGHER · E TRICKS · I BELL · F GET OFF',
  moto: 'W THROTTLE · SHIFT BOOST · S BRAKE · A / D LEAN · E WHEELIE · SPACE SLIDE · F GET OFF',
  wheel: 'HOLD E · FRONT WHEEL UP, W AND S BALANCE IT · S THEN E · STOPPIE · S, E AND A / D · SKID',
  air: 'IN THE AIR · A / D SPIN · S BACKFLIP · W FRONTFLIP · E HANDS OFF · LET GO TO LEVEL OUT',
};
/** Space, as a hop: a tap is the hop there always was, and it grows from there for this long. */
const TAP = 0.16, LOAD = 0.6;
const MOUNT = 1.3, OFF = 1.15, FLY = 0.72, LIE = 1.5, SPOKE = 3.35;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), s01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
/** What a fall at this speed costs, as a share of your health. */
export const fallCost = (v) => clamp((v - 3) / 17, 0.05, 0.62);
/** Something moving at (ax, az) hits somebody moving at (vx, vz) along the unit normal (nx, nz) out of it: how fast it comes into them. */
export const struck = (ax, az, vx, vz, nx, nz) => (ax - vx) * nx + (az - vz) * nz;

export class Cycling {
  constructor({ onFoot, park, fleet, sound = null, hud = null, hooks = {} }) {
    Object.assign(this, { onFoot, park, fleet, sound, hud, hooks }); this.phase = null; this.t = 0; this.far = 0; this.rider = null; this.said = null;
    this.stunts = new Stunts(); this.view = {}; this.load = null; this.pose4 = { squat: 0, back: 0, free: 0, fly: 0, aside: 0 };
    if (park) { park.onClatter = (b) => this.#hear(b, (p, f) => this.sound?.clatter(p, f)); }
  }
  #hear(b, fn) { const o = this.onFoot, d = Math.hypot(b.x - o.x, b.z - o.z); if (o.active && d < 40) fn(-Math.sin(Math.atan2(-(b.z - o.z), b.x - o.x) - o.camYaw), d / 40); }
  /** On it, or getting on or off. */
  get riding() { return this.phase !== null; }
  get hero() { return this.onFoot.character?.human ?? null; }
  /** The bike you could get on, or null. */
  offer() { const o = this.onFoot; if (this.phase || !o.active || !this.hero || o.door || o.vault || o.swimming || o.climb || o.sit || o.indoors || !o.isGrounded) return null; return this.park.reach(o.x, o.z, o.y); }
  /** What is under you ('moto', 'city', ...): the menu and the touch buttons name their keys by it. */
  get kind() { return this.phase ? this.bike?.kind ?? null : null; }
  prompt() { if (this.phase) return null; const b = this.offer(); return b ? `F · RIDE THE ${BIKES[b.kind].name}` : null; }

  /** F. True when it was meant for a bicycle. */
  use() {
    if (this.hooks.stay?.()) return true;                       // in a race, F once is a question
    if (this.phase === 'ride') { this.leaving = this.leaving ? 0 : 1; return true; }
    if (this.phase === 'walk') { this.#letGo(); return true; }
    if (this.phase) return true;
    const b = this.offer(); if (!b || this.hooks.dead?.()) return false;
    this.start(b); return true;
  }
  start(b) {
    const o = this.onFoot, h = this.hero, who = h.who, size = h.pool.fleet.sizeOf(h.id) || 1; this.park.take(b);
    const B = this.bike = new Bicycle(b.kind, b.seat); B.reset(b.x, b.z, b.yaw, b.y); Object.assign(B, { color: b.color, steer: b.steer, wheel: b.wheel, crank: b.crank % (Math.PI * 2), stand: b.stand, bal: b.lean, pitch: b.pitch || 0, mine: true, lamps: false });
    this.seat = saddleFor(B.spec, legOf(who), size); this.from = { lean: b.lean, steer: b.steer, seat: b.seat, crank: B.crank, stand: b.stand };
    this.rider ??= new RideBody(who, size, b.kind); this.rider.fit(who, size, b.kind); Object.assign(this.rider, { on: 0, foot: 1, stand: 0, weight: 1, aside: 1, look: 0, nod: 0 }); this.rider.bike = this.view; this.rider.stunt = null; this.stunts.clear(); this.load = null;
    this.phase = 'walk'; this.t = 0; this.leaving = 0; this.path = this.#way(); o.bike = this; o.vx = o.vz = 0; o.crouch = false; this.hopHeld = true; this.last = null;
  }
  /** On this bike, here, now, rolling at `v`: the grid of a race, and up again after a fall in one (game/rush.js). */
  put(kind, color, x, z, yaw, v = 0) {
    const o = this.onFoot; if (this.phase) { if (this.bike) { this.bike = null; } this.phase = null; o.bike = null; if (this.hero) { this.hero.over = null; this.hero.motion.reset?.(0); } }
    o.x = x; o.z = z; o.y = this.park.ground(x, z); o.yaw = o.camYaw = yaw; o.camPitch = 0.1; o.camSnap = true; this.eye = this.blend = this.yawWas = undefined;
    this.start({ kind, color, x, y: o.y, z, yaw, lean: 0, pitch: 0, steer: 0, wheel: 0, crank: Math.PI / 2, seat: 0.7, stand: 0 }); const B = this.bike; this.phase = 'ride'; this.t = 0; B.seat = this.seat; B.v = v; B.foot = v > 1 ? 0 : 1; B.lamps = true; this.legs = 1; Object.assign(this.rider, { on: 1, foot: B.foot, kick: 0 }); this.last = null; this.hud?.show(true, !!B.spec.engine);
  }
  /** Round the bike to its left side: a point or two on the way when you stand on the other. */
  #way() {
    const B = this.bike, o = this.onFoot, c = Math.cos(B.yaw), s = Math.sin(B.yaw), to = (a, z) => [B.x + c * a + s * z, B.z - s * a + c * z], dx = o.x - B.x, dz = o.z - B.z, lx = dx * c - dz * s, lz = dx * s + dz * c, [bx, bz] = beside(B.spec);
    const end = to(bx, bz); if (lz < -0.15) return [end]; return lx < 0.1 ? [to(-1.15, 0.15), to(-0.75, -0.5), end] : [to(1.25, 0.15), to(0.85, -0.5), end];
  }

  /** One frame of onFoot.update. */
  step(c, dt, camera, solid, ground, wet) {
    const o = this.onFoot, h = this.hero, B = this.bike; if (!h) { this.drop(); return; }
    /* The play area's wall, a train: something moved you since. The bike goes along. */
    if (this.last && this.phase === 'ride') { const dx = o.x - this.last.x, dz = o.z - this.last.z; if (Math.abs(dx) + Math.abs(dz) > 1e-6) { B.x += dx; B.z += dz; if (dx * Math.cos(B.yaw) - dz * Math.sin(B.yaw) < 0) B.v *= Math.max(0, 1 - 6 * dt); } }
    if (h.who !== this.rider.who) { const size = h.pool.fleet.sizeOf(h.id) || 1; this.rider.fit(h.who, size, this.bike?.kind ?? this.rider.kind); if (this.bike) this.seat = this.bike.seat = this.rider.seat; }      // you changed bodies
    this.t += dt; const dead = this.hooks.dead?.(); if (dead && this.phase !== 'crash') this.#throwOff({ speed: Math.max(1, B.v), nx: 0, nz: 0, why: 'shot' });
    this.ground = ground; this[`$${this.phase}`](c || {}, dt, solid, ground, wet);
    if (!this.phase) { o.speed = 0; if (camera) this.#lens(c || {}, dt, camera, 1); return; }
    o.speed = Math.hypot(o.vx, o.vz); o.isGrounded = true; o.groundY = o.y; o.crouch = false; this.last = { x: o.x, z: o.z };
    if (camera) this.#lens(c || {}, dt, camera, this.phase === 'ride' ? 1 : 0.6);
  }
  /** Show the body: at the bike's own origin while the pose is worked out from the bike. */
  #body(dt, x, y, z, yaw, speed = 0) {
    const h = this.hero; h.over = this.phase === 'walk' ? null : this.pose ??= (q, p) => { this.rider.apply(q, p); if (this.roll) this.#somersault(q); };
    this.onFoot.character.update(dt, x, y, z, yaw, speed, true, 0, 0, M0);
  }
  #somersault(q) { _a.setFromAxisAngle(Z, -this.roll).multiply(_b.fromArray(q, 0)).toArray(q, 0); }

  $walk(c, dt) {
    const o = this.onFoot, B = this.bike; let left = 2.6 * dt, moved = 0;
    while (left > 1e-6 && this.path.length) { const [x, z] = this.path[0], dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), s = Math.min(d, left); if (d > 1e-6) { o.x += (dx / d) * s; o.z += (dz / d) * s; } left -= s; moved += s; if (d - s < 0.01) this.path.shift(); else break; }
    const there = !this.path.length, face = there ? B.yaw : Math.atan2(-(this.path[0][1] - o.z), this.path[0][0] - o.x), turn = wrap(face - o.yaw); o.yaw += clamp(turn, -9 * dt, 9 * dt); o.vx = o.vz = 0;
    o.y += ((this.ground?.(o.x, o.z, o.y) ?? o.y) - o.y) * Math.min(1, dt * 20);
    this.#body(dt, o.x, o.y, o.z, o.yaw, moved / Math.max(dt, 1e-4));
    if (there && Math.abs(this.from.lean) > 0.3 && !this.lift) this.lift = 1e-3;                             // it lies on its side: pick it up first
    if (this.lift) { this.lift = Math.min(1, this.lift + dt / 0.55); B.bal = this.from.lean * (1 - s01(this.lift)); }
    if ((there && Math.abs(turn) < 0.05 && !(this.lift < 1)) || this.t > 4) { this.lift = 0; this.from.lean = B.bal; o.yaw = B.yaw; this.phase = 'mount'; this.t = 0; this.sound?.stand(); }
  }
  $mount(c, dt, solid, ground) {
    const o = this.onFoot, B = this.bike, F = this.from, u = clamp(this.t / MOUNT, 0, 1), k = s01(u / 0.45); this.rider.on = u; B.foot = 1; B.bal = F.lean + (0.1 - F.lean) * s01(u); B.steer = F.steer * (1 - s01(u / 0.3)); B.seat = F.seat + (this.seat - F.seat) * k; B.stand = F.stand * (1 - s01((u - 0.05) / 0.3));
    const goal = Math.round((F.crank - Math.PI / 2) / (2 * Math.PI)) * 2 * Math.PI + Math.PI / 2; B.crank = F.crank + (goal - F.crank) * k; B.v = 0; this.rider.foot = 1; this.rider.stand = 0;
    this.#follow(dt); if (u >= 1) { this.phase = 'ride'; this.t = 0; B.legs = this.legs ?? 1; this.hopHeld = true; this.hud?.show(true, !!B.spec.engine); if (!this.told) { this.told = true; this.hooks.flash?.(B.spec.engine ? HINTS.moto : HINTS.ride); } }
  }
  $ride(c, dt, solid, ground, wet) {
    const o = this.onFoot, B = this.bike, W = this.world ??= { ground: null, solve: null, wet: 0, soft: 0 };
    /* A step no wheel takes is a wall to it. */
    W.ground = ground; W.solve = solid && ((x, z, r, y) => { const q = solid(x, z, r, null, y); if (ground && ground(q[0], q[1], y) + (W.ramp?.(q[0], q[1]) ?? 0) - y > 0.55) { const a = B.v < 0 ? -1 : 1; return [q[0] - Math.cos(B.yaw) * 0.1 * a, q[1] + Math.sin(B.yaw) * 0.1 * a]; } return q; });
    W.ramp = this.hooks.ramp ?? null; W.wet = this.hooks.wet?.() ?? 0; W.soft = this.hooks.soft?.(B.x, B.z) ?? 0;
    let I = this.I ??= {}; I.pedal = clamp(c.throttle || 0, 0, 1); I.brake = clamp(c.brake || 0, 0, 1); I.steer = clamp(c.steer || 0, -1, 1); I.sprint = !!(c.hold || c.nos); I.trick = !!(c.trick || c.fire); I.hop = this.#hop(!!c.handbrake, dt);
    if (B.spec.engine) { I.hop = false; this.load = null; if (c.handbrake) { I.brake = 1; I.pedal = 0; I.trick = Math.abs(I.steer) > 0.3; } }
    if (this.hold) { I.pedal = 0; I.brake = 1; I.steer = 0; I.hop = I.trick = I.sprint = false; this.leaving = 0; }
    if (this.leaving) { if (I.pedal < 0.1) this.leaving = 2; else if (this.leaving === 2) this.leaving = 0; if (this.leaving) { I.pedal = 0; I.brake = B.v > 0.5 ? 1 : 0; I.sprint = I.trick = I.hop = false; } }
    const off = B.update(Math.min(dt, 0.1), I, W); this.legs = B.legs;
    if (B.landed) { this.sound?.thump(B.landed / 5); B.landed = 0; } if (B.jolt > (this.jolted ?? 0) + 0.15) this.sound?.thump(B.jolt); this.jolted = B.jolt;
    this.sound?.ride(B, dt); this.hud?.set(B.v, B.legs, B.spent, B.spec.engine ? this.sound?.gear : 0); this.rider.foot = B.foot; this.rider.stand = B.up; this.rider.rock = B.rock; this.#score(this.stunts.update(B.did, B.air || !!B.wheel1 || !!B.sliding, dt)); this.#act(dt);
    const look = Math.abs(wrap(o.camYaw - B.yaw)) < 1.4 ? wrap(o.camYaw - B.yaw) * 0.5 : 0; this.rider.look += (look - this.rider.look) * Math.min(1, dt * 5);
    this.#follow(dt); o.vy = 0;
    if (wet?.(B.x, B.z)) { const b = B; this.drop({ vx: o.vx, vz: o.vz }); o.y = b.y; return; }                                 // into the water: you swim, it sinks
    const hit = off || this.#cars(solid) || this.#people(); if (hit) return this.#throwOff(hit);
    if (this.leaving && B.v < 0.55 && B.v > -0.3 && !B.air && B.foot > 0.85) { this.leaving = 0; this.phase = 'off'; this.t = 0; B.v = 0; this.sound?.stop(); this.hud?.show(false); this.#score([this.stunts.end()]); this.rider.stunt = null; this.from = { lean: B.bal, steer: B.steer, crank: B.crank }; }
  }
  /** Down: the knees bend. Up: off you go, as high as it was long. */
  #hop(down, dt) {
    let hop = false; if (down && !this.hopHeld) this.load = 0; if (this.load !== null) { if (down) this.load += dt; else { hop = this.load <= TAP ? true : Math.min(1, (this.load - TAP) / LOAD); this.load = null; } }
    this.hopHeld = down; return hop;
  }
  #score(list) {
    for (const e of list) { if (!e) continue; this.hud?.stunt?.(e); this.hooks.stunt?.(e); }
    this.hud?.chain?.(this.stunts.chain, this.stunts.mult);
    const B = this.bike; if (this.t > 9 && !this.told2 && !B?.air && !B?.spec.engine) { this.told2 = true; this.hooks.flash?.(HINTS.wheel); } if (B?.jump?.big && !this.told3) { this.told3 = true; this.hooks.flash?.(HINTS.air); }
  }
  /** What the body does about it. */
  #act(dt) {
    const B = this.bike, P = this.pose4, R = this.rider, load = this.load === null || B.air ? 0 : clamp((this.load - TAP * 0.6) / 0.35, 0, 1), big = !!B.jump?.big, k = Math.min(1, dt * 11), to = (n, v) => { P[n] += (v - P[n]) * k; if (Math.abs(P[n]) < 1e-3 && !v) P[n] = 0; };
    const free = B.pose === 'nohander' ? B.poseK : 0, fly = B.pose === 'superman' ? B.poseK : 0;
    to('squat', Math.max(load, big && !free && !fly ? (Math.abs(B.flip) > 0.3 ? 1 : 0.5) : 0, B.air ? 0 : clamp(B.jolt * 0.9, 0, 0.7) * (this.t > 1 && this.flown ? 1 : 0))); to('back', B.tilt > 0 ? clamp(B.tilt * 0.6, 0, 0.3) : clamp(-B.tilt * 1.8, 0, 1)); P.free = free; P.fly = fly; P.aside = B.whip / 1.15;
    this.flown = big || (this.flown && B.jolt > 0.05); R.stunt = P.squat || P.back || P.free || P.fly || P.aside ? P : null; if (R.stunt) R.stand = Math.max(R.stand, Math.min(1, P.squat * 1.6 + P.fly + Math.abs(P.aside), B.tilt < 0 ? P.back * 1.4 : 0));
  }
  /** The bike as it is drawn: vehicle/bicycle.js stance(), and the rest of what the fleet wants to know. */
  #show() { const B = this.bike, V = stance(B, this.view); V.kind = B.kind; V.color = B.color; V.steer = B.steer + B.whip * 0.35 - B.twist * (B.sliding ? 0.6 : 0); V.wheel = B.wheel; V.crank = B.crank; V.seat = B.seat; V.stand = B.stand; V.lamps = B.lamps; V.mine = true; return V; }
  $off(c, dt, solid) {
    const o = this.onFoot, B = this.bike, F = this.from, b = B.spec, u = clamp(this.t / OFF, 0, 1); this.rider.on = 1 - u; this.rider.foot = 1; this.rider.stand = 0; this.rider.look *= 1 - Math.min(1, dt * 6);
    B.bal = F.lean + (b.restLean - F.lean) * s01((u - 0.3) / 0.7); B.steer = F.steer + ((b.stand === 'side' ? 0.3 : 0.1) - F.steer) * s01((u - 0.4) / 0.6); if (u > 0.65 && !B.stand) this.sound?.stand(); B.stand = s01((u - 0.65) / 0.3); B.v = 0; this.#follow(dt);
    if (u >= 1) { const [x, z] = this.#at(...beside(b)); this.#letGo(); o.x = x; o.z = z; if (solid) [o.x, o.z] = solid(x, z, 0.42, null, o.y); this.#body0(dt); }
  }
  #body0(dt) { const o = this.onFoot; if (this.hero) this.hero.over = null; o.character.update(dt, o.x, o.y, o.z, o.yaw, 0, true, 0, 0, M0); }
  #at(a, z) { const B = this.bike, c = Math.cos(B.yaw), s = Math.sin(B.yaw); return [B.x + c * a + s * z, B.z - s * a + c * z]; }
  #follow(dt) { const o = this.onFoot, B = this.bike; o.x = B.x; o.z = B.z; o.y = B.y; o.yaw = B.yaw; o.vx = Math.cos(B.yaw) * B.v; o.vz = -Math.sin(B.yaw) * B.v; this.roll = 0; const V = this.#show(); this.#body(dt, V.x, V.y, V.z, V.yaw); }
  /** The bike stays here, and you are an ordinary walker. */
  #letGo(thrown = null) {
    const B = this.bike, o = this.onFoot; this.phase = null; this.leaving = 0; this.roll = 0; this.lift = 0; this.last = null; o.bike = null; if (this.hero) this.hero.over = null; this.sound?.stop(); this.hud?.show(false);
    if (B) { if (!thrown && Math.abs(B.lean) < 0.6 && B.stand < 0.5) thrown = { vx: 0, vz: 0 }; this.park.drop(this.#show(), thrown); } this.bike = null; this.load = null; this.stunts.clear(); if (this.rider) this.rider.stunt = null; this.hud?.chain?.(0, 0); o.vx = o.vz = o.vy = 0;
  }
  /** Taken off it: an arrest, a hospital, a warp, the water. */
  drop(thrown = null) { if (!this.phase) return; if (this.bike) this.#letGo(thrown); else { this.phase = null; this.onFoot.bike = null; this.roll = 0; if (this.hero) this.hero.over = null; } }

  /** A car that comes at you, not one you roll up to. */
  #cars(solid) {
    const B = this.bike, list = solid?.obstacles?.(B.x, B.z); if (!list) return null; const vx = Math.cos(B.yaw) * B.v, vz = -Math.sin(B.yaw) * B.v;
    for (const q of list) {
      const v = q.car?.speed ?? 0; if (Math.abs(v) < 2 || Math.hypot(q.x - B.x, q.z - B.z) > 5 || Math.abs((q.car.y ?? B.y) - B.y) > 2.5) continue; const fx = Math.cos(q.yaw), fz = -Math.sin(q.yaw);
      for (const a of q.offsets) { const dx = B.x - q.x - fx * a, dz = B.z - q.z - fz * a, d = Math.hypot(dx, dz); if (d > q.radius + 0.55 || d < 1e-3) continue; const into = struck(fx * v, fz * v, vx, vz, dx / d, dz / d); if (into > (B.spec.throw ?? THROW)) return { speed: into, nx: dx / d, nz: dz / d, why: 'car', vx: fx * v, vz: fz * v }; }
    }
    return null;
  }
  /** Somebody in your way: they go down, and at a sprint so do you. */
  #people() {
    const B = this.bike; if (B.v < 2.6 || !this.hooks.people) return null; const c = Math.cos(B.yaw), s = Math.sin(B.yaw), x = B.x + c * 0.6, z = B.z - s * 0.6;
    for (const p of this.hooks.people(x, z, 0.62)) { this.hooks.knock(p, c * B.v * 0.7, -s * B.v * 0.7, B.v); if (B.v > (B.spec.engine ? 17 : 7.5)) return { speed: B.v * 0.7, nx: -c, nz: s, why: 'person' }; B.v *= B.spec.engine ? 0.8 : 0.35; B.jolt = 0.8; this.sound?.thump(0.7); }
    return null;
  }
  #throwOff(hit) {
    const o = this.onFoot, B = this.bike, h = this.hero, c = Math.cos(B.yaw), s = Math.sin(B.yaw), V = { ...this.#show() }; this.phase = 'crash'; this.#score([this.stunts.lose()]); this.load = null; this.t = 0; this.leaving = 0; this.sound?.stop(); this.hud?.show(false);
    let vx = c * B.v, vz = -s * B.v; const n = vx * hit.nx + vz * hit.nz; if (n < 0 && hit.why !== 'person') { vx -= 1.25 * n * hit.nx; vz -= 1.25 * n * hit.nz; } if (hit.why === 'car') { vx += hit.vx * 0.65; vz += hit.vz * 0.65; }
    const v = Math.hypot(vx, vz), cap = Math.min(1, 9 / (v || 1)); this.fly = { vx: vx * cap, vz: vz * cap, over: hit.why !== 'wall' && hit.why !== 'shot' && hit.speed > 5.5, high: hit.why === 'shot' ? 0.05 : Math.min(0.75, 0.12 + hit.speed * 0.055), yaw: B.yaw, from: -wrap(B.flip + B.tilt) };
    if (hit.why === 'over') this.fly.over = true; o.yaw = V.yaw;
    /* On your back in the end, feet the way you slide. */
    if (v > 1 && hit.why !== 'shot') this.fly.to = B.yaw + wrap(Math.atan2(-vz, vx) - B.yaw);
    V.pitch = wrap(V.pitch); this.park.drop(V, { vx: vx * 0.7, vz: vz * 0.7, spin: clamp((Math.sin(B.x * 7 + B.z * 3)) * hit.speed * 0.5, -4, 4) }); this.bike = null; this.rider.bike = { lean: B.lean, pitch: B.pitch, steer: B.steer, crank: B.crank }; this.rider.aside = 0; this.rider.stunt = null; this.sound?.thump(1);
    if (hit.why !== 'shot') { h.motion.play('fall_back', { fade: 0.12, rate: 1.5, hold: true }); this.hooks.hurt?.(fallCost(hit.speed), B.x, B.z); }
  }
  $crash(c, dt, solid, ground, wet) {
    const o = this.onFoot, F = this.fly, u = clamp(this.t / FLY, 0, 1), k = Math.exp(-(u < 1 ? 0.5 : 5.5) * dt); F.vx *= k; F.vz *= k; let x = o.x + F.vx * dt, z = o.z + F.vz * dt;
    if (solid) { const q = solid(x, z, 0.35, null, o.y); if (Math.hypot(q[0] - x, q[1] - z) > 1e-3) { F.vx *= 0.4; F.vz *= 0.4; } [x, z] = q; } o.x = x; o.z = z; o.vx = F.vx; o.vz = F.vz; const g = ground?.(x, z, o.y) ?? o.y; o.y += (g - o.y) * Math.min(1, dt * 10);
    this.rider.weight = 1 - s01(u / 0.4); this.roll = u < 1 ? F.from + ((F.over ? Math.PI * 2 : 0) - F.from) * s01(u) : 0; if (F.to !== undefined) o.yaw += wrap(F.to - o.yaw) * Math.min(1, dt * 5);
    this.#body(dt, x, o.y + F.high * 4 * u * (1 - u), z, o.yaw);
    if (wet?.(x, z)) { this.drop(); this.hero?.rise(); return; }
    if (this.hooks.dead?.()) return;                                                         // main.js takes it from here
    if (this.t > FLY + LIE) { this.phase = 'up'; this.t = 0; this.hero.motion.play('getup_back', { fade: 0.2, rate: 1.7 }); }
  }
  $up(c, dt) {
    const o = this.onFoot; this.rider.weight = 0; o.vx = o.vz = 0; this.#body(dt, o.x, o.y, o.z, o.yaw);
    if (!this.hero.motion.busy || this.t > 3.6) this.drop();
  }

  /** Behind you and a little above, further off with speed, swinging round after the bike when you leave it alone. */
  #lens(c, dt, camera, follow) {
    const o = this.onFoot, B = this.bike, v = B ? Math.abs(B.v) : 0; o.lookT += dt; const back = c.lookBack ? Math.PI : 0;
    /* The lens turns as far as the bicycle turns and no further: where you point it from the saddle is yours (settings: Camera follows you). */
    if (B) { const turned = this.yawWas === undefined || this.phase !== 'ride' ? 0 : wrap(B.yaw - this.yawWas); if (Math.abs(turned) < 0.3) o.camYaw += turned; this.yawWas = B.yaw; } else this.yawWas = undefined;
    if (o.follow && !o.first && B && this.phase === 'ride' && o.lookT > 1.1 && v > 0.8) { const d = wrap(B.yaw - o.camYaw); o.camYaw += d * (1 - Math.exp(-dt * (0.8 + v * 0.42) * s01((o.lookT - 1.1) / 0.8))); o.camPitch += (0.1 - o.camPitch) * (1 - Math.exp(-dt * 0.9)); }
    this.dist = (this.dist ?? 3.7) + ((this.far ? 5.4 : SPOKE) + (B?.spec.engine ? 1.1 + Math.min(2.4, v * 0.06) : v * 0.09) + (B?.jump?.big ? 0.9 : 0) - (this.dist ?? 3.7)) * (1 - Math.exp(-dt * 3));
    const yaw = o.camYaw + back, flat = Math.cos(o.camPitch), T = this.eye ??= new THREE.Vector3(o.x, o.y, o.z); if (Math.hypot(T.x - o.x, T.z - o.z) > 6) T.set(o.x, o.y, o.z); const hold = Math.min(1, dt * (18 + Math.max(0, v - 9) * 1.6)); T.x += (o.x - T.x) * hold; T.z += (o.z - T.z) * hold; T.y += (o.y - T.y) * (1 - Math.exp(-dt * 9));
    const hy = 1.32, side = 0.26, lx = Math.sin(yaw) * side, lz = Math.cos(yaw) * side; let px = T.x - Math.cos(yaw) * this.dist * flat + lx, pz = T.z + Math.sin(yaw) * this.dist * flat + lz, py = T.y + hy + 0.42 + Math.sin(o.camPitch) * this.dist;
    const clear = this.clear; if (clear) { const vx = px - T.x, vy = py - T.y - hy, vz = pz - T.z, L = Math.hypot(vx, vy, vz), free = Math.min(L, Math.max(0.8, clear(T.x, T.y + hy, T.z, vx / L, vy / L, vz / L, L + 0.3) - 0.3)); this.boom = Math.min(free, (this.boom ?? L) + dt * 6); px = T.x + (vx / L) * this.boom; py = T.y + hy + (vy / L) * this.boom; pz = T.z + (vz / L) * this.boom; }
    py = Math.max(py, T.y + 0.3); const soft = 1 - Math.exp(-dt * 14), P = o.camPos; if (this.blend === undefined || !follow) P.set(px, py, pz); else P.set(P.x + (px - P.x) * soft, P.y + (py - P.y) * soft, P.z + (pz - P.z) * soft); this.blend = 1; o.camSnap = false; camera.position.copy(P);
    camera.lookAt(T.x + lx + Math.cos(yaw) * 5, T.y + 1.12 - Math.sin(o.camPitch) * 2.6, T.z + lz - Math.sin(yaw) * 5); if (B) { this.bank = (this.bank ?? 0) + (B.bal * 0.13 * (back ? -1 : 1) - (this.bank ?? 0)) * Math.min(1, dt * 6); camera.rotateZ(this.bank); }
    if (o.first && this.phase !== 'crash' && this.phase !== 'up') {      // your own eyes: over the bars with the bicycle, right round with a flip
      const h = o.character?.human; if (h?.pool?.fleet) h.pool.fleet.self = h.id;
      const e = o.eyes.at({ x: o.x, y: o.y, z: o.z, yaw: o.yaw }, jointsOf(o.character), dt); camera.position.set(e[0], e[1], e[2]);
      lookAlong(camera, yaw + (B?.twist || 0), o.camPitch); if (B) { camera.rotateX((B.flip || 0) + (B.tilt || 0) * 0.7); camera.rotateZ(-B.bal * 0.35 * (back ? -1 : 1)); } this.blend = undefined;
    }
    const fov = (o.first ? 68 : 60) + 9 * clamp((v - 4) / 9, 0, 1) + (B?.spec.engine ? 13 * clamp((v - 14) / 34, 0, 1) : 0); if (camera.fov !== undefined && Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
  }
  /** C: near or far. H: the lamps. I: the bell. */
  camera() { this.far ^= 1; }
  lamps() { if (this.bike) { this.bike.lamps = !this.bike.lamps; this.hooks.flash?.(this.bike.lamps ? 'LAMPS ON' : 'LAMPS OFF'); } }
  bell() { this.sound?.bell(); }

  /** Every frame, riding or not: what stands and lies about, and all of it into the picture's list. `others(fleet)` adds the street's riders. */
  update(dt, you, cars, solve, others = null) {
    if (this.phase !== 'ride' && this.legs < 1) this.legs = Math.min(1, this.legs + dt / REST_S);      // they rest off it too
    this.park.update(dt, you, cars, solve); this.fleet.begin(); for (const b of this.park.near(you.x, you.z, 112)) this.fleet.put(b); if (this.bike) this.fleet.put(this.#show()); others?.(this.fleet);
  }
}
const M0 = { aim: 0, pitch: 0, look: undefined, armed: false, raise: false, seat: 0, vault: 0, crouch: false, sit: false, swim: false, fast: false, land: 0, travel: 0 };
const Z = new THREE.Vector3(0, 0, 1), _a = new THREE.Quaternion(), _b = new THREE.Quaternion();
