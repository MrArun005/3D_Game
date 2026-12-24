/**
 * Three bicycles as numbers (2026-12-22), metres and degrees. Pure: the model
 * (world/bikeModel.js), the physics (vehicle/bicycle.js) and the body on top
 * (game/rideBody.js) all read these, so a hand cannot miss a grip because two
 * files disagree about where it is.
 *
 * A bike's own frame: +X ahead, +Y up, -Z left, origin on the ground under the
 * bottom bracket. `lean` and `steer` are positive to the LEFT, like yaw.
 *
 *   bb     bottom bracket [x, y]      rear, front  hubs [x, y]     R  wheel radius, tyre and all
 *   head   steering axis: angle from the horizontal; `top` a point on it (x worked out below)
 *   crank  its length                 pedalZ  middle of the pedal from the centre plane
 *   seat   angle of the seat tube; `knee` how far the knee is open at the bottom of the turn (180 is straight)
 *   grip   [x, y, z] middle of the fist on the RIGHT side, wheels straight; `in` runs along the bar towards
 *          the stem, `out` the way the knuckles point; `rad` how thick
 *   trunk  how far the back leans forward, sitting and out of the saddle (radians from upright)
 *   mass   with rider; cda, crr  drag; cruise, sprint  watts at the wheel; force  newtons at a standstill [cruise, sprint]
 */
const D = Math.PI / 180;
export const BIKES = {
  city: {
    name: 'CITY BIKE', R: 0.335, tyre: 0.019, rear: [-0.46, 0.335], front: [0.655, 0.335], bb: [0, 0.275],
    head: 67 * D, top: [0, 0.86], crank: 0.165, pedalZ: 0.135, seat: 69 * D, knee: 127 * D,
    grip: { at: [0.25, 1.035, 0.262], in: [0.74, 0.03, -0.67], out: [0.62, -0.42, 0.66], rad: 0.016 },
    trunk: [0.16, 0.5], stand: 'centre', restLean: 0, kerb: 0.7,
    mass: 88, cda: 0.56, crr: 0.0075, cruise: 98, sprint: 600, force: [170, 240], maxLean: 30 * D, step: 'through',
  },
  road: {
    name: 'ROAD BIKE', R: 0.338, tyre: 0.0135, rear: [-0.405, 0.338], front: [0.59, 0.338], bb: [0, 0.268],
    head: 73 * D, top: [0, 0.83], crank: 0.17, pedalZ: 0.132, seat: 73.5 * D, knee: 147 * D,
    grip: { at: [0.585, 0.965, 0.207], in: [0.5, 0.84, -0.22], out: [0.86, -0.5, 0.05], rad: 0.019 },
    trunk: [0.82, 0.92], stand: 'side', restLean: 9 * D, kerb: 0.6,
    mass: 82, cda: 0.36, crr: 0.005, cruise: 118, sprint: 720, force: [185, 280], maxLean: 40 * D, step: 'over',
  },
  trail: {
    name: 'MOUNTAIN BIKE', R: 0.352, tyre: 0.028, rear: [-0.435, 0.352], front: [0.70, 0.352], bb: [0, 0.318],
    head: 67.5 * D, top: [0, 0.95], crank: 0.17, pedalZ: 0.14, seat: 74 * D, knee: 143 * D,
    grip: { at: [0.425, 1.045, 0.315], in: [0.12, -0.04, -0.99], out: [0.93, -0.36, 0.1], rad: 0.0165 },
    trunk: [0.52, 0.72], stand: 'side', restLean: 9 * D, kerb: 0.88,
    mass: 86, cda: 0.47, crr: 0.0095, cruise: 118, sprint: 690, force: [185, 285], maxLean: 38 * D, step: 'over',
  },
};
export const KINDS = Object.keys(BIKES);                      // the ones with pedals
/* The motorbike (2026-12-24): the same frame, the same balance, the same body on top, and an engine where the legs were.
   `engine`: the feet stay on pegs (`bb`, a crank of no length), `seatH` is one height for everybody; `throw`: how hard a wall it takes to throw you. */
BIKES.moto = {
  name: 'MOTORBIKE', engine: true, R: 0.315, tyre: 0.062, rear: [-0.7, 0.315], front: [0.72, 0.315], bb: [-0.13, 0.375],
  head: 65 * D, top: [0, 0.95], crank: 0, pedalZ: 0.2, seat: 76 * D, seatH: 0.42, knee: 100 * D,
  grip: { at: [0.3, 1.03, 0.325], in: [0.2, 0.05, -0.97], out: [0.93, -0.36, 0.1], rad: 0.0175 },
  trunk: [0.5, 0.6], stand: 'side', restLean: 10 * D, kerb: 0.93, throw: 7.5,
  mass: 255, cda: 0.6, crr: 0.014, cruise: 27000, sprint: 64000, force: [1650, 2600], maxLean: 48 * D, step: 'over',
};
export const ALL = Object.keys(BIKES);
for (const [k, b] of Object.entries(BIKES)) {
  b.id = k; b.base = b.front[0] - b.rear[0];
  b.top[0] = b.front[0] - 0.046 / Math.sin(b.head) - (b.top[1] - b.front[1]) / Math.tan(b.head);      // the fork's rake: the hub 46 mm ahead of the axis
  for (const v of [b.grip.in, b.grip.out]) { const n = Math.hypot(...v); v.forEach((x, i) => { v[i] = x / n; }); }
  // the knuckles square to the bar
  const g = b.grip, d = g.in[0] * g.out[0] + g.in[1] * g.out[1] + g.in[2] * g.out[2]; g.out.forEach((x, i) => { g.out[i] = x - g.in[i] * d; }); const n = Math.hypot(...g.out); g.out.forEach((x, i) => { g.out[i] = x / n; });
  b.axis = [-Math.cos(b.head), Math.sin(b.head)];            // the steering axis, up
  b.seatDir = [-Math.cos(b.seat), Math.sin(b.seat)];         // up the seat tube
}
export const PEDAL_H = 0.013;                                // from the pedal's axle to its top

/** How far a foot points down as the crank turns: heel low over the top, toes low coming up behind. */
export const ankling = (a) => 0.2 + 0.2 * Math.cos(a - 4.4);
/** A pedal's axle. `side` 1 right, -1 left; `a` the RIGHT crank's angle, 0 straight up, growing as you pedal forward. */
export function pedalAt(b, a, side, out = [0, 0, 0]) {
  const t = side > 0 ? a : a + Math.PI;
  out[0] = b.bb[0] + Math.sin(t) * b.crank; out[1] = b.bb[1] + Math.cos(t) * b.crank; out[2] = side * b.pedalZ;
  return out;
}
/** Turn a point (or, with `dir`, a direction) that rides on the bars about the steering axis. */
export function steered(b, p, steer, dir = false, out = [0, 0, 0]) {
  const c = Math.cos(steer), s = Math.sin(steer), [ax, ay] = b.axis, x = dir ? p[0] : p[0] - b.top[0], y = dir ? p[1] : p[1] - b.top[1], z = p[2];
  const d = (ax * x + ay * y) * (1 - c);
  out[0] = x * c + ay * z * s + ax * d + (dir ? 0 : b.top[0]);
  out[1] = y * c - ax * z * s + ay * d + (dir ? 0 : b.top[1]);
  out[2] = z * c + (ax * y - ay * x) * s;
  return out;
}
/** The middle of a fist and the way its bar and knuckles run, with the bars turned. */
export function gripAt(b, steer, side, out) {
  const m = (v) => [v[0], v[1], v[2] * side];
  steered(b, m(b.grip.at), steer, false, out.at); steered(b, m(b.grip.in), steer, true, out.in); steered(b, m(b.grip.out), steer, true, out.out);
  return out;
}
/** The leg, from a body's joint offsets (world/humanSkeleton.js): thigh, shin, ankle over the sole, ball of the foot ahead of the ankle. */
export function legOf(who) {
  const o = who.offsets, a = -o[15][1], b = -o[16][1];
  return { a, b, ankle: who.hipHeight + o[14][1] - a - b, ball: o[17][0] * 0.92, hipZ: Math.abs(o[14][2]), hipX: o[14][0], hipY: o[14][1] };
}
/** The ankle over a pedal: `td` radians toe-down. */
export function ankleOver(L, p, td, out = [0, 0, 0]) {
  const c = Math.cos(td), s = Math.sin(td);                // the sole's ball, seen from the ankle: (ball, -ankle), turned toe-down
  out[0] = p[0] - (L.ball * c - L.ankle * s); out[1] = p[1] + PEDAL_H + (L.ankle * c + L.ball * s); out[2] = p[2];
  return out;
}
/** The hip joint sits this far above the top of the saddle. */
export const HIP_UP = 0.085;
/** The saddle for this leg: the height above the axle, up the seat tube, that leaves the knee at `b.knee` at the bottom of the turn. */
export function saddleFor(b, L, size = 1) {
  if (b.seatH) return b.seatH;
  const m = { ...L, a: L.a * size, b: L.b * size, ankle: L.ankle * size, ball: L.ball * size }, far = Math.sqrt(m.a * m.a + m.b * m.b - 2 * m.a * m.b * Math.cos(b.knee));
  let lo = 0.4, hi = 0.9;
  for (let i = 0; i < 24; i++) {
    const h = (lo + hi) / 2, x = b.bb[0] + b.seatDir[0] * h, y = b.bb[1] + b.seatDir[1] * h + HIP_UP * size; let d = 0;
    for (let t = 2.4; t < 3.6; t += 0.1) { const q = ankleOver(m, pedalAt(b, t, 1, P), ankling(t), A); d = Math.max(d, Math.hypot(q[0] - x, q[1] - y, q[2] - m.hipZ * size)); }
    if (d > far) hi = h; else lo = h;
  }
  return lo;
}
const P = [0, 0, 0], A = [0, 0, 0];
export const SADDLE0 = 0.7;                                   // the height the model is drawn at
