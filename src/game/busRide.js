/**
 * Riding the bus (2026-12-24). The red double-deckers of the traffic (world/londonVehicles.js) take
 * you along: wave one down from the kerb, get on, and it goes your way, towards the job on your map
 * when there is one. F rings the bell: it stops, and you are on the pavement beside its doors.
 *
 * `onFoot.bus` is this while you are aboard: you are still somebody on foot, carried by the bus, so
 * the streets, the story and the money go on as ever. The lens is behind the bus, or with the camera
 * key at the front window upstairs. Test: test/busRide.test.js.
 *
 * `g`: { onFoot, traffic, flash(text), pay(dollars) -> true when it was paid, goal() -> { x, z } or
 * null, solid(x, z, r, _, y) -> [x, z], ground(x, z), wanted(), sound(name) }
 */
export const FARE = 5, HAIL = 24, DOOR = 7.5, LENGTH = 10.5;
const WAIT = 9, NEAR_GOAL = 55;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Where the doors open: beside the front of the bus, on its right, the kerb side; `out` metres from its middle line. */
export function doorOf(bus, out = 2.5) {
  const c = Math.cos(bus.yaw), s = Math.sin(bus.yaw), f = LENGTH * 0.32;
  return { x: bus.x + c * f + s * out, z: bus.z - s * f + c * out };
}

export class BusRide {
  constructor(g) { this.g = g; this.bus = this.last = this.goal = this.coming = null; this.riding = this.stop = this.up = false; this.waiting = this.t = 0; this.wasYaw = 0; }

  isBus(v) { return v.live && !v.hunt && v.style === 'bus' && !(v.fleeT > 0); }
  /** The nearest bus within `r`. */
  near(r = HAIL) {
    const o = this.g.onFoot; let best = null, d = r;
    for (const v of this.g.traffic.cars) if (this.isBus(v)) { const q = Math.hypot(v.x - o.x, v.z - o.z); if (q < d) { d = q; best = v; } }
    return best;
  }

  /** What F would do here: 'wave', 'on', 'bell', or null. */
  offer() {
    const o = this.g.onFoot;
    if (!o.active) return null;
    if (this.riding) return this.stop ? null : 'bell';
    if (o.door || o.vault || o.swimming || o.climb || o.sit || o.bike || o.indoors || o.script) return null;
    const v = this.near(); if (!v) return null;
    const p = doorOf(v), d = Math.min(Math.hypot(p.x - o.x, p.z - o.z), Math.hypot(v.x - o.x, v.z - o.z) - 1.5);
    if (v.speed < 0.6 && d < DOOR) return 'on';
    return v === this.bus ? null : 'wave';
  }

  prompt() {
    if (this.riding) {
      if (this.stop) return 'THE BUS IS STOPPING';
      const G = this.goal, m = G ? Math.round(Math.hypot(G.x - this.bus.x, G.z - this.bus.z) / 10) * 10 : 0;
      return `F · RING THE BELL${G ? ` · YOUR STOP IS ${m} M ON` : ''}`;
    }
    const w = this.offer();
    return w === 'on' ? `F · GET ON THE BUS · $${FARE}` : w === 'wave' ? 'F · WAVE THE BUS DOWN' : null;
  }

  /** F. True when it was meant for the bus. */
  use() {
    const w = this.offer(), g = this.g;
    if (!w) return this.riding;
    if (w === 'bell') { this.stop = true; g.sound?.('bell'); g.flash('STOP REQUESTED'); return true; }
    if (g.wanted?.() > 0) { g.flash('NOT WITH THE POLICE AFTER YOU'); return true; }
    const v = this.near();
    if (w === 'wave') { this.#leave(); this.bus = v; v.held = true; this.waiting = WAIT; g.flash('THE BUS IS STOPPING FOR YOU'); return true; }
    if (!g.pay(FARE)) { g.flash(`THE BUS IS $${FARE}`); return true; }
    this.#leave();
    if (this.last?.v === v) this.last = null;
    this.bus = v; this.riding = true; this.stop = false; this.t = 0; this.wasYaw = v.yaw;
    this.goal = g.goal?.() ?? null;
    if (this.goal && Math.hypot(this.goal.x - v.x, this.goal.z - v.z) < NEAR_GOAL * 2) this.goal = null;      // you are nearly there: a ride, then
    v.goal = this.goal; v.been = null; v.held = true;
    const o = g.onFoot;
    o.bus = this; o.camYaw = v.yaw; o.camPitch = 0.12; o.group.visible = false; o.character?.show(false);
    g.sound?.('door');
    g.flash(this.goal ? 'ON THE BUS · IT GOES YOUR WAY · CAMERA KEY: THE WINDOW UPSTAIRS' : 'ON THE BUS · CAMERA KEY: THE WINDOW UPSTAIRS');
    return true;
  }

  #leave() { if (this.bus) { this.bus.held = false; this.bus.goal = this.bus.been = null; } this.bus = null; }
  camera() { this.up = !this.up; }
  /** From the phone: one comes to where you stand. */
  call() {
    const o = this.g.onFoot;
    if (!o.active || this.riding || this.g.wanted?.() > 0) return false;
    const v = this.near(60) ?? this.g.traffic.sendBus?.(o); if (!v) return false;
    this.#leave(); this.coming = { v, t: 60 }; return true;
  }

  /** Off, onto the pavement beside the doors. */
  off() {
    const o = this.g.onFoot, v = this.bus;
    if (!this.riding) return;
    this.riding = this.stop = false; o.bus = null;
    let p = doorOf(v, 2.7);
    const q = this.g.solid?.(p.x, p.z, 0.4, null, 0); if (q) p = { x: q[0], z: q[1] };
    o.x = p.x; o.z = p.z; o.y = o.groundY = this.g.ground?.(p.x, p.z) ?? 0;
    o.yaw = v.yaw - Math.PI / 2; o.camYaw = v.yaw; o.vx = o.vz = 0; o.speed = 0; o.camSnap = true;
    if (o.active) { o.group.visible = true; o.character?.show(true); }
    this.g.sound?.('door');
    this.#leave(); v.held = true; this.last = { v, t: 2 };                      // it stands a moment longer, so that it does not pull away through you
  }
  drop() { this.off(); }

  /** Once a frame, after the traffic has moved. */
  update(dt) {
    if (this.last && (this.last.t -= dt) <= 0) { this.last.v.held = false; this.last = null; }
    const o = this.g.onFoot, C = this.coming;
    if (C) {                                                                    // it stops with its doors beside you
      const p = doorOf(C.v), dx = o.x - p.x, dz = o.z - p.z, ahead = dx * Math.cos(C.v.yaw) - dz * Math.sin(C.v.yaw);
      if ((C.t -= dt) <= 0 || !C.v.live || !o.active || this.bus) { C.v.goal = C.v.been = null; this.coming = null; }
      else if (Math.hypot(dx, dz) < 20 && ahead < Math.max(1, C.v.speed * 0.5)) { this.coming = null; this.bus = C.v; C.v.held = true; C.v.goal = C.v.been = null; this.waiting = WAIT * 2; this.g.flash('YOUR BUS IS HERE'); }
    }
    const v = this.bus;
    if (!v) return;
    if (!v.live || v.style !== 'bus') { if (this.riding) { this.off(); this.g.flash('END OF THE LINE'); } else this.#leave(); return; }
    if (!this.riding) {                                                         // waved down: it waits a little, and goes on without you
      v.held = true; this.waiting -= dt;
      if (this.waiting <= 0 || !o.active || Math.hypot(v.x - o.x, v.z - o.z) > HAIL * 1.8) this.#leave();
      return;
    }
    this.t += dt;
    const G = this.goal;
    if (G && !this.stop && Math.hypot(G.x - v.x, G.z - v.z) < NEAR_GOAL) { this.stop = true; this.g.sound?.('bell'); this.g.flash('YOUR STOP'); }
    v.held = this.t < 1.6 || this.stop;
    o.camYaw += wrap(v.yaw - this.wasYaw); this.wasYaw = v.yaw;
    o.x = v.x; o.z = v.z; o.y = o.groundY = this.g.ground?.(v.x, v.z) ?? 0; o.yaw = v.yaw; o.speed = 0;
    o.vx = Math.cos(v.yaw) * v.speed; o.vz = -Math.sin(v.yaw) * v.speed;
    if (this.stop && v.speed < 0.25 && this.t > 1.6) this.off();
  }

  /** Where the lens is and what it looks at: behind the bus and above it, or upstairs at the front window. */
  view(clear = null) {
    const o = this.g.onFoot, v = this.bus, y = o.y, p = clamp(o.camPitch, -0.5, 0.9);
    if (this.up) {
      const f = LENGTH / 2 + 0.12, q = v.yaw + clamp(wrap(o.camYaw - v.yaw), -1.25, 1.25), k = Math.cos(p);
      const eye = [v.x + Math.cos(v.yaw) * f, y + 3.35, v.z - Math.sin(v.yaw) * f];
      return { eye, at: [eye[0] + Math.cos(q) * k * 10, eye[1] - Math.sin(p) * 10, eye[2] - Math.sin(q) * k * 10] };
    }
    const c = Math.cos(o.camYaw), s = Math.sin(o.camYaw), k = Math.cos(p), h = [v.x, y + 3.4, v.z];
    const d = [-c * k, Math.sin(p) + 0.1, s * k], L = Math.hypot(...d), n = d.map((q) => q / L), R = 13.5;
    const r = clear ? clamp(clear(h[0], h[1], h[2], n[0], n[1], n[2], R + 0.4) - 0.4, 5.6, R) : R;
    return { eye: [h[0] + n[0] * r, Math.max(y + 0.6, h[1] + n[1] * r), h[2] + n[2] * r], at: [h[0] + c * 4, h[1] - 0.6, h[2] - s * 4] };
  }
}
