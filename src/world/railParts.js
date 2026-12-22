import * as THREE from 'three';
import { Shape3, rounded } from './railMesh.js';
import { SITE as S, SIGNS } from './railSiteLook.js';

/**
 * The furniture of a station, each piece modelled: benches, drinks machines
 * with cans behind the glass, ticket gates, clocks, hung signs, stairs. All
 * stand on y = 0 with their front to +z; `turn` as in FACE.
 */
export const FACE = { Z: 0, X: -Math.PI / 2, z: Math.PI, x: Math.PI / 2 };        // the way the front looks
export const STEEL = { c: 0xb4bcbf, r: 0.3, m: 0.85 }, DARK = { c: 0x22272a, r: 0.55, m: 0.3 }, BLACK = { c: 0x0b0c0d, r: 0.3 }, WHITE = { c: 0xf2f2ec, r: 0.45 }, GREY = { c: 0x7c868a, r: 0.55, m: 0.4, w: S.metal }, LAMP = { c: 0xfff6e2, g: 2.2 };
export class Kit extends Shape3 {
  constructor() { super(SIGNS.cell); }
  put(x, y, z, face, fn) { return this.at(x, y, z, typeof face === 'number' ? face : FACE[face], fn); }
  /** A picture w x h, centre at (x, y), a touch in front of z. */
  pic(t, x, y, z, w, h, o = {}) { return this.face([[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], { t, r: 0.35, ...o }); }
  /** The round middle of a square picture. */
  disc(t, x, y, z, r, o = {}, n = 28) { const a = Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.28319), Math.sin((i / n) * 6.28319)]); return this.face(a.map(([c, s]) => [x + c * r, y + s * r, z]), { t, ...o }, a.map(([c, s]) => [0.5 + c * 0.495, 0.5 + s * 0.495])); }
  slab(x0, x1, z0, z1, y, o) { return this.face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], o); }
  /** A wall between two points on the ground, seen from its left as you walk a to b... facing +z when a is left of b. */
  wall(x0, x1, y0, y1, z, o) { return this.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], o); }
  bar(a, b, r, o, n = 8) { return this.tube([a, b], r, o, n); }

  /* ------------------------------------------------ signs */
  /** A lit box hung from the ceiling, read from both sides. */
  hung(t, x, y, z, w, h, face, drop = 0.6, o = {}) {
    return this.put(x, y, z, face, () => {
      this.box(0, 0, 0, w + 0.08, h + 0.08, 0.13, 0.02, { c: 0x2a2f33, r: 0.4, m: 0.4 }); this.pic(t, 0, 0, 0.068, w, h, { g: 0.95, ...o }); this.put(0, 0, 0, 'z', () => this.pic(t, 0, 0, 0.068, w, h, { g: 0.95, ...o }));
      for (const q of [-0.36, 0.36]) { this.bar([q * w, h / 2, 0], [q * w, h / 2 + drop, 0], 0.014, STEEL, 6); this.box(q * w, h / 2 + drop - 0.01, 0, 0.1, 0.03, 0.1, 0.005, STEEL); }
    });
  }
  /** Name board on two legs. */
  board(t, x, y, z, w, h, face) { return this.put(x, y, z, face, () => { this.box(0, 1.55, 0, w + 0.12, h + 0.12, 0.1, 0.02, { c: 0x2a2f33, r: 0.4, m: 0.4 }); for (const f of [0, Math.PI]) this.put(0, 0, 0, f, () => this.pic(t, 0, 1.55, 0.053, w, h, { g: 0.85 })); for (const q of [-1, 1]) { this.bar([q * (w / 2 - 0.12), 0, 0], [q * (w / 2 - 0.12), 1.6, 0], 0.035, STEEL); this.lathe([q * (w / 2 - 0.12), 0, 0], 'y', [[0.09, 0], [0.09, 0.015], [0.04, 0.03]], STEEL, 10); } this.box(0, 1.55 + h / 2 + 0.1, 0.06, w, 0.05, 0.12, 0.01, DARK); }); }
  poster(t, x, y, z, w = 0.92, h = 1.3) { this.box(x, y, z + 0.02, w + 0.14, h + 0.14, 0.05, 0.012, STEEL); this.box(x, y, z + 0.035, w + 0.03, h + 0.03, 0.03, 0.004, DARK); return this.pic(t, x, y, z + 0.053, w, h, { g: 0.7, r: 0.12 }); }
  clock(x, y, z, face, r = 0.42) { return this.put(x, y, z, face, () => { for (const f of [0, Math.PI]) this.put(0, 0, 0, f, () => { this.lathe([0, 0, 0], 'z', [[r + 0.05, 0], [r + 0.05, 0.1], [r, 0.12], [r, 0.085]], DARK, 28); this.disc('clock', 0, 0, 0.088, r * 0.99, { g: 0.8, r: 0.2, w: S.clock }); }); }); }
  departures(t, x, y, z, face, w = 2.3, drop = 0.5) { return this.put(x, y, z, face, () => { const h = w * 0.405; this.box(0, 0, 0, w + 0.14, h + 0.14, 0.2, 0.03, { c: 0x16191c, r: 0.4 }); for (const f of [0, Math.PI]) this.put(0, 0, 0, f, () => this.pic(t, 0, 0, 0.103, w, h, { g: 1.15, r: 0.15 })); for (const q of [-0.4, 0.4]) this.bar([q * w, h / 2, 0], [q * w, h / 2 + drop, 0], 0.02, STEEL, 6); }); }

  /* -------------------------------------------- furniture */
  /** Four shells on a beam, each one a moulded sheet. */
  bench(x, y, z, face, seats, c) {
    return this.put(x, y, z, face, () => {
      const w = 0.5, X = (seats * w) / 2; this.box(0, 0.36, 0.2, seats * w, 0.06, 0.08, 0.012, STEEL);
      for (const q of [-X + 0.3, X - 0.3]) { this.box(q, 0.18, 0.2, 0.07, 0.36, 0.07, 0.01, STEEL); this.box(q, 0.02, 0.22, 0.09, 0.035, 0.44, 0.01, STEEL); }
      const sec = [[0.44, 0.40], [0.45, 0.43], [0.36, 0.425], [0.2, 0.405], [0.08, 0.42], [0.03, 0.5], [-0.01, 0.68], [-0.05, 0.86], [-0.075, 0.88]];
      for (let i = 0; i < seats; i++) { const a = -X + i * w + 0.03, b = a + w - 0.06, f = (u, v) => { const t = v * (sec.length - 1), k = Math.min(sec.length - 2, Math.floor(t)), e = t - k, zz = sec[k][0] * (1 - e) + sec[k + 1][0] * e, yy = sec[k][1] * (1 - e) + sec[k + 1][1] * e, dish = 0.025 * (2 * u - 1) ** 2; return [a + (b - a) * u, yy + (v < 0.6 ? dish : 0), zz + (v > 0.5 ? dish : 0)]; }; this.patch(5, 10, f, { c, r: 0.35 }); this.patch(3, 10, (u, v) => { const p = f(1 - u, v); return [p[0], p[1] - 0.012, p[2] - 0.014]; }, { c, r: 0.5, k: 0.7 }); }
    });
  }
  vending(x, y, z, face, c, seed = 0) {
    return this.put(x, y, z, face, () => {
      const W = 0.55, D = 0.36, o = { c, r: 0.32, m: 0.1 }, z1 = D;
      this.box(0, 0.06, 0, 1.04, 0.12, 0.66, 0.01, DARK); this.box(0, 0.42, 0, 1.1, 0.6, 0.72, 0.025, o); this.box(0, 1.79, 0, 1.1, 0.14, 0.72, 0.025, o); this.box(0, 1.22, -0.18, 0.98, 1.0, 0.36, 0, { c: 0xe8eef0, g: 0.35 }); for (const q of [-1, 1]) this.box(q * (W - 0.035), 1.22, 0, 0.07, 1.02, 0.72, 0.012, o);
      this.wall(-0.47, 0.47, 0.72, 1.72, 0.003, { c: 0xf4fbff, g: 1.0 }); const cans = [0xc62828, 0x1565c0, 0x2e7d32, 0xf9a825, 0xf5f5f5, 0x6a1b9a, 0x4e342e, 0xef6c00, 0x00838f];
      for (let r = 0; r < 3; r++) { const yy = 0.78 + r * 0.32; this.box(0, yy - 0.012, 0.13, 0.94, 0.02, 0.24, 0.002, { c: 0xdfe6e8, g: 0.4 }); for (let i = 0; i < 8; i++) { const cc = cans[(i * 5 + r * 3 + seed) % 9], h = r === 2 ? 0.17 : 0.2, px = -0.41 + i * 0.117; this.lathe([px, yy, 0.13], 'y', [[0.034, 0, { c: cc, g: 0.5, r: 0.25 }], [0.036, 0.02, { c: cc, g: 0.5, r: 0.25 }], [0.036, h * 0.72, { c: r === 2 ? 0xe9eef0 : cc, g: 0.5, r: 0.25 }], [0.022, h, { c: 0xe0e4e6, g: 0.4, r: 0.2 }], [0, h]], { c: cc, g: 0.5 }, 9); } this.box(0, yy - 0.045, 0.26, 0.94, 0.05, 0.02, 0.004, WHITE); for (let i = 0; i < 8; i++) this.box(-0.41 + i * 0.117, yy - 0.045, 0.274, 0.05, 0.022, 0.012, 0.003, { c: i % 3 ? 0x2fd06a : 0xff4030, g: 1.2 }); }
      this.pic('vend', 0, 0.56, z1 + 0.003, 0.9, 0.3, { g: 0.5 }); this.box(-0.12, 0.27, z1 - 0.01, 0.62, 0.17, 0.05, 0.01, BLACK); this.box(-0.12, 0.31, z1 + 0.02, 0.58, 0.07, 0.012, 0.004, { c: 0x5a6266, r: 0.2, m: 0.5 });
      for (const q of [-1, 1]) this.put(q * W, 0, 0, q > 0 ? 'X' : 'x', () => { for (let i = 0; i < 4; i++) this.box(0, 0.3 + i * 0.05, 0.003, 0.4, 0.018, 0.012, 0.003, DARK); });
    });
  }
  bins(x, y, z, face) { return this.put(x, y, z, face, () => { [0x2f7d4f, 0x2b6cb0, 0x6b7280].forEach((c, i) => { const q = (i - 1) * 0.46; this.box(q, 0.47, 0, 0.42, 0.86, 0.42, 0.03, { c: 0xc7cdd0, r: 0.35, m: 0.5 }); this.box(q, 0.96, 0, 0.43, 0.1, 0.43, 0.03, { c, r: 0.4 }); this.lathe([q, 0.76, 0.212], 'z', [[0.1, 0], [0.1, 0.012], [0.078, 0.014], [0.078, 0.002], [0, 0.002]], { c, r: 0.4 }, 16); this.lathe([q, 0.76, 0.215], 'z', [[0.076, 0], [0, 0]], BLACK, 14); this.box(q, 0.38, 0.215, 0.24, 0.1, 0.01, 0.003, WHITE); }); }); }
  /** A row of n passages: cabinets, readers, flaps. People walk along z. */
  gates(x, y, z, face, n, pitch = 1.0) {
    return this.put(x, y, z, face, () => {
      for (let i = 0; i <= n; i++) {
        const q = (i - n / 2) * pitch; this.box(q, 0.46, 0, 0.2, 0.84, 1.7, 0.05, { c: 0xdfe4e5, r: 0.28, m: 0.35 }); this.box(q, 0.91, 0, 0.23, 0.07, 1.78, 0.03, { c: 0x24303a, r: 0.25 }); this.box(q, 0.5, 0, 0.206, 0.12, 1.5, 0.01, { c: 0x00897b, r: 0.3, g: 0.2 });
        for (const e of [-1, 1]) this.put(q, 0, e * 0.6, e > 0 ? 'Z' : 'z', () => { this.box(0, 0.965, 0, 0.17, 0.05, 0.2, 0.02, BLACK); this.slab(-0.075, 0.075, -0.075, 0.075, 0.992, { t: 'gate', g: 1.2 }); this.pic(i % 3 === 2 ? 'stopx' : 'go', 0, 0.62, 0.252, 0.13, 0.13, { g: 1.6 }); });
        for (const s of [-1, 1]) if ((s < 0 && i) || (s > 0 && i < n)) for (const e of [-0.42, 0.42]) { this.box(q + s * 0.115, 0.7, e, 0.03, 0.3, 0.12, 0.01, DARK); this.box(q + s * 0.14, 0.7, e + 0.13 * Math.sign(-e), 0.05, 0.26, 0.24, 0.015, { c: 0xe8542a, r: 0.35 }); }
      }
    });
  }
  ticket(x, y, z, face) { return this.put(x, y, z, face, () => { this.box(0, 0.86, 0, 0.92, 1.72, 0.44, 0.03, { c: 0xced4d6, r: 0.35, m: 0.45 }); this.box(0, 0.05, 0, 0.94, 0.1, 0.46, 0.01, DARK); this.box(0, 1.79, 0.03, 0.92, 0.18, 0.5, 0.02, { c: 0x00897b, r: 0.4 }); this.in(tilt(0, 1.12, 0.226, -0.16), () => { this.box(0, 0, 0, 0.84, 0.64, 0.05, 0.01, DARK); this.pic('tick', 0, 0, 0.028, 0.78, 0.58, { g: 0.95, r: 0.15 }); }); this.box(0.1, 0.62, 0.24, 0.5, 0.12, 0.08, 0.02, BLACK); this.box(0, 0.4, 0.226, 0.5, 0.2, 0.01, 0.004, { c: 0xb1b8bb, r: 0.4, m: 0.4 }); }); }
  help(x, y, z, face) { return this.put(x, y, z, face, () => { this.box(0, 1.3, 0.08, 0.3, 0.62, 0.14, 0.03, { c: 0xf2f2ec, r: 0.35 }); this.box(0, 1.68, 0.08, 0.3, 0.12, 0.15, 0.02, { c: 0x1b4fd1, g: 0.8 }); this.lathe([0, 1.2, 0.15], 'z', [[0.055, 0], [0.05, 0.03], [0, 0.034]], { c: 0xe02020, g: 0.6, r: 0.3 }, 14); for (let i = 0; i < 5; i++) this.box(0, 1.38 + i * 0.025, 0.152, 0.14, 0.008, 0.008, 0.002, DARK); this.box(0.62, 0.95, 0.1, 0.36, 0.8, 0.18, 0.02, { c: 0xc22a22, r: 0.35 }); this.box(0.62, 0.95, 0.194, 0.28, 0.7, 0.01, 0.004, { c: 0x7d1410, r: 0.1 }); this.lathe([0.62, 0.7, 0.2], 'y', [[0, 0], [0.05, 0], [0.055, 0.03], [0.055, 0.3], [0.02, 0.37], [0.02, 0.4]], { c: 0xff3a2a, r: 0.25 }, 12); }); }
  /** Coin lockers: 5 wide, 4 high, doors proud of the frame, numbers and keys. */
  lockers(x, y, z, face, n = 5) { return this.put(x, y, z, face, () => { const W = n * 0.42; this.box(0, 1.0, 0, W + 0.08, 2.0, 0.6, 0.02, { c: 0x5a6468, r: 0.5, m: 0.4 }); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const big = j === 0, h = big ? 0.62 : 0.38, cy = big ? 0.42 : 0.96 + (j - 1) * 0.42, cx = -W / 2 + 0.21 + i * 0.42; this.box(cx, cy, 0.305, 0.385, h, 0.03, 0.01, { c: (i + j) % 7 === 3 ? 0xe9ebe8 : 0xf0a22a, r: 0.35 }); this.box(cx + 0.13, cy, 0.328, 0.05, 0.1, 0.025, 0.006, DARK); this.lathe([cx + 0.13, cy + 0.02, 0.34], 'z', [[0.014, 0], [0.014, 0.01], [0, 0.012]], { c: 0xd8b03a, m: 0.8, r: 0.3 }, 8); this.box(cx - 0.12, cy + h / 2 - 0.05, 0.323, 0.08, 0.04, 0.008, 0.002, WHITE); } }); }
  planter(x, y, z, r = 0.6, kind = 0) {
    this.lathe([x, y, z], 'y', [[0, 0], [r * 0.8, 0], [r, 0.5], [r * 1.05, 0.52], [r * 1.05, 0.58], [r * 0.9, 0.58], [r * 0.88, 0.5], [0, 0.5]], { c: 0xc9c3b5, r: 0.85, w: S.conc }, 18); this.lathe([x, y + 0.505, z], 'y', [[r * 0.88, 0], [0, 0.03]], { c: 0x3a2c1f, r: 1 }, 14);
    const n = kind ? 12 : 22; for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * (0.15 + 0.6 * ((i * 0.37) % 1)), h = 0.35 + ((i * 0.61) % 1) * 0.35, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; this.leaf([X, y + 0.52, Z], a, h, 0.09, kind ? 0x5f8f3a : 0x3c7a3a); }
  }
  /** One arched blade, both sides. */
  leaf(p, a, len, w, c, droop = 0.6) { const n = 5, c0 = Math.cos(a), s0 = Math.sin(a), at = (t) => [p[0] + c0 * len * droop * t, p[1] + len * (t * 1.25 - 0.75 * droop * t * t), p[2] + s0 * len * droop * t], W = (t) => w * (0.02 + Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88))) * 0.5; for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n, P = at(u), Q = at(v), e = (o, t, k) => [o[0] - s0 * W(t) * k, o[1], o[2] + c0 * W(t) * k], r = [e(P, u, 1), e(P, u, -1), e(Q, v, -1), e(Q, v, 1)], o = { c, r: 0.7, k: 0.7 + 0.5 * v }; this.face(r, o); this.face(r.slice().reverse(), { ...o, k: o.k * 0.7 }); } }
  palm(x, z, h, seed = 0, y = 0) {
    const lean = 0.5 * Math.sin(seed * 2.1), pts = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [x + lean * t * t * 1.6, y + h * t, z + lean * 0.6 * Math.cos(seed) * t * t]; }); this.tube(pts, (t) => 0.21 - 0.09 * t + (t < 0.06 ? 0.08 : 0), { c: 0x8a7256, r: 0.95, w: S.wood }, 9); const T = pts.at(-1);
    for (let i = 0; i < 15; i++) { const a = i * 2.399 + seed, up = 0.35 + 0.9 * ((i * 0.382) % 1), L = 2.5 + ((i * 0.27) % 1) * 0.7, n = 7, at = (t) => [T[0] + Math.cos(a) * L * t * 0.95, T[1] + L * (up * t - 1.15 * t * t * (0.55 + up * 0.3)), T[2] + Math.sin(a) * L * t * 0.95]; for (let k = 0; k < n; k++) { const u = k / n, v = (k + 1) / n, P = at(u), Q = at(v), W = (t) => 0.42 * Math.sin(Math.PI * (0.1 + 0.88 * t)); for (const s of [-1, 1]) { const e = (o, t) => [o[0] - Math.sin(a) * W(t) * s, o[1] - W(t) * 0.55, o[2] + Math.cos(a) * W(t) * s], r = [P, Q, e(Q, v), e(P, u)], o = { c: 0x4c7a35, r: 0.65, k: 0.65 + 0.5 * v }; this.face(s > 0 ? r.slice().reverse() : r, o); this.face(s > 0 ? r : r.slice().reverse(), { ...o, k: o.k * 0.6 }); } } }
  }
  lamppost(x, y, z, h = 4.2, two = false) { this.lathe([x, y, z], 'y', [[0.16, 0], [0.16, 0.05], [0.1, 0.12], [0.085, 0.8], [0.065, 0.86], [0.05, h]], DARK, 12); for (const q of two ? [-1, 1] : [1]) { this.tube([[x, y + h - 0.3, z], [x, y + h + 0.1, z], [x + q * 0.7, y + h + 0.25, z]], 0.032, DARK, 7, 0.3); this.lathe([x + q * 0.72, y + h + 0.05, z], 'y', [[0, 0, { c: 0xfff3d8, g: 2.2 }], [0.19, 0, { c: 0xfff3d8, g: 2.2 }], [0.21, 0.06, DARK], [0.1, 0.18, DARK], [0.03, 0.24, DARK]], DARK, 14); } }

  /** A flight up along +x from (0, 0) : n treads, `run` long, `rise` high, z -hw..hw; nosing strips and tiled risers. */
  flight(run, rise, hw, { n = 22, tread = { c: 0xb9b6ad, r: 0.75, w: S.slab }, riser = { c: 0x8d8a82, r: 0.8 }, g = 0, rails = [-1, 1], gap = 0.1 } = {}) {
    const dx = run / n, dy = rise / n;
    for (let i = 0; i < n; i++) {
      const x = i * dx, y = i * dy, G = typeof g === 'function' ? g(i / n) : g;
      this.face([[x, y, -hw], [x, y, hw], [x, y + dy - 0.03, hw], [x, y + dy - 0.03, -hw]], { ...riser, g: G }); this.box(x + dx / 2 - 0.012, y + dy - 0.015, 0, dx + 0.025, 0.03, 2 * hw, 0.006, { ...tread, g: G });
      this.box(x + 0.012, y + dy + 0.0015, 0, 0.05, 0.004, 2 * hw - 0.06, 0, { c: 0xe9b50c, r: 0.8, g: G * 1.1 });
    }
    for (const q of rails) this.handrail([[-0.3, 0.9, q * (hw - gap)], [0, 0.9, q * (hw - gap)], [run, rise + 0.9, q * (hw - gap)], [run + 0.3, rise + 0.9, q * (hw - gap)]], g);
    return this;
  }
  handrail(pts, g = 0) { const G = typeof g === 'function' ? g(0.5) : g, o = { ...STEEL, g: G }; this.tube(pts, 0.024, o, 8, 0.12); this.tube(pts.map(([x, y, z]) => [x, y - 0.24, z]), 0.018, o, 6, 0.12); for (let i = 1; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.5)); for (let k = 0; k <= (i === pts.length - 2 ? 0 : n); k++) { const p = [0, 1, 2].map((d) => a[d] + ((b[d] - a[d]) * k) / n); this.bar(p, [p[0], p[1] - 0.9, p[2]], 0.018, o, 6); } } return this; }
}
const tilt = (x, y, z, a) => new THREE.Matrix4().makeRotationX(a).setPosition(x, y, z);
export { rounded };
