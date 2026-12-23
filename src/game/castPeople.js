import { HumanOfficer } from '../world/officerHuman.js';

/**
 * Somebody in particular, standing in the street (docs/LOOKS.md): one body of
 * the crowd's fleet in one of looks.js's looks, with the captured walk. No draw
 * of their own. main.js makes the pool (`cast`, a HumanOfficers) when the
 * bodies are in; before that, or with the fleet full, placePerson gives null.
 */
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class CastPerson extends HumanOfficer {
  /** Stand here, now. */
  put(x, y, z, yaw = 0) { (this.p ??= { x: 0, y: 0, z: 0 }); Object.assign(this.p, { x, y, z }); this.yaw = this.want = yaw; this.goal2 = this.eyes = null; this.motion.reset(0); this.free = true; return this; }
  /** Walk to a point at `speed` m/s (their own pace when left out). */
  goTo(x, z, speed = 1.35) { this.goal2 = { x, z, speed }; }
  /** Face a point, and keep facing it. */
  look(x, z) { this.eyes = { x, z }; }
  /** Stand talking (with their hands), or just stand. */
  talk(on = true) { this.talking = on; }
  play(clip, opts) { this.motion.play(clip, opts); }
  /** One frame. `floor(x, z)` is the ground's height where the ground is not flat. */
  update(dt, floor = null) {
    const p = this.p, I = this.input, g = this.goal2, to = g ?? this.eyes; let v = 0;
    if (g) { const d = Math.hypot(g.x - p.x, g.z - p.z); if (d < 0.15) this.goal2 = null; else v = Math.min(g.speed, d * 2.5 + 0.2); }
    if (to && Math.hypot(to.x - p.x, to.z - p.z) > 0.1) this.want = Math.atan2(-(to.z - p.z), to.x - p.x);
    const off = turn(this.want - this.yaw); this.yaw += off * (1 - Math.exp(-6 * dt)); if (Math.abs(off) > 1.2) v = 0;
    I.speed = v; I.dir = I.turn = 0; I.posture = this.talking && !v ? 'talk' : 'normal';
    this.motion.update(dt, I);
    const s = v ? this.motion.speed * dt : 0; p.x += Math.cos(this.yaw) * s; p.z -= Math.sin(this.yaw) * s; if (floor) p.y = floor(p.x, p.z);
    this.show(p);
  }
  hide() { this.pool.fleet.hide(this.id); }
  /** Give the body back. */
  leave() { this.giveBack(); this.root.removeFromParent(); }
}

/** `who`: a name of looks.js CAST, or a look of your own. `at`: { x, y, z, yaw }, yaw 0 faces +X. */
export function placePerson(cast, who, { x, y = 0, z, yaw = 0 }) {
  if (!cast?.fleet?.ready) return null;
  const b = new CastPerson(cast, -1);
  if (!b.dressAs(who)) { b.root.removeFromParent(); return null; }
  return b.put(x, y, z, yaw);
}
