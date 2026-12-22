/**
 * Body language as numbers. Plays each habit on the real bodies in node and says,
 * without a picture, whether it reads:
 *   touch   how far the finger pads stay from the skin they are meant for, mm (median, worst third)
 *   inside  how much deeper the hand or forearm goes into the rest of the body than the captured clip
 *           alone already does, mm (worst frame; `@` which second)
 *   speed   the fastest the hand moves, m/s           (a hand going to a face: 1-3)
 *   jolt    the biggest change of hand speed in 1/60 s (over 0.35 a hand jerks)
 *   wrist   how far the wrist bends, elbow  how far it closes, palm  how far the forearm turns, degrees
 *   odd     both hands doing the same: how much further apart their two ways are than the clip had them, mm
 *           (an arm that goes up behind the back while the other goes up at the side)
 *   feet    how far a foot moves that should be standing still, mm
 *
 *   node tools/sense/motion.mjs [habit regex] [--who=marcus,emma] [--on=idle] [--all]
 * measure() is what test/habits.test.js calls.
 */
import { readFileSync } from 'node:fs';
import { bodies, pose, nearest, trianglesOf, verticesOf, ARM, HAND } from './body.mjs';
import { MotionLibrary } from '../../src/game/humanMotion.js';
import { fleetClips } from '../../src/game/streetPeople.js';
import { prepareClip, samplePose, NJ } from '../../src/world/humanSkeleton.js';
import { Habits, HABITS, HABIT_NAMES } from '../../src/game/habits.js';

const DIR = new URL('../../public/models/humans/', import.meta.url), bin = readFileSync(new URL('motion.bin', DIR));
export const lib = new MotionLibrary(JSON.parse(readFileSync(new URL('motion.json', DIR))), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
export const clips = Object.fromEntries(fleetClips(lib).map((c) => [c.name, prepareClip(c)]));
const DEG = 180 / Math.PI, q = new Float32Array(NJ * 4), h = new Float32Array(3), J = new Float32Array(NJ * 3), J0 = new Float32Array(NJ * 3), h0 = [0, 0, 0];
const kits = new Map();
function kit(P) {
  let k = kits.get(P.name); if (k) return k;
  const m = P.lods[1], skip = (s) => (b) => !ARM[s].includes(b);
  k = { m, V: new Float32Array(m.n * 3), body: { L: trianglesOf(m, skip('L')), R: trianglesOf(m, skip('R')) },
    trunk: trianglesOf(m, (b) => ![...ARM.L, ...ARM.R].includes(b)), arm: { L: verticesOf(m, [...HAND.L, 24]), R: verticesOf(m, [...HAND.R, 25]) } };
  kits.set(P.name, k); return k;
}
function stand(P, clip, t) {
  q.fill(0); for (let i = 3; i < q.length; i += 4) q[i] = 1;
  samplePose(clip, t, null, 0, 0, q, h); for (let k = 0; k < 3; k++) h[k] *= P.hipHeight;
  q[88] = -Math.sin(0.1085); q[91] = q[95] = Math.cos(0.1085); q[92] = Math.sin(0.1085);
}
const med = (a, f = 0.5) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))] : 0);

/** One habit on one body over one clip. */
export function measure(P, name, { on = 'idle', seed = 3, step = 1 / 60, lefty = false } = {}) {
  const K = kit(P), clip = clips[on], H = new Habits(P, seed); H.lefty = lefty; H.start(name);
  const r = { name, who: P.name, T: H.T, touch: [], inside: 0, insideAt: 0, own: 0, speed: 0, jolt: 0, wrist: 0, elbow: 180, palm: [0, 0], odd: 0, feet: 0, side: '' };
  const hands = (H.lefty ? ['L', 'R'] : ['R', 'L']).filter((s, i) => HABITS[name].both || (i ? HABITS[name].L : HABITS[name].R));
  const was = {}, vel = {}, was0 = {}, vel0 = {}, bare = {}; let f = 0;
  for (let t = 0; t <= H.T; t += step, f++) {
    H.t = t; const ct = t + 0.4;
    stand(P, clip, ct); h0[0] = h[0]; h0[1] = h[1]; h0[2] = h[2]; const V = K.V, look = f % 6 === 0;
    /* the same instant without the habit: what the clip itself does is not the habit's fault */
    pose(P, look ? K.m : EMPTY, q, h, J0, V); if (look) for (const s of hands) bare[s] = sink(K, V, s);
    for (const s of hands) { const w = s === 'L' ? 27 : 39, p = [J0[w], J0[w + 1], J0[w + 2]]; if (was0[s]) { const v = p.map((x, i) => (x - was0[s][i]) / step); if (vel0[s]) r.own = Math.max(r.own, Math.hypot(...v.map((x, i) => x - vel0[s][i]))); vel0[s] = v; } was0[s] = p; }
    H.apply(q, h);
    if (look) pose(P, K.m, q, h, J, V); else pose(P, EMPTY, q, h, J);
    if (HABITS[name].both) r.odd = Math.max(r.odd, 1000 * (apart(J) - apart(J0)));
    if (look) for (const j of [16, 20]) r.feet = Math.max(r.feet, 1000 * Math.hypot(J[j * 3] - J0[j * 3], J[j * 3 + 1] - J0[j * 3 + 1], J[j * 3 + 2] - J0[j * 3 + 2]));
    for (const s of hands) {
      const w = s === 'L' ? 9 : 13, p = [J[w * 3], J[w * 3 + 1], J[w * 3 + 2]];
      if (was[s]) { const v = p.map((x, i) => (x - was[s][i]) / step); r.speed = Math.max(r.speed, Math.hypot(...v)); if (vel[s]) r.jolt = Math.max(r.jolt, Math.hypot(...v.map((x, i) => x - vel[s][i]))); vel[s] = v; }
      was[s] = p;
      const landed = t > H.rise + 0.1 && t < H.T - H.fall - 0.1, a = angleAt(J, w - 2, w - 1, w);
      if (landed) { r.elbow = Math.min(r.elbow, a); const o = w * 4, tw = Math.hypot(q[o + 2], q[o + 3]); r.wrist = Math.max(r.wrist, 2 * Math.acos(Math.min(1, tw)) * DEG); }
      if (!look) continue;
      if (landed && typeof [HABITS[name].R, HABITS[name].L].flat().find(Boolean)?.at === 'string') {
        let d = Infinity; const fb = s === 'L' ? 22 : 23;       // the nearest a finger comes to the body
        for (const i of K.arm[s]) if (K.m.main[i] === fb) { const e = nearest(K.m, V, K.trunk, V[i * 3], V[i * 3 + 1], V[i * 3 + 2]); if (e.d < d) d = e.d; }
        r.touch.push(d * 1000);
        const g = H.touch[s === 'L' ? 0 : 1], tipD = Math.hypot(...[0, 1, 2].map((i) => mean(K, V, fb, i) - g.getComponent(i))); r.aim = Math.max(r.aim ?? 0, tipD * 1000);
      }
      const d = Math.max(0, sink(K, V, s) - bare[s]); if (d > r.inside) { r.inside = d; r.insideAt = t; }
    }
    if (hands.length) { r.palm[0] = Math.min(r.palm[0], H.twist * DEG); r.palm[1] = Math.max(r.palm[1], H.twist * DEG); }
  }
  r.gap = med(r.touch); r.gapWorst = med(r.touch, 0.8);
  return r;
}
const EMPTY = { n: 0 };
/** How far one wrist is from the mirror image of the other, seen from the hips. */
const apart = (J) => Math.hypot(J[27] - J[39], J[28] - J[40], J[29] - J[2] + J[41] - J[2]);
/** Middle of the finger bones' skin: near where the pads are. */
function mean(K, V, bone, k) { let s = 0, n = 0; for (let i = 0; i < K.m.n; i++) if (K.m.main[i] === bone) { s += V[i * 3 + k]; n++; } return s / n; }
/** How far this hand and forearm go below the skin of everything else, mm. */
function sink(K, V, s) {
  let d = 0;
  /* A nearest face pointing away is only a hint (collars, hems and hair are open
     sheets): the winding number decides. It is 1 inside a body and 0 outside,
     holes or no holes. */
  for (const i of K.arm[s]) { const e = nearest(K.m, V, K.body[s], V[i * 3], V[i * 3 + 1], V[i * 3 + 2]); if (e.sd < 0 && e.d > d && e.d > 0.004 && winding(K.m, V, K.body[s], V[i * 3], V[i * 3 + 1], V[i * 3 + 2]) > 0.55) d = e.d; }
  return d * 1000;
}
function winding(m, V, tris, x, y, z) {
  let w = 0; const I = m.index;
  for (const t of tris) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = V[a] - x, ay = V[a + 1] - y, az = V[a + 2] - z, bx = V[b] - x, by = V[b + 1] - y, bz = V[b + 2] - z, cx = V[c] - x, cy = V[c + 1] - y, cz = V[c + 2] - z;
    const A = Math.sqrt(ax * ax + ay * ay + az * az), B = Math.sqrt(bx * bx + by * by + bz * bz), C = Math.sqrt(cx * cx + cy * cy + cz * cz);
    w += Math.atan2(ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx), A * B * C + (ax * bx + ay * by + az * bz) * C + (bx * cx + by * cy + bz * cz) * A + (cx * ax + cy * ay + cz * az) * B);
  }
  return w / (2 * Math.PI);
}
function angleAt(J, a, b, c) {
  const u = [0, 1, 2].map((k) => J[a * 3 + k] - J[b * 3 + k]), v = [0, 1, 2].map((k) => J[c * 3 + k] - J[b * 3 + k]);
  return Math.acos((u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v))) * DEG;
}

/* what a person could not do, or would not */
export const LIMIT = { gap: 20, inside: 30, speed: 3.6, jolt: 0.4, wrist: 80, elbow: 25, feet: 6, odd: 650 };
export function faults(r) {
  const f = [];
  for (const [k, v] of Object.entries(r)) if (typeof v === 'number' && !Number.isFinite(v) || Array.isArray(v) && v.some((x) => !Number.isFinite(x))) f.push(`${k} is not a number`);
  if (r.touch.length && r.gap > LIMIT.gap) f.push(`misses the skin by ${r.gap.toFixed(0)} mm`);
  if (r.inside > LIMIT.inside) f.push(`${r.inside.toFixed(0)} mm inside the body at ${r.insideAt.toFixed(1)} s`);
  if (r.speed > LIMIT.speed) f.push(`hand at ${r.speed.toFixed(1)} m/s`);
  if (r.jolt > LIMIT.jolt + r.own) f.push(`jerks ${r.jolt.toFixed(2)} m/s in a frame`);
  if (r.wrist > LIMIT.wrist) f.push(`wrist bent ${r.wrist.toFixed(0)} deg`);
  if (r.elbow < LIMIT.elbow) f.push(`elbow shut to ${r.elbow.toFixed(0)} deg`);
  if (r.palm[1] - r.palm[0] > 0 && (r.palm[0] < -190 || r.palm[1] > 190)) f.push('forearm wound up');
  if (r.odd > LIMIT.odd) f.push(`one hand goes another way than the other, ${r.odd.toFixed(0)} mm`);
  if (r.feet > LIMIT.feet) f.push(`feet slide ${r.feet.toFixed(0)} mm`);
  return f;
}

if (process.argv[1]?.endsWith('sense/motion.mjs')) {
  const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d, only = new RegExp(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '.');
  const { people } = await bodies(), who = process.argv.includes('--all') ? people.map((p) => p.name) : arg('who', 'marcus,emma').split(','), on = arg('on', 'idle').split(',');
  console.log('habit                 who     on           s   touch  inside@s    speed  jolt  wrist elbow  palm        feet');
  let bad = 0;
  for (const n of HABIT_NAMES.filter((x) => only.test(x))) for (const w of who) for (const c of on) {
    const r = measure(people.find((p) => p.name === w), n, { on: c }), f = faults(r); bad += f.length > 0;
    console.log(n.padEnd(21), w.padEnd(7), c.padEnd(11), r.T.toFixed(1), (r.touch.length ? r.gap.toFixed(0) : '-').padStart(6), `${r.inside.toFixed(0).padStart(5)}@${r.insideAt.toFixed(1)}`, r.speed.toFixed(2).padStart(9), r.jolt.toFixed(2).padStart(5), r.wrist.toFixed(0).padStart(6), r.elbow.toFixed(0).padStart(5), `${r.palm[0].toFixed(0)}..${r.palm[1].toFixed(0)}`.padStart(10), r.feet.toFixed(1).padStart(6), f.length ? '  !! ' + f.join(', ') : '');
  }
  console.log(bad ? `${bad} with faults` : 'nothing a person could not do');
}
