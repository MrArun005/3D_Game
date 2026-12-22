import { mulberry32 } from '../core/rng.js';
import { LINE, TRACK_V, BENTS, LEG, EL, STAIR, SHOPS, STEPS, HALL, COLUMNS, COLUMN, BENCHES, CAR, consist } from './railPlan.js';
import { KERB_H } from './metrics.js';
import { Mesher, LAMPS } from './railKit.js';

/**
 * What the railway is made of: the train, the viaduct with its station and the
 * bays under it, the way down and the hall. Geometry only, in local metres (x
 * along the line), so node can build and count it. See tokyoRail.js.
 */
const STEEL = { c: 0x9aa2a6, r: 0.45, m: 0.5 }, DARK = { c: 0x24282b, r: 0.7 }, GREENS = { c: 0x4f7f68, r: 0.55, m: 0.15 }, CONC = { c: 0xb9b6ad, r: 0.9 }, WHITE = { c: 0xf1f2ee, r: 0.6 };

/* ------------------------------------------------------------------- the train */
export const LIVERY = {
  commuter: { cars: 5, body: 0xcfd4d6, band: 0x12934f, band2: 0x7ac142, face: 0x12934f, sign: 'dEl', door: 0xd9dddf, seat: 0xffffff },
  metro: { cars: 4, body: 0xd6d9dc, band: 0x1450a8, band2: 0x6fc4e8, face: 0x1450a8, sign: 'dMe', door: 0xe2e5e7, seat: 0x9fc4ff },
};
const ROOF = [[1.4, 3.2], [1.3, 3.42], [0.95, 3.58], [0.4, 3.65], [-0.4, 3.65], [-0.95, 3.58], [-1.3, 3.42], [-1.4, 3.2]];
/** One train: { body, glass }, its middle at x = 0, y = 0 at the railhead, five or four cars in one mesh each. */
export function buildTrain(kind) {
  const L = LIVERY[kind], m = new Mesher(), gl = new Mesher(), W = CAR.w, F = CAR.floor, IN = W - 0.12, D = CAR.doorW / 2, r = mulberry32(kind.length * 31);
  const skin = { c: L.body, r: 0.32, m: 0.55 }, band = { c: L.band, r: 0.4 }, band2 = { c: L.band2, r: 0.4 }, lining = { c: 0xe9e6dc, g: 0.34 }, frame = { c: 0x2a2f33, r: 0.5 };
  for (const car of consist(L.cars)) {
    const at = (M) => M.at(car.x, 0, 0, car.turn < 0 ? Math.PI : 0), X0 = -CAR.L / 2 + 0.22, X1 = CAR.L / 2 - (car.end ? 0.62 : 0.22), ds = car.doors.map((d) => d * car.turn).sort((a, b) => a - b);
    at(m); at(gl);
    for (const s of [-1, 1]) {
      const o = (a, b, y0, y1, opt, z = W) => m.quad([s > 0 ? a : b, y0, s * z], [s > 0 ? b : a, y0, s * z], [s > 0 ? b : a, y1, s * z], [s > 0 ? a : b, y1, s * z], opt);         // looks out
      const i = (a, b, y0, y1, opt, z = IN) => m.quad([s > 0 ? b : a, y0, s * z], [s > 0 ? a : b, y0, s * z], [s > 0 ? a : b, y1, s * z], [s > 0 ? b : a, y1, s * z], opt);         // looks in
      const pane = (a, b, y0, y1, z, sl = 0) => gl.quad([s > 0 ? a : b, y0, s * z], [s > 0 ? b : a, y0, s * z], [s > 0 ? b : a, y1, s * z], [s > 0 ? a : b, y1, s * z], { s: sl });
      const walls = [[X0, ds[0] - D], ...ds.slice(0, -1).map((d, k) => [d + D, ds[k + 1] - D]), [ds[ds.length - 1] + D, X1]];
      walls.forEach(([a, b], k) => {
        const cab = car.end && k === walls.length - 1, wa = a + 0.42, wb = b - 0.42, y0 = 1.92, y1 = 2.84, win = b - a > 1.25 && !cab;
        o(a, b, F - 0.12, 1.5, skin); o(a, b, 1.5, 1.72, band); o(a, b, 1.72, 1.78, band2); o(a, b, 1.78, y0, skin); o(a, b, y1, 3.05, skin); o(a, b, 3.05, 3.2, band);
        i(a, b, F, y0, lining); i(a, b, y1, 3.1, lining);
        if (win) {
          o(a, wa, y0, y1, skin); o(wb, b, y0, y1, skin); i(a, wa, y0, y1, lining); i(wb, b, y0, y1, lining);
          for (const [p, q] of [[wa, wa + 0.05], [wb - 0.05, wb], [(wa + wb) / 2 - 0.03, (wa + wb) / 2 + 0.03]]) m.box(p, q, y0, y1, Math.min(s * IN, s * (W - 0.02)), Math.max(s * IN, s * (W - 0.02)), frame, 'xXzZ');
          for (const [y, q] of [[y0, y0 + 0.04], [y1 - 0.04, y1]]) m.box(wa, wb, y, q, Math.min(s * IN, s * (W - 0.02)), Math.max(s * IN, s * (W - 0.02)), frame, 'yYzZ');
          pane(wa, wb, y0, y1, W - 0.05);
          m.pic(['p0', 'p3', 'p4', 'p1', 'p2', 'p5'][Math.floor(r() * 6)], (a + b) / 2, 2.98, s * (IN - 0.01), 0.9, 0.22, s > 0 ? 'z' : 'Z', { g: 0.5, uv: [0, 0.62, 1, 1] });
          const z0 = s * (IN - 0.5), z1 = s * IN, seat = { t: 'seat', g: 0.3, c: L.seat };                                               // the bench under it
          m.box(a + 0.12, b - 0.12, F + 0.18, F + 0.44, Math.min(z0, z1), Math.max(z0, z1), { c: 0x8c9194, g: 0.22 }, s > 0 ? 'xXYz' : 'xXYZ', { Y: seat });
          m.box(a + 0.12, b - 0.12, F + 0.48, F + 0.8, Math.min(s * (IN - 0.1), z1), Math.max(s * (IN - 0.1), z1), seat, s > 0 ? 'xXYz' : 'xXYZ');
          for (const x of [a + 0.08, b - 0.08]) m.bar([x, F, s * (IN - 0.46)], [x, 3.1, s * (IN - 0.46)], 0.017, { c: 0xe8ecee, g: 0.4 }, 4);
          m.bar([a, 2.72, s * 0.62], [b, 2.72, s * 0.62], 0.014, { c: 0xe8ecee, g: 0.4 }, 4);
          for (let x = a + 0.3; x < b - 0.1; x += 0.36) { m.quad([x, 2.5, s * 0.62], [x + 0.03, 2.5, s * 0.62], [x + 0.03, 2.72, s * 0.62], [x, 2.72, s * 0.62], { c: 0xf4f4ee, g: 0.45 }).quad([x + 0.03, 2.5, s * 0.62], [x, 2.5, s * 0.62], [x, 2.72, s * 0.62], [x + 0.03, 2.72, s * 0.62], { c: 0xf4f4ee, g: 0.45 }); m.box(x - 0.035, x + 0.065, 2.4, 2.5, s * 0.62 - 0.012, s * 0.62 + 0.012, { c: 0xf4f4ee, g: 0.45 }, 'zZ'); }
        } else { o(a, b, y0, y1, skin); i(a, b, y0, y1, lining); if (cab) { const c0 = X1 - 1.25, c1 = X1 - 0.35; m.box(c0, c1, 1.95, 2.8, Math.min(s * W, s * (W + 0.012)), Math.max(s * W, s * (W + 0.012)), { c: 0x101416, r: 0.1, m: 0.4 }); } }
      });
      for (const d of ds) {
        for (const x of [d - D, d + D]) { const f = x < d ? 'X' : 'x'; m.box(x - 0.001, x + 0.001, F, 3.06, Math.min(s * IN, s * W), Math.max(s * IN, s * W), { c: 0xb9bfc2, r: 0.4, m: 0.4 }, f); }
        o(d - D, d + D, 3.02, 3.2, band); i(d - D, d + D, 3.02, 3.1, lining); o(d - D, d + D, F - 0.12, F, frame);
        m.pic('map', d, 3.06, s * (IN - 0.012), 1.0, 0.1, s > 0 ? 'z' : 'Z', { g: 0.8 });
        for (const q of [-1, 1]) {                                          // two leaves, into the wall either way
          const a = q < 0 ? d - D : d, b = q < 0 ? d : d + D, sl = q * (D - 0.03), z = W - 0.045, lf = { c: L.door, r: 0.35, m: 0.45, s: sl }, li = { c: 0xdfe0da, g: 0.32, s: sl }, a2 = a + 0.13, b2 = b - 0.13, y0 = 1.72, y1 = 2.8;
          o(a, b, F, y0, lf, z); o(a, b, y1, 3.03, lf, z); o(a, a2, y0, y1, lf, z); o(b2, b, y0, y1, lf, z);
          i(a, b, F, y0, li, z - 0.035); i(a, b, y1, 3.03, li, z - 0.035); i(a, a2, y0, y1, li, z - 0.035); i(b2, b, y0, y1, li, z - 0.035);
          o(a + 0.001, b - 0.001, 1.5, 1.6, { ...band, s: sl }, z + 0.004);
          const e = q < 0 ? b : a; m.box(e - 0.012, e + 0.012, F, 3.03, Math.min(s * (z - 0.035), s * (z + 0.006)), Math.max(s * (z - 0.035), s * (z + 0.006)), { c: 0x16191b, s: sl }, 'xXzZ');
          pane(a2, b2, y0, y1, z - 0.018, sl);
        }
      }
      m.box(X0, X1, 0.92, F - 0.12, Math.min(s * (W - 0.05), s * (W - 0.3)), Math.max(s * (W - 0.05), s * (W - 0.3)), { c: 0x3a4044, r: 0.7 }, 'xXyzZ');
    }
    // floor, ceiling, roof
    m.quad([X0, F, IN], [X1, F, IN], [X1, F, -IN], [X0, F, -IN], { c: 0x8f959a, g: 0.26 }).quad([X0, F - 0.13, -W], [X1, F - 0.13, -W], [X1, F - 0.13, W], [X0, F - 0.13, W], DARK);
    m.quad([X0, 3.1, -IN], [X1, 3.1, -IN], [X1, 3.1, IN], [X0, 3.1, IN], { c: 0xf2f1ea, g: 0.42 });
    for (const z of [-0.62, 0.62]) m.box(X0 + 0.4, X1 - (car.end ? 2.6 : 0.4), 3.06, 3.1, z - 0.09, z + 0.09, { c: 0xfffaf0, g: 1.5 }, 'xXyzZ');
    for (let j = 0; j < ROOF.length - 1; j++) { const [z, y] = ROOF[j], [z2, y2] = ROOF[j + 1]; m.quad([X0, y, z], [X1, y, z], [X1, y2, z2], [X0, y2, z2], { c: 0x9ea5a8, r: 0.6, m: 0.3 }); }
    for (const x of [-4.4, car.end ? 3.4 : 4.4]) m.box(x - 1.5, x + 1.5, 3.55, 3.95, -0.85, 0.85, { c: 0xb8bec0, r: 0.6, m: 0.2 }, 'xXYzZ', { Y: { t: 'grille' }, z: { t: 'grille' }, Z: { t: 'grille' } });
    if (car.panto) {
      const y = 4.35 + 0.42, k = { c: 0x5a6165, r: 0.5, m: 0.4 };
      m.box(-0.9, 0.9, 3.72, 3.8, -0.7, 0.7, k, 'xXYzZ'); m.bar([0.6, 3.8, 0], [-0.7, 4.25, 0], 0.035, k, 5); m.bar([-0.7, 4.25, 0], [0.25, y, 0], 0.028, k, 5);
      for (const x of [0.12, 0.38]) m.box(x - 0.025, x + 0.025, y, y + 0.05, -0.8, 0.8, k);
      for (const [x, z] of [[-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6], [0.8, 0.6]]) m.bar([x, 3.6, z], [x, 3.75, z], 0.06, WHITE, 5);
    }
    // under the floor: boxes, bogies, wheels
    for (const [a, b, h] of [[-3.6, -1.9, 0.5], [-1.6, 0.4, 0.42], [0.8, 2.0, 0.54], [2.2, 3.5, 0.44]]) for (const s of [-1, 1]) m.box(a, b, 0.95 - h, 0.97, s > 0 ? 0.55 : -1.25, s > 0 ? 1.25 : -0.55, { c: 0x4a5054, r: 0.75 }, 'xXyzZ', { [s > 0 ? 'Z' : 'z']: { t: 'grille', c: 0x8a9094 } });
    for (const x of [-6.1, 6.1 - (car.end ? 0.5 : 0)]) {
      m.box(x - 1.35, x + 1.35, 0.42, 0.66, -0.98, -0.8, DARK).box(x - 1.35, x + 1.35, 0.42, 0.66, 0.8, 0.98, DARK).box(x - 0.3, x + 0.3, 0.35, 0.9, -0.9, 0.9, DARK);
      for (const wx of [-1, 1]) for (const s of [-1, 1]) m.bar([x + wx * 1.02, 0.43, s * 0.62], [x + wx * 1.02, 0.43, s * 0.78], 0.43, { c: 0x5c5450, r: 0.5, m: 0.5 }, 12, true);
    }
    // the ends: a plain one with a gangway, or the cab
    const end = (x, dir) => {
      const sec = [[-W, F - 0.12], [W, F - 0.12], ...ROOF];
      for (let j = 1; j < sec.length - 1; j++) { const tri = [sec[0], sec[j], sec[j + 1]].map(([z, y]) => [x, y, z]); const [a, b, c] = dir > 0 ? [tri[0], tri[2], tri[1]] : tri; m.quad(a, b, c, a, skin); }
      m.box(Math.min(x, x + dir * 0.26), Math.max(x, x + dir * 0.26), F, 3.0, -0.62, 0.62, { c: 0x23272a, r: 0.9 }, 'yYzZ');
      m.pic('white', x - dir * 0.02, 2.1, 0, 2 * IN, 2, dir > 0 ? 'x' : 'X', lining); m.pic('white', x - dir * 0.03, 2.05, 0, 0.84, 1.9, dir > 0 ? 'x' : 'X', { c: 0x6f8490, g: 0.3 }); m.pic('p1', x - dir * 0.03, 2.3, 0.86, 0.5, 0.7, dir > 0 ? 'x' : 'X', { g: 0.5 });
    };
    end(X0, -1);
    if (!car.end) end(X1, 1); else {
      const n = X1 + 0.5, yb = 0.62, Z = W;
      // lower face, raked window band, cheeks
      const lo = { c: L.face, r: 0.35 }, black = { c: 0x0c1013, r: 0.08, m: 0.5 };
      m.quad([n, yb, 1.18], [n, yb, -1.18], [n, 1.75, -1.2], [n, 1.75, 1.2], skin); m.quad([n + 0.004, 1.28, 1.19], [n + 0.004, 1.28, -1.19], [n + 0.004, 1.75, -1.2], [n + 0.004, 1.75, 1.2], lo);
      m.quad([n, 1.75, 1.2], [n, 1.75, -1.2], [X1 + 0.12, 3.46, -1.0], [X1 + 0.12, 3.46, 1.0], black);
      for (const s of [-1, 1]) {
        const q = (a, b, c, d, o) => (s > 0 ? m.quad(a, b, c, d, o) : m.quad(b, a, d, c, o));
        q([X1, yb, s * Z], [n, yb, s * 1.18], [n, 1.75, s * 1.2], [X1, 1.75, s * Z], skin); q([X1, 1.75, s * Z], [n, 1.75, s * 1.2], [X1 + 0.12, 3.46, s * 1.0], [X1, 3.2, s * Z], black);
        q([X1, 1.32, s * (Z + 0.004)], [n, 1.32, s * 1.185], [n, 1.6, s * 1.19], [X1, 1.6, s * (Z + 0.004)], lo);
        m.box(n - 0.02, n + 0.03, 1.4, 1.58, s * 0.95 - 0.16, s * 0.95 + 0.16, { c: 0xfff6dd, g: car.turn > 0 ? 11 : 12 }, 'XyYzZ'); m.box(n - 0.02, n + 0.03, 1.4, 1.58, s * 0.62 - 0.1, s * 0.62 + 0.1, { c: 0xff2a1c, g: car.turn > 0 ? 12 : 11 }, 'XyYzZ');
        q([X1, F - 0.12, s * Z], [X1 + 0.001, F - 0.12, s * Z], [X1 + 0.001, 0.62, s * Z], [X1, 0.62, s * Z], skin);
      }
      m.quad([X1 + 0.12, 3.46, 1.0], [X1 + 0.12, 3.46, -1.0], [X1, 3.65, -0.4], [X1, 3.65, 0.4], { c: 0x9ea5a8, r: 0.6 });
      for (const s of [-1, 1]) { const t = [[X1 + 0.12, 3.46, s * 1.0], [X1, 3.65, s * 0.4], [X1, 3.2, s * Z]]; if (s > 0) m.quad(t[0], t[1], t[2], t[0], { c: 0x9ea5a8 }); else m.quad(t[0], t[2], t[1], t[0], { c: 0x9ea5a8 }); }
      const px = (y) => n - ((y - 1.75) / 1.71) * (n - X1 - 0.12) + 0.012;                                           // boards behind the glass
      const pan = (t, z, y, w, h, o) => m.quad([px(y - h / 2), y - h / 2, z + w / 2], [px(y - h / 2), y - h / 2, z - w / 2], [px(y + h / 2), y + h / 2, z - w / 2], [px(y + h / 2), y + h / 2, z + w / 2], { t, ...o });
      pan(L.sign, 0.22, 3.2, 1.35, 0.3, { g: 1.6 }); pan('white', -0.74, 3.2, 0.42, 0.28, { c: L.band2, g: 0.9 });
      m.bar([n, 1.95, 0.35], [n - 0.12, 2.5, 0.05], 0.014, DARK, 4); m.box(n - 0.5, n + 0.28, 0.52, 0.72, -0.16, 0.16, DARK); m.box(n - 0.4, n + 0.06, 0.28, 0.62, -1.15, 1.15, { c: 0x3b4145 });
      m.box(X1 - 0.02, X1 + 0.02, F, 3.1, -IN, IN, { c: 0xdcdad0, g: 0.25 }, 'xX');
      const wall = X1 - 2.3; m.box(wall - 0.03, wall + 0.03, F, 3.1, -IN, IN, lining, 'xX'); m.pic('white', wall - 0.04, 2.35, 0.66, 0.8, 0.8, 'x', { c: 0x1a2329, g: 0.2 }); m.pic('white', wall - 0.04, 2.05, -0.3, 0.76, 1.86, 'x', { c: 0xb7bdbf, g: 0.3 }); m.pic('map', wall - 0.04, 2.92, 0.1, 1.6, 0.2, 'x', { g: 0.9 });
    }
  }
  return { body: m, glass: gl };
}

/* ----------------------------------------------------------- the way underground */
/** The steps and what stands over them, x along the way down, y = 0 on the pavement slab. `id` picks the signs. */
export function buildWay(m, id, { roof = true } = {}) {
  const K = KERB_H, S = STEPS, hw = S.hw, n = 22, dx = S.run / n, dy = S.deep / n, tile = { c: 0xe9ebe6, g: 0.42 }, B = -S.deep + K, end = S.run + S.tail;
  for (let i = 0; i < n; i++) {
    const x = i * dx, y = K - i * dy, g = 0.2 + 0.22 * (i / n);
    m.quad([x, y - dy, hw], [x, y - dy, -hw], [x, y, -hw], [x, y, hw], { c: 0x8f8f8a, g });             // riser: seen looking back up
    m.quad([x, y - dy, hw], [x + dx, y - dy, hw], [x + dx, y - dy, -hw], [x, y - dy, -hw], { c: i % 2 ? 0xb4b3ac : 0xa9a8a1, g: g + 0.08 });
    m.quad([x + dx - 0.07, y - dy + 0.004, hw], [x + dx, y - dy + 0.004, hw], [x + dx, y - dy + 0.004, -hw], [x + dx - 0.07, y - dy + 0.004, -hw], { c: 0xe9b50c, g: g + 0.1 });
  }
  m.quad([S.run, B, hw], [end, B, hw], [end, B, -hw], [S.run, B, -hw], { c: 0xb0afa8, g: 0.45 });
  for (const s of [-1, 1]) {                                                // tiled sides, a blue band, a handrail, a tube of light
    const q = (a, b, y0a, y0b, y1a, y1b, o, z = hw) => (s < 0 ? m.quad([a, y0a, -z], [b, y0b, -z], [b, y1b, -z], [a, y1a, -z], o) : m.quad([b, y0b, z], [a, y0a, z], [a, y1a, z], [b, y1b, z], o));
    const N = 6; for (let i = 0; i < N; i++) { const a = (i / N) * S.run, b = ((i + 1) / N) * S.run, ya = K - (a / S.run) * S.deep - 0.17, yb = K - (b / S.run) * S.deep - 0.17, g = 0.3 + 0.1 * (i / N); q(a, b, ya, yb, 0.02, 0.02, { ...tile, g }); q(a, b, ya + 1.1, yb + 1.1, Math.min(0.02, ya + 1.28), Math.min(0.02, yb + 1.28), { c: 0x1450a8, g: 0.5 }, hw - 0.012); }
    q(S.run, end, B, B, -0.35, -0.35, tile);
    m.bar([0, K + 0.9, s * (hw - 0.09)], [S.run, K + 0.9 - S.deep, s * (hw - 0.09)], 0.025, { ...STEEL, g: 0.15 }, 5);
    m.bar([S.run * 0.55, -0.42, s * (hw - 0.05)], [end, -0.42, s * (hw - 0.05)], 0.035, { c: 0xfff6e4, g: 1.8 }, 5);
  }
  m.quad([end, B, hw], [end, B, -hw], [end, 0, -hw], [end, 0, hw], tile); m.pic('metro' + id, end - 0.02, B + 2.35, 0, 2.2, 0.28, 'x', { g: 1 }); m.pic('p1', end - 0.02, B + 1.25, -0.55, 0.85, 1.2, 'x', { g: 0.9 }); m.pic('p4', end - 0.02, B + 1.25, 0.55, 0.85, 1.2, 'x', { g: 0.9 });
  m.quad([S.run, -0.3, -hw], [end, -0.3, -hw], [end, -0.3, hw], [S.run, -0.3, hw], { c: 0xdfe0da, g: 0.35 }); m.quad([S.run, -0.3, hw], [S.run, -0.3, -hw], [S.run, 0.13, -hw], [S.run, 0.13, hw], { c: 0x9d9d97, g: 0.2 });
  // above ground: a granite kerb, glass-and-steel sides, posts, a canopy with the sign
  const w = hw + 0.14, T = 2.95, x1 = S.run + 0.3;
  for (const s of [-1, 1]) {
    m.box(-0.1, x1, 0.02, 0.62, Math.min(s * hw, s * (hw + 0.28)), Math.max(s * hw, s * (hw + 0.28)), { c: 0x8a8784, r: 0.5 });
    m.box(-0.1, x1, 1.16, 1.22, s * w - 0.04, s * w + 0.04, STEEL);
    for (let x = 0; x <= x1; x += x1 / 6) m.box(x - 0.03, x + 0.03, 0.62, roof ? T : 1.2, s * w - 0.03, s * w + 0.03, STEEL);
    m.box(0.1, x1 - 0.1, 0.66, 1.14, s * w - 0.012, s * w + 0.012, { c: 0xa9c6cc, r: 0.1, m: 0.2 });
  }
  m.box(x1, x1 + 0.28, 0.02, roof ? T : 1.3, -hw - 0.28, hw + 0.28, { c: 0xdcdcd6, r: 0.6 }, 'xXYzZ'); m.pic('metro' + id, x1 - 0.012, 2.1, 0, 2.3, 0.3, 'x', { g: 0.9 }); m.pic('p2', x1 + 0.3, 1.3, -0.6, 0.85, 1.2, 'X', { g: 0.6 }); m.pic('p0', x1 + 0.3, 1.3, 0.6, 0.85, 1.2, 'X', { g: 0.6 }); m.pic('metro' + id, x1 + 0.3, 2.45, 0, 2.5, 0.31, 'X', { g: 0.9 });
  if (roof) {
    m.box(-0.75, x1 + 0.45, T, T + 0.12, -w - 0.35, w + 0.35, { c: 0x2b3136, r: 0.5 }, 'xXyYzZ', { y: { c: 0xe8e8e2, g: 0.35 } });
    for (const s of [-1, 1]) m.box(0, x1 - 0.2, T - 0.05, T, s * 0.55 - 0.07, s * 0.55 + 0.07, { c: 0xfff6e4, g: 1.8 }, 'xXyzZ');
    m.box(-0.86, -0.7, T - 0.22, T + 0.36, -w - 0.4, w + 0.4, { c: 0x1450a8, r: 0.5 }); m.pic('metro' + id, -0.875, T + 0.07, 0, 2 * w + 0.7, 0.5, 'x', { g: 1.1 });
    for (const s of [-1, 1]) { const f = s > 0 ? 'Z' : 'z'; m.pic('metro' + id, 2.4, T + 0.27, s * (w + 0.37), 3.6, 0.45, f, { g: 1.1 }); m.box(0.5, 4.3, T + 0.02, T + 0.52, Math.min(s * (w + 0.3), s * (w + 0.36)), Math.max(s * (w + 0.3), s * (w + 0.36)), { c: 0x1450a8 }); }
  }
  // the totem on the pavement
  m.box(-1.9, -1.7, 0.02, 3.5, w + 0.22, w + 0.42, STEEL); m.box(-2.3, -1.3, 2.5, 3.5, w + 0.2, w + 0.44, { c: 0x1450a8 }, 'xXyYzZ', { z: { t: 'm', g: 1.2, c: 0xffffff }, Z: { t: 'm', g: 1.2, c: 0xffffff } }); m.pic('m', -2.312, 3.0, w + 0.32, 0.24, 0.24, 'x', { g: 1 });
  return m;
}

/* ------------------------------------------------------------------- the viaduct */
/** { struct (concrete, uv in metres), kit, glass }: x is u, z is v, y = 0 on the road. */
export function buildViaduct(station) {
  const s = new Mesher({ metres: true }), m = new Mesher(), gl = new Mesher(), r = mulberry32(3001), N = LINE.v - LINE.half, S = LINE.v + LINE.half, T = LINE.top, R = LINE.rail, K = KERB_H;
  const cc = { c: 0xd6d3ca, k: 1.75 }, cd = { c: 0xb5b2aa, k: 1.6 }, steelSpan = (a) => a === -15 || a === 122;
  // legs and the beams that carry the deck out over the street
  for (const b of BENTS) {
    const u0 = b.u - 0.75, u1 = b.u + 0.75, leg = (v) => {
      const h = LEG.hv, w = LEG.hu, k = 0.18, y1 = 6.4, ring = [[-w + k, -h], [w - k, -h], [w, -h + k], [w, h - k], [w - k, h], [-w + k, h], [-w, h - k], [-w, -h + k]].map(([x, z]) => [b.u + x, v + z]);
      ring.forEach(([x, z], i) => { const [x2, z2] = ring[(i + 1) % 8]; s.quad([x2, 0, z2], [x, 0, z], [x, y1, z], [x2, y1, z2], cc); m.quad([x2 + (x2 - b.u) * 0.012, K, z2 + (z2 - v) * 0.016], [x + (x - b.u) * 0.012, K, z + (z - v) * 0.016], [x + (x - b.u) * 0.012, 1.3, z + (z - v) * 0.016], [x2 + (x2 - b.u) * 0.012, 1.3, z2 + (z2 - v) * 0.016], i % 2 ? { c: 0xf0c011, r: 0.6 } : { t: 'hazard', r: 0.6 }); });
      m.bar([b.u + w + 0.07, K, v + 0.1], [b.u + w + 0.07, 6.9, v + 0.1], 0.055, { c: 0x6d7478, r: 0.6 }, 6); for (const y of [2, 4, 6]) m.box(b.u + w, b.u + w + 0.14, y, y + 0.05, v + 0.02, v + 0.18, DARK);
      m.box(b.u - 0.2, b.u + 0.2, 2.3, 2.6, v + h, v + h + 0.02, WHITE, 'xXyYZ'); m.pic(['p0', 'p3', 'p4', 'p5', 'p1', 'p2'][Math.floor(r() * 6)], b.u, 1.95 + 1.35, v + h + 0.02, 0.8, 1.1, 'Z', { r: 0.5, g: 0.12 });
    };
    leg(LEG.v); if (b.wide) leg(LEG.v2);
    const back = b.wide ? -6.0 : N - 0.1;
    s.prism([[back, LINE.soffit], [back, 6.5], [LEG.v + 0.5, LINE.beam - (b.wide ? 0 : 0.05)], [LEG.v + 2.2, LINE.beam], [S, 6.62], [S, LINE.soffit]], u0, u1, cc);
  }
  // spans
  for (let i = 0; i < BENTS.length - 1; i++) {
    const a = BENTS[i].u, b = BENTS[i + 1].u, L = b - a, box = a < LINE.u0 + LINE.box || b > LINE.u1 - LINE.box, long = steelSpan(a);
    if (long) {                                                            // plate girders over the avenues, painted green
      const g = GREENS;
      for (const v of [N, S - 0.3]) {
        m.box(a, b, LINE.soffit, 9.25, v, v + 0.3, g); m.box(a, b, LINE.soffit - 0.06, LINE.soffit, v - 0.14, v + 0.44, g); m.box(a, b, 9.25, 9.31, v - 0.12, v + 0.42, g);
        for (let x = a + 0.9; x < b - 0.4; x += 1.8) for (const q of [v - 0.1, v + 0.3]) m.box(x, x + 0.05, LINE.soffit, 9.25, q, q + 0.1, g, 'xXzZ');
      }
      for (let x = a + 1.5; x < b; x += 3) m.box(x - 0.12, x + 0.12, LINE.soffit + 0.05, T - 0.25, N + 0.3, S - 0.3, g, 'xXyzZ');
      for (const v of [0.6, 2.5, 4.4]) m.box(a, b, 7.35, T - 0.25, v - 0.1, v + 0.1, g, 'yzZ');
      m.box(a, b, T - 0.25, T, N + 0.3, S - 0.3, { c: 0x6d6f6c, r: 0.9 }, 'yY');
      for (const [f, z] of [['z', N - 0.115], ['Z', S + 0.115]]) { m.box((a + b) / 2 - 7.2, (a + b) / 2 + 7.2, 7.02, 7.5, Math.min(z, z + (f === 'z' ? 0.06 : -0.06)), Math.max(z, z + (f === 'z' ? 0.06 : -0.06)), DARK); m.pic('low', (a + b) / 2, 7.26, z + (f === 'z' ? -0.012 : 0.012), 8.4, 0.46, f, { r: 0.6, g: 0.1 }); m.box((a + b) / 2 - 6.6, (a + b) / 2 + 6.6, 7.66, 9.14, Math.min(z, z + (f === 'z' ? -0.12 : 0.12)), Math.max(z, z + (f === 'z' ? -0.12 : 0.12)), DARK); m.pic('via', (a + b) / 2, 8.4, z + (f === 'z' ? -0.135 : 0.135), 13, 1.42, f, { g: 0.85 }); }
    } else {
      for (const v of [N + 0.45, 1.35, 3.65, S - 0.45]) s.box(a, b, LINE.soffit, 7.95, v - 0.25, v + 0.25, cc, 'yzZ');
      s.box(a, b, 7.95, T, N, S, cd, 'yzZ');
      m.box(a, b, T - 0.02, T, N, S, { c: 0x6f6d68, r: 0.95 }, 'Y');
      for (let x = a + L / 3; x < b - 1; x += L / 3) s.box(x - 0.15, x + 0.15, 7.1, 7.95, N + 0.7, S - 0.7, cc, 'xXy');
      const north = !(b > EL.u0 && a < EL.u1);
      for (const [v, on] of [[N, north], [S - 0.18, true]]) if (on) { s.box(a, b, T, 9.3, v, v + 0.18, cc, 'xXzZ'); s.box(a, b, 9.3, 9.38, v - 0.05, v + 0.23, cc); }
      if (north && !box) {                                                  // the sound barrier on the houses' side
        for (let x = a; x < b - 0.5; x += 2) { m.box(x - 0.04, x + 0.04, 9.38, 11.0, N + 0.03, N + 0.13, STEEL); m.box(x + 0.05, Math.min(x + 1.95, b), 9.4, 10.2, N + 0.06, N + 0.1, { c: 0xaeb6b5, r: 0.7 }, 'YzZ', { z: { t: 'grille', c: 0xdfe6e4 }, Z: { t: 'grille', c: 0xdfe6e4 } }); gl.quad([x + 1.95, 10.2, N + 0.08], [x + 0.05, 10.2, N + 0.08], [x + 0.05, 10.95, N + 0.08], [x + 1.95, 10.95, N + 0.08]); }
        m.box(a, b, 10.96, 11.04, N + 0.03, N + 0.13, STEEL);
      }
      m.bar([a, 9.55, S - 0.09], [b, 9.55, S - 0.09], 0.03, STEEL, 5); for (let x = a + 1; x < b; x += 2.4) m.box(x - 0.02, x + 0.02, 9.38, 9.55, S - 0.11, S - 0.07, STEEL, 'xXzZ');
      m.box(a, b, 7.5, 7.68, S + 0.02, S + 0.2, { c: 0x7b8488, r: 0.6 }); for (const y of [7.15, 7.28]) m.bar([a, y, S + 0.06], [b, y, S + 0.06], 0.04, DARK, 5);
      for (let x = a + 2.5; x < b; x += L / 2) { m.box(x - 0.6, x + 0.6, LINE.soffit - 0.1, LINE.soffit - 0.02, 0.4, 0.62, { c: 0xfff1d6, g: 1.6 }, 'xXyzZ'); }
    }
    // the track: ballast shoulders, sleepers, rails
    for (const v of TRACK_V) {
      m.box(a, b, T, T + 0.1, v - 1.35, v + 1.35, { c: 0x7c756c, r: 1 }, 'YzZ');
      for (let x = a + 0.35; x < b; x += 0.75) m.box(x - 0.12, x + 0.12, T + 0.1, T + 0.14, v - 1.05, v + 1.05, { c: 0xa9a69e, r: 0.95 }, 'xXY');
      for (const g of [-0.56, 0.56]) m.box(a, b, T + 0.12, R, v + g - 0.035, v + g + 0.035, { c: 0x9b8f86, r: 0.35, m: 0.6 }, 'YzZ');
    }
  }
  // the poles that hold the wires, the wires, the feeders
  const wire = { c: 0x2b2f31, r: 0.5, m: 0.4 }, poles = BENTS.filter((b) => b.u > LINE.u0 + 15 && b.u < LINE.u1 - 15).map((b) => b.u), Y = R + 5.05;
  for (const u of poles) {
    const st = u > EL.u0 - 1 && u < EL.u1 + 1, p = { c: 0x7e888c, r: 0.5, m: 0.35 }, arm = 15.1;
    m.box(u - 0.13, u + 0.13, 7.6, 15.6, S + 0.06, S + 0.32, p); m.box(u - 0.25, u + 0.25, 7.4, 7.9, S, S + 0.4, p);
    if (!st) m.box(u - 0.13, u + 0.13, 8.2, 15.6, N - 0.02, N + 0.2, p);
    const z0 = st ? -0.2 : N; m.box(u - 0.06, u + 0.06, arm, arm + 0.1, z0, S + 0.1, p); m.box(u - 0.06, u + 0.06, arm + 0.55, arm + 0.65, st ? 1.5 : N, S + 0.1, p);
    for (let v = st ? 2 : 0; v < S - 0.8; v += 1.5) m.bar([u, arm + 0.05, v], [u, arm + 0.6, v + 0.75], 0.03, p, 4).bar([u, arm + 0.6, v + 0.75], [u, arm + 0.05, v + 1.5], 0.03, p, 4);
    for (const v of TRACK_V) { m.bar([u, arm, v + 0.2], [u, Y + 0.95, v + 0.02], 0.035, { c: 0xe8e4da }, 5); m.bar([u, Y + 0.95, v + 1.1], [u, Y + 0.06, v], 0.022, p, 4); }
    m.box(u - 0.5, u + 0.5, arm + 0.65, arm + 0.72, S + 0.12, S + 0.26, p); for (const q of [-0.4, 0, 0.4]) m.bar([u + q, arm + 0.7, S + 0.19], [u + q, arm + 0.92, S + 0.19], 0.05, { c: 0xe8e4da }, 5);
  }
  for (let i = 0; i < poles.length - 1; i++) {
    const a = poles[i], b = poles[i + 1];
    for (const v of TRACK_V) { m.bar([a, Y, v], [b, Y, v], 0.014, wire, 3); for (let k = 0; k < 4; k++) { const q = (t) => a + (b - a) * t, y = (t) => Y + 0.95 - 0.62 * 4 * t * (1 - t), t0 = k / 4, t1 = (k + 1) / 4; m.bar([q(t0), y(t0), v], [q(t1), y(t1), v], 0.014, wire, 3); if (k) m.bar([q(t0), Y, v], [q(t0), y(t0), v], 0.008, wire, 3); } }
    for (const z of [-0.4, 0, 0.4]) for (let k = 0; k < 4; k++) { const y = (t) => 16.0 + z * 0.12 - 2.0 * t * (1 - t), t0 = k / 4, t1 = (k + 1) / 4; m.bar([a + z + (b - a) * t0, y(t0), S + 0.19], [a + z + (b - a) * t1, y(t1), S + 0.19], 0.016, wire, 3); }
  }
  // the covered ends the trains come out of
  for (const e of [-1, 1]) {
    const x0 = e < 0 ? LINE.u0 : LINE.u1 - LINE.box, x1 = x0 + LINE.box, mouth = e < 0 ? x1 : x0, shut = e < 0 ? x0 : x1, z0 = N - 0.12, z1 = S + 0.5, top = 15.6, wall = { c: 0xd9dcd9, r: 0.6 }, black = { c: 0x07090a, r: 1 };
    m.box(x0, x1, T - 0.4, top, z0, z1, wall, `${e < 0 ? 'x' : 'X'}YzZ`, { Y: { c: 0x6c7276 } });
    for (let x = x0 + 0.5; x < x1; x += 1) for (const [a, b] of [[z0 - 0.06, z0], [z1, z1 + 0.06]]) m.box(x - 0.05, x + 0.05, T - 0.4, top, a, b, { c: 0xb6bbb8, r: 0.6 }, 'xXzZ');
    m.box(x0, x1, T - 0.6, T - 0.4, z0 - 0.08, z1 + 0.08, { c: 0x12934f, r: 0.5 }); m.box(x0, x1, top, top + 0.35, z0 - 0.12, z1 + 0.12, { c: 0x12934f, r: 0.5 });
    const q = (a, b, c, d) => m.quad(a, b, c, d, black), A = Math.min(mouth, shut), B = Math.max(mouth, shut), i0 = z0 + 0.2, i1 = z1 - 0.2;
    q([A, T, i0], [B, T, i0], [B, top - 0.2, i0], [A, top - 0.2, i0]); q([B, T, i1], [A, T, i1], [A, top - 0.2, i1], [B, top - 0.2, i1]); q([A, top - 0.2, i0], [B, top - 0.2, i0], [B, top - 0.2, i1], [A, top - 0.2, i1]);
    const mx = mouth + e * 4.6; m.pic('white', mx, 12, (z0 + z1) / 2, z1 - z0, 7.6, e < 0 ? 'X' : 'x', black);                                   // where a train stops being drawn: 0.4 m inside it
    const f = e < 0 ? 'X' : 'x', d = e < 0 ? 0.25 : -0.25, a = Math.min(mouth, mouth + d), b = Math.max(mouth, mouth + d);
    s.box(a, b, 14.2, top + 0.2, z0 - 0.1, z1 + 0.1, cc); s.box(a, b, T, 14.2, z0 - 0.1, z0 + 0.42, cc); s.box(a, b, T, 14.2, z1 - 0.42, z1 + 0.1, cc);
    m.pic('via', mouth + d * 1.05, 14.95, LINE.v, 8.2, 0.9, f, { g: 0.7 });
    const o = e < 0 ? 'x' : 'X', sx = shut + e * 0.12; m.box(Math.min(shut, sx), Math.max(shut, sx), 9.2, 14.4, z0 + 0.5, z1 - 0.5, DARK); m.pic('ad', sx + e * 0.012, 11.8, (z0 + z1) / 2, z1 - z0 - 1.2, 4.7, o, { g: 0.8 });
    for (const [z, fz] of [[z0 - 0.08, 'z'], [z1 + 0.08, 'Z']]) { m.box((x0 + x1) / 2 - 5, (x0 + x1) / 2 + 5, 10.6, 14.6, Math.min(z, z + (fz === 'z' ? -0.1 : 0.1)), Math.max(z, z + (fz === 'z' ? -0.1 : 0.1)), DARK); m.pic('ad', (x0 + x1) / 2, 12.6, z + (fz === 'z' ? -0.112 : 0.112), 9.8, 3.8, fz, { g: 0.8 }); }
    for (const x of [x0 + 3, x0 + 9]) m.box(x, x + 3, top + 0.35, top + 1.3, 0, 2.6, { c: 0xb8bec0 }, 'xXYzZ', { z: { t: 'grille' }, Z: { t: 'grille' } });
    for (const z of [N + 0.1, S - 0.3]) m.bar([mouth - e * 1.2, T, z], [mouth - e * 1.2, 12.3, z], 0.06, STEEL, 6);
    m.box(mouth - e * 1.2 - 0.12, mouth - e * 1.2 + 0.12, 11.4, 12.3, S - 0.5, S - 0.1, DARK); for (const [y, c] of [[12.05, 0x36ff7a], [11.7, 0x401010]]) for (const fz of ['x', 'X']) m.pic('white', mouth - e * 1.2 + (fz === 'x' ? -0.13 : 0.13), y, S - 0.3, 0.2, 0.2, fz, { c, g: c > 0x400000 && c !== 0x401010 ? 2.4 : 0.3 });
  }

  // the elevated platform
  const { u0, u1, v0, v1, y } = EL, P = y;
  s.box(u0, u1, P - 0.32, P, v0, v1, { c: 0xc9c8c2, k: 1.75 }, 'xXyYzZ'); s.box(u0, u1, 7.0, P - 0.32, -3.9, -3.5, cc, 'xXzZ'); s.box(u0, u1, 6.9, 7.25, v0 + 0.1, N, cc, 'xXyYzZ');
  for (let x = u0; x < u1 - 1; x += 4.9) m.quad([x, P + 0.006, v1 - 0.55], [x + 4.9, P + 0.006, v1 - 0.55], [x + 4.9, P + 0.006, v1 - 0.9], [x, P + 0.006, v1 - 0.9], { t: 'tactile', r: 0.8 });
  m.quad([u0, P + 0.006, v1], [u1, P + 0.006, v1], [u1, P + 0.006, v1 - 0.12], [u0, P + 0.006, v1 - 0.12], WHITE);
  for (let x = u0 + 2; x < u1; x += 9.8) {                                   // canopy: posts in a Y, a white soffit, tubes
    const g = GREENS; m.box(x - 0.1, x + 0.1, P, 13.3, -4.35, -4.15, g); m.bar([x, 12.4, -4.25], [x, 14.0, -1.2], 0.07, g, 6); m.bar([x, 12.4, -4.25], [x, 13.6, -5.7], 0.07, g, 6);
  }
  m.prism([[-6.3, 13.62], [-0.5, 14.12], [-0.5, 14.3], [-6.3, 13.8]], u0 - 0.6, u1 + 0.6, { c: 0xe9ebe7, r: 0.6 }); m.box(u0 - 0.6, u1 + 0.6, 14.08, 14.4, -0.52, -0.42, { c: 0x12934f, r: 0.5 }); m.box(u0 - 0.6, u1 + 0.6, 13.55, 13.88, -6.4, -6.3, { c: 0x12934f, r: 0.5 });
  for (const v of [-2.1, -4.9]) for (let x = u0 + 0.6; x < u1 - 2; x += 3.3) { const yy = 13.62 + ((v + 6.3) / 5.8) * 0.5; m.box(x, x + 2.4, yy - 0.09, yy - 0.01, v - 0.09, v + 0.09, { c: 0xfffaf0, g: 1.7 }, 'xXyzZ'); }
  const door = [STAIR.u0 - 0.6, STAIR.u0 + 1.6];
  for (let x = u0; x < u1 - 0.5; x += 2.45) {                               // back screen: panel below, glass above
    const e = Math.min(x + 2.45, u1); m.box(x - 0.04, x + 0.04, P, 12.4, v0 + 0.03, v0 + 0.13, STEEL);
    if (e > door[0] && x < door[1]) continue;
    m.box(x, e, P, P + 1.0, v0 + 0.05, v0 + 0.11, { c: 0xe4e7e4, r: 0.6 }, 'YzZ', { z: { c: 0x12934f } }); gl.quad([e, P + 1.0, v0 + 0.08], [x, P + 1.0, v0 + 0.08], [x, 12.3, v0 + 0.08], [e, 12.3, v0 + 0.08]);
    const k = Math.round((x - u0) / 2.45); if (k % 4 === 2) m.pic(['p1', 'p4', 'p2', 'p0', 'p5', 'p3'][k % 6], (x + e) / 2, P + 1.75, v0 + 0.14, 0.95, 1.33, 'Z', { g: 0.5 });
  }
  m.box(u0, u1, 12.3, 12.4, v0 + 0.03, v0 + 0.13, STEEL);
  for (const x of [u0, u1 - 0.08]) { m.box(x, x + 0.08, P, P + 1.1, v0, v1 - 0.9, STEEL, 'xXYzZ', { x: { t: 'grille' }, X: { t: 'grille' } }); }
  for (const x of [28, 47, 86, 105]) {                                        // name boards, both faces, and one the street can read
    m.box(x - 1.5, x + 1.5, 12.0, 13.0, -3.28, -3.2, { c: 0x2b3136 }); m.pic('board0', x, 12.5, -3.19, 2.9, 0.96, 'Z', { g: 0.9 }); m.pic('board0', x, 12.5, -3.29, 2.9, 0.96, 'z', { g: 0.9 }); for (const q of [-1.3, 1.3]) m.box(x + q - 0.02, x + q + 0.02, 13.0, 14.0, -3.26, -3.22, STEEL, 'xXzZ');
  }
  for (const x of [38, 67, 96]) { m.box(x - 0.06, x + 0.06, 12.35, 13.0, -2.9, -1.3, DARK); for (const f of ['x', 'X']) m.pic('ledEl', x + (f === 'x' ? -0.07 : 0.07), 12.68, -2.1, 1.5, 0.45, f, { g: 1.5 }); }
  const bench = (x) => { for (let i = 0; i < 4; i++) m.box(x + i * 0.52, x + i * 0.52 + 0.46, P + 0.42, P + 0.47, -5.25, -4.8, { c: 0x2b7fb8 }).box(x + i * 0.52, x + i * 0.52 + 0.46, P + 0.47, P + 0.9, -5.3, -5.24, { c: 0x2b7fb8 }); m.box(x, x + 2.0, P + 0.34, P + 0.42, -5.1, -5.0, STEEL); for (const q of [0.3, 1.7]) m.box(x + q, x + q + 0.06, P, P + 0.36, -5.2, -4.85, STEEL); };
  [23, 41, 52, 90, 99, 110].forEach(bench);
  const vend = (M, x, yy, z, t, f = 'Z') => M.box(x - 0.55, x + 0.55, yy, yy + 1.85, z - 0.38, z + 0.38, { c: t === 'vend0' ? 0xb3202a : 0x1b57a0, r: 0.5 }, 'xXyYzZ', { [f]: { t, g: 0.95, c: 0xffffff } });
  vend(m, 33, P, -5.15, 'vend0'); vend(m, 34.2, P, -5.15, 'vend1'); vend(m, 83, P, -5.15, 'vend1');
  // the outside of the station: a name the whole street can read
  m.box(26, 40, 12.35 - 1.7, 12.35 - 0.1, v0 - 0.16, v0 - 0.02, DARK); m.pic('via', 33, 11.45, v0 - 0.175, 13.6, 1.48, 'z', { g: 0.85 });

  // stairs up to it: a covered flight on its own legs
  {
    const a = STAIR.u1 - 0.8, b = STAIR.u0 + 1.4, n = 46, z0 = STAIR.v0 + 0.25, z1 = STAIR.v1 - 0.12, H = P - K;
    for (let i = 0; i < n; i++) { const x = a - ((a - b) * i) / n, x2 = a - ((a - b) * (i + 1)) / n, yy = K + (H * i) / n, y2 = K + (H * (i + 1)) / n; m.quad([x, yy, z1], [x, yy, z0], [x, y2, z0], [x, y2, z1], { c: 0x9b9a94 }).quad([x2, y2, z1], [x, y2, z1], [x, y2, z0], [x2, y2, z0], { c: 0xb9b8b1 }).quad([x - 0.05, y2 + 0.004, z1], [x, y2 + 0.004, z1], [x, y2 + 0.004, z0], [x - 0.05, y2 + 0.004, z0], { c: 0xe9b50c }); }
    m.box(STAIR.u0, b, P - 0.3, P, z0, v0 + 0.1, CONC);                       // landing
    for (const [zA, zB] of [[z0 - 0.1, z0], [z1, z1 + 0.1]]) {   // stringer, panel, glass, roof edge: sheared boxes
      const q = (x, dy) => K + (H * (a - x)) / (a - b) + dy, sh = (lo, hi, o) => { for (const [z, front] of [[zA, false], [zB, true]]) { const A = [b, q(b, lo), z], B = [a, q(a, lo), z], C2 = [a, q(a, hi), z], D = [b, q(b, hi), z]; if (front) m.quad(A, B, C2, D, o); else m.quad(B, A, D, C2, o); } m.quad([b, q(b, hi), zB], [a, q(a, hi), zB], [a, q(a, hi), zA], [b, q(b, hi), zA], o); m.quad([b, q(b, lo), zA], [a, q(a, lo), zA], [a, q(a, lo), zB], [b, q(b, lo), zB], o); };
      sh(-0.45, 0.12, GREENS); sh(0.12, 0.95, { c: 0xe4e7e4, r: 0.6 }); sh(0.95, 1.02, STEEL); sh(2.75, 2.95, { c: 0x12934f, r: 0.5 });
      for (let k = 0; k <= 5; k++) { const x = a - ((a - b) * k) / 5; m.box(x - 0.05, x + 0.05, q(x, 0), q(x, 2.8), zA + 0.02, zB - 0.02, STEEL, 'xXzZ'); }
      m.box(STAIR.u0, b, P, P + 1.0, zA, zB, { c: 0xe4e7e4, r: 0.6 });
    }
    const q = (x, dy) => K + (H * (a - x)) / (a - b) + dy; m.quad([b, q(b, 2.95), z1 + 0.2], [a, q(a, 2.95), z1 + 0.2], [a, q(a, 2.95), z0 - 0.2], [b, q(b, 2.95), z0 - 0.2], { c: 0x7d8588, r: 0.6 }).quad([b, q(b, 2.85), z0 - 0.2], [a, q(a, 2.85), z0 - 0.2], [a, q(a, 2.85), z1 + 0.2], [b, q(b, 2.85), z1 + 0.2], { c: 0xe9ebe7, g: 0.25 });
    for (const x of [STAIR.u0 + 0.3, STAIR.u0 + 5.4]) m.box(x - 0.15, x + 0.15, 0, q(Math.max(x, b), -0.5), (z0 + z1) / 2 - 0.15, (z0 + z1) / 2 + 0.15, GREENS, 'xXzZ');
    m.box(a + 0.1, a + 0.22, 2.95, 3.6, z0 - 0.2, z1 + 0.2, DARK); m.pic('via', a + 0.235, 3.28, (z0 + z1) / 2, 2.3, 0.5, 'X', { g: 0.9, uv: [0, 0, 0.46, 1] });
    m.box(STAIR.u0, b + 0.2, P + 2.75, P + 2.95, z0 - 0.2, v0 + 0.1, { c: 0x7d8588 }); m.box(STAIR.u0 - 0.1, STAIR.u0, P, P + 2.8, z0 - 0.1, v0 + 0.1, { c: 0xe4e7e4 });
  }

  // under the station: a row of bays
  {
    const Z = SHOPS.v1, B = SHOPS.v0, top = 4.4, bays = [['ramen', 'sRamen'], ['coffee', 'sCoffee'], ['game', 'sGame'], ['izakaya', 'sIzakaya'], ['shutter', null], ['lockers', null], ['vend', null]], w = (SHOPS.u1 - SHOPS.u0) / bays.length;
    s.box(SHOPS.u0, SHOPS.u1, 0, top + 0.3, B, B + 0.2, { c: 0xc9c5ba, k: 1.6 }, 'xXYzZ'); s.box(SHOPS.u0, SHOPS.u1, top, top + 0.3, B, Z + 0.05, { c: 0xb5b2aa, k: 1.6 }, 'yYzZ');
    m.pic('mural', (SHOPS.u0 + SHOPS.u1) / 2 - 8, 1.95, B - 0.015, 16.5, 3.5, 'z', { r: 0.8 }); m.pic('shutter', 53, 1.8, B - 0.015, 4, 3, 'z', { r: 0.7 });
    bays.forEach(([t, sign], i) => {
      const a = SHOPS.u0 + i * w, b = a + w, c = (a + b) / 2, back = Z - 1.05;
      s.box(a - 0.22, a + 0.22, 0, top, B, Z, { c: 0xc9c5ba, k: 1.6 }, 'xXZ'); if (i === bays.length - 1) s.box(b - 0.22, b + 0.22, 0, top, B, Z, { c: 0xc9c5ba, k: 1.6 }, 'xXZ');
      m.box(a, b, K, K + 0.02, B, Z, { c: 0x77736c, r: 0.85 }, 'Y');
      const lit = sign ? 0.95 : 0.25;
      if (t === 'vend') {
        m.pic('white', c, 2.2, back, w - 0.44, 4.3, 'Z', { c: 0x9b8f7e, g: 0.12 }); for (const [k, q] of [-1.9, -0.7, 0.55, 1.75].entries()) vend(m, c + q, K, back + 0.4, k % 2 ? 'vend1' : 'vend0'); m.box(c - 2.4, c + 2.4, 3.1, 3.2, back + 0.1, back + 0.25, { c: 0xfff6e4, g: 1.6 }); return;
      }
      m.pic(t, c, 1.72, back, w - 0.44, 3.1, 'Z', { g: lit, r: 0.6 }); m.box(a + 0.22, b - 0.22, 3.27, top, back - 0.04, back + 0.02, { c: 0x3a3029 }, 'Z');
      if (!sign) { m.box(c - 1.2, c + 1.2, 3.5, 3.56, back + 0.05, back + 0.2, { c: 0xfff6e4, g: 1.4 }); return; }
      const side = { c: 0xffe2b0, g: 0.32 }; m.quad([a + 0.23, K, Z], [a + 0.23, K, back], [a + 0.23, 3.3, back], [a + 0.23, 3.3, Z], side).quad([b - 0.23, K, back], [b - 0.23, K, Z], [b - 0.23, 3.3, Z], [b - 0.23, 3.3, back], side); m.quad([a + 0.22, 3.28, back], [b - 0.22, 3.28, back], [b - 0.22, 3.28, Z], [a + 0.22, 3.28, Z], { c: 0xfff0d2, g: 0.6 });
      m.box(a + 0.22, b - 0.22, 3.28, 4.18, Z - 0.02, Z + 0.1, { c: 0x201c19 }, 'yYzZxX'); m.pic(sign, c, 3.74, Z + 0.113, w - 0.6, 0.78, 'Z', { g: 1.05 });
      if (t !== 'game') { m.box(a + 0.7, b - 0.7, K, 1.12, Z - 0.42, Z - 0.12, { c: t === 'coffee' ? 0x3d2c1f : 0x6b3d20, r: 0.5 }, 'xXYzZ', { Y: { c: 0xa8763f } }); for (let x = a + 1.1; x < b - 1; x += 0.8) { m.bar([x, K, Z + 0.35], [x, 0.78, Z + 0.35], 0.03, STEEL, 5); m.bar([x, 0.76, Z + 0.35], [x, 0.83, Z + 0.35], 0.17, { c: t === 'coffee' ? 0x20443a : 0xa3201a }, 10, true); } }
      if (t === 'ramen') for (const f of ['Z', 'z']) m.pic('noren', c, 2.86, Z - 0.05 + (f === 'Z' ? 0.01 : 0), w - 1.3, 0.72, f, { g: 0.3 });
      if (t === 'ramen' || t === 'izakaya') for (let k = 0; k < 4; k++) { const x = a + 0.8 + k * (w - 1.6) / 3, yy = 3.02, zz = Z + 0.3; m.bar([x, yy - 0.2, zz], [x, yy - 0.12, zz], 0.1, { c: 0xff4a28, g: 1.0 }, 8); m.bar([x, yy - 0.12, zz], [x, yy + 0.12, zz], 0.155, { c: 0xff4a28, g: 1.15 }, 8, true); m.bar([x, yy + 0.12, zz], [x, yy + 0.2, zz], 0.1, { c: 0xff4a28, g: 1.0 }, 8); m.box(x - 0.01, x + 0.01, yy + 0.2, 3.35, zz - 0.01, zz + 0.01, DARK, 'xXzZ'); }
      const vs = { ramen: 'vRamen', izakaya: 'vBar' }[t]; if (vs) { m.box(b - 0.32, b - 0.2, 1.7, 3.9, Z + 0.12, Z + 0.68, DARK); for (const f of ['x', 'X']) m.pic(vs, b + (f === 'x' ? -0.33 : -0.19), 2.8, Z + 0.4, 0.52, 2.1, f, { g: 1.1 }); }
      if (t === 'coffee') { m.quad([a + 0.4, 2.85, Z + 0.95], [b - 0.4, 2.85, Z + 0.95], [b - 0.4, 3.3, Z + 0.1], [a + 0.4, 3.3, Z + 0.1], { c: 0x1f5a45 }); m.quad([b - 0.4, 2.84, Z + 0.95], [a + 0.4, 2.84, Z + 0.95], [a + 0.4, 3.29, Z + 0.1], [b - 0.4, 3.29, Z + 0.1], { c: 0x16382c }); }
    });
    // bicycles' rack sign and a board by the metro
    m.bar([82.4, K, -2.6], [82.4, 3.2, -2.6], 0.04, STEEL, 6); for (const f of ['x', 'X']) m.pic('vPark', 82.4 + (f === 'x' ? -0.045 : 0.045), 2.4, -2.6, 0.4, 1.5, f, { g: 0.5 });
    for (let x = 95.5; x < 106; x += 1.05) { m.bar([x, K, -5.6], [x, K + 0.75, -5.6], 0.022, STEEL, 5); m.bar([x, K, -6.6], [x, K + 0.75, -6.6], 0.022, STEEL, 5); m.bar([x, K + 0.75, -5.6], [x, K + 0.75, -6.6], 0.022, STEEL, 5); }
  }
  // and the metro's way down between the legs, its canopy under the platform
  if (station) { const f = station.local; m.at(f.x, 0, f.z, f.turn); buildWay(m, 0); m.at(); }
  return { struct: s, kit: m, glass: gl };
}

/* ---------------------------------------------------------------------- the hall */
/** { wall, floor (uv in metres), kit } for station `id`: x along the track, y = 0 on the platform, z towards it. */
export function buildHall(id) {
  const H = HALL, w = new Mesher({ metres: true }), f = new Mesher({ metres: true }), k = new Mesher(), X = H.hx, E = H.edge, C = H.ceil, W = { c: 0xf0f0ea }, blue = { c: 0x1450a8 }, sx = H.stairX, sw = H.stairW, L = H.stairLen, RISE = H.stairRise;
  f.quad([-X, 0, E], [X, 0, E], [X, 0, 0], [-X, 0, 0], { c: 0xffffff }); f.box(-X, X, -0.3, 0, E - 0.4, E, { c: 0xb9b9b4 }, 'Zy'); w.box(-X, X, H.pit, -0.3, E - 0.4, E - 0.35, { c: 0x6f706c }, 'Z');
  // back wall with the stairs let into it, the far wall, the ends, the ceiling
  for (const [a, b] of [[-X, sx - sw], [sx + sw, X]]) { w.quad([a, 0, 0], [b, 0, 0], [b, C, 0], [a, C, 0], W); k.box(a, b, 0, 0.14, 0, 0.03, { c: 0x4a4d50 }, 'xXYZ'); k.box(a, b, 2.55, 2.85, 0, 0.02, blue, 'yYZ'); k.box(a, b, 2.5, 2.55, 0, 0.02, { c: 0x6fc4e8 }, 'yZ'); }
  w.quad([sx - sw, 2.85, 0], [sx + sw, 2.85, 0], [sx + sw, C, 0], [sx - sw, C, 0], W);
  w.quad([X, H.pit, H.far], [-X, H.pit, H.far], [-X, C, H.far], [X, C, H.far], { c: 0xdfe2de }); k.box(-X, X, 1.7, 2.0, H.far - 0.03, H.far, blue, 'yYz');
  for (const e of [-1, 1]) {
    const q = (z0, z1, y0, y1) => (e > 0 ? w.quad([X, y0, z0], [X, y0, z1], [X, y1, z1], [X, y1, z0], W) : w.quad([-X, y0, z1], [-X, y0, z0], [-X, y1, z0], [-X, y1, z1], W));
    q(0, E + 0.05, 0, C); q(E + 0.05, H.far, 3.25, C);
    // the tunnel: a dark box with a lamp every 12 m, a collar at the mouth
    const a = e > 0 ? X : -X - H.tunnel, b = a + H.tunnel, dark = { c: 0x55534e }, z0 = E + 0.05;
    w.quad([a, H.pit, z0], [b, H.pit, z0], [b, 3.25, z0], [a, 3.25, z0], dark); w.quad([b, H.pit, H.far], [a, H.pit, H.far], [a, 3.25, H.far], [b, 3.25, H.far], dark); w.quad([a, 3.25, z0], [b, 3.25, z0], [b, 3.25, H.far], [a, 3.25, H.far], dark);
    const end = e > 0 ? b : a; w.quad(...(e > 0 ? [[end, H.pit, z0], [end, H.pit, H.far], [end, 3.25, H.far], [end, 3.25, z0]] : [[end, H.pit, H.far], [end, H.pit, z0], [end, 3.25, z0], [end, 3.25, H.far]]), { c: 0x0a0a0a });
    for (let x = a + 6; x < b; x += 12) { k.box(x - 0.5, x + 0.5, 2.3, 2.4, H.far - 0.08, H.far, { c: 0xfff0cc, g: 1.6 }, 'xXyYz'); k.box(x + 5.5, x + 5.8, H.pit, 3.25, H.far - 0.12, H.far, { c: 0x8a8882, g: 0.03 }, 'xXz'); }
    for (const yy of [0.4, 0.6, 0.8]) k.bar([a, yy, H.far - 0.08], [b, yy, H.far - 0.08], 0.04, { c: 0x2a2a2a, g: 0.05 }, 5);
    const cx = e * X, o = { c: 0x23282c };
    k.box(cx - 0.09, cx + 0.09, H.pit, 3.25, E - 0.02, E + 0.12, { c: 0xf0c011, g: 0.3 }, 'xXzZ'); k.box(cx - 0.09, cx + 0.09, 3.13, 3.32, E, H.far, o);
    k.box(cx - e * 0.6 - 0.1, cx - e * 0.6 + 0.1, 2.3, 3.1, H.far - 0.4, H.far - 0.12, DARK); for (const face of ['x', 'X']) { k.pic('white', cx - e * 0.6 + (face === 'x' ? -0.11 : 0.11), 2.9, H.far - 0.26, 0.17, 0.17, face, { c: 0x37ff7c, g: 2.4 }); k.pic('white', cx - e * 0.6 + (face === 'x' ? -0.11 : 0.11), 2.5, H.far - 0.26, 0.17, 0.17, face, { c: 0x551010, g: 0.4 }); }
    k.pic('board' + id, e * (X - 0.02), 1.75, 3.6, 3.0, 1.0, e > 0 ? 'x' : 'X', { g: 0.95 });
  }
  k.quad([-X, C, 0], [X, C, 0], [X, C, H.far], [-X, C, H.far], { c: 0xc9cbc7 });
  for (const z of LAMPS) { for (let x = -X + 0.6; x < X - 1; x += 4) k.box(x, x + 3.4, C - 0.1, C - 0.03, z - 0.09, z + 0.09, { c: 0xfffaf0, g: 1.35 }, 'xXyzZ'); k.box(-X, X, C - 0.04, C, z - 0.2, z + 0.2, { c: 0x8d9294 }, 'yzZ'); }
  for (let x = -X + 2; x < X; x += 4) k.box(x - 0.06, x + 0.06, C - 0.05, C, 0, H.far, { c: 0xa5a8a6 }, 'xXy');
  k.box(-X, X, C - 0.32, C - 0.12, 3.6, 4.2, { c: 0x7e8587 }, 'yzZ'); for (const z of [0.3, 0.42]) k.bar([-X, C - 0.16, z], [X, C - 0.16, z], 0.05, { c: 0xb23a2a }, 6);
  // the edge: tactile strip, white line, warning, then the pit with the track
  for (let x = -X; x < X - 1; x += 5) k.quad([x, 0.006, E - 0.6], [x + 5, 0.006, E - 0.6], [x + 5, 0.006, E - 0.95], [x, 0.006, E - 0.95], { t: 'tactile' });
  k.quad([-X, 0.006, E], [X, 0.006, E], [X, 0.006, E - 0.12], [-X, 0.006, E - 0.12], { c: 0xffffff }); k.box(-X, X, -0.09, -0.04, E, E + 0.02, { c: 0xf0c011 }, 'yYZ');
  for (let x = 1.6; x < 4; x += 1) k.quad([sx - 0.18, 0.006, x + 1], [sx + 0.18, 0.006, x + 1], [sx + 0.18, 0.006, x], [sx - 0.18, 0.006, x], { t: 'tactile', uv: [0, 0, 0.07, 1] });
  const X2 = X + H.tunnel; k.quad([-X2, H.pit, H.far], [X2, H.pit, H.far], [X2, H.pit, E - 0.4], [-X2, H.pit, E - 0.4], { c: 0x57534d });
  for (const g of [-0.56, 0.56]) k.box(-X2, X2, H.pit + 0.1, H.rail, H.track + g - 0.035, H.track + g + 0.035, { c: 0xb5aca4 }, 'YzZ');
  for (let x = -X - 20; x < X + 20; x += 0.8) k.quad([x, H.pit + 0.1, H.track + 1.1], [x + 0.28, H.pit + 0.1, H.track + 1.1], [x + 0.28, H.pit + 0.1, H.track - 1.1], [x, H.pit + 0.1, H.track - 1.1], { c: 0x8d8a83 });
  // columns, with a sign each
  COLUMNS.forEach((x, i) => {
    const h = COLUMN.h, z = COLUMN.z; w.box(x - h, x + h, 0, C - 0.12, z - h, z + h, W, 'xXzZ'); k.box(x - h - 0.02, x + h + 0.02, 0, 0.2, z - h - 0.02, z + h + 0.02, { c: 0x4a4d50 }, 'xXYzZ'); k.box(x - h - 0.012, x + h + 0.012, 2.4, 2.7, z - h - 0.012, z + h + 0.012, blue, 'xXyYzZ');
    if (Math.abs(x) < 2) return;
    for (const face of ['z', 'Z']) k.pic(i % 2 ? 'board' + id : ['p0', 'p2', 'p3', 'p4'][i % 4], x, i % 2 ? 1.7 : 1.45, z + (face === 'z' ? -h - 0.014 : h + 0.014), i % 2 ? 0.72 : 0.62, i % 2 ? 0.24 : 0.87, face, { g: 0.85 });
  });
  // hung signs and boards
  const hang = (x, z, W2, h, t, o = {}) => { k.box(x - 0.06, x + 0.06, 2.75, 2.75 + h, z - W2 / 2, z + W2 / 2, DARK); for (const face of ['x', 'X']) k.pic(t, x + (face === 'x' ? -0.07 : 0.07), 2.75 + h / 2, z, W2 - 0.06, h - 0.06, face, { g: 1, ...o }); for (const q of [-0.4, 0.4]) k.box(x - 0.015, x + 0.015, 2.75 + h, C, z + q * W2 - 0.015, z + q * W2 + 0.015, STEEL, 'xXzZ'); };
  for (const x of [-34, 34]) hang(x, 5.4, 2.6, 0.36, 'exit' + id); for (const x of [-26, 26]) hang(x, 5.4, 2.4, 0.56, 'led' + id, { g: 1.5 }); for (const x of [-10, 10, -42, 42]) hang(x, 1.9, 2.6, 0.36, 'to' + id);
  for (const x of [-30, -8.5, 8.5, 30]) { k.pic('board' + id, x, 1.72, 0.035, 2.7, 0.9, 'Z', { g: 0.95 }); k.box(x - 1.4, x + 1.4, 1.22, 2.22, 0, 0.03, { c: 0x2b3136 }, 'xXyYZ'); }
  for (let i = 0; i < 9; i++) { const x = -40 + i * 10; k.box(x - 1.45, x + 1.45, 0.1, 1.55, H.far - 0.06, H.far, { c: 0x2b3136 }, 'xXyYz'); if (i % 3 === 1) k.pic('board' + id, x, 0.82, H.far - 0.075, 2.7, 0.9, 'z', { g: 0.95 }); else k.pic('ad', x, 0.82, H.far - 0.075, 2.75, 1.3, 'z', { g: 0.8, uv: i % 2 ? [0, 0, 1, 1] : [0.45, 0, 1, 1] }); }
  for (const [x, t] of [[-46, 'p4'], [-26, 'p0'], [-24.6, 'p1'], [-23.2, 'p5'], [24, 'p2'], [25.4, 'p3'], [26.8, 'p4'], [45, 'p1']]) { k.box(x - 0.6, x + 0.6, 0.6, 2.25, 0, 0.05, { c: 0xb9bfc1 }, 'xXyYZ'); k.pic(t, x, 1.43, 0.06, 1.08, 1.52, 'Z', { g: 0.95 }); }
  // benches, machines, bins, a ticket machine row by the stairs
  for (const b of BENCHES) { for (let i = 0; i < 5; i++) { const a = b.x - b.hw + i * 0.6; k.box(a + 0.03, a + 0.57, 0.42, 0.48, 0.34, 0.86, { c: 0x2b7fb8 }).box(a + 0.03, a + 0.57, 0.48, 0.95, 0.28, 0.35, { c: 0x2b7fb8 }); } k.box(b.x - b.hw, b.x + b.hw, 0.34, 0.42, 0.55, 0.65, STEEL); for (const q of [-1.1, 1.1]) k.box(b.x + q - 0.04, b.x + q + 0.04, 0, 0.36, 0.4, 0.8, STEEL); }
  for (const [x, t] of [[-14, 'vend0'], [-12.8, 'vend1'], [14, 'vend1'], [15.2, 'vend0']]) k.box(x - 0.55, x + 0.55, 0, 1.85, 0.02, 0.78, { c: t === 'vend0' ? 0xb3202a : 0x1b57a0 }, 'xXYZ', { Z: { t, g: 1.05, c: 0xffffff } });
  for (const x of [-4.4, -3.3, 3.3, 4.4]) { k.box(x - 0.5, x + 0.5, 0, 1.7, 0.02, 0.5, { c: 0xc3c8ca }, 'xXYZ', { Z: { t: 'gate', g: 0.8, c: 0xffffff } }); }
  for (const x of [-17.5, 17.5]) for (const q of [0, 0.5]) k.box(x + q, x + q + 0.42, 0, 0.9, 0.1, 0.5, { c: q ? 0x2f7d4f : 0x3a6ea5 }, 'xXYZ', { Y: { c: 0x22282b } });
  k.pic('map', -6.2, 2.15, 0.036, 2.2, 0.28, 'Z', { g: 0.9 }); k.pic('map', 6.2, 2.15, 0.036, 2.2, 0.28, 'Z', { g: 0.9 });
  // the stairs up: seen from the platform, light falling from the street
  const n = 21, dz = L / n, dy = RISE / n;
  for (let i = 0; i < n; i++) { const z = -i * dz, y = i * dy, g = 0.36 + 0.4 * (i / n); k.quad([sx - sw, y, z], [sx + sw, y, z], [sx + sw, y + dy, z], [sx - sw, y + dy, z], { c: 0x9b9a94, g: g * 0.8 }).quad([sx - sw, y + dy, z], [sx + sw, y + dy, z], [sx + sw, y + dy, z - dz], [sx - sw, y + dy, z - dz], { c: 0xbcbab2, g }).quad([sx - sw, y + dy + 0.004, z], [sx + sw, y + dy + 0.004, z], [sx + sw, y + dy + 0.004, z - 0.07], [sx - sw, y + dy + 0.004, z - 0.07], { c: 0xe9b50c, g }); }
  const tile = { c: 0xe4e6e0, g: 0.5 }, Zb = -L - 1.6, hi = RISE + 2.7;
  k.quad([sx - sw, 0, Zb], [sx - sw, 0, 0], [sx - sw, 2.85, 0], [sx - sw, hi, Zb], tile).quad([sx + sw, 0, 0], [sx + sw, 0, Zb], [sx + sw, hi, Zb], [sx + sw, 2.85, 0], tile).quad([sx - sw, 2.85, 0], [sx - sw, hi, Zb], [sx + sw, hi, Zb], [sx + sw, 2.85, 0], { c: 0xf2f2ec, g: 0.45 });
  k.quad([sx - sw, RISE, -L], [sx + sw, RISE, -L], [sx + sw, RISE, Zb], [sx - sw, RISE, Zb], { c: 0xbcbab2, g: 0.8 }).quad([sx - sw, RISE, Zb], [sx + sw, RISE, Zb], [sx + sw, hi, Zb], [sx - sw, hi, Zb], { c: 0xdfeeff, g: 1.5 });
  for (const q of [-1, 1]) { const x = sx + q * (sw - 0.1); k.bar([x, 0.9, 0.2], [x, 0.9 + RISE, -L], 0.028, { c: 0xd4d8da, g: 0.5 }, 6); k.bar([x, 0.9, 0.2], [x, 0, 0.2], 0.028, { c: 0xd4d8da }, 6); } k.bar([sx, 0.9, 0.1], [sx, 0.9 + RISE, -L], 0.028, { c: 0xd4d8da, g: 0.5 }, 6); for (const [y, z] of [[0, 0.1], [RISE / 2, -L / 2]]) k.bar([sx, y, z], [sx, y + 0.9, z], 0.028, { c: 0xd4d8da }, 6);
  k.box(sx - sw - 0.1, sx + sw + 0.1, 2.85, 3.35, 0, 0.1, { c: 0x111111 }, 'xXyYZ'); k.pic('exit' + id, sx, 3.1, 0.112, 3.4, 0.42, 'Z', { g: 1.1 }); for (const q of [-1, 1]) k.box(sx + q * sw - 0.08, sx + q * sw + 0.08, 0, 2.85, 0, 0.06, blue, 'xXZ');
  return { wall: w, floor: f, kit: k };
}
