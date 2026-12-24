/**
 * Real people on the sand (2026-12-22). beach.js places its bathers and draws them as plain figures, right for a dot 200 m off.
 * Down there the street's own bodies stand idle, so whoever is near you on the sand borrows one: same place, same stroll, now
 * with a face, clothes, a proper walk and small habits. crowd.js moves them (`p.scene`), so rounds, fists and bumpers find them;
 * a shot, a fall or a fright makes an ordinary pedestrian of them, who runs. Nothing is built or drawn that was not there.
 */
import { beachLook } from '../world/looks.js';

const NEAR = 70, FAR = 85, MOST = 60;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class BeachPeople {
  constructor(crowd, folk, hide) { this.crowd = crowd; this.folk = folk; this.hide = hide; this.on = []; this.t = 0; }

  #lend(k, you) {
    const q = this.folk[k], C = this.crowd, p = C.stepOut(q.x, q.z, -q.heading, you); if (!p) return false;
    const i = C.people.indexOf(p), B = C.bodies;
    if (B?.fleet?.dress && B.ids) { const id = B.ids[i], v = B.fleet.variant[id]; B.fleet.dress(id, v, k + 11, beachLook(B.fleet.variants[v].name, k + 11)); }      // the same clothes every time you come by
    const scene = { kind: 'beach', q, p, i, k, under: (car) => Math.hypot(car.x - p.x, car.z - p.z) < 1.7, leave: () => this.#free(scene, true) };
    Object.assign(p, { scene, want: 0, dir: 0, posture: 'normal', lift: q.y, up: 0, lean: 0, headYaw: 0, headNod: 0, pin: false, panic: 0, watch: 0 });
    q.lent = true; this.hide(k); this.on.push(scene); if (B) B.habits[i].wait = 2 + Math.random() * 8;
    return true;
  }

  /** `ran`: they stay, as somebody on foot who has had a fright; else the body goes back and the figure stands in. */
  #free(s, ran) {
    const { p, q, i } = s; this.on = this.on.filter((o) => o !== s); if (p.scene !== s) { q.lent = false; return; }
    p.scene = null; p.posture = null; this.crowd.bodies?.unstage(i);
    if (ran) { q.away = true; p.lift = 0; if (!p.down) { p.panic = Math.max(p.panic, 5); p.speed = 1.4; } } else { p.live = false; this.crowd.gone(i); q.lent = false; }
  }

  update(dt, you) {
    for (const s of [...this.on]) {
      const { p, q } = s, d = Math.hypot(p.x - you.x, p.z - you.z);
      if (p.scene !== s || !p.live) { q.lent = false; this.#free(s, false); continue; }
      if (p.down || p.panic > 0) { this.#free(s, true); continue; }
      if (d > FAR) { q.x = p.x; q.z = p.z; this.#free(s, false); continue; }
      /* beach.js turns q.heading; they turn as fast as people do, and q follows the body that is really there */
      const turn = wrap(-q.heading - p.yaw); p.yaw += Math.max(-2.2 * dt, Math.min(2.2 * dt, turn));
      p.want = q.speed && Math.abs(turn) < 0.9 ? Math.max(0.7, q.speed) : 0; p.lift = q.y; q.x = p.x; q.z = p.z;
      const look = d < 4 ? wrap(Math.atan2(-(you.z - p.z), you.x - p.x) - p.yaw) : 0; p.headYaw += ((Math.abs(look) < 1.3 ? look : 0) - p.headYaw) * Math.min(1, dt * 4);      // you walk by, they look up
    }
    if ((this.t -= dt) > 0) return; this.t = 0.3;
    let free = 3;                                                                          // three a time: nobody notices, no frame pays
    for (let k = 0; k < this.folk.length && free > 0 && this.on.length < MOST; k++) {
      const q = this.folk[k], d = Math.hypot(q.x - you.x, q.z - you.z);
      if (q.away && d > 160) { q.away = false; q.lent = false; [q.x, q.z] = q.home; }
      if (!q.lent && d < NEAR) { if (!this.#lend(k, you)) break; free--; }
    }
  }
}
