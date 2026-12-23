import { SwimBody } from './swim.js';
import { Mesh } from 'three';
import { HumanOfficer } from '../world/officerHuman.js';
import { uniform } from '../world/looks.js';
import { Habits, HABIT_NAMES, handsFree } from './habits.js';

/**
 * The player on the crowd's bodies (2026-12-22): motion-captured walking,
 * running and sprinting at the speed onfoot.js moves you, both hands on the
 * weapon, the sights where the camera looks. character.js hands over to it
 * once the bodies are in; the old rig stands in until then, and `?oldhero`
 * keeps it. The wardrobe's colours and body choice still apply.
 */
const BODY = ['leo', 'emma', 'marcus', 'amara', 'marcus', 'andre'];       // streetStyle.js STYLES, in order
const CUT = [                                                              // and how each is cut; the colours are the wardrobe's
  { topKind: 'jacket', hairStyle: 'short' }, { topKind: 'jacket' }, { topKind: 'shirt', shoeKind: 'leather' }, { topKind: 'hoodie', gear: 'hood' }, { topKind: 'suit', bottomKind: 'tailored', shoeKind: 'leather' }, { topKind: 'print', hairStyle: 'crew' },
];
export class Hero extends HumanOfficer {
  /** From the wardrobe: { body, jacket, pants, hair, shoes }. */
  wearStyle(style) {
    const key = JSON.stringify(style);
    if (key === this.styleKey && this.id >= 0) return true;
    this.styleKey = key;
    if (!this.dressAs(BODY[style.body] ?? 'leo', 11, { ...uniform(BODY[style.body] ?? 'leo', 0), size: 1, long: true, shoeKind: 'trainers', accent: '#e4e0d6', ...CUT[style.body], skin: style.skin, trim: style.trim, hat: style.shades ? 'shades' : undefined, top: style.jacket, bottom: style.pants, hair: style.hair, shoe: style.shoes })) return false;
    this.motion.follow = true;                       // your feet do what your keys do: no easing on top of onfoot.js's
    const M = this.motion;                           // you stand with your hands free: no phone, no folded arms
    M.idleSet = M.idleSet.filter((c) => handsFree(c.name)); if (!M.idleSet.includes(M.idle)) M.idle = M.idleSet[0];
    this.yaw ??= 0;
    if (this.habits?.who !== this.who) {
      const stand = this.stand ??= this.hook, H = this.habits = new Habits(this.who, 11);
      this.hook = (q, h) => { stand(q, h); if (this.over) this.over(q, h); else H.apply(q, h); };          // over whatever the body is doing; `over`: on a bicycle (cycling.js)
    }
    return true;
  }

  /** The next small natural movement, on request (H on foot). Its name, or null when your hands or feet are taken. */
  habit() {
    if (!this.idle) return null;
    const name = HABIT_NAMES[this.nth = ((this.nth ?? -1) + 1) % HABIT_NAMES.length];
    this.habits.start(name);
    return name;
  }

  /**
   * One frame. `m` is onfoot.js's motion: { aim, pitch, crouch, sit, swim, seat, vault },
   * `camYaw` the look, `armed` whether a gun is in hand, `raise` whether it was just fired.
   */
  drive(dt, x, y, z, yaw, speed, grounded, m, camYaw, armed, raise) {
    const M = this.motion, I = this.input, ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-r * dt));
    this.busy = Math.max(0, (this.busy || 0) - dt);
    if (this.busy > 0 && grounded) {                 // hands in the till: turned to it, whatever the camera does
      this.face = ease(this.face ?? 0, 1, 10); speed = 0;
    } else this.face = ease(this.face ?? 0, 0, 10);
    if (this.face > 0.01) yaw += Math.atan2(Math.sin(this.toward - yaw), Math.cos(this.toward - yaw)) * this.face;
    this.yaw = yaw;
    const seat = m?.seat || 0, vault = m?.vault || 0;
    const wet = !!m?.swim && !this.dying;
    this.air = ease(this.air, wet || (grounded && !vault && !seat) ? 0 : seat ? 0.9 * seat : 1, 14);
    this.sink = 0.42 * seat; this.beat += dt * 3.6;
    const W = this.water ??= new SwimBody(), hand = W.update(dt, wet, Math.abs(speed), !!m?.fast, m?.surface ?? 0.46, m?.turn ?? 0); if (hand && m.stroke) m.stroke(hand);
    if (this.dying && !M.busy) this.dying = false;
    I.speed = this.dying || m?.swim || seat || !grounded ? 0 : Math.abs(speed);
    I.dir = speed < 0 ? Math.PI : m?.aim > 0.05 && Math.abs(speed) > 0.2 ? Math.atan2(Math.sin(m.travel - yaw), Math.cos(m.travel - yaw)) : 0;
    I.turn = 0; I.posture = m?.sit ? 'sit' : m?.crouch ? 'crouch' : armed && (m?.aim > 0.05 || raise) || m?.fists ? 'guard' : 'normal';
    M.update(dt, I);
    const up = armed && (m?.aim > 0.05 || raise);
    const work = this.busy > 0;
    this.arms = work ? (this.job ? 'work' : 'bag') : m?.block && !armed ? 'block' : 'gun';
    this.fist = !!m?.fists;
    if (work && this.job) this.handsTo(this.at3(x, y, z), this.job.cash, this.job.hold, !!this.job.right);       // facing the clerk's side, the till is on your left
    if (!work) this.job = null;
    this.stoop = ease(this.stoop, work ? 1 : 0, 8);
    /* A pistol comes down off the chest at a run: only the aim, the low ready and long guns take both arms. */
    const hands = work || (this.arms === 'block' && !M.busy && !seat && !vault) ? 1 : m?.sit || this.dying || seat > 0.1 || (M.busy && !armed) ? 0 : wet ? 0 : !armed ? 0 : up || this.long || Math.abs(speed) < 4.2 ? 1 : 0.35;
    this.hold = ease(this.hold, hands, 12); this.up = ease(this.up, up ? 1 : 0, 16);
    this.recoil = ease(this.recoil, 0, 9); this.hurt = Math.max(0, (this.hurt || 0) - dt * 3);
    const p = -(m?.pitch || 0), a = camYaw - yaw, c = Math.cos(p);
    this.dir.set(Math.cos(a) * c, Math.sin(p) + this.recoil, -Math.sin(a) * c).normalize();
    if (work) this.dir.set(0.75, -0.65, 0);
    /* Left alone you fidget, like anybody: after six seconds of standing still with
       nothing in your hands. Any key, the sights or a knock takes the hand away. */
    this.idle = !this.over && grounded && !armed && !up && !work && !seat && !vault && !m?.swim && !m?.sit && !m?.crouch && !(m?.aim > 0.05) && !M.busy && !this.dying && !this.pack && !this.hurt && !m?.fists && Math.abs(speed) < 0.2;
    if (!this.idle && !this.habits.busy) this.habits.wait = Math.max(this.habits.wait, 6);
    this.habits.update(dt, this.idle, false, this.env);
    this.free = !up && !work; this.root.visible = !!this.pack; this.hand.visible = !wet && !m?.sit && !this.over;
    this.show(this.at3(x, y, z));
  }
  at3(x, y, z) { this._p ??= this.root.position.clone(); return this._p.set(x, y, z); }

  /** Which weapon is in hand decides the hold. */
  grip(mesh) { if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox(); this.long = mesh.geometry.boundingBox.max.x > 0.35; this.gun = mesh; }
  /** Hands into the till (or the bag, or a case) at yaw `toward`, for `s` seconds. */
  reach(toward, s) { this.toward = toward; this.busy = s; this.job = null; }
  /** The take on your back, while it is still hot. */
  carry(geo, mat) {
    if (!this.pack === !geo) return;
    if (this.pack) { this.pack.removeFromParent(); this.pack = null; return; }
    this.pack = new Mesh(geo, mat); this.pack.matrixAutoUpdate = false; this.pack.frustumCulled = false; this.pack.castShadow = true;
    this.root.add(this.pack);
  }
  /** A swing: game/fists.js says which arm and how fast; without a word it is left and right in turn. */
  strike(clip, rate = 1.5) { if (!clip) { this.left = !this.left; clip = this.left ? 'punch' : 'punch_l'; } this.motion.play(clip, { fade: 0.06, rate, out: 0.16 }); return 620; }
  fall() { this.dying = true; this.motion.play('fall_back', { fade: 0.08, rate: 1.1, hold: true }); return 1900; }
  rise() { this.dying = false; this.motion.reset(0); }
}
