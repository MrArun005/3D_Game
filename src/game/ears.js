/**
 * What you hear of yourself and of the people near you (2026-12-22): your
 * steps, by the ground and your pace, a landing, sitting down and getting up,
 * and a crowd taking fright. Pure: `audio` is the bank, everything else comes
 * in. The sound of a place follows YOUR ears, not the car you left behind.
 */
export const HUSH = 2.2;                                                      // seconds before a crowd is heard to take fright again
export const EAR = 70;                                                       // metres a frightened crowd carries
/** Length of one step at a speed in m/s: about 0.6 m strolling, 1.3 m flat out. */
export const pace = (v) => Math.min(1.3, 0.48 + v * 0.13);

export class Ears {
  constructor(audio) { this.audio = audio; this.went = 0; this.land = 0; this.sat = false; this.hush = 0; this.at = { x: 0, z: 0, look: 0 }; }

  /** `w`: { x, z, look (yaw you look along), foot, speed, grounded, land 0..1, sat, crouch, surface } */
  update(dt, w) {
    Object.assign(this.at, { x: w.x, z: w.z, look: w.look }); this.hush = Math.max(0, this.hush - dt); const a = this.audio;
    if (!w.foot) { this.went = 0; this.land = 0; this.sat = false; return; }
    if (!!w.sat !== this.sat) { this.sat = !!w.sat; a[this.sat ? 'sit' : 'stand']?.(); this.went = 0; }
    if (w.land > this.land + 0.15) { a.land?.(0.4 + w.land * 0.6); this.went = 0; } this.land = w.land || 0;
    if (w.sat || !w.grounded || !(w.speed > 0.25)) { this.went = Math.min(this.went, 0.3); return; }
    this.went += w.speed * dt; const l = pace(w.speed);
    if (this.went >= l) { this.went %= l; a.step?.(w.surface, 0, (w.crouch ? 0.4 : 0.7) + Math.min(0.6, w.speed * 0.09)); }
  }
  /** Where something is for you: pan -1..1, and 0 (here) .. 1 (out of hearing). */
  place(x, z, r = EAR) { const dx = x - this.at.x, dz = z - this.at.z, d = Math.hypot(dx, dz); return [d < 1 ? 0 : -Math.sin(Math.atan2(-dz, dx) - this.at.look), Math.min(1, d / r)]; }
  /** `n` people have just taken fright round (x, z). */
  fright(n, x, z) { if (!(n > 0) || this.hush > 0) return; const [pan, far] = this.place(x, z); if (far >= 1) return; this.hush = HUSH; this.audio.panic?.(n, pan, far); }
}
