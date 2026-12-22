import { HumanOfficer } from '../world/officerHuman.js';

/**
 * The player on the crowd's bodies (2026-12-22): motion-captured walking,
 * running and sprinting at the speed onfoot.js moves you, both hands on the
 * weapon, the sights where the camera looks. character.js hands over to it
 * once the bodies are in; the old rig stands in until then, and `?oldhero`
 * keeps it. The wardrobe's colours and body choice still apply.
 */
const BODY = ['leo', 'emma', 'marcus', 'amara', 'marcus', 'andre'];       // streetStyle.js STYLES, in order
export class Hero extends HumanOfficer {
  /** From the wardrobe: { body, jacket, pants, hair, shoes }. */
  wearStyle(style) {
    const key = JSON.stringify(style);
    if (key === this.styleKey && this.id >= 0) return true;
    this.styleKey = key;
    if (!this.dressAs(BODY[style.body] ?? 'leo', 11, { top: style.jacket, bottom: style.pants, hair: style.hair, shoe: style.shoes })) return false;
    this.motion.follow = true;                       // your feet do what your keys do: no easing on top of onfoot.js's
    this.yaw ??= 0;
    return true;
  }

  /**
   * One frame. `m` is onfoot.js's motion: { aim, pitch, crouch, swim, seat, vault },
   * `camYaw` the look, `armed` whether a gun is in hand, `raise` whether it was just fired.
   */
  drive(dt, x, y, z, yaw, speed, grounded, m, camYaw, armed, raise) {
    const M = this.motion, I = this.input, ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-r * dt));
    this.yaw = yaw;
    const seat = m?.seat || 0, vault = m?.vault || 0;
    this.air = ease(this.air, grounded && !vault && !seat ? 0 : seat ? 0.9 * seat : 1, 14);
    this.sink = 0.42 * seat; this.swim = ease(this.swim, m?.swim ? 1 : 0, 6); this.beat += dt * (m?.fast ? 5.7 : 3.6);
    if (this.dying && !M.busy) this.dying = false;
    I.speed = this.dying || m?.swim || seat || !grounded ? 0 : Math.abs(speed);
    I.dir = speed < 0 ? Math.PI : m?.aim > 0.05 && Math.abs(speed) > 0.2 ? Math.atan2(Math.sin(m.travel - yaw), Math.cos(m.travel - yaw)) : 0;
    I.turn = 0; I.posture = m?.crouch ? 'crouch' : armed && (m?.aim > 0.05 || raise) ? 'guard' : 'normal';
    M.update(dt, I);
    const up = armed && (m?.aim > 0.05 || raise);
    this.arms = this.swim > 0.4 ? 'swim' : 'gun';
    /* A pistol comes down off the chest at a run: only the aim, the low ready and long guns take both arms. */
    const hands = this.dying || seat > 0.1 || (M.busy && !armed) ? 0 : m?.swim ? 1 : !armed ? 0 : up || this.long || Math.abs(speed) < 4.2 ? 1 : 0.35;
    this.hold = ease(this.hold, hands, 12); this.up = ease(this.up, up ? 1 : 0, 16);
    this.recoil = ease(this.recoil, 0, 9); this.hurt = Math.max(0, (this.hurt || 0) - dt * 3);
    const p = -(m?.pitch || 0), a = camYaw - yaw, c = Math.cos(p);
    this.dir.set(Math.cos(a) * c, Math.sin(p) + this.recoil, -Math.sin(a) * c).normalize();
    this.free = !up; this.root.visible = false;
    this.show(this.at3(x, y, z));
  }
  at3(x, y, z) { this._p ??= this.root.position.clone(); return this._p.set(x, y, z); }

  /** Which weapon is in hand decides the hold. */
  grip(mesh) { if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox(); this.long = mesh.geometry.boundingBox.max.x > 0.35; this.gun = mesh; }
  strike() { this.left = !this.left; this.motion.play(this.left ? 'punch' : 'punch_l', { fade: 0.07, rate: 1.5 }); return 620; }
  fall() { this.dying = true; this.motion.play('fall_back', { fade: 0.08, rate: 1.1, hold: true }); return 1900; }
  rise() { this.dying = false; this.motion.reset(0); }
}
