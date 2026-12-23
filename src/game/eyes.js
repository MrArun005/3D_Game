/**
 * First person: the lens where your eyes are, on foot and on a bicycle (2026-12-23;
 * Arun: "should be TPP and FPP both"). V changes over; the car's is its cockpit rig
 * (camera.js). The eye rides on the head the body really has, smoothed: half of the
 * step's bob stays, the jolt does not. The head itself is not drawn while the lens
 * is in it (humans.js `self`), so what you see of yourself is your hands, chest and feet.
 * With the sights up the lens comes down to them.
 */
const HEAD = 5, AHEAD = 0.07, ABOVE = 0.07, SIGHTS = 0.06, UP = { stand: 1.56, crouch: 1.05, sit: 1.15 };
export const FPP_NEAR = 0.07, PITCH = 1.25;

export class Eyes {
  constructor() { this.f = 0; this.u = UP.stand; this.s = 0; this.fresh = true; this.low = false; }
  reset() { this.fresh = true; }
  /**
   * `me`: { x, y, z, yaw, crouch, sit }; `joints`: the fleet's world positions of the
   * body now, or null (then a height by posture). Returns [x, y, z].
   */
  at(me, joints, dt) {
    const c = Math.cos(me.yaw), s = Math.sin(me.yaw); let f = 0.02, u = me.crouch ? UP.crouch : me.sit ? UP.sit : UP.stand, side = 0;
    if (joints) {
      const dx = joints[HEAD * 3] - me.x, dz = joints[HEAD * 3 + 2] - me.z, dy = joints[HEAD * 3 + 1] - me.y;
      if (Math.hypot(dx, dz) < 1.1 && dy > (me.swimming ? -0.4 : 0.2) && dy < 2.4) { f = dx * c - dz * s; side = dx * s + dz * c; u = dy; }
      this.low = dy < 0.95 && !me.crouch && !me.sit && !me.swimming;                           // on the floor: seen from outside until you are up
      // else the body is not up to date yet
    }
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * 11); this.fresh = false;
    this.f += (f - this.f) * k; this.u += (u - this.u) * k; this.s += (side * 0.5 - this.s) * k;
    const a = Math.max(this.f, f - 0.05) + AHEAD;                              // never behind your own face
    return [me.x + c * a + s * this.s, me.y + this.u + ABOVE - SIGHTS * (me.ads || 0), me.z - s * a + c * this.s];
  }
}
/** Point `camera` along yaw and pitch (positive looks down). */
export function lookAlong(camera, yaw, pitch) {
  const p = camera.position, f = Math.cos(pitch); camera.lookAt(p.x + Math.cos(yaw) * f, p.y - Math.sin(pitch), p.z - Math.sin(yaw) * f);
}
/** The joints of whoever `character` is, if it is one of the fleet's bodies. */
export function jointsOf(character) { const h = character?.human, f = h?.pool?.fleet; return f?.ready && h.id >= 0 ? f.jointsOf(h.id) : null; }
