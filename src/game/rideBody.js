import * as THREE from 'three';
import { elbowOf } from '../world/officerHuman.js';
import { BIKES, HIP_UP, PEDAL_H, ankleOver, ankling, gripAt, legOf, pedalAt, saddleFor } from '../vehicle/bikeSpecs.js';

/**
 * A person on a bicycle (2026-12-22), by inverse kinematics, in the hook the
 * HumanFleet runs over whatever clip is playing. No clip of cycling exists in
 * the capture library, and none could fit three bikes and twelve bodies: here
 * the feet are ON the pedals and the fists ON the grips because the pose is
 * worked out from them.
 *
 *   const body = new RideBody(fleet.variants[v], fleet.sizeOf(id), 'city');
 *   body.bike = { lean, pitch, steer, crank };          // bicycle.js's own object will do
 *   body.on = 0..1      beside the bike .. astride it, left foot down (the leg goes over on the way)
 *   body.foot = 0..1    both feet on the pedals .. left foot on the ground
 *   body.stand = 0..1   in the saddle .. standing on the pedals
 *   body.stunt = { squat, back, free, fly, aside }     0..1 each (aside -1..1): bent low, hung off the back, hands off the
 *                       bars and out, the superman (legs out behind), staying upright over a bike laid flat. Null: none of it
 *   body.weight 1..0    let go of the pose (thrown off); `aside` 0 then, so the clip takes over where the bike is
 *   fleet.setPose(id, bike.x, bike.y, bike.z, bike.yaw, idle, t); fleet.setHook(id, (q, h) => body.apply(q, h));
 *
 * Everything is solved in the bike's own frame, in units of this body (metres
 * over its size), and only at the end is the whole person leant and pitched
 * with the bike. tools/sense/ride.mjs measures the result.
 */
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const v3 = (n) => Array.from({ length: n }, () => new THREE.Vector3()), q4 = (n) => Array.from({ length: n }, () => new THREE.Quaternion());
const [hip, chest, sh, wrist, elbow, knee, ank, a, b, c, d, pole, hipL, hipR, ankL, ankR, gl] = v3(17), [G0, G, L, Li, qa, qb, qc, Gs, Gu, Gf, Gh, idle] = q4(12), M = new THREE.Matrix4();
const grip = { at: [0, 0, 0], in: [0, 0, 0], out: [0, 0, 0] }, P = [0, 0, 0], A = [0, 0, 0];
const s01 = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); }, mix = (p, r, t) => p + (r - p) * t;

/* Getting on, as places to pass: [when, x, y, z], metres; y of a hip is a share of standing height. The left foot never moves. */
const PATH = {
  through: {                                                 // the leg goes through, in front of the saddle
    hip: [[0, 0.0, 1, -0.3], [0.35, 0.0, 1, -0.31], [0.62, 0.03, 1, -0.22], [0.82, 0.06, 1, -0.12]],
    foot: [[0, 0.03, 0.0, -0.21], [0.3, 0.06, 0.34, -0.22], [0.52, 0.13, 0.55, -0.1], [0.72, 0.15, 0.55, 0.13]],
    turn: [[0, 0], [1, 0]], trunk: [[0, 0.1], [0.45, 0.3], [1, 0.22]],
  },
  over: {                                                    // the leg goes round behind it
    hip: [[0, -0.04, 1, -0.3], [0.25, 0.0, 1, -0.32], [0.48, 0.05, 0.985, -0.29], [0.66, 0.05, 0.985, -0.2], [0.85, 0.06, 1, -0.12]],
    foot: [[0, -0.02, 0.0, -0.21], [0.24, -0.38, 0.32, -0.25], [0.45, -0.66, 0.82, -0.12], [0.62, -0.62, 0.82, 0.16], [0.82, -0.18, 0.5, 0.26]],
    turn: [[0, 0], [0.24, -0.1], [0.45, -0.55], [0.62, -0.5], [0.85, -0.1], [1, 0]], trunk: [[0, 0.1], [0.28, 0.35], [0.5, 0.72], [0.65, 0.68], [1, 0.3]],
  },
};
/* a smooth curve through the keys, eased at both ends of the move only */
const along = (keys, t, out) => {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const p1 = keys[i], p2 = keys[i + 1], p0 = keys[i - 1] ?? p1, p3 = keys[i + 2] ?? p2, h = p2[0] - p1[0], u = Math.min(1, Math.max(0, (t - p1[0]) / h)), u2 = u * u, u3 = u2 * u;
  for (let k = 1; k < p1.length; k++) { const m1 = p2[0] - p0[0] ? ((p2[k] - p0[k]) / (p2[0] - p0[0])) * h * (p0 === p1 ? 0 : 1) : 0, m2 = p3[0] - p1[0] ? ((p3[k] - p1[k]) / (p3[0] - p1[0])) * h * (p3 === p2 ? 0 : 1) : 0; out[k - 1] = (2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * p2[k] + (u3 - u2) * m2; }
  return out;
};
const K = [0, 0, 0];
export const FOOT_AT = [0.03, -0.33];                        // where the left foot goes down: x, z beside the bracket
export const CRANK_STOP = Math.PI / 2;                       // the cranks wait like this, right one forward, for getting on and pushing off

export class RideBody {
  constructor(who, size, kind) { this.fit(who, size, kind); this.on = 1; this.foot = this.stand = this.look = this.nod = this.t = 0; this.bike = { lean: 0, pitch: 0, steer: 0, crank: 0 }; }
  fit(who, size, kind) {
    this.who = who; this.size = size; this.kind = kind; const B = this.spec = BIKES[kind] ?? kind, l = this.leg = legOf(who); this.seat = saddleFor(B, l, size); this.tall = (l.a + l.b + l.ankle) * 0.985;
    this.reach = [0, 0]; for (const s of [0, 1]) this.reach[s] = this.#trunk(s);
  }
  /** How far this back has to come down for the arms to reach the grips with the elbows a little soft. */
  #trunk(standing) {
    const o = this.who.offsets, B = this.spec, k = this.size, arm = Math.abs(o[12][2]) + Math.abs(o[13][2]); this.#hipAt(standing, 0, hip); gripAt(B, 0, 1, grip); this.#wrist(1, wrist);
    let lo = -0.12, hi = 1.35;
    for (let i = 0; i < 16; i++) { const T = (lo + hi) / 2; this.#spine(T, 0, 0); this.#shoulder(1); if (sh.distanceTo(wrist) > arm * (standing ? 0.93 : 0.945)) lo = T; else hi = T; }
    return (lo + hi) / 2;
  }
  /** The trunk that brings the shoulders within reach of the grips from wherever the hips have gone. */
  #reachFrom(turn, roll, steer, most = 1.6) {
    const o = this.who.offsets, arm = (Math.abs(o[12][2]) + Math.abs(o[13][2])) * 0.95; gripAt(this.spec, steer, 1, grip); this.#wrist(1, wrist); a.copy(wrist); gripAt(this.spec, steer, -1, grip); this.#wrist(-1, wrist); const mid = this.mid ??= new THREE.Vector3(), one = this.one ??= new THREE.Vector3(); one.copy(a); mid.copy(wrist);
    let lo = -0.25, hi = most; for (let i = 0; i < 12; i++) { const T = (lo + hi) / 2; this.#spine(T, turn, roll); const far = Math.max(this.#shoulder(1).distanceTo(one), this.#shoulder(-1).distanceTo(mid)); if (far > arm) lo = T; else hi = T; }
    return (lo + hi) / 2;
  }
  #hipAt(stand, crank, out) {
    const B = this.spec, k = this.size, h = this.seat, bob = 0.012 * Math.cos(2 * crank);
    const up = (this.leg.a + this.leg.b + this.leg.ankle) * k * 0.92 + B.bb[1] - B.crank + PEDAL_H;      // standing on the lower pedal, that knee still soft
    out.set(mix(B.bb[0] + B.seatDir[0] * h, B.id === 'city' ? 0.02 : 0.05, stand), mix(B.bb[1] + B.seatDir[1] * h + HIP_UP * k, Math.max(up, B.bb[1] + B.seatDir[1] * h + HIP_UP * k - 0.03) + bob, stand), 0).multiplyScalar(1 / k);
  }
  /** Pelvis and back from `hip` (between the two hip joints): leaves chest, G (the chest's turn) and G0. */
  #spine(T, yaw, roll) {
    const o = this.who.offsets, l = this.leg, p = T * 0.42, r = (T - p) / 3;
    G0.setFromAxisAngle(Y, yaw).multiply(qa.setFromAxisAngle(X, roll)).multiply(qa.setFromAxisAngle(Z, -p));
    chest.copy(hip).sub(a.set(l.hipX, l.hipY, 0).applyQuaternion(G0)); G.copy(G0); this.root ??= new THREE.Vector3(); this.root.copy(chest);
    qb.setFromAxisAngle(Y, -yaw * 0.3 + (this.twist || 0)).multiply(qa.setFromAxisAngle(X, -roll * 0.33)).multiply(qa.setFromAxisAngle(Z, -r));
    for (const j of [1, 2, 3]) { chest.add(a.fromArray(o[j]).applyQuaternion(G)); G.multiply(qb); }
    this.back = (this.back ?? new THREE.Quaternion()).copy(qb);
  }
  #shoulder(s) { const o = this.who.offsets, J = s > 0 ? 10 : 6; Gs.copy(G).multiply(qa.setFromAxisAngle(Y, s * 0.12)); sh.copy(chest).add(a.fromArray(o[J]).applyQuaternion(G)).add(a.fromArray(o[J + 1]).applyQuaternion(Gs)); return sh; }
  /** The wrist behind a fist closed round the grip in `grip`; leaves the hand's turn in Gh. */
  #wrist(s, out) {
    const k = this.size; a.fromArray(grip.in); b.fromArray(grip.out).multiplyScalar(s); c.crossVectors(b, a);
    Gh.setFromRotationMatrix(M.makeBasis(a, c, b));
    return out.fromArray(grip.at).multiplyScalar(1 / k).addScaledVector(b, -s * 0.082).addScaledVector(c, 0.021 + this.spec.grip.rad);
  }
  /** Two-bone leg from `from` to the ankle `to`, knee towards `pole`; writes thigh, shin and foot. */
  #limb(q, w, j, from, to, foot) {
    const l = this.leg; b.subVectors(to, from); const L0 = b.length(), far = (l.a + l.b) * 0.998; if (L0 > far) to.copy(from).addScaledVector(b, far / L0); b.normalize();
    elbowOf(from, to, l.a, l.b, pole, knee); c.copy(pole).addScaledVector(b, -pole.dot(b)).normalize(); d.crossVectors(b, c).normalize();       // d: the hinge, the same for both bones
    const bone = (Gp, tip, base, out, i) => { a.subVectors(base, tip).normalize(); c.crossVectors(a, d); out.setFromRotationMatrix(M.makeBasis(c, a, d)); this.#put(q, i, qa.copy(Gp).invert().multiply(out), w); };
    bone(G0, knee, from, Gu, j); bone(Gu, to, knee, Gf, j + 1); this.#put(q, j + 2, qa.copy(Gf).invert().multiply(foot), w); this.#put(q, j + 3, qa.identity(), w);
  }
  #put(q, j, to, w) { if (w >= 1) to.toArray(q, j * 4); else idle.fromArray(q, j * 4).normalize().slerp(to, w).toArray(q, j * 4); }

  apply(q, h) {
    const B = this.spec, k = this.size, l = this.leg, bike = this.bike, on = Math.min(1, Math.max(0, this.on)), w = s01(on / 0.2) * (this.weight ?? 1), foot = on < 1 ? 1 : s01(this.foot), stand = s01(this.stand) * (1 - foot), crank = bike.crank || 0, o = this.who.offsets;
    L.setFromAxisAngle(Z, bike.pitch || 0).multiply(qa.setFromAxisAngle(X, -(bike.lean || 0))); Li.copy(L).invert();
    const u = s01(on), path = PATH[B.step], end = 1;

    /* ---- the hips, in the bike's frame ---- */
    this.#hipAt(stand, crank, hip); if (stand) hip.z += Math.tan(this.rock || 0) * hip.y;
    let T = mix(this.reach[0], this.reach[1], stand), turn = 0, roll = B.engine ? 0 : 0.03 * Math.sin(crank) * (1 - foot);
    if (foot > 0) {                                          // astride, off the saddle, on the left leg
      c.set((B.engine ? -0.2 : 0.07) / k, B.engine ? Math.min(this.tall, hip.y) : this.tall, (B.engine ? -0.05 : -0.115) / k); let TT = B.engine ? 0.34 : B.id === 'road' ? 0.55 : B.id === 'trail' ? 0.34 : 0.16; roll = mix(roll, 0.06, foot);
      if (on < 1) { along([...path.hip, [end, c.x * k, 1, c.z * k]], u, K); c.set(K[0] / k, this.tall * K[1], K[2] / k); turn = along([...path.turn], u, K)[0]; TT = along([...path.trunk.slice(0, -1), [1, TT]], u, K)[0]; roll = mix(0, 0.06, u) - turn * 0.5 * -1; }
      c.applyQuaternion(Li); hip.lerp(c, foot); T = mix(T, TT, foot);
    }
    this.twist = 0.16 * (bike.steer || 0);
    const X1 = on >= 1 && w > 0 ? this.stunt : null, free = X1 ? s01(X1.free) : 0, fly = X1 ? s01(X1.fly) : 0;
    if (X1) {
      const up = 1 - fly, by = B.bb[1] / k; hip.x -= (0.17 * X1.squat + 0.3 * X1.back) * up / k; hip.y -= 0.07 * X1.squat * stand * up / k;      // the saddle is under there
      if (fly) { c.set(-0.42 / k, 1.2 / k, 0); hip.lerp(c, fly); }
      if (X1.aside) { const q = X1.aside * 0.62, y = hip.y - by; hip.set(hip.x, by + y * Math.cos(q), y * Math.sin(q)); roll += q; }      // over the pedals, the bike gone from under
      const R = this.#reachFrom(turn, roll, bike.steer || 0); T = mix(mix(T, R, Math.min(1, X1.squat + X1.back + fly + Math.abs(X1.aside))), 0.12, free * (1 - fly));
    }
    this.#spine(T, turn, roll);
    hipL.set(0, 0, -l.hipZ).applyQuaternion(G0).add(hip); hipR.set(0, 0, l.hipZ).applyQuaternion(G0).add(hip);

    /* ---- the feet ---- */
    for (const s of [1, -1]) {
      const t = s > 0 ? crank : crank + Math.PI, td = mix(B.engine ? 0.06 : ankling(t), 0.12 + 0.12 * Math.cos(t - 4.4), stand), to = s > 0 ? ankR : ankL; ankleOver({ ...l, ankle: l.ankle * k, ball: l.ball * k }, pedalAt(B, crank, s, P), td, A); to.fromArray(A).multiplyScalar(1 / k); Gh.setFromAxisAngle(Z, -td);
      pole.set(1, 0.25, s * 0.1 * (1 - stand));
      if (s < 0 && foot > 0) {                               // down to the ground, out round the pedal
        c.set(FOOT_AT[0] / k, l.ankle, FOOT_AT[1] / k).applyQuaternion(Li); const arc = Math.sin(foot * Math.PI); to.lerp(c, foot); to.z -= 0.09 * arc; to.y += 0.035 * arc; Gh.slerp(qb.copy(Li).multiply(qc.setFromAxisAngle(Y, 0.12)), foot); pole.z = mix(pole.z, -0.12, foot);
      }
      if (s > 0 && on < 1) { c.copy(to).multiplyScalar(k); const f = along([...path.foot, [end, c.x, c.y - l.ankle * k, c.z]], u, K); to.set(f[0] / k, f[1] / k + l.ankle, f[2] / k).applyQuaternion(Li); const mid = Math.sin(Math.min(1, u) * Math.PI); Gh.setFromAxisAngle(Y, turn * 1.2).multiply(qb.setFromAxisAngle(Z, -(B.step === 'over' ? 0.95 : 0.35) * mid - td * u)); pole.set(1, B.step === 'over' ? -0.15 * mid : 0.3, B.step === 'over' ? 0.9 * mid : 0.1).normalize(); }
      if (this.kick > 0 && s === this.kickSide) { c.set(hip.x + 0.3 / k, hip.y + 0.02 / k, s * 0.86 / k); to.lerp(c, this.kick); Gh.slerp(qb.setFromAxisAngle(X, s * -1.1), this.kick); pole.z += s * 0.5 * this.kick; }      // Bike Rush: the sole at whoever is beside you
      if (fly) { c.copy(s > 0 ? hipR : hipL); c.x -= (l.a + l.b) * 0.965; c.y += 0.1 + 0.05 * s; c.z += s * 0.06; const over = Math.sin(fly * Math.PI) * 0.16; to.lerp(c, fly); to.y += over; to.z += s * over * 0.5; Gh.slerp(qb.setFromAxisAngle(Z, -1.35), fly); pole.lerp(d.set(0.2, -1, 0), fly); }
      this.#limb(q, w, s > 0 ? 18 : 14, s > 0 ? hipR : hipL, to, Gh);
    }

    /* ---- back, neck, head: the eyes stay on the road ---- */
    this.#put(q, 0, qa.copy(L).multiply(G0), w); for (const j of [1, 2, 3]) this.#put(q, j, this.back, w);
    qb.copy(Li).multiply(qa.setFromAxisAngle(X, -(bike.lean || 0) * 0.35)).multiply(qa.setFromAxisAngle(Y, (this.look || 0) + (bike.steer || 0) * 0.5)).multiply(qa.setFromAxisAngle(Z, -0.1 - (this.nod || 0) - 0.12 * stand));
    Gu.copy(G).slerp(qb, 0.55); this.#put(q, 4, qa.copy(G).invert().multiply(Gu), w); this.#put(q, 5, qa.copy(Gu).invert().multiply(qb), w);

    /* ---- the arms ---- */
    const reach = this.hands === undefined ? w : this.hands * w;
    for (const s of [1, -1]) {
      const J = s > 0 ? 10 : 6, La = Math.abs(o[J + 2][2]), Lb = Math.abs(o[J + 3][2]); this.#shoulder(s); gripAt(B, bike.steer || 0, s, grip); this.#wrist(s, wrist); if (free) { c.set(-0.1, 0.42, s).normalize().multiplyScalar((La + Lb) * 0.93).add(sh); wrist.lerp(c, free); }
      pole.set(-0.55, -0.8, s * (B.id === 'trail' ? 0.75 : B.id === 'road' ? 0.3 : 0.7)).normalize(); elbowOf(sh, wrist, La, Lb, pole, elbow);
      const u1 = a.subVectors(elbow, sh).normalize(), f1 = b.subVectors(wrist, elbow).normalize(); d.crossVectors(u1, f1).multiplyScalar(s).normalize();
      const bone = (Gp, dir, out, j) => { gl.copy(dir).multiplyScalar(s); c.crossVectors(d, gl).normalize(); out.setFromRotationMatrix(M.makeBasis(c, d, gl)); this.#put(q, j, qa.copy(Gp).invert().multiply(out), reach); };
      this.#put(q, J, qa.copy(G).invert().multiply(Gs), reach); bone(Gs, u1, Gu, J + 1); bone(Gu, f1, Gf, J + 2); this.#put(q, J + 3, qa.copy(Gf).invert().multiply(free ? Gh.slerp(Gf, free) : Gh), reach);
      this.#put(q, s > 0 ? 23 : 22, qa.setFromAxisAngle(X, s * (1.5 - 1.3 * free)), reach);
    }

    /* ---- the whole person leans with the bike ---- */
    this.root.applyQuaternion(L);
    if (w >= 1) { h[0] = this.root.x; h[1] = this.root.y; h[2] = this.root.z; } else { const aside = this.aside ?? 1, x = ((B.step === 'through' ? 0.02 : -0.02) / k) * aside, z = (-0.3 / k) * aside; h[0] = mix(h[0] + x, this.root.x, w); h[1] = mix(h[1], this.root.y, w); h[2] = mix(h[2] + z, this.root.z, w); }
  }
}
/** Where a person stands beside a bike, before getting on: in its own frame. */
export const beside = (b) => [b.step === 'through' ? 0.02 : -0.02, -0.3];
