import * as THREE from 'three';
import { Shape3, Side, rounded } from './railMesh.js';
import { KIND, FRONT, SHADE, cell } from './railLook.js';
import { CAR, HEAD_DOORS, MID_DOORS } from './railPlan.js';

/**
 * The rolling stock, modelled in code. Two families that share nothing but the
 * gauge:
 *   commuter  stainless, ribbed, upright; a flat black glass face, roof gear and a pantograph
 *   metro     painted aluminium, tumblehome like an egg, a raked visor nose, third rail, no roof gear
 * A car runs along x with its rail heads at y 0 and, on a head car, the cab at +x.
 * buildCar -> { body, pane } at full detail, or { body } for the distant one.
 */
const K = KIND, L2 = CAR.L / 2 - 0.3, FLOOR = CAR.floor;
export const STOCK = {
  commuter: {
    prof: [[1.28, 0.9], [1.375, 0.98], [1.405, 1.3], [1.41, 1.8], [1.392, 2.5], [1.362, 3.0], [1.318, 3.17], [1.2, 3.33], [0.98, 3.45], [0.6, 3.535], [0, 3.57]],
    cant: 3.0, door: [1.08, 2.93], win: [1.93, 2.83], r: 0.09, nose: { x: 8.12, D: 0.62, n: 3.6, rake: 0.18 }, ceil: 3.16, front: 'frontC', panto: true,
    shell: { c: 0xc3c9ca, r: 0.34, m: 0.88, w: K.steel }, rib: { c: 0xb9bfc0, r: 0.36, m: 0.88, w: K.ribbed }, roof: { c: 0x8d9496, r: 0.7, m: 0.25, w: K.paint }, leaf: { c: 0xcfd4d5, r: 0.3, m: 0.88, w: K.steel }, stripe: [0x00897b, 0x7cc243],
    wall: 0xe9ece9, trim: 0xc4cac8, seat: 'seatC', seatC: 0x3a4a48, lcd: 'lcdC', side: 'sideC', floor: 'floorC', logo: 'logoC', num: 'numC', end: 0xd9b15a, pole: 0xd7dcdd,
  },
  metro: {
    prof: [[1.2, 0.86], [1.33, 0.97], [1.41, 1.3], [1.43, 1.75], [1.395, 2.2], [1.3, 2.7], [1.17, 3.0], [1.04, 3.16], [0.82, 3.3], [0.46, 3.39], [0, 3.42]],
    cant: 2.86, door: [1.08, 2.84], win: [1.8, 2.74], r: 0.17, nose: { x: 7.72, D: 1.22, n: 2.5, rake: 0.42 }, ceil: 3.02, front: 'frontM', panto: false,
    shell: { c: 0xf0f3f7, r: 0.22, m: 0.0, w: K.paint }, rib: { c: 0x1b4fd1, r: 0.2, m: 0.0, w: K.paint }, roof: { c: 0x59626e, r: 0.62, m: 0.2, w: K.paint }, leaf: { c: 0x1f55d8, r: 0.2, m: 0.0, w: K.paint }, stripe: [0x27c4e8, 0x1b4fd1],
    wall: 0xf2f3f5, trim: 0x3a4556, seat: 'seatM', seatC: 0x1c2740, lcd: 'lcdM', side: 'sideM', floor: 'floorM', logo: 'logoM', num: 'numM', end: 0x2c56b8, pole: 0xf0c02a,
  },
};
/** Half width of the skin at height y: a smooth curve through the profile. */
function widthOf(prof) {
  const n = prof.length, h = prof.map((p) => p[1]), z = prof.map((p) => p[0]), s = []; for (let i = 0; i < n - 1; i++) s.push((z[i + 1] - z[i]) / (h[i + 1] - h[i]));
  const t = z.map((_, i) => (i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i])));
  return (y) => { let i = 0; while (i < n - 2 && y > h[i + 1]) i++; const d = h[i + 1] - h[i], k = Math.max(0, Math.min(1, (y - h[i]) / d)), a = k * k * (3 - 2 * k), b = k * (1 - k) * (1 - k), c = -k * k * (1 - k); return z[i] * (1 - a) + z[i + 1] * a + d * (b * t[i] + c * t[i + 1]); };
}
const rubber = { c: 0x0c0d0e, r: 0.75 }, dark = { c: 0x1b1e20, r: 0.72, m: 0.3 }, iron = { c: 0x33312f, r: 0.68, m: 0.55 }, steel = { c: 0xb9c0c3, r: 0.28, m: 0.95 }, grey = { c: 0x5a6165, r: 0.6, m: 0.35 };
const inside = (c, r = 0.5, m = 0) => ({ c, r, m, w: K.inside });

/** Section [z, y] pushed along x, smooth across; list it +z to -z for a face that looks up. */
function run(s, sec, x0, x1, o) {
  const n = sec.length - 1;
  s.patch(1, n * 2, (u, v) => { const q = v * n, i = Math.min(n - 1, Math.floor(q)), k = q - i, a = sec[Math.max(0, i - 1)], b = sec[i], c = sec[i + 1], d = sec[Math.min(n, i + 2)], w = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k * k * k); return [x0 + (x1 - x0) * u, w(1), w(0)]; }, o);
}

function bogie(s, x, T) {
  s.at(x, 0, 0, 0, () => {
    const metro = T === STOCK.metro;
    for (const w of [-1.05, 1.05]) {
      s.tube([[w, 0.43, -0.98], [w, 0.43, 0.98]], 0.075, iron, 8);
      for (const q of [-1, 1]) {
        const z = q * 0.7175, tread = { c: 0x8f8b86, r: 0.32, m: 0.9 }, web = { c: 0x4a3f37, r: 0.75, m: 0.4 };
        s.lathe([w, 0.43, z], 'z', q > 0 ? [[0.1, -0.09, web], [0.36, -0.075, web], [0.46, -0.07, tread], [0.46, -0.04, tread], [0.43, -0.03, tread], [0.425, 0.065, tread], [0.37, 0.065, web], [0.34, 0.02, web], [0.15, 0.02, web], [0.14, 0.09, web], [0.0, 0.09, web]] : [[0, -0.09, web], [0.14, -0.09, web], [0.15, -0.02, web], [0.34, -0.02, web], [0.37, -0.065, web], [0.425, -0.065, tread], [0.43, 0.03, tread], [0.46, 0.04, tread], [0.46, 0.07, tread], [0.36, 0.075, web], [0.1, 0.09, web]], web, 22);
        s.lathe([w, 0.43, q * 0.36], 'z', [[0.2, -0.05], [0.29, -0.05], [0.29, 0.05], [0.2, 0.05]], { c: 0x77716c, r: 0.4, m: 0.8 }, 14);             // brake disc
        s.box(w, 0.44, q * 0.99, 0.32, 0.3, 0.2, 0.05, iron); s.lathe([w, 0.43, q * 1.09], 'z', q > 0 ? [[0.12, 0], [0.12, 0.05], [0.09, 0.07], [0, 0.07]] : [[0, -0.07], [0.09, -0.07], [0.12, -0.05], [0.12, 0]], { c: 0x6e675f, r: 0.5, m: 0.6 }, 12);
        for (const e of [-0.15, 0.15]) { const pts = Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * Math.PI * 2 * 3; return [w + e * 1.35 + Math.cos(t) * 0.055, 0.62 + (i / 24) * 0.2, q * 0.99 + Math.sin(t) * 0.055]; }); s.tube(pts, 0.014, { c: 0x2a4f63, r: 0.5, m: 0.4 }, 5); }
      }
    }
    for (const q of [-1, 1]) {                                                          // swan-neck side frame, air spring, damper, traction gear
      const side = [[-1.42, 0.78], [-1.36, 0.7], [-0.72, 0.68], [-0.5, 0.5], [0.5, 0.5], [0.72, 0.68], [1.36, 0.7], [1.42, 0.78], [1.42, 0.86], [1.3, 0.92], [0.74, 0.9], [0.46, 0.72], [-0.46, 0.72], [-0.74, 0.9], [-1.3, 0.92], [-1.42, 0.86]];
      s.plate(side, q * 0.99 - 0.075, q * 0.99 + 0.075, metro ? { c: 0x65707c, r: 0.55, m: 0.25 } : { c: 0x7d7b76, r: 0.6, m: 0.3 });
      s.lathe([0, 0.72, q * 0.96], 'y', [[0.24, 0], [0.25, 0.02], [0.21, 0.05], [0.26, 0.09], [0.26, 0.13], [0.2, 0.17], [0.2, 0.2]], rubber, 14);
      s.tube([[0.34, 0.62, q * 1.12], [0.92, 0.84, q * 1.12]], 0.035, { c: 0xb8a032, r: 0.5 }, 7, 0, true); s.tube([[0.3, 0.605, q * 1.12], [0.62, 0.727, q * 1.12]], 0.05, dark, 7, 0, true);
      s.box(0, 0.56, q * 1.1, 0.5, 0.05, 0.06, 0.01, grey);
      if (metro) s.box(0, 0.3, q * 1.16, 0.62, 0.06, 0.16, 0.015, { c: 0x6b5638, r: 0.7 });                                                       // third-rail shoe beam
    }
    s.box(0, 0.66, 0, 0.5, 0.2, 1.9, 0.05, iron); for (const w of [-0.55, 0.55]) s.lathe([w, 0.47, -0.05], 'z', [[0, -0.32], [0.2, -0.32], [0.23, -0.27], [0.23, 0.27], [0.2, 0.32], [0, 0.32]], { c: 0x3c4245, r: 0.55, m: 0.4 }, 12);
  });
}

function underframe(s, T, head) {
  const metro = T === STOCK.metro, B = (x, z, w, h, d, c, on, pic) => { s.box(x, 0.92 - h / 2, z, w, h, d, 0.035, { c, r: 0.62, m: 0.25, w: K.paint }, on, pic); };
  s.box(head ? -0.5 : 0, 0.94, 0, 2 * L2 - (head ? 1.3 : 0.3), 0.12, 2.3, 0.02, dark);
  const g = { t: 'grille', c: 0x8a9194, r: 0.6, m: 0.3 };
  for (const q of [-1, 1]) {
    const f = q > 0 ? 'Z' : 'z';
    if (!metro) { B(-2.9, q * 0.95, 1.5, 0.56, 0.62, 0x777f82, f, g); B(-0.9, q * 0.95, 2.1, 0.6, 0.62, 0x868d90, f, { t: 'white', c: 0x868d90 }); B(1.35, q * 0.95, 1.9, 0.52, 0.62, 0x777f82, f, g); B(3.05, q * 0.98, 1.0, 0.44, 0.55, 0x8f9698); }
    else { B(-2.5, q * 0.95, 2.3, 0.55, 0.6, 0x4a5563, f, g); B(0.25, q * 0.95, 2.6, 0.55, 0.6, 0x4a5563); B(2.85, q * 0.95, 1.6, 0.55, 0.6, 0x4a5563, f, g); }
    for (const x of metro ? [-0.5, 1.0] : [-1.55, -0.25]) { s.box(x, 0.66, q * 1.265, 0.42, 0.3, 0.012, 0.004, { c: metro ? 0x55606e : 0x959c9e, r: 0.5, m: 0.3 }); s.box(x + 0.15, 0.66, q * 1.275, 0.03, 0.09, 0.02, 0.005, steel); s.face(q > 0 ? [[x - 0.17, 0.7, 1.273], [x - 0.07, 0.7, 1.273], [x - 0.07, 0.8, 1.273], [x - 0.17, 0.8, 1.273]] : [[x - 0.07, 0.7, -1.273], [x - 0.17, 0.7, -1.273], [x - 0.17, 0.8, -1.273], [x - 0.07, 0.8, -1.273]], { t: 'warn', r: 0.5 }); }
    s.lathe([-3.95, 0.66, q * 0.8], 'x', [[0, -0.42], [0.12, -0.41], [0.17, -0.36], [0.17, 0.36], [0.12, 0.41], [0, 0.42]], { c: 0x9aa0a2, r: 0.4, m: 0.5 }, 12);      // air tank
    s.tube([[-4.4, 0.84, q * 0.62], [-1.5, 0.84, q * 0.6], [-1.3, 0.8, q * 0.55], [4.2, 0.8, q * 0.55]], 0.022, { c: 0x8c6a45, r: 0.5, m: 0.5 }, 5, 0.1);
  }
  s.box(L2 - 0.06, 0.76, 0, 0.5, 0.2, 0.26, 0.05, iron); if (!head) for (const q of [-1, 1]) s.tube([[L2 - 0.1, 0.86, q * 0.55], [L2 + 0.2, 0.62, q * 0.57], [L2 + 0.3, 0.6, q * 0.57]], 0.025, rubber, 5, 0.1);
}

function roofGear(s, T, head) {
  const box = { c: 0xb4babb, r: 0.55, m: 0.25, w: K.paint }, Y = T.prof.at(-1)[1];
  if (!T.panto) { for (const x of [-4.4, 0, 4.2]) { s.box(x, Y - 0.02, 0, 2.3, 0.13, 1.5, 0.05, { ...box, c: 0x6d7681 }, 'Y', { t: 'grille', c: 0x7a838d }); } s.tube([[6.2, Y - 0.02, 0.1], [6.2, Y + 0.22, 0.1]], 0.02, dark, 5, 0, true); return; }
  const ac = head ? -1.3 : 0;
  s.box(ac, Y + 0.12, 0, 3.6, 0.3, 1.72, 0.09, box); for (const x of [-1.15, 0, 1.15]) s.lathe([ac + x, Y + 0.27, 0], 'y', [[0.42, 0], [0.42, 0.035, { t: 'fan', c: 0xffffff, r: 0.6, m: 0.3 }], [0, 0.036]], { c: 0x8b9294, r: 0.5, m: 0.4 }, 20);
  for (const q of [-1, 1]) for (const x of [-1.1, 0, 1.1]) s.face(q > 0 ? [[ac + x - 0.45, Y + 0.03, 0.863], [ac + x + 0.45, Y + 0.03, 0.863], [ac + x + 0.45, Y + 0.19, 0.863], [ac + x - 0.45, Y + 0.19, 0.863]] : [[ac + x + 0.45, Y + 0.03, -0.863], [ac + x - 0.45, Y + 0.03, -0.863], [ac + x - 0.45, Y + 0.19, -0.863], [ac + x + 0.45, Y + 0.19, -0.863]], { t: 'grille', c: 0x9aa1a3, r: 0.6, m: 0.3 });
  for (const x of head ? [-6.6, 3.4] : [-3.3, 3.3]) { s.box(x, Y + 0.05, 0.35, 0.9, 0.16, 0.6, 0.04, box); }
  for (const q of [-1, 1]) s.tube([[-L2 + 0.5, Y - 0.06, q * 0.82], [ac - 2.1, Y - 0.06, q * 0.82]], 0.025, grey, 5);
  if (head) { s.tube([[6.9, Y - 0.03, 0.4], [6.9, Y + 0.32, 0.4]], 0.015, dark, 5, 0, true); s.box(6.4, Y + 0.03, -0.3, 0.5, 0.1, 0.22, 0.04, { c: 0xe8e8e4, r: 0.5 }); return; }
  /* single-arm pantograph over the end bogie; the head touches the wire at 5.0 */
  const x = 6.1, red = { c: 0xb03a26, r: 0.45, m: 0.3 };
  for (const a of [-0.55, 0.55]) for (const q of [-0.5, 0.5]) s.lathe([x + a, Y - 0.05, q], 'y', [[0.05, 0], [0.085, 0.03], [0.05, 0.06], [0.085, 0.09], [0.05, 0.12], [0.085, 0.15], [0.05, 0.18], [0, 0.2]], { c: 0x7d3b2c, r: 0.25 }, 9);
  for (const q of [-0.5, 0.5]) s.tube([[x - 0.72, Y + 0.17, q], [x + 0.72, Y + 0.17, q]], 0.03, red, 6, 0, true); for (const a of [-0.6, 0.6]) s.tube([[x + a, Y + 0.17, -0.5], [x + a, Y + 0.17, 0.5]], 0.03, red, 6);
  s.tube([[x + 0.5, Y + 0.2, 0], [x - 0.75, Y + 0.72, 0]], 0.045, red, 7, 0, true); s.tube([[x + 0.3, Y + 0.2, 0.12], [x - 0.62, Y + 0.62, 0.1]], 0.018, steel, 5);
  for (const q of [-1, 1]) s.tube([[x - 0.72, Y + 0.72, q * 0.05], [x + 0.2, 4.9, q * 0.32]], 0.022, red, 6);
  for (const a of [0.05, 0.35]) s.tube([[x + a, 4.8, -0.86], [x + a, 4.97, -0.62], [x + a, 4.97, 0.62], [x + a, 4.8, 0.86]], 0.02, { c: 0x4c4f50, r: 0.4, m: 0.8 }, 6, 0.1, true); for (const q of [-0.35, 0.35]) s.tube([[x + 0.05, 4.95, q], [x + 0.35, 4.95, q]], 0.014, steel, 5);
  s.tube([[x - 0.75, Y + 0.17, 0.5], [x - 1.4, Y + 0.02, 0.6], [x - 2.4, Y + 0.02, 0.6]], 0.02, rubber, 5, 0.15);
}

function nose(s, T, W) {
  const { x: X0, D, n, rake } = T.nose, low = T.prof[0][1], top = T.prof.at(-1)[1], cy = 1.95, half = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20, y = low + (top - low) * (1 - (1 - t) ** 1.9); half.push([W(y), y]); } half[20] = [0, top];
  const loop = [...half.map(([z, y]) => [-z, y]), ...half.slice(0, -1).reverse(), ...[0.6, 0.2, -0.2, -0.6].map((k) => [half[0][0] * k, low]), [-half[0][0], low]], N = loop.length - 1;
  const at = (z, y, k) => X0 + D * (1 - rake * Math.max(0, (y - 1.5) / (top - 1.5)) ** 1.4) * Math.max(0, 1 - k ** n) ** (1 / n);
  const rings = [1, 0.995, 0.98, 0.955, 0.92, 0.87, 0.8, 0.7, 0.55, 0.38, 0.2, 0.0001];
  s.patch(N, rings.length - 1, (u, v) => {
    const q = u * N, i = Math.min(N - 1, Math.floor(q)), a = q - i, z = loop[i][0] * (1 - a) + loop[i + 1][0] * a, y = loop[i][1] * (1 - a) + loop[i + 1][1] * a, r = v * (rings.length - 1), j = Math.min(rings.length - 2, Math.floor(r)), k = rings[j] + (rings[j + 1] - rings[j]) * (r - j);
    const yy = cy + (y - cy) * k; return [at(z * k, yy, k), yy, z * k];
  }, { t: T.front, r: 0.34, m: 0, w: K.nose }, (u, v, p) => [1 - (p[2] + FRONT.z) / (2 * FRONT.z), (p[1] - FRONT.y0) / (FRONT.y1 - FRONT.y0)]);
  /** x of the face at (z, y): invert the scaling. */
  const face = (z, y) => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const k = (lo + hi) / 2, Y = cy + (y - cy) / k; const inn = Y > low && Y < top && Math.abs(z / k) < W(Y); if (inn) hi = k; else lo = k; } return at(z, y, hi); };
  const metro = T === STOCK.metro;
  for (const q of [-1, 1]) {
    if (metro) {                                                                        // slim lamps that follow the visor
      const arc = (y0, y1, z0, z1, o, r) => s.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8, y = y0 + (y1 - y0) * t, z = q * (z0 + (z1 - z0) * Math.sin(t * Math.PI / 2)); return [face(z, y) + 0.006, y, z]; }), r, o, 6, 0, true);
      arc(1.74, 1.98, 0.72, 1.16, { c: 0xffffff, r: 0.1, w: K.head }, 0.03); arc(1.62, 1.86, 0.76, 1.2, { c: 0xff2418, r: 0.2, w: K.tail }, 0.02);
    } else {
      s.box(face(q * 0.86, 1.79) - 0.02, 1.79, q * 0.86, 0.07, 0.17, 0.5, 0.03, { c: 0x08090a, r: 0.2 });
      for (let i = 0; i < 3; i++) { const z = q * (0.7 + i * 0.145), x = Math.max(face(z, 1.79), face(q * 0.86, 1.79)) + 0.014; s.lathe([x, 1.8, z], 'x', [[0.052, 0, { c: 0xb8bdbf, r: 0.15, m: 0.9 }], [0.052, 0.018, { c: 0xffffff, r: 0.1, w: K.head }], [0.03, 0.026, { c: 0xffffff, r: 0.1, w: K.head }], [0, 0.028]], steel, 14); }
      s.box(face(q * 0.86, 1.68) + 0.012, 1.672, q * 0.86, 0.02, 0.026, 0.42, 0.006, { c: 0xff2418, r: 0.2, w: K.tail });
      s.tube([[face(q * 1.27, 1.2) - 0.03, 1.2, q * 1.2], [face(q * 1.2, 1.2) + 0.05, 1.22, q * 1.16], [face(q * 1.2, 1.55) + 0.05, 1.52, q * 1.16], [face(q * 1.27, 1.55) - 0.03, 1.54, q * 1.2]], 0.014, steel, 6, 0.04);
    }
    const z0 = q * (metro ? 0.62 : 0.55), base = [face(z0, 1.98) + 0.03, metro ? 1.86 : 1.96, z0], tip = [face(z0 - q * 0.42, 2.62) + 0.03, 2.62, z0 - q * 0.42]; if (!metro || q < 0) { s.tube([base, tip], 0.011, rubber, 5); s.lathe([base[0] - 0.02, base[1], z0], 'x', [[0.03, 0], [0.03, 0.04], [0, 0.045]], dark, 8); s.tube([[face(tip[2] + 0.05, 2.3) + 0.024, 2.3, tip[2] + q * 0.03], [face(tip[2] - 0.05, 2.9) + 0.024, 2.88, tip[2] - q * 0.05]], 0.013, rubber, 5); }
  }
  /* the plough, the coupler, the hoses */
  const sk = { c: metro ? 0x2a3442 : 0x5d6466, r: 0.55, m: 0.2, w: K.paint };
  s.patch(20, 2, (u, v) => { const t = (u - 0.5) * 2, z = t * (1.3 - 0.1 * v), y = 0.95 - 0.66 * v; return [X0 - 0.35 + (D + 0.2) * (1 - Math.abs(t) ** 3.2) - v * 0.14, y, z]; }, sk);
  s.box(X0 + D + 0.02, 0.62, 0, 0.6, 0.2, 0.24, 0.05, iron); s.box(X0 + D + 0.3, 0.63, 0, 0.16, 0.32, 0.34, 0.05, { c: 0x4b4744, r: 0.45, m: 0.7 }); s.lathe([X0 + D + 0.37, 0.66, 0.07], 'x', [[0.05, 0], [0.05, 0.05], [0, 0.07]], steel, 8);
  for (const q of [-1, 1]) s.tube([[X0 + D - 0.1, 0.72, q * 0.42], [X0 + D + 0.1, 0.56, q * 0.44], [X0 + D - 0.02, 0.42, q * 0.46]], 0.024, rubber, 6, 0.1);
}

function saloon(s, glass, T, doors, x0, x1, rows, W, sides) {
  const metro = T === STOCK.metro, wall = inside(T.wall, 0.42), trim = inside(T.trim, 0.4), c = T.ceil, wi = (y) => W(y) - 0.1, [d0, d1] = T.door, zc = wi(c - 0.24);
  for (const S of sides) S.s.skin(x0, x1, [FLOOR, ...rows.filter((y) => y > FLOOR && y < c - 0.24), c - 0.24], S.cuts, 0.1, (y) => (y < 1.36 ? trim : wall), true);
  /* ceiling: coves, two tubes of light, the air duct down the middle, tucked in behind the tubes' trims */
  run(s, [[-zc, c - 0.24], [-zc + 0.07, c - 0.1], [-zc + 0.22, c - 0.02], [-0.72, c]], x0, x1, wall); run(s, [[0.72, c], [zc - 0.22, c - 0.02], [zc - 0.07, c - 0.1], [zc, c - 0.24]], x0, x1, wall);
  for (const q of [-1, 1]) { const z = q * 0.63; s.face([[x0, c - 0.012, z - 0.09], [x1, c - 0.012, z - 0.09], [x1, c - 0.012, z + 0.09], [x0, c - 0.012, z + 0.09]], { c: 0xfff8ec, g: 1.9 }); for (const e of [-0.1, 0.1]) s.box((x0 + x1) / 2, c - 0.008, z + e, x1 - x0, 0.03, 0.025, 0.004, trim); }
  s.box((x0 + x1) / 2, c - 0.02, 0, x1 - x0, 0.05, 1.06, 0.015, inside(metro ? 0xdfe5ee : 0xe2e6e4)); for (let x = x0 + 0.9; x < x1 - 0.5; x += 1.6) s.face([[x - 0.6, c - 0.047, -0.2], [x + 0.6, c - 0.047, -0.2], [x + 0.6, c - 0.047, 0.2], [x - 0.6, c - 0.047, 0.2]], { t: 'louvre', ...inside(0xffffff) });
  /* the floor, tiled in 1.1 m squares, trodden pale down the aisle */
  const fw = wi(FLOOR), nx = Math.round((x1 - x0) / 1.1); for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) { const a = x0 + ((x1 - x0) * i) / nx, b = x0 + ((x1 - x0) * (i + 1)) / nx, z0 = -fw + fw * j; s.face([[a, FLOOR, z0 + fw], [b, FLOOR, z0 + fw], [b, FLOOR, z0], [a, FLOOR, z0]], { t: T.floor, ...inside(0xffffff, 0.36) }); }
  for (const d of doors) for (const q of [-1, 1]) { const z = q * (fw - 0.17); s.face([[d - 0.62, FLOOR + 0.003, z + 0.17], [d + 0.62, FLOOR + 0.003, z + 0.17], [d + 0.62, FLOOR + 0.003, z - 0.17], [d - 0.62, FLOOR + 0.003, z - 0.17]], inside(0xd9a916, 0.5)); s.box(d, FLOOR + 0.006, q * (fw + 0.03), 1.26, 0.02, 0.06, 0.004, { ...steel, w: K.inside }); }

  const pole = { ...inside(T.pole, 0.2, 0.7) }, edges = [x0, ...doors.flatMap((d) => [d - 0.74, d + 0.74]), x1];
  for (let e = 0; e < edges.length; e += 2) {
    const a = edges[e], b = edges[e + 1], len = b - a; if (len < 0.9) continue; const seats = Math.max(1, Math.round((len - 0.1) / 0.46)), mid = (a + b) / 2;
    for (const q of [-1, 1]) {
      const zw = wi(1.5), Z = (d) => q * (zw - d);
      /* a bench of buckets: section wall-back-seat-lip-shin, dished for every sitter */
      const nu = seats * 8, X0 = a + 0.06, X1 = b - 0.06;
      for (const [sec, back] of [[[[0.02, 2.02], [0.06, 2.03], [0.095, 1.99], [0.115, 1.86], [0.135, 1.7], [0.15, 1.6], [0.2, 1.545]], true], [[[0.17, 1.56], [0.24, 1.535], [0.36, 1.532], [0.48, 1.552], [0.545, 1.54], [0.562, 1.5], [0.545, 1.455]], false]]) {
        const n = sec.length - 1;
        s.patch(nu, n, (u, v) => { const i = Math.min(n - 1, Math.floor(v * n)), k = v * n - i, d = sec[i][0] * (1 - k) + sec[i + 1][0] * k, y = sec[i][1] * (1 - k) + sec[i + 1][1] * k, w = 1 - Math.abs(Math.sin(u * seats * Math.PI)) ** 0.6, dip = w * 0.045 * Math.sin(Math.min(1, v * 1.25) * Math.PI) ** 0.5; return [q > 0 ? X0 + (X1 - X0) * u : X1 - (X1 - X0) * u, y + (back ? 0 : dip), q * (Math.min(zw, wi(y)) - d - (back ? dip : 0))]; },
          (u) => ({ t: T.seat, ...inside(0xffffff, 0.92), w: K.cloth, k: 0.55 + 0.45 * Math.abs(Math.sin(u * seats * Math.PI)) ** 0.4 }), (u, v) => [Math.abs(((u * seats) % 2) - 1), v]);
      }
      { const y0 = T.win[0] - 0.05, y1 = 2.03, A = [[X0, y0, q * (Math.min(zw, wi(y0)) - 0.012)], [X1, y0, q * (Math.min(zw, wi(y0)) - 0.012)], [X1, y1, q * (Math.min(zw, wi(y1)) - 0.02)], [X0, y1, q * (Math.min(zw, wi(y1)) - 0.02)]]; s.face(q > 0 ? A : A.slice().reverse(), inside(T.seatC, 0.6)); }      // its back, seen through the window
      s.box(mid, 1.3, Z(0.2), X1 - X0, 0.36, 0.36, 0.03, inside(metro ? 0x2b3548 : 0x7c8583)); s.face(q > 0 ? [[X1, 1.14, Z(0.385)], [X0, 1.14, Z(0.385)], [X0, 1.42, Z(0.385)], [X1, 1.42, Z(0.385)]] : [[X0, 1.14, Z(0.385)], [X1, 1.14, Z(0.385)], [X1, 1.42, Z(0.385)], [X0, 1.42, Z(0.385)]], { t: 'grille', ...inside(metro ? 0x5a6880 : 0xa9b0ae), uv: [0, 0, 1, 1] });
      for (const [x, k] of [[a + 0.03, 1], [b - 0.03, -1]]) if (Math.abs(x - x0) > 0.2 && Math.abs(x - x1) > 0.2) {              // the draught screen and its bent pole
        const o = rounded(0.03, 0.56, 1.34, 2.36, 0.12).map(([d, y]) => [q > 0 ? -Z(d) : Z(d) * -1, y]); const P = q > 0 ? o : o.slice().reverse();
        s.in(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, 0, 0), () => { s.plate(P, -0.012, 0.012, inside(metro ? 0xaebfd8 : 0xb4c4bd, 0.2)); s.tube([...P, P[0]].map(([X, Y]) => [X, Y, 0]), 0.013, pole, 5); });
        s.tube([[x, c - 0.02, Z(0.62)], [x, 2.6, Z(0.62)], [x - k * 0.03, 2.1, Z(0.68)], [x, 1.62, Z(0.6)], [x, 1.42, Z(0.55)]], 0.017, pole, 7, 0.16);
      }
      s.tube([[a + 0.03, 2.86, Z(0.6)], [b - 0.03, 2.86, Z(0.6)]], 0.016, pole, 7); for (let x = a + 0.35; x < b - 0.2; x += 1.0) s.tube([[x, c - 0.05, Z(0.6)], [x, 2.86, Z(0.6)]], 0.011, pole, 5);
      const hang = Math.max(1, Math.floor((len - 0.3) / 0.36)); for (let i = 0; i < hang; i++) {                                            // straps
        const x = mid + (i - (hang - 1) / 2) * 0.36, z = Z(0.6); s.box(x, 2.755, z, 0.006, 0.19, 0.026, 0, inside(0xe6e0cf, 0.7)); s.box(x, 2.685, z, 0.018, 0.05, 0.032, 0.005, inside(metro ? 0x1b4fd1 : 0x2f3433, 0.4));
        s.tube(Array.from({ length: 11 }, (_, j) => { const t = (j / 10) * Math.PI * 2; return [x, 2.595 + Math.cos(t) * 0.068, z + Math.sin(t) * 0.068]; }), 0.011, inside(metro ? 0xf0c02a : 0xf3f0e6, 0.3), 5);
      }
      if (len > 2) { for (const d of [0.1, 0.2, 0.3]) s.tube([[a + 0.1, 2.7 + d * 0.12, Z(d)], [b - 0.1, 2.7 + d * 0.12, Z(d)]], 0.01, pole, 5); for (const x of [a + 0.12, mid, b - 0.12]) s.tube([[x, 2.62, Z(0.02)], [x, 2.69, Z(0.1)], [x, 2.725, Z(0.32)]], 0.01, pole, 5); }
      if (len > 1.5) for (let i = 0; i < Math.floor(len / 1.1); i++) {                                                                       // adverts over the windows
        const x = mid + (i - (Math.floor(len / 1.1) - 1) / 2) * 1.02, y = c - 0.21, z = q * (wi(c - 0.24) - 0.03), k = ['adA', 'adB', 'adC', 'adD'][(i + e + (q > 0 ? 1 : 0)) % 4]; const A = [x + q * -0.46, x + q * 0.46]; s.face([[-A[0] + 2 * x, y - 0.13, z], [-A[1] + 2 * x, y - 0.13, z], [-A[1] + 2 * x, y + 0.15, z - q * 0.12], [-A[0] + 2 * x, y + 0.15, z - q * 0.12]], { t: k, ...inside(0xffffff, 0.3) });
      }
    }
  }
  for (const d of doors) for (const q of [-1, 1]) {                                     // over every door: the line map, twice
    const y0 = d1 + 0.02, y1 = Math.min(c - 0.03, d1 + 0.26), z = q * (wi(y0) - 0.07), z2 = q * (wi(y1) - 0.11);
    const F = (u0, u1, a, b, w, o) => s.face(q > 0 ? [[d + u1, a, z - q * w], [d + u0, a, z - q * w], [d + u0, b, z2 - q * w], [d + u1, b, z2 - q * w]] : [[d + u0, a, z - q * w], [d + u1, a, z - q * w], [d + u1, b, z2 - q * w], [d + u0, b, z2 - q * w]], o);
    F(-0.68, 0.68, y0, y1, 0, inside(metro ? 0x26324a : 0xdfe4e2, 0.35)); s.face([[d - 0.68, y0, z], [d + 0.68, y0, z], [d + 0.68, y0, q * wi(y0)], [d - 0.68, y0, q * wi(y0)]].map((p) => p)[0] && (q > 0 ? [[d - 0.68, y0, z], [d + 0.68, y0, z], [d + 0.68, y0, q * wi(y0)], [d - 0.68, y0, q * wi(y0)]].reverse() : [[d - 0.68, y0, z], [d + 0.68, y0, z], [d + 0.68, y0, q * wi(y0)], [d - 0.68, y0, q * wi(y0)]]), trim);
    const h = y1 - y0, m = h * 0.1; F(-0.64, -0.02, y0 + m, y1 - m, 0.012, { t: T.lcd, g: 1.15, r: 0.15 }); F(0.02, 0.64, y0 + m, y1 - m, 0.012, { t: q > 0 ? 'adA' : 'adC', g: 0.95, r: 0.15 });
  }
  void d0;
}

function gangway(s, glass, T, x, dir, W) {
  /* the end of a car: outer wall, inner wall, a doorway with a glazed door, and half the bellows */
  const M = new THREE.Matrix4().makeRotationY(dir > 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(x, 0, 0), low = T.prof[0][1], top = T.prof.at(-1)[1], ring = [];
  for (let i = 0; i <= 14; i++) { const y = low + (top - low) * (1 - (1 - i / 14) ** 1.8); ring.push([W(y), y]); } ring[14] = [0, top];
  const out = [...ring, ...ring.slice(0, -1).reverse().map(([z, y]) => [-z, y])], hole = rounded(-0.44, 0.44, FLOOR, 2.98, 0.1);
  s.in(M, () => {
    s.plate(out, -0.03, 0, { ...T.shell }, [hole]);
    const wi = (y) => W(y) - 0.1, inn = []; for (let i = 0; i <= 10; i++) { const y = FLOOR + (T.ceil - FLOOR) * (i / 10); inn.push([wi(y), y]); }
    s.plate([...inn, ...inn.slice().reverse().map(([z, y]) => [-z, y])], -0.14, -0.1, inside(T.end, 0.4), [hole]);
    const S = new Side(s, () => 0, 1), dr = { x0: -0.43, x1: 0.43, y0: FLOOR + 0.01, y1: 2.97, r: 0.09 }, wd = { x0: -0.24, x1: 0.24, y0: 1.6, y1: 2.7, r: 0.1 }, met = inside(0xbfc6c8, 0.3, 0.6);
    S.skin(-0.43, 0.43, [FLOOR + 0.01, 2.97], [wd], 0.12, met); S.skin(-0.43, 0.43, [FLOOR + 0.01, 2.97], [wd], 0.15, met, true); S.band(wd, 0, 0.12, 0, 0.15, rubber); glass.in(M, () => new Side(glass, () => 0, 1).pane(wd, 0.135, {})); s.box(0.34, 2.05, -0.17, 0.04, 0.34, 0.03, 0.012, steel); void dr;
    for (let i = 0; i < 5; i++) { const z = 0.01 + i * 0.058, R = (e) => rounded(-0.62 - e, 0.62 + e, 0.98 - e, 3.14 + e, 0.16 + e, 3), A = R(0), B = R(0.06); [[A, z, B, z + 0.029], [B, z + 0.029, A, z + 0.058]].forEach(([p, za, r, zb]) => p.forEach((a, k) => { const j = (k + 1) % p.length; if (Math.hypot(a[0] - p[j][0], a[1] - p[j][1]) < 1e-5) return; const f = [[...a, za], [...p[j], za], [...r[j], zb], [...r[k], zb]]; s.face(f, { c: 0x25282a, r: 0.85 }); s.face(f.slice().reverse(), { c: 0x3a3e40, r: 0.85 }); })); }
  });
}

/** One car. `head`: a cab at +x. `fine` 'mid': no saloon, a lit core behind the glass; false: what you see from across the bay. */
export function buildCar(family, head, fine = true) {
  const T = STOCK[family], metro = family === 'metro', s = new Shape3(cell), glass = new Shape3(cell), W = widthOf(T.prof), doors = head ? HEAD_DOORS : MID_DOORS;
  const x0 = -L2, x1 = head ? T.nose.x : L2, X1 = head ? 6.45 : L2 - 0.15, [d0, d1] = T.door, [w0, w1] = T.win, hw = CAR.doorW / 2;
  /* openings: doors, the windows between them, a slot at each end */
  const D = doors.map((d) => ({ x0: d - hw, x1: d + hw, y0: d0, y1: d1, r: metro ? 0.16 : 0.07, d })), V = [], span = [x0 + 0.42, ...doors.flatMap((d) => [d - hw - 0.24, d + hw + 0.24]), head ? 6.45 : x1 - 0.42];
  for (let i = 0; i < span.length; i += 2) { const a = span[i], b = span[i + 1]; if (b - a < 0.36) continue; V.push({ x0: a + (b - a > 2 ? 0.12 : 0), x1: b - (b - a > 2 ? 0.12 : 0), y0: w0, y1: w1, r: T.r }); }
  const cab = head ? { x0: metro ? 6.86 : 7.2, x1: metro ? 7.36 : 7.78, y0: 1.96, y1: metro ? 2.72 : 2.8, r: 0.08 } : null, rows = [0.98, 1.14, 1.3, 1.46, 1.62, 1.8, 1.96, 2.12, 2.28, 2.44, 2.6, 2.74, 2.8, T.cant].filter((y) => y <= T.cant);
  const st = (y) => (metro ? (y < 1.3 ? T.rib : y < 1.42 ? { c: T.stripe[0], r: 0.2, w: K.paint } : T.shell) : y < 1.62 ? T.rib : T.shell), holes = [...D, ...V, ...(cab ? [cab] : [])];
  const sides = [-1, 1].map((q) => ({ q, s: new Side(s, W, q), g: new Side(glass, W, q), cuts: [...D, ...V] }));
  if (!fine) { for (const S of sides) { S.s.skin(x0, x1, [T.prof[0][1], 1.3, 1.62, T.cant], [], 0, st); for (const h of V) S.s.pane(h, -0.012, { c: 0x9fb0ac, g: 0.35, r: 0.1 }); for (const h of D) { S.s.pane(h, -0.01, T.leaf); for (const k of [-1, 1]) S.s.pane({ x0: h.d + k * 0.32 - 0.19, x1: h.d + k * 0.32 + 0.19, y0: w0 - 0.1, y1: w1, r: 0.08 }, -0.018, { c: 0x9fb0ac, g: 0.35, r: 0.1 }); } }
  } else for (const S of sides) {
    const { q, s: A, g: G } = S;
    A.skin(x0, x1, [T.prof[0][1], ...rows], holes, 0, st);
    if (!metro) { for (const [y, h, c] of [[2.945, 0.05, T.stripe[0]], [2.895, 0.022, T.stripe[1]], [1.72, 0.09, T.stripe[0]], [1.645, 0.03, T.stripe[1]]]) A.skin(x0, x1, [y - h / 2, y + h / 2], holes.filter((o) => o.y0 < y && o.y1 > y).map((o) => ({ ...o, r: 0 })), -0.003, { c, r: 0.25, w: K.paint }); }
    else A.skin(x0, x1, [2.79, 2.835], holes.map((o) => ({ ...o, r: 0 })), -0.003, { c: T.stripe[1], r: 0.2, w: K.paint });
    for (const x of [x0 + 0.06, ...D.flatMap((h) => [h.x0 - 0.72, h.x1 + 0.72]).filter((x) => x > x0 + 0.3 && x < x1 - 0.3 && !holes.some((h) => x > h.x0 - 0.05 && x < h.x1 + 0.05))]) A.skin(x - 0.006, x + 0.006, [1.0, 1.4, 1.8, 2.2, 2.6, T.cant], [], -0.002, { c: 0x4d5355, r: 0.6 });          // panel seams
    for (const h of [...V, ...(cab ? [cab] : [])]) {                                      // window: frame proud of the skin, rubber, a deep reveal, glass
      A.band(h, 0.045, 0, 0.038, -0.012, rubber); A.band(h, 0.038, -0.012, 0.004, -0.012, h === cab ? rubber : metro ? { c: 0x11151b, r: 0.3 } : { c: 0x9aa1a3, r: 0.3, m: 0.9 }); A.band(h, 0.004, -0.012, 0, 0.045, rubber);
      if (h === cab) {                                                                   // the driver's own door
        A.pane(h, 0.045, { c: 0x07090b, r: 0.06 }); const o = { x0: h.x0 - 0.09, x1: h.x1 + 0.09, y0: 1.12, y1: metro ? 2.82 : 2.92, r: 0.06 }; A.band(o, 0.007, -0.002, 0, -0.002, { c: 0x2c3133, r: 0.6 });
        s.box(h.x0 - 0.02, 1.62, q * (W(1.62) + 0.012), 0.05, 0.16, 0.02, 0.006, steel); for (const k of [-0.16, h.x1 - h.x0 + 0.16]) s.tube([[h.x0 + k, 1.3, q * W(1.3)], [h.x0 + k, 1.32, q * (W(1.32) + 0.06)], [h.x0 + k, 2.3, q * (W(2.3) + 0.06)], [h.x0 + k, 2.32, q * W(2.32)]], 0.013, steel, 6, 0.04); continue;
      }
      G.pane(h, 0.045, {}); A.band(h, 0, 0.045, 0.0, 0.1, inside(T.trim, 0.4)); A.band(h, 0.0, 0.112, 0.05, 0.1, inside(T.trim, 0.4), true);
      if (h.x1 - h.x0 > 1.6) { const m = (h.x0 + h.x1) / 2; A.skin(m - 0.022, m + 0.022, [h.y0, (h.y0 + h.y1) / 2, h.y1], [], 0.03, rubber); A.skin(m - 0.022, m + 0.022, [h.y0, h.y1], [], 0.075, inside(T.trim, 0.4), true); }
    }
    for (const h of D) {
      A.band(h, 0.03, 0.004, 0.024, -0.012, rubber); A.band(h, 0.024, -0.012, 0, -0.012, rubber); A.band(h, 0, -0.012, 0, 0.1, dark); A.band(h, 0, 0.112, 0.045, 0.1, inside(T.trim, 0.4), true); s.box(h.d, d1 + 0.075, q * (W(d1 + 0.075) + 0.01), 1.42, 0.02, 0.05, 0.006, metro ? { c: 0x2a3442, r: 0.4 } : steel);        // rain strip
      s.box(h.d, d0 - 0.035, q * (W(d0) + 0.015), 1.34, 0.03, 0.09, 0.008, steel);          // the step
      for (const k of [-1, 1]) {
        const a = Math.min(h.d, h.d + k * hw), b = Math.max(h.d, h.d + k * hw), o = { s: k * 0.6 }, w = { x0: a + (k > 0 ? 0.13 : 0.1), x1: b - (k > 0 ? 0.1 : 0.13), y0: 1.78, y1: metro ? 2.68 : 2.76, r: metro ? 0.15 : 0.08 }, ys = [d0 + 0.005, 1.25, 1.4, 1.6, 1.8, 1.95, 2.1, 2.25, 2.4, 2.55, 2.7, d1 - 0.005], E = k > 0 ? a : b;
        A.skin(a, b, ys, [w], 0.05, { ...T.leaf, ...o }); A.skin(a, b, ys, [w], 0.085, { ...inside(metro ? 0xf0c02a : 0xdfe3e1, 0.35), ...o }, true);
        A.band(w, 0.03, 0.05, 0, 0.044, { ...rubber, ...o }); A.band(w, 0, 0.044, 0, 0.085, { ...rubber, ...o }); G.pane(w, 0.065, o);
        A.skin(E - (k > 0 ? 0 : 0.022), E + (k > 0 ? 0.022 : 0), ys, [], 0.046, { ...rubber, ...o }); A.skin(E - (k > 0 ? 0 : 0.05), E + (k > 0 ? 0.05 : 0), ys, [], 0.09, { ...inside(metro ? 0x20262e : 0xe0b013, 0.5), ...o }, true);
        A.pane({ x0: (a + b) / 2 - 0.06, x1: (a + b) / 2 + 0.06, y0: 1.56, y1: 1.68, r: 0.01 }, 0.093, { t: 'fingers', ...inside(0xffffff), ...o }, 0, true);
        const hx = k > 0 ? a + 0.075 : b - 0.075; s.box(hx, 1.6, q * (W(1.6) - 0.045), 0.05, 0.22, 0.02, 0.008, { ...dark, ...o });        // finger pull
      }
      s.box(h.d + 0.02, d1 + 0.14, q * (W(d1 + 0.14) - 0.005), 0.06, 0.05, 0.05, 0.015, { c: 0xff7a1a, g: 0.25, r: 0.3 });               // door lamp
    }
    const mid = V.find((h) => h.x1 - h.x0 > 1.6), lb = V.filter((h) => h.x1 - h.x0 > 1.6).at(-1); A.pane({ x0: mid.x0 + 0.1, x1: mid.x1 - 0.1, y0: w1 - 0.2, y1: w1 - 0.02, r: 0.01 }, 0.028, { t: T.side, g: 1.1, r: 0.2, w: K.sign }); s.box((mid.x0 + mid.x1) / 2, w1 - 0.11, q * (W(w1 - 0.11) - 0.07), mid.x1 - mid.x0 - 0.16, 0.2, 0.06, 0.01, inside(0x2c3132));
    const lx = (lb.x0 + lb.x1) / 2; A.pane({ x0: lx - 0.52, x1: lx + 0.52, y0: metro ? 1.5 : 1.43, y1: metro ? 1.68 : 1.61, r: 0.01 }, -0.004, { t: T.logo, r: 0.3 }); A.pane({ x0: x0 + 0.12, x1: x0 + 0.72, y0: metro ? 1.52 : 1.45, y1: metro ? 1.64 : 1.57, r: 0.005 }, -0.004, { t: T.num, r: 0.3 });
    if (!head || q) { const p = V[0]; if (p.x1 - p.x0 < 1) S.s.pane({ x0: p.x0 + 0.02, x1: p.x0 + 0.34, y0: p.y0 + 0.03, y1: p.y0 + 0.14, r: 0.01 }, 0.043, { t: 'prio', r: 0.3 }); }
  }
  /* the roof, with its raised beads and rain gutters */
  const rf = T.prof.filter((p) => p[1] >= T.cant - 1e-6 || p[1] > T.cant), first = [W(T.cant), T.cant], sec = [first, ...rf.filter((p) => p[1] > T.cant + 0.01)], full = [...sec, ...sec.slice(0, -1).reverse().map(([z, y]) => [-z, y])];
  run(s, full, x0, x1, T.roof);
  if (fine) for (const q of [-1, 1]) { s.box((x0 + x1) / 2, T.cant + 0.03, q * (W(T.cant + 0.03) + 0.012), x1 - x0, 0.045, 0.035, 0.01, metro ? T.roof : { c: 0xaab0b2, r: 0.4, m: 0.7 }); if (!metro) for (const z of [0.3, 0.95]) s.box((x0 + x1) / 2, z < 0.5 ? 3.56 : 3.455, q * z, x1 - x0 - 0.5, 0.025, 0.06, 0.01, T.roof); }
  if (head) nose(s, T, W);
  for (const x of head ? [-6, 5.6] : [-6, 6]) if (fine) bogie(s, x, T); else { s.box(x, 0.55, 0, 2.9, 0.5, 2.1, 0.05, iron); }
  if (!fine) { s.box(0, 0.66, 0, 7.4, 0.5, 2.4, 0.04, { c: 0x5a6165, r: 0.7 }); if (T.panto) s.box(head ? -1.3 : 0, 3.68, 0, 3.6, 0.3, 1.72, 0.05, { c: 0xb4babb, r: 0.6 }); for (const e of head ? [-1] : [-1, 1]) s.box(e * L2, 2, 0, 0.6, 2.2, 1.3, 0.05, dark); return { body: s.geometry(), pane: null, tris: s.tris }; }
  underframe(s, T, head); roofGear(s, T, head);
  if (fine === 'mid') { s.box((x0 + X1) / 2, 2.05, 0, X1 - x0 - 0.3, 1.9, 2 * W(1.9) - 0.42, 0.02, { c: 0x8f8a7c, g: 0.4, r: 0.8 }); s.box((x0 + X1) / 2, 1.42, 0, X1 - x0 - 0.28, 0.6, 2 * W(1.6) - 0.36, 0.02, { c: metro ? 0x2b4a7a : 0x2f6d58, g: 0.25, r: 0.9 }); for (const e of head ? [-1] : [-1, 1]) s.box(e * L2, 2, 0, 0.6, 2.2, 1.3, 0.05, dark); return { body: s.geometry(), pane: glass.geometry(), tris: s.tris + glass.tris }; }
  saloon(s, glass, T, doors, x0 + 0.14, X1, rows, W, sides);
  gangway(s, glass, T, x0, -1, W); if (!head) gangway(s, glass, T, x1, 1, W);
  else { const wi = (y) => W(y) - 0.1, inn = []; for (let i = 0; i <= 10; i++) { const y = FLOOR + (T.ceil - FLOOR) * (i / 10); inn.push([wi(y), y]); } const ow = [...inn, ...inn.slice().reverse().map(([z, y]) => [-z, y])]; s.in(new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(X1, 0, 0), () => { s.plate(ow, -0.03, 0, inside(T.end, 0.4)); s.box(0, 2.02, 0.005, 0.86, 1.86, 0.03, 0.01, inside(0xbfc6c8, 0.3, 0.6)); s.box(0, 2.35, 0.02, 0.5, 0.7, 0.02, 0.008, { c: 0x07090b, r: 0.08 }); for (const q of [-1, 1]) s.box(q * 0.78, 2.35, 0.004, 0.5, 0.7, 0.02, 0.008, { c: 0x07090b, r: 0.08 }); s.box(0.36, 1.98, 0.035, 0.03, 0.14, 0.04, 0.01, steel); }); }
  return { body: s.geometry(), pane: glass.geometry(), tris: s.tris + glass.tris };
}
