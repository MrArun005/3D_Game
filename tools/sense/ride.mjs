/**
 * The person on the bicycle as numbers, no picture: every body on every bike,
 * through a whole turn of the cranks, in and out of the saddle, bars turned,
 * and getting on frame by frame.
 *   pedal   how far the ball of the shoe's sole is from the top of the pedal, mm (worst)
 *   grip    how far the middle of the fist is from the middle of the grip, mm (worst)
 *   knee    how far it opens and shuts, degrees (180 is straight); `back` counts frames in which it bends the wrong way
 *   elbow, wrist  the most either bends    out  knees apart at the most, mm    jump  fastest any joint moves getting on, m/s
 *   slip    how far the foot on the ground moves while the other leg goes over, mm
 *
 *   node tools/sense/ride.mjs [--who=marcus,emma]
 * measure() is what test/bicycle.test.js calls.
 */
import { readFileSync } from 'node:fs';
import { NJ, restPositions, writePalette, NB, prepareClip, samplePose } from '../../src/world/humanSkeleton.js';
import { MotionLibrary } from '../../src/game/humanMotion.js';
import { fleetClips } from '../../src/game/streetPeople.js';
import { BIKES, KINDS, PEDAL_H, gripAt, pedalAt } from '../../src/vehicle/bikeSpecs.js';
import { RideBody } from '../../src/game/rideBody.js';

const DIR = new URL('../../public/models/humans/', import.meta.url), bin = readFileSync(new URL('motion.bin', DIR));
export const people = JSON.parse(readFileSync(new URL('skeleton.json', DIR))).people.map((p) => ({ ...p, rest: restPositions(p.offsets) }));
const lib = new MotionLibrary(JSON.parse(readFileSync(new URL('motion.json', DIR))), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)), idle = prepareClip(fleetClips(lib).find((c) => c.name === 'idle'));
const q = new Float32Array(NJ * 4), h = new Float32Array(3), PAL = new Float32Array(NB * 12), DEG = 180 / Math.PI, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** World-turn of a joint's bone times a point of its rest, in bike metres. */
const carried = (P, J, j, off, k) => { const o = j * 12, r = P.rest, x = r[j * 3] + off[0], y = r[j * 3 + 1] + off[1], z = r[j * 3 + 2] + off[2]; return [0, 4, 8].map((i) => (PAL[o + i] * x + PAL[o + i + 1] * y + PAL[o + i + 2] * z + PAL[o + i + 3]) * k); };
export function pose(P, body) {
  q.fill(0); for (let i = 3; i < q.length; i += 4) q[i] = 1; samplePose(idle, 0.8, null, 0, 0, q, h); for (let i = 0; i < 3; i++) h[i] *= P.hipHeight;
  body.apply(q, h); const J = new Float32Array(NJ * 3); writePalette(q, P.offsets, P.rest, h[0], h[1], h[2], PAL, 0, J); return J;
}
const at = (J, j, k = 1) => [J[j * 3] * k, J[j * 3 + 1] * k, J[j * 3 + 2] * k];
const angle = (a, b, c) => { const u = a.map((x, i) => x - b[i]), v = c.map((x, i) => x - b[i]); return Math.acos((u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v))) * DEG; };

export function measure(P, kind, size = 1) {
  const b = BIKES[kind], B = new RideBody(P, size, kind), r = { who: P.name, kind, seat: B.seat, pedal: 0, grip: 0, knee: [180, 0], back: 0, elbow: [180, 0], wrist: 0, out: 0, tight: 180, jump: 0, slip: 0, trunk: B.reach, bad: 0 }, g = { at: [], in: [], out: [] };
  const look = (w) => {
    const J = pose(P, B); for (const v of J) if (!Number.isFinite(v)) r.bad++;
    for (const s of [1, -1]) {
      const A = s > 0 ? 18 : 14, hip = at(J, A), knee = at(J, A + 1), ankle = at(J, A + 2), a = angle(hip, knee, ankle), u = s > 0 ? 11 : 7;
      if (w) { r.knee[0] = Math.min(r.knee[0], a); r.knee[1] = Math.max(r.knee[1], a); } const t = (knee[1] - hip[1]) / (ankle[1] - hip[1]); if (w && knee[0] < hip[0] + (ankle[0] - hip[0]) * t) r.back++;
      if (w) { const p = pedalAt(b, B.bike.crank, s); p[1] += PEDAL_H; const l = B.leg; r.pedal = Math.max(r.pedal, 1000 * dist(carried(P, J, s > 0 ? 20 : 16, [l.ball, -l.ankle, 0], size), p)); r.out = Math.max(r.out, Math.abs(knee[2]) * 1000 * size); }
      gripAt(b, B.bike.steer, s, g); const fist = carried(P, J, s > 0 ? 13 : 9, [0, -0.021 - b.grip.rad, s * 0.082], size); if (w) r.grip = Math.max(r.grip, 1000 * dist(fist, g.at));
      const e = angle(at(J, u), at(J, u + 1), at(J, u + 2)); if (!w) { r.tight = Math.min(r.tight, e); continue; } r.elbow[0] = Math.min(r.elbow[0], e); r.elbow[1] = Math.max(r.elbow[1], e); const o = (u + 2) * 4; r.wrist = Math.max(r.wrist, 2 * Math.acos(Math.min(1, Math.hypot(q[o + 2], q[o + 3]))) * DEG);
    }
    return J;
  };
  for (const stand of [0, 1]) for (const steer of [0, 0.25, -0.25]) for (let i = 0; i < 24; i++) { B.on = 1; B.foot = 0; B.stand = stand; B.bike = { lean: 0, pitch: 0, steer, crank: (i / 24) * Math.PI * 2 }; look(true); }
  /* getting on, in 1.35 s */
  let was = null, foot = null; const T = 1.35, n = 81; B.stand = 0; B.foot = 1;
  for (let i = 0; i <= n; i++) { B.on = i / n; B.bike = { lean: 0.1, pitch: 0, steer: 0, crank: Math.PI / 2 }; const J = B.on < 0.2 ? pose(P, B) : look(false); if (was) for (let j = 0; j < 22; j++) r.jump = Math.max(r.jump, dist(at(J, j, size), at(was, j, size)) / (T / n)); if (B.on >= 0.2 && B.on < 1) { foot ??= at(J, 16, size); r.slip = Math.max(r.slip, 1000 * dist(at(J, 16, size), foot)); } was = J; }
  return r;
}
export const LIMIT = { pedal: 6, grip: 16, knee: [55, 174], elbow: [50, 178], wrist: 80, out: 330, jump: 6, slip: 12, tight: 18 };
export function faults(r) {
  const f = []; if (r.bad) f.push('not a number'); if (r.pedal > LIMIT.pedal) f.push(`foot ${r.pedal.toFixed(0)} mm off the pedal`); if (r.grip > LIMIT.grip) f.push(`hand ${r.grip.toFixed(0)} mm off the grip`);
  if (r.back) f.push(`knee the wrong way in ${r.back} frames`); if (r.knee[0] < LIMIT.knee[0] || r.knee[1] > LIMIT.knee[1]) f.push(`knee ${r.knee.map((x) => x.toFixed(0))}`); if (r.elbow[0] < LIMIT.elbow[0] || r.elbow[1] > LIMIT.elbow[1]) f.push(`elbow ${r.elbow.map((x) => x.toFixed(0))}`);
  if (r.wrist > LIMIT.wrist) f.push(`wrist bent ${r.wrist.toFixed(0)}`); if (r.out > LIMIT.out) f.push(`knees ${r.out.toFixed(0)} mm out`); if (r.jump > LIMIT.jump) f.push(`a joint at ${r.jump.toFixed(1)} m/s getting on`); if (r.tight < LIMIT.tight) f.push(`elbow shut to ${r.tight.toFixed(0)} getting on`); if (r.slip > LIMIT.slip) f.push(`standing foot slides ${r.slip.toFixed(0)} mm`);
  return f;
}
if (process.argv[1]?.endsWith('sense/ride.mjs')) {
  const who = process.argv.find((a) => a.startsWith('--who='))?.slice(6).split(','); let bad = 0; const f = (x, n = 5) => x.toFixed(0).padStart(n);
  console.log('who      bike   saddle  back sit/stand  pedal  grip  knee       elbow      wrist   out  jump  slip  tight');
  for (const P of people) if (!who || who.includes(P.name)) for (const k of KINDS) { const r = measure(P, k), e = faults(r); bad += e.length > 0; console.log(P.name.padEnd(8), k.padEnd(6), r.seat.toFixed(3), f(r.trunk[0] * DEG, 8), f(r.trunk[1] * DEG, 4), f(r.pedal, 8), f(r.grip, 5), `${f(r.knee[0])}-${f(r.knee[1], 3)}`, `${f(r.elbow[0])}-${f(r.elbow[1], 3)}`, f(r.wrist, 6), f(r.out), r.jump.toFixed(1).padStart(5), f(r.slip), f(r.tight), e.length ? '  !! ' + e.join('; ') : ''); }
  console.log(bad ? `${bad} with faults` : 'all of them can ride');
}
