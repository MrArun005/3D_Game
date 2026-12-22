// Hand-made stand-in clips in the shared clip format, for the preview page and
// the tests. NOT for the game: the real movement is motion capture.
import { JOINTS } from '../../src/world/humanSkeleton.js';

const D = Math.PI / 180;
const ax = (x, y, z, deg) => { const s = Math.sin(deg * D / 2); return [x * s, y * s, z * s, Math.cos(deg * D / 2)]; };
const mul = ([ax_, ay, az, aw], [bx, by, bz, bw]) => [aw * bx + ax_ * bw + ay * bz - az * by, aw * by - ax_ * bz + ay * bw + az * bx, aw * bz + ax_ * by - ay * bx + az * bw, aw * bw - ax_ * bx - ay * by - az * bz];
const X = (d) => ax(1, 0, 0, d), Y = (d) => ax(0, 1, 0, d), Z = (d) => ax(0, 0, 1, d), chain = (...q) => q.reduce(mul);

/** Angles in degrees, + = forward/up/flexed. arm: {down, fwd, twist}, */
export function pose({ legL = 0, legR = 0, kneeL = 0, kneeR = 0, footL = 0, footR = 0, toeL = 0, toeR = 0, spreadL = 0, spreadR = 0, lean = 0, turn = 0, side = 0,
  armL = {}, armR = {}, elbowL = 12, elbowR = 12, wristL = 0, wristR = 0, wtwistL = 0, wtwistR = 0, nod = 0, face = 0, shrug = -7, hip = 0, hips = [0, 1, 0], roll = 0 } = {}) {
  const j = {}, a = (o, s) => chain(Z(o.fwd ?? 0), X(-s * (o.down ?? 78)), Z(s * (o.twist ?? 0)));     // s: +1 left
  j.Hips = chain(Y(hip), Z(roll)); j.Spine = chain(Y(turn / 3), Z(-lean / 3), X(side / 3)); j.Spine1 = j.Spine; j.Spine2 = j.Spine;
  j.Neck = chain(Y(face / 2), Z(-nod / 2)); j.Head = j.Neck;
  j.LeftShoulder = X(shrug); j.RightShoulder = X(-shrug);
  j.LeftArm = a(armL, 1); j.RightArm = a(armR, -1);
  j.LeftForeArm = Y(-elbowL); j.RightForeArm = Y(elbowR);
  j.LeftHand = chain(Z(wtwistL), X(-wristL)); j.RightHand = chain(Z(-wtwistR), X(wristR));
  j.LeftUpLeg = chain(X(spreadL), Z(legL)); j.RightUpLeg = chain(X(-spreadR), Z(legR));
  j.LeftLeg = Z(-kneeL); j.RightLeg = Z(-kneeR); j.LeftFoot = Z(footL); j.RightFoot = Z(footR); j.LeftToeBase = Z(toeL); j.RightToeBase = Z(toeR);
  return { rot: JOINTS.flatMap(n => j[n] ?? [0, 0, 0, 1]), hips };
}
const clip = (name, fps, frames, loop, speed, f) => {
  const k = Array.from({ length: frames }, (_, i) => f(i / frames));
  return { name, fps, frames, loop, speed, hips: Float32Array.from(k.flatMap(x => x.hips)), rot: Float32Array.from(k.flatMap(x => x.rot)) };
};
const s = (t, p = 0) => Math.sin((t + p) * 2 * Math.PI), pos = (x) => Math.max(0, x);
export const still = (name, p) => clip(name, 30, 1, true, 0, () => pose(p));

export const DEMO = [
  clip('idle', 30, 90, true, 0, t => pose({ lean: s(t) * 1.2, armL: { down: 80, fwd: 3 }, armR: { down: 80, fwd: 1 }, face: 4 * s(t), elbowL: 14, elbowR: 16, legL: 1, legR: -2, kneeR: 1, spreadL: 1, spreadR: 2, hips: [0, .998, 0] })),
  clip('walk', 30, 32, true, 1.35, t => pose({ legL: 24 * s(t) + 3, legR: -24 * s(t) + 3, kneeL: 6 + 52 * pos(s(t, .3)) ** 1.5, kneeR: 6 + 52 * pos(s(t, .8)) ** 1.5, footL: 8 * s(t, .1), footR: -8 * s(t, .1), turn: 7 * s(t), hip: -4 * s(t),
    armL: { down: 78, fwd: -22 * s(t) }, armR: { down: 78, fwd: 22 * s(t) }, elbowL: 22 - 10 * s(t), elbowR: 22 + 10 * s(t), lean: 3, hips: [0, .975 + .018 * Math.cos(4 * Math.PI * t), 0] })),
  clip('run', 30, 21, true, 3.4, t => pose({ legL: 44 * s(t) + 12, legR: -44 * s(t) + 12, kneeL: 18 + 88 * pos(s(t, .32)), kneeR: 18 + 88 * pos(s(t, .82)), footL: -10, footR: -10, turn: 12 * s(t), hip: -7 * s(t),
    armL: { down: 72, fwd: -45 * s(t) }, armR: { down: 72, fwd: 45 * s(t) }, elbowL: 88, elbowR: 88, lean: 14, hips: [0, .96 + .035 * Math.cos(4 * Math.PI * t), 0] })),
];
/* the poses that break bad weights */
export const EXTREME = [
  still('tpose', { armL: { down: 0 }, armR: { down: 0 }, elbowL: 0, elbowR: 0, shrug: 0 }),
  still('squat', { legL: 118, legR: 118, kneeL: 142, kneeR: 142, footL: 24, footR: 24, spreadL: 14, spreadR: 14, lean: 34, armL: { down: 5, fwd: 0, twist: 0 }, armR: { down: 5, fwd: 0 }, elbowL: 80, elbowR: 80, hips: [-.28, .4, 0] }),
  still('overhead', { armL: { down: -82 }, armR: { down: -82 }, elbowL: 6, elbowR: 6, shrug: 20 }),
  still('stride', { legL: 72, legR: -34, kneeL: 88, kneeR: 28, footR: -30, toeR: 25, turn: 14, armL: { down: 70, fwd: -55 }, armR: { down: 70, fwd: 60 }, elbowL: 95, elbowR: 100, lean: 14, hips: [0, .93, 0] }),
  still('wrists', { armL: { down: 40, fwd: 30 }, armR: { down: 78, fwd: 45 }, elbowL: 100, elbowR: 95, wtwistL: 85, wtwistR: -80, wristL: 30, wristR: -30, face: 50, nod: 18 }),
  still('sit', { legL: 88, legR: 84, kneeL: 88, kneeR: 95, spreadL: 8, spreadR: 8, lean: 6, armL: { down: 66, fwd: 38 }, armR: { down: 66, fwd: 34 }, elbowL: 40, elbowR: 40, hips: [-.35, .55, 0] }),
];
