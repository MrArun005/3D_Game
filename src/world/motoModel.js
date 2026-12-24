import { Mesh, M, PART, curve, standPivot } from './bikeModel.js';
import { BIKES } from '../vehicle/bikeSpecs.js';
import * as THREE from 'three';

/**
 * The motorbike (2026-12-24): a naked street four of nobody's make, from the numbers in BIKES.moto, in the bicycles' own mesh
 * format, so it is drawn, steered, leant and put on its stand by the same shader and the same instanced draw.
 *   level 0 ~12k triangles, 1 ~3k, 2 ~0.7k
 */
const V = (x, y, z) => new THREE.Vector3(x, y, z), both = (f) => { f(1); f(-1); };
const gold = { c: 0xb58a3c, r: 0.3, m: 0.85 }, cast = { c: 0x2b2d30, r: 0.42, m: 0.55 }, engine = { c: 0x3a3d41, r: 0.38, m: 0.7 }, fin = { c: 0x74797e, r: 0.35, m: 0.8 }, dark = { c: 0x0d0e10, r: 0.35, m: 0.2 };
const steel = { c: 0xc3c7cb, r: 0.2, m: 0.95 }, burnt = { c: 0x9c8468, r: 0.28, m: 0.9 }, carbon = { c: 0x1a1b1e, r: 0.28, m: 0.35 }, screen = { c: 0x14181c, r: 0.08, m: 0.1 }, amber = { c: 0xf08a14, r: 0.3, m: 0.05, e: 0.25 }, plate = { c: 0xe9e7dd, r: 0.5, m: 0 };

/** A ring across the bike at `x`: middle height, half width, how far up and down; `p` 1 round, towards 0 square. */
const ring = (n, x, y, w, up, dn, p = 0.8, slope = 0) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = (q) => Math.sign(q) * Math.abs(q) ** p, h = f(s) * (s > 0 ? up : dn); return V(x + slope * h, y + h, f(c) * w);
});

export function buildMoto(q = 0) {
  const b = BIKES.moto, k = new Mesh(q), [ax, ay] = b.axis, on = (t, z = 0, out = 0) => V(b.top[0] + ax * t + ay * out, b.top[1] + ay * t - ax * out, z), F = b.front, R = b.rear, S = k.pick(12, 7, 4), T = k.pick(8, 5, 3), N = k.pick(20, 12, 7);

  /* ---- wheels ---- */
  const wheel = (part, [x, y], hw, rear) => {
    k.part = part; const seg = k.pick(48, 26, 14), m = k.pick(9, 5, 3), rim = b.R - 0.082, prof = [];
    for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + (i / m) * Math.PI; prof.push([rim + 0.004 + Math.cos(a) ** 0.62 * (b.R - rim - 0.004), Math.sin(a) * hw]); }
    prof.push([rim - 0.004, hw * 0.82]); prof.unshift([rim - 0.004, -hw * 0.82]); k.lathe(x, y, prof, seg, M.rubber);
    k.lathe(x, y, [[rim + 0.006, -hw * 0.8], [rim - 0.012, -hw * 0.74], [rim - 0.022, -hw * 0.3], [rim - 0.022, hw * 0.3], [rim - 0.012, hw * 0.74], [rim + 0.006, hw * 0.8]], seg, gold, { flip: -1 });
    k.lathe(x, y, [[0, -0.05], [0.03, -0.05], [0.036, -0.02], [0.036, 0.02], [0.03, 0.05], [0, 0.05]], k.pick(18, 10, 6), cast);
    for (let i = 0; i < 5; i++) for (const d of q < 2 ? [-0.12, 0.12] : [0]) { const a = (i / 5) * Math.PI * 2, r1 = rim - 0.016; k.tube([[x + Math.cos(a) * 0.03, y + Math.sin(a) * 0.03, d * 0.12], [x + Math.cos(a + d * 0.55) * r1 * 0.6, y + Math.sin(a + d * 0.55) * r1 * 0.6, d * 0.1], [x + Math.cos(a + d) * r1, y + Math.sin(a + d) * r1, 0]], q < 2 ? [0.014, 0.0095, 0.011] : 0.017, gold, { seg: T, caps: false }); }
    if (q === 2) return;
    /* discs with their carriers; tread cut across the tyre */
    for (const z of rear ? [-0.075] : [-0.072, 0.072]) { const r0 = rear ? 0.062 : 0.092, r1 = rear ? 0.11 : 0.152; k.lathe(x, y, [[r0, z - 0.0025], [r1, z - 0.0025], [r1, z + 0.0025], [r0, z + 0.0025], [r0, z - 0.0025]], k.pick(40, 18, 8), steel); if (q === 0) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.tube([[x + Math.cos(a) * 0.03, y + Math.sin(a) * 0.03, z * 0.75], [x + Math.cos(a + 0.3) * (r0 + 0.008), y + Math.sin(a + 0.3) * (r0 + 0.008), z]], 0.006, dark, { seg: 5 }); if (!rear) for (let j = 0; j < 3; j++) { const t = a + j * 0.35, h = r0 + 0.018 + j * 0.014; k.box(x + Math.cos(t) * h, y + Math.sin(t) * h, z, 0.007, 0.007, 0.0062, dark, t); } } }
    if (q === 0) for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; both((s) => k.box(x + Math.cos(a + s * 0.05) * (b.R - 0.0175), y + Math.sin(a + s * 0.05) * (b.R - 0.0175), s * hw * 0.52, 0.004, 0.034, 0.005, dark, a + s * 0.5)); }
    if (rear) k.lathe(x, y, [[0.03, 0.07], [0.098, 0.07], [0.102, 0.0735], [0.098, 0.077], [0.03, 0.077]], k.pick(42, 16, 8), M.chain);
  };
  wheel(PART.front, F, 0.06, false); wheel(PART.rear, R, 0.092, true);

  /* ---- all that turns with the bars ---- */
  k.part = PART.bars; const off = 0.046, len = Math.hypot(...[0, 1].map((i) => F[i] - on(0, 0, off).toArray()[i])), zf = 0.108, mid = -len * 0.52;
  both((s) => {
    k.tube([on(0.03, s * zf, off), on(mid, s * zf, off)], 0.0275, gold, { seg: S }); k.tube([on(mid, s * zf, off), on(-len, s * zf, off)], 0.0205, steel, { seg: S }); if (q === 2) return;
    k.tube([on(mid + 0.012, s * zf, off), on(mid - 0.012, s * zf, off)], 0.031, cast, { seg: S }); const e = on(-len, s * zf, off), e1 = on(-len + 0.09, s * zf, off); k.tube([e1, on(-len + 0.02, s * zf, off), V(e.x, e.y - 0.012, e.z)], [0.024, 0.03, 0.026], cast, { seg: S });
    /* calliper behind the leg, hose up */
    const c = V(F[0] - 0.118, F[1] + 0.055, s * 0.078); k.box(c.x, c.y, c.z, 0.046, 0.095, 0.052, gold, 0.42); k.tube([V(c.x + 0.045, c.y + 0.02, s * zf), c], 0.013, cast, { seg: T }); if (q === 0) k.tube(curve([[c.x, c.y + 0.05, c.z], [c.x - 0.03, 0.6, s * 0.12], [on(-0.1).x - 0.02, on(-0.1).y, s * 0.06]], 10), 0.004, dark, { seg: 5 });
  });
  for (const [t, h] of [[0.02, 0.028], [-0.2, 0.034]]) { const c = on(t, 0, off * 0.55); k.box(c.x, c.y, 0, 0.085, h, zf * 2 + 0.06, cast, b.head - Math.PI / 2); }
  /* front mudguard */
  { const Rg = b.R + 0.018, n = k.pick(18, 9, 5), p = [[Rg - 0.03, -0.078], [Rg - 0.004, -0.066], [Rg + 0.006, -0.03], [Rg + 0.008, 0], [Rg + 0.006, 0.03], [Rg - 0.004, 0.066], [Rg - 0.03, 0.078]], o = { a0: 0.75, a1: 2.5 }; k.lathe(...F, q === 2 ? [p[0], p[3], p[6]] : p, n, M.paint, o); k.lathe(...F, p.map(([r, z]) => [r - 0.003, z]), n, carbon, { ...o, flip: -1 }); if (q < 2) both((s) => k.tube([[F[0] - 0.02, F[1] + 0.27, s * 0.078], [F[0] - 0.045, F[1] + 0.16, s * 0.1]], 0.009, carbon, { seg: T })); }
  /* headlamp, a dark nose over it, dials */
  const L = V(0.6, 0.84, 0); k.loft([ring(N, L.x - 0.12, L.y + 0.01, 0.05, 0.05, 0.05, 0.9), ring(N, L.x - 0.06, L.y, 0.095, 0.085, 0.08, 0.8), ring(N, L.x + 0.02, L.y - 0.005, 0.112, 0.09, 0.088, 0.75, -0.25), ring(N, L.x + 0.05, L.y - 0.01, 0.1, 0.078, 0.078, 0.75, -0.3)], M.paint);
  k.loft([ring(N, L.x + 0.049, L.y - 0.01, 0.09, 0.068, 0.068, 0.75, -0.3), ring(N, L.x + 0.058, L.y - 0.01, 0.08, 0.06, 0.06, 0.75, -0.3)], M.lamp);
  k.loft([ring(N, L.x + 0.01, L.y + 0.078, 0.092, 0.012, 0.01, 0.8), ring(N, L.x - 0.055, L.y + 0.155, 0.082, 0.009, 0.008, 0.8), ring(N, L.x - 0.11, L.y + 0.2, 0.06, 0.006, 0.006, 0.8)], screen);
  if (q < 2) { k.box(L.x - 0.145, L.y + 0.15, 0, 0.022, 0.085, 0.15, dark, 0.75); k.box(L.x - 0.155, L.y + 0.158, 0, 0.012, 0.062, 0.12, { c: 0x2b5a72, r: 0.2, m: 0, e: 0.25 }, 0.75); both((s) => { k.tube([[L.x - 0.07, L.y, s * 0.09], [L.x - 0.06, L.y, s * 0.17]], 0.007, dark, { seg: T }); k.tube([[L.x - 0.09, L.y, s * 0.185], [L.x - 0.04, L.y, s * 0.185]], [0.013, 0.018], amber, { seg: S }); }); }
  /* bars, grips, levers, mirrors */
  const g = b.grip, G = (s, t, r = 0) => V(g.at[0] + g.in[0] * t, g.at[1] + g.in[1] * t + r, (g.at[2] + g.in[2] * t) * s), mb = on(0.065, 0, 0.03);
  both((s) => {
    k.tube(curve([[mb.x, mb.y, 0], [mb.x - 0.004, mb.y + 0.004, s * 0.07], G(s, 0.12).toArray(), G(s, -0.06).toArray()], k.pick(10, 5, 3)), 0.0135, dark, { seg: S }); k.tube([G(s, 0.062), G(s, -0.062)], 0.0178, M.rubber, { seg: S }); k.tube([G(s, -0.062), G(s, -0.085)], [0.0195, 0.016], gold, { seg: S }); if (q === 2) return;
    const a = G(s, 0.09); k.box(a.x, a.y, a.z, 0.036, 0.034, 0.04, dark); k.tube([V(a.x + 0.02, a.y - 0.002, a.z), V(a.x + 0.062, a.y - 0.012, a.z + s * 0.03), V(a.x + 0.056, a.y - 0.016, a.z + s * 0.15)], [0.0075, 0.007, 0.005], steel, { seg: T });
    k.tube([V(a.x, a.y + 0.01, a.z), V(a.x + 0.03, a.y + 0.11, a.z + s * 0.03), V(a.x + 0.02, a.y + 0.15, a.z + s * 0.09)], 0.0052, dark, { seg: T }); const c = V(a.x + 0.018, a.y + 0.172, a.z + s * 0.12); k.loft([ring(k.pick(16, 8, 4), 0.012, 0, 0.052, 0.03, 0.028, 0.75), ring(k.pick(16, 8, 4), -0.004, 0, 0.066, 0.036, 0.034, 0.75)].map((r) => r.map((p) => p.add(c))), dark); k.loft([ring(k.pick(16, 8, 4), -0.004, 0, 0.058, 0.03, 0.028, 0.75), ring(k.pick(16, 8, 4), -0.006, 0, 0.056, 0.029, 0.027, 0.75)].map((r) => r.map((p) => p.add(c))), { c: 0xb9c8d2, r: 0.05, m: 1 });
    if (q === 0 && s > 0) { k.tube([V(a.x + 0.04, a.y + 0.01, a.z - 0.03), V(a.x + 0.04, a.y + 0.05, a.z - 0.03)], 0.016, dark, { seg: 10 }); }
  });

  /* ---- the frame: a cage of tubes from the steering head to the swingarm ---- */
  k.part = PART.frame; const h1 = on(-0.02), h2 = on(-0.17); k.tube([on(0.012), on(-0.19)], 0.032, cast, { seg: S });
  const red = M.paint; both((s) => {
    const A = V(h1.x - 0.02, h1.y - 0.02, s * 0.035), B = V(h2.x - 0.01, h2.y, s * 0.035), c1 = V(0.12, 0.735, s * 0.165), d1 = V(0.16, 0.62, s * 0.17), e1 = V(-0.12, 0.62, s * 0.135), f1 = V(-0.2, 0.41, s * 0.115), r = 0.0145; k.tube([A, c1, e1], r, red, { seg: T }); k.tube([B, d1, V(-0.05, 0.53, s * 0.15), f1], r, red, { seg: T });
    if (q < 2) { k.tube([A, d1], r * 0.85, red, { seg: T }); k.tube([d1, c1], r * 0.85, red, { seg: T }); k.tube([c1, V(-0.05, 0.53, s * 0.15)], r * 0.85, red, { seg: T }); k.tube([V(-0.05, 0.53, s * 0.15), e1], r * 0.85, red, { seg: T }); }
    k.tube([e1, V(-0.4, 0.76, s * 0.09), V(-0.66, 0.84, s * 0.05)], 0.011, dark, { seg: T }); if (q < 2) k.tube([f1, V(-0.4, 0.755, s * 0.09)], 0.0095, dark, { seg: T });
    /* side plate, peg, its hanger */
    k.loft([ring(k.pick(12, 8, 4), -0.13, 0.5, 0.012, 0.09, 0.09, 0.7), ring(k.pick(12, 8, 4), -0.25, 0.46, 0.014, 0.12, 0.1, 0.7)].map((l) => l.map((p) => V(p.x, p.y, p.z + s * 0.125))), cast); k.tube([[-0.19, 0.42, s * 0.13], [b.bb[0], b.bb[1], s * 0.145]], 0.011, fin, { seg: T }); k.tube([[b.bb[0], b.bb[1], s * 0.14], [b.bb[0], b.bb[1], s * 0.245]], 0.0125, M.rubber, { seg: S });
    if (q === 0) k.tube([[b.bb[0] + 0.01, b.bb[1] - 0.01, s * 0.15], [b.bb[0] + 0.15, b.bb[1] - 0.035, s * 0.165], [b.bb[0] + 0.155, b.bb[1] - 0.03, s * 0.2]], 0.006, steel, { seg: 6 });
  });

  /* ---- the engine ---- */
  k.loft([ring(N, 0.29, 0.44, 0.13, 0.07, 0.09, 0.45), ring(N, 0.24, 0.42, 0.165, 0.11, 0.13, 0.45), ring(N, 0.02, 0.41, 0.17, 0.115, 0.135, 0.45), ring(N, -0.16, 0.43, 0.15, 0.11, 0.1, 0.5), ring(N, -0.2, 0.44, 0.1, 0.07, 0.07, 0.5)], engine);
  k.loft([ring(N, 0.2, 0.27, 0.09, 0.05, 0.045, 0.6), ring(N, 0.02, 0.265, 0.1, 0.05, 0.05, 0.6), ring(N, -0.05, 0.28, 0.07, 0.03, 0.035, 0.6)], cast);
  const tilt = -0.32, cx = 0.155, cy = 0.54, up = (t, a = 0) => [cx - Math.sin(tilt) * t + Math.cos(tilt) * a, cy + Math.cos(tilt) * t + Math.sin(tilt) * a]; k.box(...up(0.07), 0, 0.17, 0.14, 0.33, engine, tilt); if (q < 2) for (let i = 0; i < k.pick(8, 4, 0); i++) k.box(...up(0.012 + i * k.pick(0.0165, 0.033, 0)), 0, 0.2, k.pick(0.0055, 0.01, 0), 0.355, fin, tilt); k.box(...up(0.185), 0, 0.19, 0.09, 0.34, cast, tilt); if (q < 2) { k.box(...up(0.238), 0, 0.15, 0.022, 0.31, gold, tilt); if (q === 0) for (const z of [-0.12, -0.04, 0.04, 0.12]) k.tube([V(...up(0.245), z), V(...up(0.27), z)], 0.018, dark, { seg: 10 }); }
  both((s) => { const cap = (x, y, r, m, d = 0.02) => k.lathe(x, y, s > 0 ? [[r, 0.16], [r, 0.172 + d * 0.5], [r * 0.86, 0.172 + d], [r * 0.3, 0.174 + d], [0, 0.174 + d]] : [[0, -0.174 - d], [r * 0.3, -0.174 - d], [r * 0.86, -0.172 - d], [r, -0.172 - d * 0.5], [r, -0.16]], k.pick(28, 14, 7), m); cap(0.02, 0.41, 0.098, s > 0 ? engine : cast, 0.026); cap(0.175, 0.4, 0.07, engine, 0.018); if (q === 0) { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.tube([[0.02 + Math.cos(a) * 0.09, 0.41 + Math.sin(a) * 0.09, s * 0.17], [0.02 + Math.cos(a) * 0.09, 0.41 + Math.sin(a) * 0.09, s * 0.192]], 0.0055, steel, { seg: 6 }); } k.lathe(0.02, 0.41, s > 0 ? [[0.05, 0.199], [0.05, 0.203], [0, 0.203]] : [[0, -0.203], [0.05, -0.203], [0.05, -0.199]], 24, gold); } });
  /* radiator */ k.box(0.345, 0.56, 0, 0.034, 0.24, 0.3, dark, 0.2); if (q === 0) { for (let i = 0; i < 9; i++) k.box(0.365 - (i - 4) * 0.0048, 0.558 + (i - 4) * 0.024, 0, 0.006, 0.005, 0.27, fin, 0.2); both((s) => k.tube(curve([[0.34, 0.66, s * 0.12], [0.26, 0.7, s * 0.14], [0.2, 0.66, s * 0.12]], 7), 0.014, dark, { seg: 8 })); }
  /* exhaust: four down, one out on the right */
  for (const z of k.pick([-0.12, -0.04, 0.04, 0.12], [-0.08, 0.08], [0])) k.tube(curve([[0.265, 0.61, z], [0.33, 0.53, z], [0.325, 0.38, z * 0.95], [0.25, 0.265, z * 0.7], [0.1, 0.225, z * 0.4 + 0.02], [-0.06, 0.225, 0.05]], k.pick(18, 8, 4)), k.pick(0.0185, 0.022, 0.035), burnt, { seg: T, caps: false });
  k.tube(curve([[-0.04, 0.225, 0.05], [-0.18, 0.225, 0.085], [-0.3, 0.27, 0.15], [-0.38, 0.33, 0.175]], k.pick(10, 5, 3)), 0.03, burnt, { seg: T }); k.tube([[-0.36, 0.32, 0.178], [-0.4, 0.345, 0.182], [-0.68, 0.475, 0.2], [-0.715, 0.49, 0.202]], [0.034, 0.053, 0.053, 0.04], { c: 0x54585d, r: 0.26, m: 0.9 }, { seg: k.pick(16, 9, 5), flat: 1.25 }); if (q < 2) { k.tube([[-0.71, 0.4885, 0.2018], [-0.735, 0.5, 0.203]], [0.03, 0.026], dark, { seg: S }); k.tube([[-0.44, 0.364, 0.1846], [-0.455, 0.371, 0.1855]], 0.0545, carbon, { seg: S, flat: 1.25 }); }

  /* ---- swingarm, shock, chain ---- */
  both((s) => k.tube([[-0.18, 0.415, s * 0.075], [-0.32, 0.4, s * 0.118], [-0.56, 0.35, s * 0.122], [R[0], R[1], s * 0.118]], [0.03, 0.034, 0.029, 0.024], cast, { seg: S, flat: 0.7 })); k.box(-0.32, 0.4, 0, 0.07, 0.05, 0.22, cast); k.tube([[-0.24, 0.47, 0], [-0.3, 0.72, 0]], 0.019, steel, { seg: S }); if (q === 0) k.tube(Array.from({ length: 57 }, (_, i) => { const t = i / 56, a = t * Math.PI * 14; return V(-0.245 - 0.05 * t + Math.cos(a) * 0.034, 0.5 + 0.18 * t, Math.sin(a) * 0.034); }), 0.0052, { c: 0xd8b021, r: 0.35, m: 0.2 }, { seg: 5 }); else k.tube([[-0.245, 0.5, 0], [-0.292, 0.68, 0]], 0.036, { c: 0xd8b021, r: 0.4, m: 0.2 }, { seg: T });
  if (q < 2) { for (const [y0, y1] of [[0.455, R[1] + 0.1], [0.375, R[1] - 0.1]]) k.tube([[-0.13, y0, 0.0735], [R[0], y1, 0.0735]], 0.0078, M.chain2, { seg: 4 }); k.box(-0.4, 0.468, 0.0735, 0.5, 0.03, 0.03, carbon, 0.075); }
  { const Rg = b.R + 0.02, p = [[Rg - 0.03, -0.1], [Rg, -0.08], [Rg + 0.008, 0], [Rg, 0.08], [Rg - 0.03, 0.1]]; k.lathe(...R, q === 2 ? [p[0], p[2], p[4]] : p, k.pick(12, 6, 3), carbon, { a0: 1.0, a1: 1.95 }); }

  /* ---- tank, seat, tail ---- */
  k.loft([ring(N, 0.375, 0.875, 0.05, 0.03, 0.05, 0.85), ring(N, 0.36, 0.88, 0.085, 0.055, 0.07, 0.82), ring(N, 0.335, 0.883, 0.125, 0.09, 0.095, 0.78), ring(N, 0.29, 0.885, 0.158, 0.115, 0.115, 0.75), ring(N, 0.19, 0.885, 0.176, 0.13, 0.12, 0.72), ring(N, 0.08, 0.87, 0.16, 0.115, 0.115, 0.72), ring(N, -0.02, 0.845, 0.122, 0.07, 0.095, 0.75), ring(N, -0.09, 0.815, 0.095, 0.03, 0.07, 0.8)], M.paint);
  if (q < 2) { k.tube([[0.175, 1.008, 0], [0.173, 1.02, 0]], [0.036, 0.032], steel, { seg: k.pick(20, 10, 5) }); both((s) => { k.loft([ring(k.pick(12, 7, 4), 0.36, 0.78, 0.012, 0.045, 0.04, 0.6), ring(k.pick(12, 7, 4), 0.24, 0.765, 0.016, 0.05, 0.06, 0.6), ring(k.pick(12, 7, 4), 0.14, 0.775, 0.012, 0.03, 0.03, 0.6)].map((l) => l.map((p) => V(p.x, p.y, p.z + s * 0.158))), carbon); }); }
  k.loft([ring(N, -0.05, 0.795, 0.075, 0.018, 0.03, 0.7), ring(N, -0.12, 0.79, 0.115, 0.022, 0.05, 0.65), ring(N, -0.28, 0.785, 0.138, 0.024, 0.045, 0.62), ring(N, -0.38, 0.8, 0.128, 0.032, 0.045, 0.62), ring(N, -0.42, 0.835, 0.112, 0.035, 0.05, 0.62), ring(N, -0.55, 0.862, 0.098, 0.028, 0.04, 0.62), ring(N, -0.67, 0.885, 0.07, 0.018, 0.025, 0.65)], M.leather);
  k.loft([ring(N, -0.08, 0.745, 0.075, 0.04, 0.03, 0.7), ring(N, -0.22, 0.745, 0.118, 0.03, 0.04, 0.65), ring(N, -0.4, 0.77, 0.12, 0.04, 0.038, 0.65), ring(N, -0.58, 0.82, 0.092, 0.035, 0.032, 0.65), ring(N, -0.74, 0.872, 0.05, 0.018, 0.02, 0.7)], M.paint);
  k.loft([ring(N, -0.72, 0.862, 0.05, 0.014, 0.014, 0.6), ring(N, -0.752, 0.873, 0.044, 0.012, 0.012, 0.6)], M.tail);
  if (q < 2) { k.tube([[-0.6, 0.8, 0], [-0.78, 0.66, 0]], 0.012, dark, { seg: T }); k.box(-0.792, 0.65, 0, 0.004, 0.12, 0.17, plate, 0.3); both((s) => k.tube([[-0.735, 0.7, s * 0.02], [-0.735, 0.7, s * 0.115], [-0.76, 0.7, s * 0.14]], [0.006, 0.006, 0.015], amber, { seg: T })); }

  /* ---- the stand ---- */
  k.part = PART.stand; const [px, py] = standPivot(b), dn = py; k.tube([[px, py, -0.13], [px + 0.02, py - dn * 0.6, -0.17], [px + 0.03, 0.012 - 0.2 * Math.tan(b.restLean), -0.2]], 0.0095, cast, { seg: T }); if (q < 2) k.tube([[px + 0.055, 0.008 - 0.2 * Math.tan(b.restLean), -0.2], [px + 0.0, 0.008 - 0.2 * Math.tan(b.restLean), -0.215]], 0.0125, cast, { seg: T });
  return k.build();
}
