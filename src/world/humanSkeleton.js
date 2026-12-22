/**
 * The human rig, as arithmetic (no three.js, no GPU: node tests run it).
 *
 * 22 body joints with Mixamo names, rest pose = T-pose facing +X, Y up, left
 * side at -Z, and every rest LOCAL ROTATION THE IDENTITY: people differ only in
 * their joint offsets (public/models/humans/skeleton.json), so one clip fits
 * all of them. Two extra joints curl the fingers. A clip is
 *   { name, fps, frames, loop, speed, hips: [frames*3], rot: [frames*22*4] }
 * with local quaternions (xyzw) and the Hips position divided by the hip height.
 *
 * SKINNING PALETTE. Linear blend skinning alone folds shoulders and hips flat
 * and wrings wrists like a sweet wrapper. So 12 helper bones are derived from
 * the 24 joints every time a pose is written: a half-angle bone at each
 * shoulder, elbow, hip and knee (the skin between two bones blends through it,
 * so it never averages two rotations more than half the bend apart), a forearm
 * bone that takes half the hand's twist and an upper-arm bone that gives back
 * half the arm's. tools/humans/rig.py is the same arithmetic; the weights were
 * made for it.
 */
export const JOINTS = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
export const PARENTS = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20, 9, 13];
export const NJ = 24;       // 22 + LeftFingers, RightFingers
export const NB = 36;       // + 12 helpers
/* helper -> [parent whose rotation it starts from, joint it sits on] per side */
const SIDE = [
  { sh: 6, arm: 7, fore: 8, hand: 9, up: 14, leg: 15, twist: 24, roll: 26, shH: 28, elH: 30, hipH: 32, knH: 34 },
  { sh: 10, arm: 11, fore: 12, hand: 13, up: 18, leg: 19, twist: 25, roll: 27, shH: 29, elH: 31, hipH: 33, knH: 35 },
];

/** Rest (T-pose) joint positions from the 24 offsets, plus the helpers' (each sits on its joint). */
export function restPositions(offsets) {
  const r = new Float32Array(NB * 3);
  for (let i = 0; i < NJ; i++) for (let k = 0; k < 3; k++) r[i * 3 + k] = offsets[i][k] + (PARENTS[i] < 0 ? 0 : r[PARENTS[i] * 3 + k]);
  const at = (h, j) => { for (let k = 0; k < 3; k++) r[h * 3 + k] = r[j * 3 + k]; };
  for (const s of SIDE) { at(s.twist, s.fore); at(s.roll, s.arm); at(s.shH, s.arm); at(s.elH, s.fore); at(s.hipH, s.up); at(s.knH, s.leg); }
  return r;
}

const Q = new Float64Array(NB * 4);      // world rotations
const P = new Float64Array(NB * 3);      // world positions
const h = new Float64Array(4), r2 = new Float64Array(4);

/* Q[o] = Q[p] * (x, y, z, w) */
function compose(o, p, x, y, z, w) {
  const a = p * 4, ax = Q[a], ay = Q[a + 1], az = Q[a + 2], aw = Q[a + 3], b = o * 4;
  Q[b] = aw * x + ax * w + ay * z - az * y;
  Q[b + 1] = aw * y - ax * z + ay * w + az * x;
  Q[b + 2] = aw * z + ax * y - ay * x + az * w;
  Q[b + 3] = aw * w - ax * x - ay * y - az * z;
}
/* half the rotation, into out */
function half(x, y, z, w, out) {
  if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
  w += 1; const n = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  out[0] = x * n; out[1] = y * n; out[2] = z * n; out[3] = w * n;
}
/* half the twist about Z (the arm bones' own axis), into out */
function halfTwist(z, w, out) {
  const n = Math.hypot(z, w);
  if (n < 1e-6) { out[0] = out[1] = out[2] = 0; out[3] = 1; return; }
  half(0, 0, z / n, w / n, out);
}

/**
 * Pose -> 36 row-major 3x4 matrices (person space, rest pose -> posed).
 * @param q     24*4 local quaternions (unit)
 * @param offs  24 [x,y,z] rest offsets; offs[0] is ignored (hips gives the position)
 * @param rest  restPositions(offs)
 * @param hx,hy,hz  Hips position in metres, person space
 * @param out   Float32Array, written from `at`
 * @param joints  optional Float32Array(NJ*3): posed joint positions, for foot locks, props, tests
 */
export function writePalette(q, offs, rest, hx, hy, hz, out, at = 0, joints = null) {
  for (let i = 0; i < NJ; i++) {
    const p = PARENTS[i], o = i * 4;
    if (p < 0) { Q[0] = q[0]; Q[1] = q[1]; Q[2] = q[2]; Q[3] = q[3]; P[0] = hx; P[1] = hy; P[2] = hz; continue; }
    compose(i, p, q[o], q[o + 1], q[o + 2], q[o + 3]);
    // parent rotation * offset
    const a = p * 4, x = Q[a], y = Q[a + 1], z = Q[a + 2], w = Q[a + 3], v = offs[i], vx = v[0], vy = v[1], vz = v[2];
    const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
    P[i * 3] = P[p * 3] + vx + w * tx + y * tz - z * ty;
    P[i * 3 + 1] = P[p * 3 + 1] + vy + w * ty + z * tx - x * tz;
    P[i * 3 + 2] = P[p * 3 + 2] + vz + w * tz + x * ty - y * tx;
  }
  for (const s of SIDE) {
    const put = (b, parent, joint, r) => { compose(b, parent, r[0], r[1], r[2], r[3]); P[b * 3] = P[joint * 3]; P[b * 3 + 1] = P[joint * 3 + 1]; P[b * 3 + 2] = P[joint * 3 + 2]; };
    let o = s.hand * 4;
    halfTwist(q[o + 2], q[o + 3], h); put(s.twist, s.fore, s.fore, h);
    o = s.arm * 4;
    halfTwist(q[o + 2], q[o + 3], h);                       // roll = q * conj(half twist)
    const x = q[o], y = q[o + 1], z = q[o + 2], w = q[o + 3], tz = -h[2], tw = h[3];
    r2[0] = x * tw + y * tz; r2[1] = y * tw - x * tz; r2[2] = w * tz + z * tw; r2[3] = w * tw - z * tz;
    put(s.roll, s.sh, s.arm, r2);
    half(r2[0], r2[1], r2[2], r2[3], h); put(s.shH, s.sh, s.arm, h);
    o = s.fore * 4; half(q[o], q[o + 1], q[o + 2], q[o + 3], h); put(s.elH, s.arm, s.fore, h);
    o = s.up * 4; half(q[o], q[o + 1], q[o + 2], q[o + 3], h); put(s.hipH, 0, s.up, h);
    o = s.leg * 4; half(q[o], q[o + 1], q[o + 2], q[o + 3], h); put(s.knH, s.up, s.leg, h);
  }
  for (let i = 0, d = at; i < NB; i++, d += 12) {
    const a = i * 4, x = Q[a], y = Q[a + 1], z = Q[a + 2], w = Q[a + 3], rx = rest[i * 3], ry = rest[i * 3 + 1], rz = rest[i * 3 + 2];
    const m0 = 1 - 2 * (y * y + z * z), m1 = 2 * (x * y - z * w), m2 = 2 * (x * z + y * w);
    const m4 = 2 * (x * y + z * w), m5 = 1 - 2 * (x * x + z * z), m6 = 2 * (y * z - x * w);
    const m8 = 2 * (x * z - y * w), m9 = 2 * (y * z + x * w), m10 = 1 - 2 * (x * x + y * y);
    out[d] = m0; out[d + 1] = m1; out[d + 2] = m2; out[d + 3] = P[i * 3] - (m0 * rx + m1 * ry + m2 * rz);
    out[d + 4] = m4; out[d + 5] = m5; out[d + 6] = m6; out[d + 7] = P[i * 3 + 1] - (m4 * rx + m5 * ry + m6 * rz);
    out[d + 8] = m8; out[d + 9] = m9; out[d + 10] = m10; out[d + 11] = P[i * 3 + 2] - (m8 * rx + m9 * ry + m10 * rz);
  }
  if (joints) for (let i = 0; i < NJ * 3; i++) joints[i] = P[i];
}

/* ------------------------------------------------------------------- clips */

/** Validate a clip and copy it into typed arrays, neighbouring keys in one hemisphere so a plain lerp is safe. */
export function prepareClip(c) {
  const n = c.frames, rot = Float32Array.from(c.rot), hips = Float32Array.from(c.hips);
  if (rot.length !== n * 88 || hips.length !== n * 3) throw new Error(`clip ${c.name}: expected ${n} frames, got rot ${rot.length / 88}, hips ${hips.length / 3}`);
  for (let j = 0; j < 22; j++) for (let f = 0; f < n; f++) {
    const o = (f * 22 + j) * 4; let l = Math.hypot(rot[o], rot[o + 1], rot[o + 2], rot[o + 3]);
    if (!(l > 1e-6)) throw new Error(`clip ${c.name}: bad quaternion, frame ${f} joint ${JOINTS[j]}`);
    if (f) { const p = o - 88; if (rot[o] * rot[p] + rot[o + 1] * rot[p + 1] + rot[o + 2] * rot[p + 2] + rot[o + 3] * rot[p + 3] < 0) l = -l; }
    for (let k = 0; k < 4; k++) rot[o + k] /= l;
  }
  return { name: c.name, fps: c.fps, frames: n, loop: !!c.loop, speed: c.speed ?? 0, duration: (c.loop ? n : Math.max(1, n - 1)) / c.fps, rot, hips };
}

/** Sample a prepared clip at `t` seconds: q gets 22 quaternions (not normalised), pos the hips. Loops wrap last -> first. */
export function sampleClip(c, t, q, pos) {
  let f = t * c.fps;
  if (c.loop) { f %= c.frames; if (f < 0) f += c.frames; } else f = Math.min(Math.max(f, 0), c.frames - 1);
  const a = Math.min(Math.floor(f), c.frames - 1), b = c.loop ? (a + 1) % c.frames : Math.min(a + 1, c.frames - 1), k = f - a;
  const R = c.rot, H = c.hips;
  for (let o = 0, x = a * 88, y = b * 88; o < 88; o += 4, x += 4, y += 4) {
    const kb = R[x] * R[y] + R[x + 1] * R[y + 1] + R[x + 2] * R[y + 2] + R[x + 3] * R[y + 3] < 0 ? -k : k, ka = 1 - k;
    q[o] = R[x] * ka + R[y] * kb; q[o + 1] = R[x + 1] * ka + R[y + 1] * kb; q[o + 2] = R[x + 2] * ka + R[y + 2] * kb; q[o + 3] = R[x + 3] * ka + R[y + 3] * kb;
  }
  for (let i = 0; i < 3; i++) pos[i] = H[a * 3 + i] * (1 - k) + H[b * 3 + i] * k;
}

const qb = new Float32Array(88), hb = new Float32Array(3);
/** clipA at tA crossfaded to clipB at tB by `mix` (0 = all A). q: Float32Array(NJ*4), joints 22-23 left alone. */
export function samplePose(A, tA, B, tB, mix, q, pos) {
  sampleClip(A, tA, q, pos);
  if (B && mix > 0) {
    sampleClip(B, tB, qb, hb); const m = 1 - mix;
    for (let o = 0; o < 88; o += 4) {
      const k = q[o] * qb[o] + q[o + 1] * qb[o + 1] + q[o + 2] * qb[o + 2] + q[o + 3] * qb[o + 3] < 0 ? -mix : mix;
      q[o] = q[o] * m + qb[o] * k; q[o + 1] = q[o + 1] * m + qb[o + 1] * k; q[o + 2] = q[o + 2] * m + qb[o + 2] * k; q[o + 3] = q[o + 3] * m + qb[o + 3] * k;
    }
    for (let i = 0; i < 3; i++) pos[i] = pos[i] * m + hb[i] * mix;
  }
  for (let o = 0; o < 88; o += 4) {
    const n = 1 / Math.sqrt(q[o] * q[o] + q[o + 1] * q[o + 1] + q[o + 2] * q[o + 2] + q[o + 3] * q[o + 3]);
    q[o] *= n; q[o + 1] *= n; q[o + 2] *= n; q[o + 3] *= n;
  }
}
