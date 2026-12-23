import { Matrix4, Quaternion, Vector3 } from 'three';

/**
 * How a body swims (2026-12-23; Arun: "Swimming bruh?"). It lay in the water with its arms
 * going round like a windmill, half its legs missing, and stood ON the river when it stopped.
 *
 * Two ways of being in the water and everything between them (`go`): treading it, upright, chin
 * out, hands sculling and legs going round like an egg beater; and the front crawl, one arm
 * stretched ahead while the other pulls under the body, elbow high on the way back, the trunk
 * rolling to the side whose arm is out, a breath on the right every stroke, six kicks to it.
 * The body frame is the fleet's: +X ahead, +Y up, +Z its right, 24 local rotations, hips in metres.
 */
const TAU = Math.PI * 2, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
/* The hand from the shoulder, in arm lengths: ahead, up, out to its own side; `u` is the way through one stroke. */
const STROKE = [[0, .95, -.06, 0], [.12, .9, -.26, .06], [.3, .5, -.7, .1], [.46, -.06, -.78, -.06], [.58, -.56, -.56, .08], [.67, -.8, -.06, .24], [.79, -.2, .34, .56], [.9, .55, .26, .3], [1, .95, -.06, 0]];
export const OUT_OF_WATER = [.67, .97];                     // the part of a stroke an arm spends in the air
const wrap = (u) => u - Math.floor(u), smooth = (t) => t * t * (3 - 2 * t);

/** Where the hand is at `u` (0..1), round and round without a corner. */
export function handAt(u, out = [0, 0, 0]) {
  u = wrap(u); const n = STROKE.length - 1; let i = 0; while (i < n - 1 && STROKE[i + 1][0] <= u) i++;
  const p = (k) => { const w = ((k % n) + n) % n; return [STROKE[w][0] + Math.floor(k / n), STROKE[w]]; };
  const [t0, a] = p(i - 1), [t1, b] = p(i), [t2, c] = p(i + 1), [t3, d] = p(i + 2), s = (u - t1) / (t2 - t1), s2 = s * s, s3 = s2 * s;
  for (let k = 1; k < 4; k++) { const m1 = (c[k] - a[k]) / (t2 - t0) * (t2 - t1), m2 = (d[k] - b[k]) / (t3 - t1) * (t2 - t1); out[k - 1] = (2 * s3 - 3 * s2 + 1) * b[k] + (s3 - 2 * s2 + s) * m1 + (3 * s2 - 2 * s3) * c[k] + (s3 - s2) * m2; }
  return out;
}

export class SwimBody {
  constructor() { this.on = 0; this.go = 0; this.u = 0; this.t = 0; this.turn = 0; this.surface = 0.46; }

  /** One frame: `wet` in it, `speed` m/s, `fast`, `turn` rad/s. Says which hand went in ('L', 'R') or null; a stroke starts with the right one. */
  update(dt, wet, speed, fast, surface, turn = 0) {
    const ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-r * dt));
    this.on = ease(this.on, wet ? 1 : 0, wet ? 9 : 7); this.go = ease(this.go, wet ? smooth(Math.min(1, Math.max(0, (speed - 0.25) / 0.9))) : 0, 3.2);
    if (wet) this.surface = surface; this.turn = ease(this.turn, Math.max(-1, Math.min(1, turn)), 5);
    const was = this.u; this.t += dt; this.u += dt * (fast ? 0.92 : 0.58) * (0.35 + 0.65 * this.go);
    if (!wet || this.go < 0.5) return null;
    return Math.floor(was) !== Math.floor(this.u) ? 'R' : Math.floor(was + .5) !== Math.floor(this.u + .5) ? 'L' : null;
  }

  /** Lay it over the pose: `q` 24 local rotations, `h` the hips; `off` this body's bones. */
  apply(q, h, off) {
    const k = this.on; if (k < 0.01) return;
    const g = this.go, u = this.u, mix = (a, b) => a + (b - a) * g, put = (j, r) => { _b.fromArray(q, j * 4).normalize().slerp(r, k).toArray(q, j * 4); };
    const roll = -0.52 * Math.cos(TAU * (u - .8)) * g - 0.3 * this.turn * g, breath = g * Math.max(0, Math.cos(TAU * (u - .76))) ** 1.5;
    const lean = mix(0.16, 1.47);
    let tall = 0; for (let j = 1; j < 6; j++) tall += off[j][1];      // hips to the base of the skull: the chin is out, whoever it is
    const root = q4(X, roll, _r).multiply(q4(Z, -lean, _a)); put(0, root);
    h[0] *= 1 - k; h[2] *= 1 - k; h[1] += (this.surface + mix(0.06 - 0.985 * tall + 0.025 * Math.sin(this.t * 2.6), -0.03 + 0.02 * Math.sin(TAU * 2 * u)) - h[1]) * k;
    G.copy(root); pos.set(0, h[1], 0);
    for (const j of [1, 2, 3]) { const r = q4(Z, mix(-0.02, 0.05), _a); put(j, r); pos.add(v.fromArray(off[j]).applyQuaternion(G)); G.multiply(r); }
    // the face looks ahead under the brow, and rolls out to the right for air
    for (const j of [4, 5]) put(j, _a.setFromAxisAngle(Y, -0.52 * breath).multiply(q4(Z, mix(0.06, 0.34 - 0.2 * breath), _c)));
    // legs: egg beater to flutter, the knee a beat behind the hip and the toes stretched
    for (const [j, s] of [[14, -1], [18, 1]]) {
      const e = this.t * 5.2 + (s > 0 ? Math.PI : 0), f = TAU * 3 * u + (s > 0 ? Math.PI : 0);
      put(j, _a.setFromAxisAngle(X, mix(-0.42, -0.03) * s).multiply(q4(Z, mix(0.72 + 0.3 * Math.cos(e), 0.02 + 0.13 * Math.sin(f)), _c)));
      put(j + 1, q4(Z, mix(-1.05 - 0.45 * Math.sin(e), -0.08 - 0.14 * (1 + Math.sin(f - 1.2))), _a));
      put(j + 2, q4(Z, mix(-0.35, -1.0 - 0.15 * Math.sin(f - 2)), _a)); put(j + 3, q4(Z, mix(0, -0.12), _a));
    }
    for (const [J, s] of [[6, -1], [10, 1]]) this.#arm(q, off, J, s, wrap(u + (s > 0 ? 0 : .5)), g, put);
  }

  #arm(q, off, J, s, u, g, put) {
    const a = Math.abs(off[J + 2][2]), b = Math.abs(off[J + 3][2]), L = (a + b) * 0.985, reach = g * Math.max(0, Math.cos(TAU * (u - 0.05)));
    const blade = _a.setFromAxisAngle(X, -0.34 * reach * s); put(J, blade); Gs.copy(G).multiply(blade);       // the shoulder goes with a long arm
    sh.copy(pos).add(v.fromArray(off[J]).applyQuaternion(G)).add(v.fromArray(off[J + 1]).applyQuaternion(Gs));
    const c = this.t * 3.4 + (s > 0 ? 0.6 : 0), P = handAt(u, _p), m = (x, y) => x + (y - x) * g;
    to.set(m(0.62, P[0]), m(-0.42 + 0.06 * Math.sin(c * 2), P[1]), m(0.42 + 0.3 * Math.sin(c), P[2]) * s).multiplyScalar(L);
    const far = to.length(); if (far > L) to.multiplyScalar(L / far);
    const air = u > .6 ? Math.sin(Math.PI * Math.min(1, (u - .6) / .4)) : 0;
    pole.set(m(-0.4, -0.15), m(-1, 0.75 + 0.6 * air), m(0.6, 0.7 - 0.35 * air) * s);
    // two bones: how far along the line the elbow lies, and how far off it
    dir.copy(to).normalize(); const d = Math.max(to.length(), Math.abs(a - b) + 1e-3), x = (a * a - b * b + d * d) / (2 * d), up = Math.sqrt(Math.max(0, a * a - x * x));
    n.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
    el.copy(dir).multiplyScalar(x).addScaledVector(n, up);
    /* Upper arm: along the bone, with the crook of the elbow (at rest it faces ahead) on the side the forearm folds to. */
    const along = ax.copy(el).normalize(), crook = cr.copy(n).negate().addScaledVector(along, n.dot(along)).normalize();
    frame(G1, z.copy(along).multiplyScalar(s), crook);
    put(J + 1, _c.copy(Gs).invert().multiply(G1));
    fore.copy(to).sub(el).normalize().applyQuaternion(_c.copy(G1).invert());
    put(J + 2, _c.setFromUnitVectors(v.set(0, 0, s), fore));
    put(J + 3, q4(Z, m(0.5 * Math.cos(c), 0.22 + 0.75 * Math.sin(Math.PI * Math.min(1, u / .62)) ** 2), _c));       // the palm turns to push the water back
  }
}
const _a = new Quaternion(), _b = new Quaternion(), _c = new Quaternion(), _r = new Quaternion(), G = new Quaternion(), Gs = new Quaternion(), G1 = new Quaternion(), M = new Matrix4(), _p = [0, 0, 0];
const [pos, v, sh, to, pole, dir, n, el, ax, cr, z, fore, y] = Array.from({ length: 13 }, () => new Vector3());
const q4 = (axis, r, out) => out.setFromAxisAngle(axis, r);
/** The turn that takes +Z to `zz` and +X to `xx`. */
const frame = (out, zz, xx) => out.setFromRotationMatrix(M.makeBasis(xx, y.crossVectors(zz, xx), zz));
