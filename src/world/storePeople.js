import { HumanOfficer } from './officerHuman.js';
import { uniform } from './looks.js';
import { buildWeaponMesh } from '../game/weapons.js';

/** The clerk and the shoppers of a store (game/robbery.js), on the crowd's bodies. */
const CLERKS = ['raj', 'yuki', 'walter', 'priya', 'kenji'], SHOPS = ['ruth', 'omar', 'amara', 'leo', 'emma', 'andre'];
const APRON = { market: '#1c7a41', jewel: '#1d2129', liquor: '#6b2430' };

export class StoreBody extends HumanOfficer {
  #draw(on) {
    if (on === !!this.gun) return;
    if (on) { this.gun = buildWeaponMesh('pistol'); this.hand.add(this.gun); this.up = 0; } else { this.gun.removeFromParent(); this.gun = null; }
  }
  disarm() { this.#draw(false); }
  /** Gone for now, and not to be seen. */
  away() { this.root.visible = false; this.yaw = null; this.pool.fleet.hide(this.id); this.motion.reset(0); }

  /** pose: 'gun' | 'idle' | 'pick' (with `work`) | 'up' | 'bag' | 'cower' | 'fall'. `p` is { x, y, z, yaw }; (ax, az) is what they look at. `speed` is asked for, the one they really go at comes back. */
  act(dt, p, pose, ax, az, work = null, speed = 0) {
    const m = this.motion, I = this.input, down = pose === 'fall', near = (a, b, s) => a + (b - a) * Math.min(1, dt / s);
    if (this.yaw === null) this.yaw = p.yaw;
    if (!down) this.yaw += Math.atan2(Math.sin(p.yaw - this.yaw), Math.cos(p.yaw - this.yaw)) * (1 - Math.exp(-7 * dt));
    if (down !== this.dying) { this.dying = down; if (down) m.play('fall_back', { fade: 0.1, rate: 1.3, hold: true }); else m.release(); }
    I.speed = down ? 0 : speed; I.dir = 0; I.turn = 0; I.posture = pose === 'cower' ? 'crouch' : pose === 'gun' && speed ? 'guard' : 'normal';
    m.update(dt, I);
    if (pose === 'up' || pose === 'bag' || pose === 'cower') this.arms = pose;
    this.#draw(pose === 'gun');
    if (pose === 'gun') this.arms = 'gun';
    if (work) { this.arms = 'work'; this.handsTo(p, work.cash, work.hold, true); }
    this.stoop = near(this.stoop, work ? work.stoop ?? 0.7 : 0, 0.2);
    this.hold = near(this.hold, !down && pose !== 'idle' ? 1 : 0, 0.16);
    this.beat += dt; this.recoil = near(this.recoil, 0, 0.12); this.up = pose === 'gun' ? near(this.up, 1, 0.3) : 0; this.free = pose === 'idle';
    const dx = ax - p.x, dz = az - p.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw), d = Math.hypot(dx, dz) || 1;
    this.dir.set((dx * c - dz * s) / d, pose === 'bag' ? -0.75 : 0, (dx * s + dz * c) / d);
    if (pose === 'gun') this.dir.y += this.recoil;
    this.root.visible = pose === 'gun' || this.kit === true;
    this.show(p); return m.speed;
  }
}

/** `make` and `free` for Robbery.useBodies. */
export function storeBodies(officers, max = 3) {        // the clerk and two customers of its own; the rest are lent (main.js)
  const slots = Array.from({ length: max }, () => null);
  return {
    /** How many may be out at once from now on. */
    grow(n) { while (slots.length < n) slots.push(null); },
    make(role, seed, kind = 'market') {
      const i = slots.indexOf(null);
      if (i < 0) return null;
      const b = new StoreBody(officers, i), list = role === 'clerk' ? CLERKS : SHOPS;
      if (!b.dressAs(list[seed % list.length], seed, role === 'clerk' ? uniform(list[seed % list.length], seed, { top: APRON[kind] }) : {})) { b.root.removeFromParent(); return null; }
      b.takeOver(null, null); b.beat = seed % 7;
      return (slots[i] = b);
    },
    free(b) { b.disarm(); b.giveBack(); b.root.removeFromParent(); slots[slots.indexOf(b)] = null; },
  };
}
