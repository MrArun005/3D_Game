/**
 * Your hands in a till, a bag or a case: how long they are busy, where your
 * feet go, and what breaks it off (2026-12-22; Arun: "i cant open drawer").
 *
 * Any movement key used to end it, and nobody arrives at a counter with the
 * keyboard at rest: W was still down from walking up, so the drawer shut on the
 * next frame. Only a NEW press counts now: a key that was down when you began
 * means nothing until it has been let go. Pure; main.js and the tests share it.
 */
export const PRESS_S = 0.12;                 // and it has to be meant, not brushed
const KEYS = { go: (c) => c.throttle > 0.3, back: (c) => c.brake > 0.3, left: (c) => c.steer > 0.3, right: (c) => c.steer < -0.3, aim: (c, a) => !!a };

export class Hands {
  t = 0; at = null; #old = null; #held = 0;
  get busy() { return this.t > 0; }
  /** `at`: { x, z, view } to step up to, or nothing for a quick snatch. */
  begin(s, at = null) { this.t = s; this.at = at; this.#old = null; this.#held = 0; }
  end() { this.t = 0; this.at = null; }
  /** Once a frame. `me` { x, z } is drawn to the spot. */
  settle(dt, me) {
    this.t = Math.max(0, this.t - dt);
    if (this.t <= 0) this.at = null;
    else if (this.at) { const k = Math.min(1, dt * 7); me.x += (this.at.x - me.x) * k; me.z += (this.at.z - me.z) * k; }
  }
  /** True when the player wants out: a key pressed since it began. */
  broken(dt, c, aiming) {
    if (!this.busy || !this.at) return false;
    const old = (this.#old ??= Object.fromEntries(Object.entries(KEYS).map(([k, f]) => [k, f(c, aiming)])));
    let fresh = false;
    for (const k in KEYS) { const down = KEYS[k](c, aiming); if (!down) old[k] = false; else if (!old[k]) fresh = true; }
    this.#held = fresh ? this.#held + dt : 0;
    return this.#held >= PRESS_S;
  }
}
