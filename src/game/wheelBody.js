import { BIKES } from '../vehicle/bikeSpecs.js';
import { classics } from '../vehicle/bodySpecs.js';
import { RideBody } from './rideBody.js';

/**
 * You, at the wheel of a car with no roof (2026-12-24). A shut car hides whoever
 * drives it; in the open one the seat was empty and the car drove itself. The body
 * that sits on the motorbike (rideBody.js) sits here: the seat is the saddle, the
 * rim the grips, turned about the wheel's own column, and the pedals the pegs.
 *
 * The numbers are the seat, the wheel and the floor of vehicle/bodies.js, metres;
 * the body's frame is on the ground under the hips, +X ahead, -Z left.
 */
export const isOpen = (id) => !!classics[id]?.open;
const Z = 0.36, RAKE = 0.35, RIM = 0.178;
export function wheelSpec(id) {
  const s = classics[id], f = s.fit, tall = f.floor ?? 0.3, sx = f.head[0] + 0.12, hip = sx + 0.1;
  const seat = tall + 0.25 - (s.low ?? 0), up = f.cowl[1], ahead = hip - (sx - 0.42), feet = [ahead + 0.27, tall - 0.02], dx = -feet[0], dy = seat - feet[1], far = Math.hypot(dx, dy);
  const B = { ...BIKES.moto, name: s.name, bb: feet, crank: 0, pedalZ: 0.11, seatH: far, seatDir: [dx / far, dy / far], top: [ahead, up], axis: [-Math.cos(RAKE), Math.sin(RAKE)],
    grip: { at: [ahead, up, RIM], in: [Math.sin(RAKE), Math.cos(RAKE), 0], out: [Math.cos(RAKE) * 0.9, -Math.sin(RAKE) * 0.9, 0.42], rad: 0.016 }, x: s.length / 2 - hip, z: -Z };
  const g = B.grip, n = Math.hypot(...g.out); g.out = g.out.map((x) => x / n); return B;
}

const M0 = { aim: 0, pitch: 0, armed: false, raise: false, seat: 0, vault: 0, crouch: false, sit: false, swim: false, fast: false, land: 0, travel: 0 };
export class AtTheWheel {
  constructor(onFoot) { this.onFoot = onFoot; this.on = false; }
  /** After the car has been placed for this frame. `id` the car, `hero` its group, `show` whether the seat can be seen. */
  update(dt, id, hero, car, show) {
    const h = this.onFoot.character?.human;
    if (!show || !h || !isOpen(id) || this.onFoot.active) return this.off();
    if (!this.on || this.id !== id || this.who !== h.who) {
      const size = h.pool.fleet.sizeOf(h.id) || 1; this.spec = wheelSpec(id); this.body = new RideBody(h.who, size, this.spec); this.id = id; this.who = h.who;
      if (!this.on) this.onFoot.character.show(true); this.on = true; this.pose ??= (q, p) => this.body.apply(q, p);
    }
    const B = this.spec, c = Math.cos(car.yaw), s = Math.sin(car.yaw), turn = Math.max(-0.9, Math.min(0.9, (car.steer || 0) * 1.6));
    Object.assign(this.body.bike, { steer: turn, lean: 0, pitch: 0, crank: 0 }); this.body.look = turn * 0.25; h.over = this.pose;
    this.onFoot.character.update(dt, hero.position.x + B.x * c + B.z * s, hero.position.y, hero.position.z - B.x * s + B.z * c, car.yaw, 0, true, 0, 0, M0);
  }
  off() { if (!this.on) return; this.on = false; const o = this.onFoot, h = o.character?.human; if (h?.over === this.pose) h.over = null; if (!o.active) o.character.show(false); }
}
