import * as THREE from 'three';
import { mulberry32 } from '../core/rng.js';
import { CAST, uniform, wear } from './looks.js';
import { HumanMotion, motionInput } from '../game/humanMotion.js';

/**
 * Police on the crowd's bodies (2026-12-22): one HumanFleet person in uniform
 * colours, legs and torso from the motion capture, both arms solved onto the
 * weapon. Cap (or helmet), vest and belt are pieces of the fleet (humanParts.js). The same
 * contract as SkinnedOfficer (takeOver / sync / kick / giveBack), so traffic.js
 * and roadblock.js do not know which one they were handed; officerPool() deals
 * these first and falls back to the old rig until they are in.
 *
 * Cost per officer: no draw of their own (it was three, until 2026-12-23).
 * The rig it replaces is 9 draws and a mixer.
 */

const NAVY = '#26375c', TROUSERS = '#1c2230', BLACK = '#16181d', SWAT = '#23262c';
const WHO = ['marcus', 'andre', 'emma', 'leo'];   // plain tops: a uniform shirt over anything else reads as fancy dress

/* ------------------------------------------------------------------ arms: pure, tested */

/** Elbow for a shoulder at `s` reaching `t` with bones a, b; `pole` is the way the elbow points. */
export function elbowOf(s, t, a, b, pole, out = new THREE.Vector3()) {
  const d = _d.subVectors(t, s), far = (a + b) * 0.995, L = Math.min(Math.max(d.length(), Math.abs(a - b) + 1e-3), far);
  d.normalize();
  const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x));
  _n.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
  return out.copy(s).addScaledVector(d, x).addScaledVector(_n, h);
}
const _e = new THREE.Vector3(), off3 = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3();

/** The way from an officer at yaw `yaw` to a point, in his own frame: +X ahead, -Z his left. */
export function towards(dx, dy, dz, yaw, out = new THREE.Vector3()) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return out.set(dx * c - dz * s, dy, dx * s + dz * c).normalize();
}

/* ------------------------------------------------------------------ one officer */
const REST = { L: new THREE.Vector3(0, 0, -1), R: new THREE.Vector3(0, 0, 1) }, ONE = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0);
const CHAIN = [0, 1, 2, 3], Z = new THREE.Vector3(0, 0, 1);
const PACK = new THREE.Matrix4().compose(new THREE.Vector3(-0.115, -0.05, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.7, 0, Math.PI / 2)), new THREE.Vector3(0.85, 0.85, 1.05));   // a duffel slung across the back
const LEAP = [[14, 1.0, -1.25], [18, 0.15, -0.85]];        // in the air: left knee up, right leg trailing
const Qs = Array.from({ length: 8 }, () => new THREE.Quaternion()), Vs = Array.from({ length: 8 }, () => new THREE.Vector3());
const _yq = new THREE.Quaternion(), _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
const POSTURE = { crouch: 'crouch', peek: 'crouch', cuff: 'normal', aim: 'guard', idle: 'guard', walk: 'guard' };

export class HumanOfficer {
  constructor(pool, slot) {
    this.pool = pool; this.slot = slot; this.id = -1;
    this.root = new THREE.Group(); this.root.visible = false; pool.scene.add(this.root);
    this.gripQ = new THREE.Quaternion(); this.arms = 'gun'; this.gun = null; this.hold = this.up = this.recoil = this.hurt = this.speed = 0; this.dying = this.long = false; this.yaw = null;
    this.stoop = this.air = this.swim = this.sink = this.beat = 0;      // hero.js and storePeople.js drive these
    this.hand = new THREE.Group(); this.root.add(this.hand);
    this.at = { chest: new THREE.Matrix4(), grip: new THREE.Vector3() };
    this.dir = new THREE.Vector3(1, 0, 0); this.input = motionInput(); this.hidden = []; this.lastSync = 0;
    this.hook = (q, h) => this.#pose(q, h);
  }

  wear(seed, swat) {
    const name = WHO[Math.floor(mulberry32(seed * 977 + 5)() * WHO.length)];
    return this.dressAs(name, seed, uniform(name, seed, { topKind: 'shirt', top: swat ? SWAT : NAVY, bottom: swat ? SWAT : TROUSERS, bottomKind: 'cargo', shoeKind: 'boots', shoe: BLACK, accent: BLACK, trim: BLACK, long: true, hat: swat ? 'helmet' : 'policeCap', gear: swat ? 'swatKit' : 'policeKit' }));
  }

  /**
   * Any of the twelve bodies in any colours; or somebody in particular:
   * `dressAs('mika')`, one of looks.js CAST, or `dressAs({ body: 'leo', ... })`,
   * a look written the same way.
   */
  dressAs(name, seed = 1, colours) {
    const look = typeof name === 'object' ? name : CAST[name];
    if (look) { name = look.body; colours = { ...wear(look), ...colours }; }
    const f = this.pool.fleet, v = f.variants.findIndex((p) => p.name === name), who = this.who = f.variants[v];
    if (this.id < 0) { this.id = f.spawn(v, seed); if (this.id < 0) return false; }
    f.dress(this.id, v, seed, colours);
    this.slim = who.sex === 'f' ? 0.93 : 1;
    this.motion = new HumanMotion(this.pool.lib, seed, { style: name === 'ruth' || name === 'walter' ? 'old' : who.sex === 'f' ? 'woman' : 'man', hip: who.hipHeight });
    return true;
  }

  takeOver(joints, gun) {
    this.hidden.length = 0;
    for (const m of Object.values(joints || {})) if (m?.isMesh && m.visible) { m.visible = false; this.hidden.push(m); }
    this.gun = gun ?? null; this.long = false;
    if (gun) {
      if (!gun.geometry.boundingBox) gun.geometry.computeBoundingBox();
      this.long = gun.geometry.boundingBox.max.x > 0.35;        // held at the shoulder, not at arm's length
      this.home = gun.parent; this.gunPos = gun.position.clone(); this.gunRot = gun.rotation.clone(); this.hand.add(gun); gun.position.set(0, 0, 0); gun.rotation.set(0, 0, 0);
    }
    this.up = 0; this.hold = gun ? 1 : 0; this.recoil = 0; this.hurt = 0; this.speed = 0; this.dying = false; this.prev = null; this.yaw = null;
    this.motion.reset(0); this.lastSync = performance.now();
  }

  giveBack() {
    for (const m of this.hidden) m.visible = true;
    this.hidden.length = 0;
    if (this.gun && this.gun.parent === this.hand && this.home) { this.home.add(this.gun); this.gun.position.copy(this.gunPos); this.gun.rotation.copy(this.gunRot); }
    this.gun = this.home = null; this.root.visible = false;
    if (this.id >= 0) { this.pool.fleet.release(this.id); this.id = -1; }
  }

  kick(k = 0.15) { this.recoil = Math.min(0.3, this.recoil + k); }

  /** One frame: `group` says where he stands, `pose` is traffic.js's word for what he does, (ax, ay, az) is what he aims at. */
  sync(dt, group, pose, ax, ay, az, hurt = 0) {
    this.lastSync = performance.now();
    const f = this.pool.fleet, P = group.position, m = this.motion, I = this.input;
    this.root.visible = group.visible;
    if (!group.visible) { f.hide(this.id); return; }
    const down = pose === 'fall', near = (a, b, s) => a + (b - a) * Math.min(1, dt / s);
    const yaw = down && this.yaw !== null ? this.yaw : group.rotation.y;
    if (this.yaw === null) this.yaw = yaw;
    this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * (1 - Math.exp(-10 * dt));

    // his ground speed is measured: traffic.js moves him. A jump (just deployed) is not a sprint
    let v = 0, dir = 0;
    if (this.prev && dt > 1e-4) {
      const dx = P.x - this.prev.x, dz = P.z - this.prev.z, d = Math.hypot(dx, dz);
      if (d < 1 && d > 1e-4) { v = d / dt; dir = Math.atan2(-dz, dx) - this.yaw; }
    }
    (this.prev ??= new THREE.Vector3()).copy(P);
    this.speed = near(this.speed, v, 0.12);
    I.speed = down ? 0 : this.speed; I.dir = Math.atan2(Math.sin(dir), Math.cos(dir)); I.turn = 0;
    I.posture = down ? 'normal' : this.speed > 0.4 ? 'guard' : POSTURE[pose] ?? 'guard';
    if (down && !this.dying) { this.dying = true; m.play('fall_back', { fade: 0.1, rate: 1.3, hold: true }); }
    m.update(dt, I);

    this.arms = pose === 'cuff' ? 'cuff' : 'gun';
    this.up = near(this.up, !down && (pose === 'peek' || pose === 'aim') ? 1 : 0, 0.14);
    this.hold = near(this.hold, !down && (this.gun || pose === 'cuff') ? 1 : 0, 0.12);
    this.recoil = near(this.recoil, 0, 0.12); this.hurt = Math.max(0, Math.min(1, hurt / 0.35));
    if (!down) towards(ax - P.x, ay - P.y - 1.35, az - P.z, this.yaw, this.dir);
    this.dir.y += this.recoil;
    this.show(P);
  }

  /** Both hands to two points in the world: `cash` for the busy one, `hold` for the one that steadies the bag. */
  handsTo(P, cash, hold, cashRight) {
    this.goal ??= [new THREE.Vector3(), new THREE.Vector3()]; this.cashRight = cashRight;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), k = this.pool.fleet.sizeOf(this.id) || 1;
    [cash, hold].forEach((g, i) => { const x = g[0] - P.x, z = g[2] - P.z; this.goal[i].set((x * c - z * s) / k, (g[1] - P.y) / k, (x * s + z * c) / k); });
  }

  /** Everything above decided how he stands: put the body and the weapon there. */
  show(P) {
    const f = this.pool.fleet, m = this.motion;
    f.setHands(this.id, this.fist ? 1 : this.hold > 0.5 && this.arms === 'gun' ? 0.85 : 0.3);
    f.setHook(this.id, this.hook);
    f.setPose(this.id, P.x, P.y, P.z, this.yaw, this.pool.clips[m.clipA], m.timeA, this.pool.clips[m.clipB], m.timeB, m.mix);

    // the weapon follows the bones the hook has just worked out
    f.jointsOf(this.id);
    const k = f.sizeOf(this.id);
    _w.compose(P, _yq.setFromAxisAngle(UP, this.yaw), Vs[7].set(k, k, k));
    if (this.pack) { this.pack.matrix.multiplyMatrices(_w, this.at.chest).multiply(PACK); this.pack.matrixWorldNeedsUpdate = true; }
    this.hand.position.copy(this.at.grip).applyMatrix4(_w);
    this.hand.quaternion.copy(this.gripQ).premultiply(_yq);
  }

  /** The fleet's hook: `q` 24 local quaternions, `h` the hips, in the body's own frame. */
  #pose(q, h) {
    const off = this.who.offsets, G = Qs[0], pos = Vs[0].fromArray(h), t = Qs[1], v = Vs[1];
    const local = (j) => t.fromArray(q, j * 4).normalize();
    if (this.stoop > 0.01) for (const j of [1, 2]) local(j).premultiply(Qs[2].setFromAxisAngle(Z, -0.17 * this.stoop)).toArray(q, j * 4);      // over the counter
    if (this.hurt > 0) { local(2).premultiply(Qs[2].setFromAxisAngle(Vs[2].set(0, 0, 1), 0.35 * this.hurt)).toArray(q, 8); }
    if (this.air > 0.01) for (const [j, thigh, shin] of LEAP) { local(j).premultiply(Qs[2].setFromAxisAngle(Z, thigh * this.air)).toArray(q, j * 4); local(j + 1).premultiply(Qs[2].setFromAxisAngle(Z, shin * this.air)).toArray(q, j * 4 + 4); }
    if (this.sink > 0) h[1] -= this.sink;
    if (this.swim > 0.01) {
      h[1] += (0.45 - h[1]) * this.swim; local(0).premultiply(Qs[2].setFromAxisAngle(Z, -1.25 * this.swim)).toArray(q, 0);
      for (const [j, s] of [[14, 1], [18, -1]]) local(j).premultiply(Qs[2].setFromAxisAngle(Z, 0.3 * s * Math.sin(this.beat * 2) * this.swim)).toArray(q, j * 4);
    }
    pos.fromArray(h);
    G.identity();
    for (const j of CHAIN) { if (j) pos.add(v.fromArray(off[j]).applyQuaternion(G)); G.multiply(local(j)); }
    this.at.chest.compose(pos, G, Vs[2].set(this.slim, this.slim, this.slim));

    // where the hands go: the sights up on the target, or the weapon held low across the body
    const dir = this.point ??= new THREE.Vector3(1, 0, 0), chest = Vs[3].copy(pos), long = this.long;
    dir.set(0.8, -0.62, -0.3).lerp(this.dir, this.up).normalize();
    const grip = Vs[4], reach = long ? 0.3 : 0.47;
    const arms = this.arms;
    grip.set(chest.x + 0.35, chest.y - 0.06, 0.05).lerp(Vs[2].set(chest.x, chest.y + (long ? 0.2 : 0.27), long ? 0.13 : 0.03).addScaledVector(this.dir, reach), this.up);
    if (this.hold > 0.01 || this.gun) for (const side of ['R', 'L']) {
      const s = side === 'R' ? 1 : -1, J = side === 'R' ? 10 : 6, rest = REST[side];
      const Gs = Qs[2].copy(G).multiply(local(J));
      const sh = Vs[5].copy(pos).add(v.fromArray(off[J]).applyQuaternion(G)).add(v.fromArray(off[J + 1]).applyQuaternion(Gs));
      const goal = Vs[6].copy(grip);
      if (arms === 'cuff') goal.set(h[0] + 0.42, h[1] + 0.12, 0.08 * s);
      else if (arms === 'up') { goal.set(chest.x + 0.12, chest.y + 0.52, 0.36 * s); dir.set(0.1, 1, 0.15 * s).normalize(); }
      else if (arms === 'work') { goal.copy(this.goal[(s > 0) === (this.cashRight !== false) ? 0 : 1]); dir.set(0.62, -0.78, 0).normalize(); }
      else if (arms === 'block') { goal.set(chest.x + 0.3, chest.y + 0.27, 0.1 * s); dir.set(0.25, 1, -0.25 * s).normalize(); }      // forearms up in front of the face (game/fists.js)
      else if (arms === 'cower') { goal.set(chest.x + 0.2, chest.y + 0.46, 0.13 * s); dir.set(-0.5, 0.8, -0.4 * s).normalize(); }
      else if (arms === 'bag') { const w = Math.sin(this.beat * 5 + s); goal.set(chest.x + 0.44 + 0.06 * w, h[1] + 0.13 + 0.05 * Math.cos(this.beat * 5 + s), 0.13 * s + 0.05 * w); dir.set(0.9, -0.4, 0); }
      else if (arms === 'swim') { const a = this.beat + (s > 0 ? 0 : Math.PI); goal.copy(sh).add(v.set(Math.cos(a) * 0.5, Math.sin(a) * 0.42 - 0.05, 0.14 * s)); dir.subVectors(goal, sh).normalize(); }
      else if (s < 0) goal.addScaledVector(dir, long ? 0.24 : 0.02).add(v.set(0, long ? -0.01 : -0.03, long ? 0 : -0.035));
      goal.addScaledVector(dir, -0.07);                     // the wrist is a palm behind the grip
      const a = Math.abs(off[J + 2][2]), b = Math.abs(off[J + 3][2]);
      const elbow = elbowOf(sh, goal, a, b, v.set(-0.25, arms === 'up' ? -0.5 : -1, (arms === 'up' ? 1 : 0.55) * s), Vs[7]);
      const swing = (Gp, to, j) => {                          // -> this bone's new rotation in the body frame
        const now = local(j), want = Qs[4].copy(Gp).invert().multiply(Qs[5].setFromUnitVectors(rest, to));
        now.slerp(want, this.hold).toArray(q, j * 4);
        return Gp.multiply(now);
      };
      const Ga = swing(Gs, v.subVectors(elbow, sh).normalize(), J + 1);
      const bend = _e.copy(off3.fromArray(off[J + 2]).applyQuaternion(Ga)).add(sh);        // where the elbow really is
      const Gf = swing(Ga, v.subVectors(goal, elbow).normalize(), J + 2);
      const roll = Qs[6].setFromAxisAngle(X, s > 0 ? 1.45 : long ? -2.6 : -1.45), flat = Qs[5].setFromUnitVectors(rest, X);
      const want = Qs[4].copy(Gf).invert().multiply(Qs[7].setFromUnitVectors(X, dir)).multiply(roll).multiply(flat);
      const Gh = local(J + 3).slerp(want, this.hold);
      Gh.toArray(q, (J + 3) * 4);
      /* The weapon is in the right hand wherever the arm really is: at a run
         the arm only half follows the aim, and the gun used to stay on the aim. */
      if (s > 0) {
        const Gw = Qs[4].copy(Gf).multiply(Gh);
        grip.copy(bend).add(v.fromArray(off[J + 3]).applyQuaternion(Gf)).add(v.set(0, 0, 0.07).applyQuaternion(Gw));
        this.at.grip.copy(grip); this.gripQ.copy(Gw).multiply(flat.invert()).multiply(roll.invert());
      }
    }

    // the head stays on the target whatever the shoulders do
    const Gn = Qs[2].copy(G).multiply(local(4));
    if (!this.dying && !this.swim && !this.free) {
      const look = Qs[4].copy(Gn).invert().multiply(Qs[5].setFromUnitVectors(X, v.set(1, this.dir.y * 0.7, this.dir.z * 0.6).normalize()));
      local(5).slerp(look, 0.8).toArray(q, 20);
    }
  }
}

/** Up to `max` of them, on the crowd's fleet. */
export class HumanOfficers {
  constructor(scene, people, max = 8) {
    this.scene = scene; this.fleet = people.fleet; this.lib = people.lib; this.clips = people.clips;
    this.slots = Array.from({ length: max }, (_, i) => new HumanOfficer(this, i));
    this.busy = new Array(max).fill(false);
  }
  acquire(seed = 1, swat = false) {
    let i = this.busy.indexOf(false);
    if (i < 0) { i = this.slots.findIndex((o) => performance.now() - o.lastSync > 2000); if (i < 0) return null; this.slots[i].giveBack(); }   // one nobody released
    if (!this.slots[i].wear(seed, swat)) return null;
    this.busy[i] = true;
    return this.slots[i];
  }
  release(o) { o.giveBack(); this.busy[o.slot] = false; return null; }
}
