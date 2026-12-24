import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { Fn, attribute, uniform, varying, vec2, vec3, vec4, float, cos, sin, dot, cross, mix, step, abs, normalize, cameraViewMatrix } from 'three/tsl';
import { ALL, BIKES, SADDLE0, pedalAt, ankling } from '../vehicle/bikeSpecs.js';
import { ViewCone } from '../core/viewCone.js';
import { buildMoto } from './motoModel.js';

/**
 * The bicycles, built from the numbers in vehicle/bikeSpecs.js (2026-12-22): no
 * download, no brand. Frame tubes, spokes, chain, cranks, brakes, cables, a
 * basket on the city bike, a stand on all of them.
 *
 * ONE MESH A BIKE. Every vertex knows which part it belongs to (PART), and the
 * vertex stage turns the wheels, the cranks, the pedals and the bars, slides the
 * saddle and folds the stand from three numbers per bike. So yours, the street's
 * and the parked ones of one kind are one instanced draw per level of detail:
 * three kinds x three levels = nine at the very most, two to four as a rule.
 *   level 0  yours and whoever is within 7 m    ~8-9k triangles
 *   level 1  to 26 m                            ~1.7k
 *   level 2  to 110 m, then nothing             ~0.35k
 */
export const PART = { frame: 0, bars: 1, front: 2, rear: 3, crank: 4, pedalR: 5, pedalL: 6, saddle: 7, stand: 8, chainT: 9, chainB: 10 };
export const LINK = 0.0254;                                 // two links of chain: what its shine repeats at
export const STAND_FOLD = { centre: -1.5, side: -1.35 };     // radians the stand swings up when you ride
export const standPivot = (b) => (b.stand === 'centre' ? [b.rear[0], b.rear[1] - 0.02] : [-0.1, b.bb[1] + 0.012]);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/* colours, sRGB hex, roughness, metalness; `p` 1 takes the paint of the bike; `e` lamp glow at night */
export const M = {
  paint: { c: 0xffffff, r: 0.34, m: 0.15, p: 1 }, chrome: { c: 0xd6d9dc, r: 0.22, m: 0.92 }, alloy: { c: 0xb4b8bc, r: 0.4, m: 0.85 }, steel: { c: 0x8b9094, r: 0.45, m: 0.8 },
  black: { c: 0x17181a, r: 0.55, m: 0.1 }, rubber: { c: 0x121315, r: 0.86, m: 0 }, wall: { c: 0x1b1c1e, r: 0.8, m: 0 }, grip: { c: 0x2a2623, r: 0.8, m: 0 }, leather: { c: 0x211d1b, r: 0.6, m: 0 },
  tan: { c: 0x6d4527, r: 0.62, m: 0 }, chain: { c: 0x6f7376, r: 0.38, m: 0.85 }, chain2: { c: 0x34373a, r: 0.45, m: 0.8 }, wire: { c: 0xa9adb0, r: 0.42, m: 0.75 }, cable: { c: 0x1c1d20, r: 0.5, m: 0 },
  lamp: { c: 0xf6f2e4, r: 0.15, m: 0.1, e: 1 }, tail: { c: 0xb3131a, r: 0.25, m: 0.1, e: 0.6 }, reflect: { c: 0xe08a1c, r: 0.3, m: 0.2 },
};

/** Triangles with everything a vertex carries. Winding always follows the normals. */
export class Mesh {
  constructor(q) { this.q = q; this.P = []; this.N = []; this.U = []; this.C = []; this.A = []; this.I = []; this.part = 0; this.col = new THREE.Color(); }
  pick(n, m, f) { return this.q === 0 ? n : this.q === 1 ? m : f; }
  v(p, n, u, w, mat) {
    this.col.set(mat.c); this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.U.push(u, w); this.C.push(this.col.r, this.col.g, this.col.b, mat.e ?? 0); this.A.push(this.part, mat.p ?? 0, mat.r, mat.m);
    return this.P.length / 3 - 1;
  }
  tri(a, b, c) {
    const P = this.P, N = this.N, g = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A = g(a), B = g(b), D = g(c);
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (Math.hypot(...n) < 1e-12) return;
    let d = 0; for (const i of [a, b, c]) d += n[0] * N[i * 3] + n[1] * N[i * 3 + 1] + n[2] * N[i * 3 + 2];
    if (d < 0) this.I.push(a, c, b); else this.I.push(a, b, c);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  /** A round bar through points. r: a number or a list as long as the points. */
  tube(pts, r, mat, { seg = 8, caps = true, flat = 1 } = {}) {
    const p = pts.map((a) => (a.isVector3 ? a : V(...a))), R = (i) => (Array.isArray(r) ? r[i] : r), T = p.map((_, i) => p[Math.min(i + 1, p.length - 1)].clone().sub(p[Math.max(i - 1, 0)]).normalize());
    let n = Math.abs(T[0].z) < 0.9 ? V(0, 0, 1) : V(0, 1, 0); n.addScaledVector(T[0], -n.dot(T[0])).normalize();
    const rings = []; let len = 0;
    p.forEach((c, i) => {
      if (i) { len += c.distanceTo(p[i - 1]); n.addScaledVector(T[i], -n.dot(T[i])).normalize(); }
      const b = T[i].clone().cross(n), ring = [];
      for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2, d = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a) * flat); ring.push(this.v(c.clone().addScaledVector(d, R(i)), d.clone().normalize(), len, (k / seg) * Math.PI * 2 * R(i), mat)); }
      rings.push(ring);
    });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < seg; k++) this.quad(rings[i - 1][k], rings[i - 1][k + 1], rings[i][k + 1], rings[i][k]);
    if (caps) for (const e of [0, p.length - 1]) { const N = T[e].clone().multiplyScalar(e ? 1 : -1), c = this.v(p[e], N, 0, 0, mat), ring = rings[e].map((i) => this.v(V(this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]), N, 0, 0, mat)); for (let k = 0; k < seg; k++) this.tri(c, ring[k], ring[k + 1]); }
  }
  /** A profile of [radius, z] turned about Z round (x, y), from angle a0 to a1; hard: every step its own normals. */
  lathe(x, y, prof, seg, mat, { a0 = 0, a1 = Math.PI * 2, flip = 1, mats = null } = {}) {
    let w = 0;
    for (let j = 1; j < prof.length; j++) {
      const [r0, z0] = prof[j - 1], [r1, z1] = prof[j], l = Math.hypot(r1 - r0, z1 - z0) || 1, nr = ((z1 - z0) / l) * flip, nz = (-(r1 - r0) / l) * flip, q = mats?.[j - 1] ?? mat, rows = [[], []];
      for (let i = 0; i <= seg; i++) { const a = a0 + ((a1 - a0) * i) / seg, c = Math.cos(a), s = Math.sin(a), n = V(c * nr, s * nr, nz); rows[0].push(this.v(V(x + c * r0, y + s * r0, z0), n, a * r0, w, q)); rows[1].push(this.v(V(x + c * r1, y + s * r1, z1), n, a * r1, w + l, q)); }
      w += l; for (let i = 0; i < seg; i++) this.quad(rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]);
    }
  }
  /** A tyre: a round section turned about Z. */
  torus(x, y, R, r, seg, side, mat) {
    const rows = [];
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), row = []; for (let k = 0; k <= side; k++) { const b = (k / side) * Math.PI * 2, d = Math.cos(b); row.push(this.v(V(x + c * (R + r * d), y + s * (R + r * d), Math.sin(b) * r), V(c * d, s * d, Math.sin(b)), a * R, b * r, mat)); } rows.push(row); }
    for (let i = 0; i < seg; i++) for (let k = 0; k < side; k++) this.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
  }
  box(cx, cy, cz, w, h, d, mat, rz = 0) {
    const c = Math.cos(rz), s = Math.sin(rz), at = (x, y, z) => V(cx + x * c - y * s, cy + x * s + y * c, cz + z), dir = (x, y, z) => V(x * c - y * s, x * s + y * c, z), W = w / 2, H = h / 2, D = d / 2;
    for (const [n, u, v, a, b, e] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1], W, H, D], [[0, 1, 0], [1, 0, 0], [0, 0, 1], H, W, D], [[0, 0, 1], [1, 0, 0], [0, 1, 0], D, W, H]]) for (const g of [1, -1]) {
      const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => this.v(at(...[0, 1, 2].map((q) => n[q] * a * g + u[q] * b * i + v[q] * e * j)), dir(n[0] * g, n[1] * g, n[2] * g), b * i, e * j, mat)); this.quad(...k);
    }
  }
  /** Rings of points joined up, normals from the shape; `up` closes both ends. */
  loft(rings, mat) {
    const n = rings[0].length, id = [], at = (i, k) => rings[i][(k + n) % n];
    rings.forEach((ring, i) => { const mid = ring.reduce((a, b) => a.add(b), V(0, 0, 0)).multiplyScalar(1 / n); id.push(ring.map((p, k) => { const a = at(i, k + 1).clone().sub(at(i, k - 1)), b = rings[Math.min(i + 1, rings.length - 1)][k].clone().sub(rings[Math.max(i - 1, 0)][k]), N = a.cross(b).normalize(); if (N.dot(p.clone().sub(mid)) < 0) N.negate(); return this.v(p, N, i * 0.04, k * 0.04, mat); })); });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) this.quad(id[i - 1][k], id[i - 1][(k + 1) % n], id[i][(k + 1) % n], id[i][k]);
    for (const e of [0, rings.length - 1]) { const o = rings[e ? e - 1 : 1], c = rings[e].reduce((a, b) => a.add(b), V(0, 0, 0)).multiplyScalar(1 / n), N = c.clone().sub(o.reduce((a, b) => a.add(b), V(0, 0, 0)).multiplyScalar(1 / n)).normalize(), m = this.v(c, N, 0, 0, mat), r = rings[e].map((p) => this.v(p, N, 0, 0, mat)); for (let k = 0; k < n; k++) this.tri(m, r[k], r[(k + 1) % n]); }
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.P, 3)); g.setAttribute('normal', f(this.N, 3)); g.setAttribute('uv', f(this.U, 2)); g.setAttribute('aPaint', f(this.C, 4)); g.setAttribute('aPart', f(this.A, 4));
    g.setIndex(new THREE.BufferAttribute(this.P.length / 3 > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); g.boundingSphere = new THREE.Sphere(V(0, 0.6, 0), 1.3);
    return g;
  }
}
/** Points along a smooth curve through `pts`. */
export const curve = (pts, n) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal').getPoints(n);
const both = (f) => { f(1); f(-1); };

function wheel(k, b, part, [x, y], rear) {
  k.part = part; const r = b.tyre, R = b.R - r, rim = R - r * 0.75, deep = b.id === 'road' ? 0.024 : 0.013, w = Math.max(0.009, r * 0.62), seg = k.pick(b.id === 'trail' ? 40 : 48, 24, 14);
  k.torus(x, y, R, r, seg, k.pick(b.id === 'trail' ? 7 : 9, 5, 4), M.rubber);
  if (k.q === 0 && b.id === 'trail') for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; k.box(x + Math.cos(a) * (b.R - 0.0015), y + Math.sin(a) * (b.R - 0.0015), (i % 2 ? 1 : -1) * 0.009, 0.005, 0.016, 0.012, M.rubber, a); }
  const m = b.id === 'city' ? M.alloy : M.black;
  if (k.q < 2) k.lathe(x, y, [[rim + 0.006, -w], [rim + 0.006, w], [rim - deep, w * 0.45], [rim - deep, -w * 0.45], [rim + 0.006, -w]], seg, m);
  const hub = rear ? 0.03 : 0.024, fl = rear ? 0.034 : 0.03;
  k.lathe(x, y, [[0, -fl - 0.012], [0.013, -fl - 0.012], [0.013, -fl], [hub, -fl], [hub, -fl + 0.004], [0.014, -fl + 0.007], [0.014, fl - 0.007], [hub, fl - 0.004], [hub, fl], [0.013, fl], [0.013, fl + 0.012], [0, fl + 0.012]].filter((_, i) => k.q === 0 || [0, 1, 10, 11].includes(i)), k.pick(14, 8, 5), M.alloy);
  /* spokes: crossed two and two at the near level, straight and thicker beyond, or they vanish into a shimmer */
  const n = k.pick(32, 16, 8), th = k.pick(0.00115, 0.0019, 0.0035);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, z = (i % 2 ? 1 : -1) * fl * 0.93, lag = k.q === 0 ? ((i >> 1) % 2 ? 1 : -1) * 1.15 : 0;
    k.tube([[x + Math.cos(a + lag) * hub * 0.9, y + Math.sin(a + lag) * hub * 0.9, z], [x + Math.cos(a) * (rim - deep * 0.6), y + Math.sin(a) * (rim - deep * 0.6), z * 0.12]], th, M.wire, { seg: k.pick(4, 3, 3), caps: false });
  }
  if (k.q === 0) { const a = 0.4; k.box(x + Math.cos(a) * 0.2, y + Math.sin(a) * 0.2, 0.004, 0.06, 0.028, 0.009, M.reflect, a + Math.PI / 2); k.tube([[x + Math.cos(2.2) * (rim - deep), y + Math.sin(2.2) * (rim - deep), 0], [x + Math.cos(2.2) * (rim - deep - 0.032), y + Math.sin(2.2) * (rim - deep - 0.032), 0]], 0.0028, M.black, { seg: 5 }); }
  if (b.id === 'trail' && k.q < 2) k.lathe(x, y, [[0.05, -0.046], [0.082, -0.046], [0.082, -0.0435], [0.05, -0.0435]], k.pick(28, 12, 8), M.steel);      // the disc
  if (rear && b.id !== 'city' && k.q < 2) for (let i = 0; i < k.pick(6, 2, 0); i++) k.lathe(x, y, [[0.012, 0.04 + i * 0.0045], [0.05 - i * 0.0052, 0.04 + i * 0.0045], [0.05 - i * 0.0052, 0.042 + i * 0.0045], [0.012, 0.042 + i * 0.0045]], k.pick(22, 10, 6), M.chain);
}

const saddle = (k, city) => {
  k.part = PART.saddle; const L = city ? 0.265 : 0.275, W = city ? 0.105 : 0.071, n = k.pick(12, 6, 3), m = k.pick(12, 8, 5), s = { x: SADDLE.x + 0.05, y: SADDLE.y };       // forward on its clamp: the sitting bones are behind the middle
  const rings = Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, x = s.x + 0.15 - u * L, w = 0.019 + (W - 0.019) * Math.max(0, Math.min(1, (u - 0.28) / 0.5)) ** 1.35 * (u > 0.93 ? 0.86 : 1), h = 0.024 + 0.02 * u, dip = 0.012 * Math.sin(u * Math.PI) - (u < 0.12 ? (0.12 - u) * 0.1 : 0) * -1;
    return Array.from({ length: m }, (_, j) => { const a = (j / m) * Math.PI * 2, c = Math.cos(a), t = Math.sin(a); return V(x, s.y - dip - 0.004 + (t > 0 ? t ** 0.7 * 0.004 : -(Math.abs(t) ** 0.8) * h) - 0.012 * c * c * (city ? 0.6 : 1), c * w); });
  });
  k.loft(rings, city ? M.tan : M.leather);
  if (k.q < 2) { both((z) => k.tube([[s.x + 0.1, s.y - 0.03, z * 0.016], [s.x + 0.05, s.y - 0.05, z * 0.022], [s.x - 0.05, s.y - 0.05, z * 0.022], [s.x - 0.1, s.y - 0.034, z * 0.04]], 0.0035, M.steel, { seg: k.pick(6, 4, 3), caps: false })); if (k.q === 0 && city) both((z) => k.tube([[s.x - 0.085, s.y - 0.028, z * 0.055], [s.x - 0.085, s.y - 0.085, z * 0.05]], 0.016, M.black, { seg: 9 })); }
};
const SADDLE = { x: 0, y: 0 };

/** One bike at one level of detail (0 near .. 2 far), in its own frame. */
export function buildBike(id, q = 0) {
  if (BIKES[id].engine) return buildMoto(q);
  const b = BIKES[id], k = new Mesh(q), city = id === 'city', road = id === 'road', trail = id === 'trail', S = k.pick(10, 6, 4), T = k.pick(8, 5, 3), [ax, ay] = b.axis, on = (t, z = 0) => V(b.top[0] + ax * t, b.top[1] + ay * t, z), seat = (h, z = 0) => V(b.bb[0] + b.seatDir[0] * h, b.bb[1] + b.seatDir[1] * h, z), hub = b.rear, F = b.front;
  SADDLE.x = seat(SADDLE0).x; SADDLE.y = seat(SADDLE0).y;
  wheel(k, b, PART.front, F, false); wheel(k, b, PART.rear, hub, true);

  /* ---- the frame ---- */
  k.part = PART.frame; const tubeR = trail ? 0.0195 : road ? 0.0165 : 0.0155, crown = (b.R + (trail ? 0.115 : 0.045) + (F[1] - b.top[1])) / ay, hb = Math.max(crown + 0.02, city ? -0.13 : road ? -0.12 : -0.12), seatTop = city ? 0.44 : road ? 0.53 : 0.44;
  k.tube([on(hb), on(-0.005)], tubeR + 0.0035, M.paint, { seg: S }); if (k.q === 0) for (const t of [hb, -0.005]) k.tube([on(t - 0.006), on(t + 0.006)], tubeR + 0.007, M.black, { seg: 12 });
  k.tube([seat(0), seat(seatTop)], tubeR, M.paint, { seg: S }); k.tube([V(0, b.bb[1], -0.036), V(0, b.bb[1], 0.036)], 0.022, M.paint, { seg: S });
  if (k.q === 0) k.tube([seat(seatTop - 0.022), seat(seatTop + 0.004)], tubeR + 0.004, M.black, { seg: 12 });
  const h1 = on(hb + 0.03), h2 = on(-0.035), n = k.pick(12, 6, 3);
  if (city) {                                                // the loop you step through: two tubes side by side low down
    k.tube(curve([[h1.x, h1.y, 0], [0.29, 0.5, 0], [0.17, 0.375, 0], [0.06, 0.33, 0], [-0.045, 0.36, 0]], n), 0.0205, M.paint, { seg: S, flat: 0.8 });
    k.tube(curve([[h2.x, h2.y, 0], [0.265, 0.6, 0], [0.13, 0.475, 0], [0.0, 0.42, 0], [-0.065, 0.43, 0]], n), 0.0135, M.paint, { seg: S });
  } else { k.tube([h1, V(0.012, b.bb[1] + 0.01, 0)], tubeR + 0.005, M.paint, { seg: S }); k.tube([on(road ? -0.03 : -0.045), seat(seatTop - 0.025)], tubeR - 0.001, M.paint, { seg: S }); }
  const end = 0.062;
  both((z) => { const w = z * end;
    k.tube(k.q === 2 ? [[-0.02, b.bb[1], z * 0.03], [hub[0], hub[1], w]] : [[-0.012, b.bb[1], z * 0.028], [-0.09, b.bb[1] + 0.005, z * 0.036], [hub[0] + 0.12, hub[1] - 0.004, z * 0.055], [hub[0], hub[1], w]], city ? 0.0095 : 0.0105, M.paint, { seg: T });
    const st = seat(seatTop - 0.05, z * 0.012); k.tube(k.q === 2 ? [st, [hub[0], hub[1], w]] : [st, [(st.x + hub[0]) / 2 - 0.02, (st.y + hub[1]) / 2 + 0.03, z * 0.04], [hub[0], hub[1], w]], 0.0078, M.paint, { seg: T });
    if (k.q === 0) k.lathe(hub[0], hub[1], z > 0 ? [[0.012, w - 0.006], [0.012, w + 0.008], [0, w + 0.008]] : [[0, w - 0.008], [0.012, w - 0.008], [0.012, w + 0.006]], 8, M.steel);
  });
  /* post and saddle */
  k.part = PART.saddle; k.tube([seat(seatTop - 0.12), seat(SADDLE0 - 0.045)], 0.0132, city ? M.chrome : M.black, { seg: S }); saddle(k, city);

  /* ---- fork, bars, what hangs on them ---- */
  k.part = PART.bars; const cz = trail ? 0.066 : Math.max(0.04, b.tyre + 0.026), top = on(crown);
  if (trail) {
    both((z) => { const e = V(F[0], F[1], z * cz), up = on(crown, z * cz).add(V(ax * -0.0 + 0.012, 0.0, 0)), m = up.clone().lerp(e, 0.42); k.tube([up, m], 0.0165, M.alloy, { seg: S }); k.tube([m, e], 0.0205, M.black, { seg: S }); });
    k.box(top.x + 0.006, top.y + 0.004, 0, 0.036, 0.028, cz * 2 + 0.036, M.black, b.head - Math.PI / 2); if (k.q < 2) { const m = on(crown).lerp(V(F[0], F[1], 0), 0.45); k.tube([[m.x + 0.022, m.y + 0.02, -cz], [m.x + 0.026, m.y + 0.055, 0], [m.x + 0.022, m.y + 0.02, cz]].map((p) => V(...p)), 0.009, M.black, { seg: T }); }
  } else {
    both((z) => k.tube(k.q === 2 ? [on(crown, z * cz * 0.7), [F[0], F[1], z * 0.05]] : curve([[top.x, top.y, z * cz * 0.55], [top.x + 0.012, top.y - 0.04, z * cz], [F[0] - 0.035, F[1] + 0.12, z * 0.049], [F[0], F[1], z * 0.05]], k.pick(9, 4, 2)), 0.0098, city ? M.chrome : M.paint, { seg: T }));
    k.box(top.x, top.y + 0.004, 0, 0.034, 0.026, cz * 1.6, city ? M.chrome : M.paint, b.head - Math.PI / 2);
  }
  if (k.q === 0) both((z) => k.tube([[F[0], F[1], z * 0.048], [F[0], F[1], z * 0.066]], 0.011, M.steel, { seg: 8 }));
  const mid = city ? V(0.335, 1.002, 0) : road ? V(0.462, 0.945, 0) : V(0.432, 1.032, 0), steer = on(city ? 0.13 : road ? 0.075 : 0.06);
  k.tube([on(-0.01), steer], 0.0125, city ? M.chrome : M.black, { seg: S }); k.tube(city ? [steer, mid] : [on(road ? 0.055 : 0.04), mid], city ? 0.013 : 0.0165, city ? M.chrome : M.black, { seg: S });
  const g = b.grip, G = (z, t, r = 0) => V(g.at[0] + g.in[0] * t, g.at[1] + g.in[1] * t + r, (g.at[2] + g.in[2] * t) * z), bar = (pts, r, m) => both((z) => k.tube(curve(pts.map(([x, y, w]) => [x, y, w * z]), k.pick(14, 7, 3)), r, m, { seg: k.pick(9, 5, 3) }));
  if (city) {
    bar([[mid.x, mid.y, 0], [0.352, 1.012, 0.07], [0.358, 1.036, 0.135], [0.335, 1.041, 0.18], G(1, 0.03).toArray(), G(1, -0.055).toArray()], 0.0112, M.chrome);
    both((z) => k.tube([G(z, 0.062), G(z, -0.062)], [0.0158, 0.0168], M.grip, { seg: k.pick(12, 6, 4) }));
    both((z) => { if (k.q === 2) return; const a = G(z, 0.078), e = G(z, -0.03, -0.045); k.tube([a, V(a.x + 0.012, a.y - 0.03, a.z + z * 0.018), V(e.x + 0.02, e.y - 0.004, e.z + z * 0.028), V(e.x, e.y, e.z + z * 0.03)], [0.007, 0.0065, 0.0055, 0.0065], M.alloy, { seg: k.pick(7, 4, 3) }); });
  } else if (road) {
    bar([[mid.x, mid.y, 0], [mid.x, mid.y, 0.13], [mid.x + 0.004, mid.y, 0.18], [0.505, 0.945, 0.202], [0.552, 0.932, 0.207], [0.573, 0.892, 0.21], [0.558, 0.843, 0.212], [0.52, 0.82, 0.213], [0.445, 0.812, 0.214]], 0.0145, M.black);
    both((z) => k.tube([V(0.545, 0.932, 0.206 * z), V(0.574, 0.95, 0.207 * z), V(0.594, 0.982, 0.207 * z), V(0.607, 1.012, 0.206 * z)], [0.0165, 0.0195, 0.0185, 0.013], M.leather, { seg: k.pick(10, 6, 4) }));
    both((z) => k.tube([V(0.606, 0.975, 0.209 * z), V(0.63, 0.93, 0.212 * z), V(0.622, 0.872, 0.216 * z), V(0.612, 0.835, 0.22 * z)], [0.009, 0.007, 0.0065, 0.005], M.alloy, { seg: k.pick(7, 4, 3), flat: 0.6 }));
  } else {
    bar([[mid.x, mid.y, 0], [mid.x + 0.004, mid.y + 0.002, 0.06], G(1, 0.08).toArray(), G(1, -0.058).toArray()], 0.0125, M.black);
    both((z) => k.tube([G(z, 0.062), G(z, -0.062)], [0.0165, 0.0172], M.grip, { seg: k.pick(12, 6, 4) }));
    both((z) => { if (k.q === 2) return; const a = G(z, 0.088); k.box(a.x, a.y - 0.008, a.z, 0.03, 0.02, 0.022, M.black); k.tube([V(a.x + 0.012, a.y - 0.008, a.z), V(a.x + 0.05, a.y - 0.028, a.z + z * 0.022), V(a.x + 0.045, a.y - 0.034, a.z + z * 0.1)], [0.007, 0.006, 0.0055], M.alloy, { seg: k.pick(7, 4, 3) }); });
  }
  if (k.q === 0) {                                          // cables, and the bell by the left thumb
    both((z) => { const a = city ? G(z, 0.085) : road ? V(0.5, 0.94, 0.2 * z) : G(z, 0.09), e = on(hb + 0.05, z * 0.016); k.tube(curve([[a.x, a.y, a.z], [a.x + (road ? -0.01 : 0.09), a.y - 0.02, a.z * 0.6], [e.x + 0.075, (a.y + e.y) / 2 + 0.02, a.z * 0.22], [e.x + 0.03, e.y, e.z]], 12), 0.0026, M.cable, { seg: 5, caps: false }); });
    const w = city ? G(-1, 0.115) : road ? V(mid.x, mid.y, -0.07) : G(-1, 0.13); const i0 = k.P.length / 3;
    for (let i = 0; i <= 5; i++) for (let j = 0; j <= 12; j++) { const a = (i / 5) * Math.PI / 2, c = (j / 12) * Math.PI * 2, d = V(Math.cos(a) * Math.cos(c), Math.sin(a), Math.cos(a) * Math.sin(c)); k.v(V(w.x + d.x * 0.02, w.y + 0.018 + d.y * 0.016, w.z + d.z * 0.02), d, c * 0.02, a * 0.02, M.chrome); }
    for (let i = 0; i < 5; i++) for (let j = 0; j < 12; j++) { const a = i0 + i * 13 + j; k.quad(a, a + 1, a + 14, a + 13); }
    k.tube([[w.x, w.y, w.z], [w.x, w.y + 0.019, w.z]], 0.012, M.black, { seg: 8 });
  }
  /* lamp in front, on the fork of the city bike and on the bars of the others */
  const L = city ? V(F[0] + 0.012, F[1] + 0.19, -0.082) : road ? V(mid.x + 0.035, mid.y + 0.006, 0.05) : V(mid.x + 0.035, mid.y + 0.004, 0.055), lr = city ? 0.024 : 0.015;
  if (k.q < 2) k.tube([V(L.x - 0.035, L.y, L.z), V(L.x - 0.01, L.y, L.z), V(L.x + 0.02, L.y, L.z)], [lr * 0.55, lr * 0.95, lr], city ? M.chrome : M.black, { seg: k.pick(12, 6, 4) }); k.tube([V(L.x + 0.019, L.y, L.z), V(L.x + 0.024, L.y, L.z)], lr * 0.9, M.lamp, { seg: k.pick(12, 6, 4) });
  if (city) {
    /* the basket: a rim, a floor and wires */
    const x0 = 0.545, x1 = 0.79, y0 = 0.735, y1 = 0.965, wd = 0.145, wu = 0.195, B = (u, v, z) => V(x0 + (v ? -0.03 : 0.02) + (x1 - x0 - (v ? -0.045 : 0.04)) * u, y0 + (y1 - y0) * v + (v ? 0.0 : 0), z * (wd + (wu - wd) * v)), loop = (v) => [B(0, v, -1), B(1, v, -1), B(1, v, 1), B(0, v, 1), B(0, v, -1)], r = k.pick(0.0016, 0.0022, 0.004), o = { seg: k.pick(4, 3, 3), caps: false };
    k.tube(loop(1), k.pick(0.0042, 0.0045, 0.006), M.wire, { seg: k.pick(6, 4, 3), caps: false }); k.tube(loop(0), k.pick(0.003, 0.0035, 0.005), M.wire, o); const lerp = (a, c, t) => a.clone().lerp(c, t);
    for (const v of k.pick([0.16, 0.33, 0.5, 0.67, 0.84], [0.33, 0.67], [0.5])) k.tube(Array.from({ length: 5 }, (_, i) => lerp(loop(0)[i], loop(1)[i], v)), r, M.wire, o);
    const down = k.pick(12, 5, 2); for (const [i, c] of [[0, down], [1, down + 2], [2, down], [3, down + 2]]) for (let j = 1; j < c; j++) k.tube([lerp(loop(0)[i], loop(0)[i + 1], j / c), lerp(loop(1)[i], loop(1)[i + 1], j / c)], r, M.wire, o);
    for (let j = 1; j < k.pick(11, 5, 2); j++) k.tube([lerp(B(0, 0, -1), B(0, 0, 1), j / k.pick(11, 5, 2)), lerp(B(1, 0, -1), B(1, 0, 1), j / k.pick(11, 5, 2))], r, M.wire, o); if (k.q === 0) for (let j = 1; j < 7; j++) k.tube([lerp(B(0, 0, -1), B(1, 0, -1), j / 7), lerp(B(0, 0, 1), B(1, 0, 1), j / 7)], r, M.wire, o);
    if (k.q < 2) both((z) => k.tube([[F[0] + 0.004, F[1], z * 0.064], [x0 + 0.1, y0 - 0.02, z * 0.085], [x0 + 0.1, y0, z * 0.085]], 0.0036, M.steel, { seg: T })); k.tube([[on(0.03).x, on(0.03).y, 0], [x0 - 0.015, y1 - 0.07, 0]], 0.007, M.steel, { seg: T });
  }
  /* ---- mudguards, carrier, reflector ---- */
  const guard = (x, y, a0, a1, m = M.paint) => { const R = b.R + 0.017, w = 0.026, prof = [[R - 0.012, -w], [R, -w * 0.62], [R + 0.004, 0], [R, w * 0.62], [R - 0.012, w]], o = { a0, a1 }, n = k.pick(22, 10, 5), p = k.q === 2 ? [prof[0], prof[2], prof[4]] : prof; k.lathe(x, y, p, n, m, o); k.lathe(x, y, p.map(([r, z]) => [r - 0.0015, z]), n, m, { ...o, flip: -1 }); };
  if (city) {
    guard(F[0], F[1], 0.42, 2.45, M.alloy); k.part = PART.frame; guard(hub[0], hub[1], 0.75, 3.5, M.alloy);
    const cy = hub[1] + b.R + 0.075, bars = k.pick([-0.066, -0.022, 0.022, 0.066], [-0.066, 0.066], [-0.06, 0.06]); for (const z of bars) k.tube([[hub[0] + 0.16, cy, z], [hub[0] - 0.2, cy, z]], 0.0048, M.steel, { seg: T });
    for (const x of k.pick([0.16, 0.04, -0.08, -0.2], [0.16, -0.2], [])) k.tube([[hub[0] + x, cy, -0.066], [hub[0] + x, cy, 0.066]], 0.0045, M.steel, { seg: T }); both((z) => { k.tube([[hub[0] - 0.12, cy, z * 0.066], [hub[0], hub[1] + 0.02, z * 0.07]], 0.0045, M.steel, { seg: T }); if (k.q === 0) { k.tube([[hub[0] + 0.08, cy, z * 0.066], [hub[0], hub[1] + 0.02, z * 0.07]], 0.0045, M.steel, { seg: T }); k.tube([[hub[0] - 0.29, hub[1] + 0.2, z * 0.025], [hub[0], hub[1], z * 0.068]], 0.0024, M.steel, { seg: 5 }); } });
    k.tube([[hub[0] + 0.16, cy, 0], [seat(0.4).x, seat(0.4).y, 0]], 0.0055, M.steel, { seg: T }); k.box(hub[0] - 0.345, hub[1] + 0.115, 0, 0.014, 0.036, 0.05, M.tail, 0.25);
    /* chain case: two discs and the belt round them */
    const c0 = [0, b.bb[1], 0.112], c1 = [hub[0], hub[1], 0.052], n = k.pick(14, 7, 4), dx = c1[0] - c0[0], dy = c1[1] - c0[1], D = Math.hypot(dx, dy), al = Math.acos((c0[2] - c1[2]) / D), be = Math.atan2(dy, dx), ol = []; for (let i = 0; i <= n; i++) { const a = be + al + ((Math.PI * 2 - 2 * al) * i) / n; ol.push([c0[0] + Math.cos(a) * c0[2], c0[1] + Math.sin(a) * c0[2]]); } for (let i = 0; i <= n; i++) { const a = be - al + (2 * al * i) / n; ol.push([c1[0] + Math.cos(a) * c1[2], c1[1] + Math.sin(a) * c1[2]]); }
    const mid2 = [hub[0] * 0.4, (b.bb[1] + hub[1]) / 2]; for (const [z, s] of [[0.04, -1], [0.071, 1]]) { const c = k.v(V(...mid2, z), V(0, 0, s), 0, 0, M.black), r = ol.map(([x, y]) => k.v(V(x, y, z), V(0, 0, s), x, y, M.black)); r.forEach((v, i) => k.tri(c, v, r[(i + 1) % r.length])); }
    ol.forEach(([x, y], i) => { const [u, w] = ol[(i + 1) % ol.length], N = V(w - y, -(u - x), 0).normalize(); if (N.dot(V((x + u) / 2 - mid2[0], (y + w) / 2 - mid2[1], 0)) < 0) N.negate(); k.quad(...[[x, y, 0.04], [u, w, 0.04], [u, w, 0.071], [x, y, 0.071]].map((p) => k.v(V(...p), N, p[0], p[2], M.black))); });
    if (k.q === 0) k.tube([[hub[0] + 0.16, hub[1] + 0.21, -0.03], [hub[0] + 0.2, hub[1] + 0.19, -0.06], [hub[0] + 0.19, hub[1] + 0.13, -0.06]], 0.009, M.black, { seg: 8 });       // the ring lock
  } else {
    k.part = PART.saddle; k.box(seat(SADDLE0 - 0.12).x - 0.026, seat(SADDLE0 - 0.12).y, 0, 0.014, 0.034, 0.026, M.tail, 0.3); k.part = PART.frame;
    if (k.q < 2) {                                           // rear gear, brakes, and a bottle on the road bike
      k.box(hub[0] + 0.012, hub[1] - 0.055, 0.062, 0.028, 0.06, 0.014, M.black, 0.25); k.box(hub[0] + 0.035, hub[1] - 0.115, 0.056, 0.022, 0.085, 0.01, M.black, -0.35); if (k.q === 0) for (const [x, y] of [[0.02, -0.085], [0.048, -0.145]]) k.lathe(hub[0] + x, hub[1] + y, [[0, 0.049], [0.017, 0.049], [0.017, 0.055], [0, 0.055]], 10, M.chain2);
      if (road) { const a = h1.clone().lerp(V(0, b.bb[1], 0), 0.38), c = h1.clone().lerp(V(0, b.bb[1], 0), 0.78), up = V(-0.03, 0.046, 0); k.tube([c.clone().add(up), a.clone().add(up), a.clone().add(up).lerp(a.clone().add(up).add(a.clone().sub(c).multiplyScalar(0.12)), 1)], [0.036, 0.036, 0.018], M.alloy, { seg: k.pick(12, 6, 4) }); k.box(hub[0] + 0.115, hub[1] + 0.335, 0, 0.02, 0.045, 0.052, M.black, 0.5); k.part = PART.bars; k.box(on(crown).x + 0.03, on(crown).y - 0.008, 0, 0.018, 0.045, 0.05, M.black, b.head - 1.4); }
      else { k.box(hub[0] + 0.055, hub[1] + 0.055, -0.052, 0.05, 0.03, 0.026, M.black, 0.8); k.part = PART.bars; k.box(F[0] - 0.05, F[1] + 0.06, -0.052, 0.03, 0.055, 0.026, M.black, 0.35); }
    }
  }

  /* ---- cranks: the right one drawn up, the left one down ---- */
  k.part = PART.crank; const BY = b.bb[1], rc = city ? 0 : road ? 0.098 : 0.066, zc = 0.047;
  both((z) => { k.tube([[0, BY - z * 0.012, z * 0.088], [0, BY + z * b.crank * 0.5, z * 0.09], [0, BY + z * (b.crank + 0.012), z * 0.094]], [0.0165, 0.012, 0.0125], city ? M.chrome : M.black, { seg: T, flat: 0.62 }); }); k.tube([[0, BY, -0.092], [0, BY, 0.092]], 0.0125, M.steel, { seg: T });
  if (!city) { const s = k.pick(36, 16, 8); k.lathe(0, BY, [[rc - 0.016, zc - 0.002], [rc + 0.004, zc - 0.002], [rc + 0.004, zc + 0.002], [rc - 0.016, zc + 0.002], [rc - 0.016, zc - 0.002]], s, M.chain2); if (k.q < 2) for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; k.tube([[0, BY, zc + 0.008], [Math.cos(a) * (rc - 0.01), BY + Math.sin(a) * (rc - 0.01), zc]], 0.0065, M.black, { seg: T }); } if (k.q === 0) for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; k.box(Math.cos(a) * (rc + 0.005), BY + Math.sin(a) * (rc + 0.005), zc, 0.006, 0.005, 0.002, M.chain2, a); } }
  both((z) => { k.part = z > 0 ? PART.pedalR : PART.pedalL; const w = z * b.pedalZ; k.tube([[0, 0, z * 0.094], [0, 0, w + z * 0.042]], 0.007, M.steel, { seg: T });
    if (k.q === 0) { for (const x of [-0.042, 0.042]) k.box(x, 0, w, 0.012, 0.022, 0.09, M.black); for (const e of [-0.04, 0, 0.04]) k.box(0, 0, w + e, 0.086, 0.02, 0.011, M.black); for (const x of [-0.049, 0.049]) k.box(x, 0, w, 0.003, 0.012, 0.055, M.reflect); } else k.box(0, 0, w, 0.095, 0.022, 0.086, M.black); });
  /* ---- chain, in two runs; the teeth hide its ends ---- */
  if (!city && k.q < 2) {
    const rr = 0.032, dx = hub[0], dy = hub[1] - BY; for (const up of [1, -1]) { k.part = up > 0 ? PART.chainT : PART.chainB; const a = V(0, BY + up * rc, zc), e = V(hub[0], hub[1] + up * rr, zc), n = Math.round(a.distanceTo(e) / LINK) + 1; for (let i = 0; i < (k.q === 0 ? n * 2 : 1); i++) { const t0 = k.q ? 0 : i * LINK / 2, p = a.clone().addScaledVector(e.clone().sub(a).normalize(), t0 + (k.q ? a.distanceTo(e) / 2 : 0)); k.box(p.x, p.y, zc, k.q ? a.distanceTo(e) : LINK / 2 - 0.0022, i % 2 ? 0.0052 : 0.0075, i % 2 ? 0.0075 : 0.005, i % 2 ? M.chain2 : M.chain, Math.atan2(a.y - e.y, a.x - e.x)); } }
    if (k.q === 0) { k.part = PART.frame; k.lathe(0, BY, [[rc - 0.004, zc - 0.0035], [rc + 0.004, zc - 0.0035], [rc + 0.004, zc + 0.0035], [rc - 0.004, zc + 0.0035]], 20, M.chain, { a0: -Math.PI / 2, a1: Math.PI / 2 }); }
  }
  /* ---- the stand, drawn down ---- */
  k.part = PART.stand; const [px, py] = standPivot(b);
  if (b.stand === 'centre') { both((z) => k.tube([[px, py, z * 0.078], [px - 0.02, py * 0.5, z * 0.1], [px - 0.055, 0.008, z * 0.125], [px - 0.1, 0.006, z * 0.125]], 0.0065, M.steel, { seg: T })); k.tube([[px - 0.02, py * 0.5, -0.1], [px - 0.02, py * 0.5, 0.1]], 0.0055, M.steel, { seg: T }); } else { const d = Math.sin(b.restLean); k.tube([[px, py, -0.045], [px + 0.02, py * 0.5, -0.045 - py * 0.32], [px + 0.035, -d * 0.0 - 0.17 * d + 0.004, -0.17]], 0.0068, M.steel, { seg: T }); k.tube([[px + 0.035, 0.018 - 0.17 * d, -0.166], [px + 0.036, 0.003 - 0.17 * d, -0.172]], 0.0105, M.black, { seg: T }); }
  return k.build();
}

/* ------------------------------------------------------------------ how a bike stands and moves */

let NIGHT = null;
/** 0 by day .. 1 at night: how hot the lamps burn on a bike that is being ridden. */
export function setBikeNight(k) { if (NIGHT) NIGHT.value = k; }

function bikeMaterial() {
  const m = new MeshStandardNodeMaterial(); m.name = 'bicycles';
  const of = (f, n = 4) => uniform(n === 4 ? new THREE.Vector4() : new THREE.Vector2()).onObjectUpdate(({ object }, self) => { f(object.userData.bike ?? BIKES.city, self.value); return self.value; });
  const hubs = of((b, v) => v.set(...b.front, ...b.rear)), axis = of((b, v) => v.set(...b.axis, ...b.top)), turn = of((b, v) => v.set(...b.bb, ...b.seatDir)), stand = of((b, v) => v.set(...standPivot(b), STAND_FOLD[b.stand], b.crank));
  const run = of((b, v) => { const rc = b.id === 'road' ? 0.098 : 0.066, t = new THREE.Vector2(-b.rear[0], b.bb[1] + rc - b.rear[1] - 0.032).normalize(), u = new THREE.Vector2(b.rear[0], b.rear[1] - 0.032 - b.bb[1] + rc).normalize(); v.set(t.x, t.y, u.x, u.y); });
  NIGHT ??= uniform(0);
  const paint = attribute('aPaint', 'vec4'), part = attribute('aPart', 'vec4'), r0 = attribute('aRow0', 'vec4'), r1 = attribute('aRow1', 'vec4'), r2 = attribute('aRow2', 'vec4'), pose = attribute('aPose', 'vec4'), tint = attribute('aTint', 'vec4');
  const vN = varying(vec3(), 'vBikeN'), vC = varying(vec4(), 'vBikeC'), vM = varying(vec3(), 'vBikeM');
  /* pose: steer, wheel angle, crank angle, saddle lift.   tint: paint, and stand (0 folded, 1 down) + 2 for lamps lit */
  m.positionNode = Fn(() => {
    const id = part.x, is = (n) => step(abs(id.sub(n)), 0.5), near = (a, b) => is(a).add(is(b));
    const front = is(PART.front).toVar(), rear = is(PART.rear).toVar(), crank = is(PART.crank).toVar(), pedR = is(PART.pedalR).toVar(), pedL = is(PART.pedalL).toVar(), leg = is(PART.stand).toVar();
    const lamps = step(1.5, tint.w).toVar(), down = tint.w.sub(lamps.mul(2)).toVar(), ped = pedR.add(pedL).toVar();
    const arm = pose.z.add(pedL.mul(Math.PI)).toVar();
    // one turn about Z round one pivot, whatever the part is
    const pivot = hubs.xy.mul(front).add(hubs.zw.mul(rear)).add(turn.xy.mul(crank)).add(stand.xy.mul(leg)).toVar();
    const tip = float(0.2).add(cos(arm.sub(4.4)).mul(0.2));
    const angle = pose.y.negate().mul(front.add(rear)).sub(pose.z.mul(crank)).sub(tip.mul(ped)).add(stand.z.mul(leg).mul(float(1).sub(down))).toVar();
    const c = cos(angle).toVar(), s = sin(angle).toVar();
    const spin = (v) => vec3(v.x.mul(c).sub(v.y.mul(s)), v.x.mul(s).add(v.y.mul(c)), v.z);
    const p0 = attribute('position', 'vec3'), n0 = attribute('normal', 'vec3');
    const chain = pose.z.mul(is(PART.chainT).mul(1).add(is(PART.chainB))).toVar();
    const a = spin(p0.sub(vec3(pivot, 0))).add(vec3(pivot, 0))
      .add(vec3(turn.xy.add(vec2(sin(arm), cos(arm)).mul(stand.w)), 0).mul(ped))
      .add(vec3(turn.zw.mul(pose.w), 0).mul(is(PART.saddle)))
      .add(vec3(run.xy.mul(is(PART.chainT)).add(run.zw.mul(is(PART.chainB))).mul(chain.mul(0.08).div(LINK).fract().mul(LINK)), 0)).toVar();
    const n = spin(n0).toVar();
    // the bars and everything on them, about the steering axis
    const d = pose.x.mul(front.add(is(PART.bars))).toVar(), cd = cos(d).toVar(), sd = sin(d).toVar(), k = vec3(axis.xy, 0).toVar(), o = vec3(axis.zw, 0).toVar();
    const swing = (v) => v.mul(cd).add(cross(k, v).mul(sd)).add(k.mul(dot(k, v)).mul(float(1).sub(cd)));
    const q = vec4(swing(a.sub(o)).add(o), 1).toVar(), nq = swing(n).toVar();
    vN.assign(vec3(dot(r0.xyz, nq), dot(r1.xyz, nq), dot(r2.xyz, nq)));
    vC.assign(vec4(mix(paint.xyz, tint.xyz, part.y), paint.w.mul(lamps))); vM.assign(vec3(part.z, part.w, 0));
    return vec3(dot(r0, q), dot(r1, q), dot(r2, q));
  })();
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(vN, 0)).xyz);
  m.colorNode = vec4(vC.xyz, 1); m.roughnessNode = vM.x; m.metalnessNode = vM.y;
  m.emissiveNode = vC.xyz.mul(vC.w).mul(NIGHT.mul(5).add(0.35));
  return m;
}

const STRIDE = 20, NEAR = 7, MID = 26, FAR = 110;
export const LEVELS = { NEAR, MID, FAR };
const _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), _e = new THREE.Euler();
/** The world matrix of a bike: { x, y, z, yaw, pitch, lean }. */
export function bikeMatrix(b, out = _m) { return out.makeRotationFromEuler(_e.set(-(b.lean || 0), b.yaw, b.pitch || 0, 'YZX')).setPosition(b.x, b.y, b.z); }

/**
 * Every bicycle in the picture. `put(bike)` each one each frame, then `draw(eye)`:
 *   bike = { kind, x, y, z, yaw, lean, pitch, steer, wheel, crank, seat (saddle height), stand 0..1, lamps, color (THREE.Color), mine }
 */
export class BikeFleet {
  constructor(scene, { max = 90, shadows = true } = {}) {
    this.scene = scene; this.max = max; this.list = []; this.meshes = []; this.material = bikeMaterial(); this.cone = new ViewCone(0.06); this.shadows = shadows;
    this.stats = { draws: 0, triangles: 0, bikes: 0 };
    this.group = new THREE.Group(); this.group.name = 'bicycles'; scene.add(this.group);
    this.kinds = ALL.map((id) => [0, 1, 2].map((q) => ({ id, q, mesh: null, n: 0 })));
  }
  /** Models are made when the first bike of a kind comes that near: a few ms each, one a frame. */
  #level(L) {
    if (L.mesh) return L;
    const g = buildBike(L.id, L.q), cap = L.q === 0 ? 6 : this.max, buf = L.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * STRIDE), STRIDE, 1); buf.setUsage(THREE.DynamicDrawUsage); L.cap = cap;
    ['aRow0', 'aRow1', 'aRow2', 'aPose', 'aTint'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
    const m = L.mesh = new THREE.Mesh(g, this.material); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = this.shadows && L.q < 2; m.receiveShadow = true; m.userData.bike = BIKES[L.id]; m.name = `bike-${L.id}-${L.q}`;
    this.group.add(m); this.meshes.push(m); L.tris = g.index.count / 3;
    return L;
  }
  /** One model at boot, so the pipeline compiles with everything else's (every kind and level shares the material). */
  prime() { this.#level(this.kinds[0][2]); }
  begin() { this.list.length = 0; }
  put(b) { this.list.push(b); }
  draw(eye) {
    for (const k of this.kinds) for (const L of k) L.n = 0;
    const p = eye?.position, cone = eye?.isCamera ? this.cone.from(eye) : null; let made = 0;
    for (const b of this.list) {
      const d = b._d = p ? Math.hypot(b.x - p.x, (b.y || 0) - p.y, b.z - p.z) : 0; if (d > FAR && !b.mine) continue;
      if (cone && !cone.sees(b.x, b.y + 0.55, b.z, d < MID ? 4 : 1.1)) continue;                 // near ones a little outside the picture still cast into it
      const row = this.kinds[ALL.indexOf(b.kind)]; let q = b.mine || d < NEAR ? 0 : d < MID ? 1 : 2;
      if (!row[q].mesh && made++ > 0) { q = [2, 1, 0].find((i) => row[i].mesh) ?? -1; if (q < 0) continue; }
      const L = this.#level(row[q]); if (L.n >= L.cap) continue;
      const A = L.buf.array, o = L.n++ * STRIDE, e = bikeMatrix(b).elements;
      A[o] = e[0]; A[o + 1] = e[4]; A[o + 2] = e[8]; A[o + 3] = e[12]; A[o + 4] = e[1]; A[o + 5] = e[5]; A[o + 6] = e[9]; A[o + 7] = e[13]; A[o + 8] = e[2]; A[o + 9] = e[6]; A[o + 10] = e[10]; A[o + 11] = e[14];
      A[o + 12] = b.steer || 0; A[o + 13] = (b.wheel || 0) % (Math.PI * 2); A[o + 14] = (b.crank || 0) % (Math.PI * 200); A[o + 15] = (b.seat ?? SADDLE0) - SADDLE0;
      A[o + 16] = b.color.r; A[o + 17] = b.color.g; A[o + 18] = b.color.b; A[o + 19] = (b.stand || 0) + (b.lamps ? 2 : 0);
    }
    const S = this.stats; S.draws = S.triangles = S.bikes = 0;
    for (const k of this.kinds) for (const L of k) if (L.mesh) { L.mesh.count = L.n; L.mesh.visible = L.n > 0; if (L.n) { L.buf.needsUpdate = true; S.draws++; S.bikes += L.n; S.triangles += L.n * L.tris; } }
  }
  dispose() { for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); } this.material.dispose(); this.group.removeFromParent(); this.meshes.length = 0; }
}

/** The same turn the shader makes, on the CPU: for tests and tools. */
export function posePoint(b, part, p, s) {
  let [x, y, z] = p; const rot = (cx, cy, a) => { const c = Math.cos(a), t = Math.sin(a), u = x - cx, v = y - cy; x = cx + u * c - v * t; y = cy + u * t + v * c; };
  if (part === PART.front) rot(...b.front, -(s.wheel || 0)); if (part === PART.rear) rot(...b.rear, -(s.wheel || 0)); if (part === PART.crank) rot(...b.bb, -(s.crank || 0));
  if (part === PART.pedalR || part === PART.pedalL) { const side = part === PART.pedalR ? 1 : -1, t = (s.crank || 0) + (side < 0 ? Math.PI : 0); rot(0, 0, -ankling(t)); const q = pedalAt(b, s.crank || 0, side); x += q[0]; y += q[1]; }
  if (part === PART.saddle) { const l = (s.seat ?? SADDLE0) - SADDLE0; x += b.seatDir[0] * l; y += b.seatDir[1] * l; }
  return [x, y, z];
}
