import * as THREE from 'three';
import { sceneryShape, sweep } from './railWay.js';
import { SITE } from './railSiteLook.js';
import { BANK, trench } from './railRoute.js';
import { makePlayArea, RACEWAY_POLY } from './playArea.js';

/**
 * The country the train rides through between the viaduct and the beach
 * (2026-12-22): meadow out to 250 m on both sides, fields in strips, hedges
 * and trees, and something to look at every few seconds: a farm, a solar
 * field, allotments, a football ground, a camp site, four wind turbines.
 *
 * `landPlan` is pure (what stands where, in metres along and beside the
 * line); `landPiece` turns 250 m of it into one mesh; the trees go to the
 * city's Forest, so they thin with distance like every other tree. Nobody can
 * walk here: the play area ends at the bridge and begins again at the Sands.
 */
export const LAND = 250, REACH = 440, MILLS_RANGE = 1500;
const S0 = BANK - 6, NEAR = 62, OUT = 252, Y = -0.03;             // the verge of railWay.js covers up to 66 m, at -0.012

/** [what, s, metres to the right (- = inland), half length along, half width, turn] */
export const SIGHTS = [
  ['farm', 1262, 118, 34, 26, 0], ['solar', 1326, 206, 40, 34, 0],
  ['allotments', 1446, -96, 40, 20, 0], ['pitch', 1580, -112, 60, 42, 0], ['camp', 1812, -98, 52, 26, 0], ['tractor', 1700, -90, 5, 4, 0.5],
];
export const MILLS = [[1500, -196], [1604, -214], [1716, -190], [1836, -206]];
/** Strips of crop: [s, o, half length, half width, colours]. */
export const FIELDS = [
  [1200, 122, 26, 34, [0xb99a4e, 0xc4a65a]], [1392, -190, 46, 44, [0xc2a556, 0xb4954a]], [1340, 96, 24, 26, [0x5b4433, 0x674e3a]],
  [1700, -150, 24, 34, [0x5b4433, 0x674e3a]], [1912, -110, 32, 40, [0x6f8f35, 0x809c42]], [1890, -204, 46, 34, [0xc2a556, 0xb99a4e]], [1180, -96, 24, 28, [0x6f8f35, 0x7d9a40]],
];
const TREES = ['poplar', 'plane', 'autumn_oak', 'sakura', 'willow', 'pine'], LEAF = { poplar: [0x6f9440, 0x86a24a], plane: [0x5f8a3c, 0x4f7a36], autumn_oak: [0x86963c, 0xa88a38], sakura: [0xf0c4d2, 0xeab3c6], willow: [0x86a850, 0x779a48], pine: [0x3f6b45, 0x35603f], cypress: [0x3c6340, 0x446c46] };
const rnd = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };

/** Quick answers about the ground: the paths as points 10 m apart. */
export function ground(route, district) {
  const pts = [], cut = trench(route.metro).a - 8, metro = []; for (let s = 0; s <= route.line.length; s += 10) { const p = route.line.at(s); pts.push([p.x, p.z, p.a, s]); }
  for (let s = cut; s <= route.metro.length; s += 6) { const p = route.metro.at(s); metro.push([p.x, p.z]); }
  const oval = makePlayArea(RACEWAY_POLY), bay = district.data?.water?.bay ?? [];
  const near = (x, z) => { let b = null, bd = Infinity; for (const p of pts) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; b = p; } } const c = Math.cos(b[2]), n = Math.sin(b[2]); return { s: b[3] + (x - b[0]) * c + (z - b[1]) * n, o: -(x - b[0]) * n + (z - b[1]) * c }; };
  /** Nothing of the city's here, `r` metres round: road, water, expressway, raceway, the metro's cutting, a landmark. */
  const one = (x, z) => district.tarmacDepth(x, z) > 1.5 && !district.inWater(x, z) && !(district.elevationAt(x, z) > 3) && !oval.contains(x, z);
  const grass = (x, z) => (district.elevationAt(x, z) > 3 || district.tarmacDepth(x, z) > 1.5) && !district.inWater(x, z) && !oval.contains(x, z) && metro.every((m) => (m[0] - x) ** 2 + (m[1] - z) ** 2 > 49);      // it grows under the expressway too
  const free = (x, z, r = 0) => { if (!one(x, z)) return false; for (const m of metro) if ((m[0] - x) ** 2 + (m[1] - z) ** 2 < (7 + r) ** 2) return false; if (r) for (let i = 0; i < 6; i++) if (!one(x + Math.cos(i * 1.047) * r, z + Math.sin(i * 1.047) * r)) return false; return true; };
  const shore = (x, z) => { let d = Infinity; for (let i = 0; i < bay.length; i++) { const [ax, az] = bay[i], [bx, bz] = bay[(i + 1) % bay.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return d; };
  return { near, free, grass, shore };
}
const HOTELS = 112;                          // from the waterline to well behind the last hotel (beach.js: 58 m of sand, promenade, 18 m of building)

export function landPlan(route, district) {
  const g = ground(route, district), line = route.line, end = line.length - 122, trees = [], hold = [];
  for (const [, s, o, hl, hw] of SIGHTS) hold.push([s, o, hl + 5, hw + 5]);
  for (const [s, o, hl, hw] of FIELDS) hold.push([s, o, hl + 3, hw + 3]);
  for (const [s, o] of MILLS) hold.push([s, o, 8, 8]);
  const held = (s, o) => hold.some(([a, b, hl, hw]) => Math.abs(s - a) < hl && Math.abs(o - b) < hw);
  const plant = (s, o, sp, k, low = false) => {
    const p = line.at(s, o), q = g.near(p.x, p.z); if (Math.abs(q.o) < Math.min(16, Math.abs(o) - 0.5) || !g.free(p.x, p.z, low ? 1.5 : 4)) return;
    const c = LEAF[sp]; trees.push({ x: p.x, z: p.z, s, o, sp, k, low, turn: rnd(s, o) * 6.28, leaf: c[rnd(o, s) < 0.5 ? 0 : 1] });
  };
  /* single trees and clumps, thicker away from the line so that the view stays open */
  for (let s = S0 + 14; s < end; s += 13) for (const q of [-1, 1]) for (let j = 0; j < 9; j++) {
    const a = rnd(s, q * (j + 1)), o = q * (22 + j * 26 + a * 18), t = s + (rnd(s + j, 5 * q) - 0.5) * 12; if (rnd(s * 0.37 + j, q + 9) > (j < 2 ? 0.26 : 0.46) || held(t, o)) continue;
    const p = line.at(t, o); if (g.shore(p.x, p.z) < HOTELS) continue;
    const stand = rnd(Math.floor(t / 90), Math.floor(o / 60)), sp = TREES[Math.floor(stand * 5.99)]; plant(t, o, sp, 0.75 + rnd(j, s) * 0.5);
  }
  /* hedges: along both fences of the level stretch in runs, and round what is held */
  for (const [a, b, o] of [[1250, 1330, 19], [1480, 1545, -20], [1640, 1690, -20], [1846, 1886, -20]]) for (let s = a; s < b; s += 3.1) plant(s, o + rnd(s, 1) * 0.6, 'plane', 0.34 + rnd(s, 2) * 0.05, true);
  for (const [, s, o, hl, hw] of SIGHTS) if (hl > 20) { const back = o + Math.sign(o) * (hw + 3); for (let t = s - hl; t <= s + hl; t += 7.5) if (rnd(t, o) < 0.8) plant(t, back, 'poplar', 0.85 + rnd(t, 3) * 0.3); }
  for (let s = S0 + 20; s < end; s += 9) for (const q of [-1, 1]) if (rnd(s, q * 31) < 0.42) { const t = s + rnd(s, q) * 5, o = q * (17 + rnd(s, q * 7) * 40); if (!held(t, o)) plant(t, o, rnd(s, q * 3) < 0.5 ? 'plane' : 'autumn_oak', 0.2 + rnd(s, 8 * q) * 0.14, true); }
  /* a row of cypresses between the railway and the backs of the hotels */
  for (let s = 1700; s < end - 6; s += 8.5) plant(s, 24 + rnd(s, 4), 'cypress', 0.9 + rnd(s, 6) * 0.35);
  return { g, trees, end };
}

const G = { c: 0xffffff, r: 1, w: SITE.grass }, WHITE = { c: 0xf0efe8, r: 0.6 }, WOOD = { c: 0x8a6a48, r: 0.9 }, DARK = { c: 0x2a2e30, r: 0.7 }, STEEL = { c: 0xa9b1b4, r: 0.4, m: 0.6 }, PANE = { c: 0x9fc4c9, r: 0.12, m: 0.1 }, EARTH = { c: 0x59432f, r: 1 }, PATH = { c: 0xa8987a, r: 1 };
const flat = (sh, x0, z0, x1, z1, y, o) => sh.face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], o);
const box = (sh, x, y0, z, w, h, d, o) => sh.box(x, y0 + h / 2, z, w, h, d, 0, o);
/** A gabled block: walls, and a roof that hangs over; the ridge runs along x. */
function house(sh, x, z, w, d, h, rise, wall, roof, { doors = [], panes = [] } = {}) {
  sh.in(new THREE.Matrix4().makeTranslation(x, 0, z), () => {
    const a = w / 2, b = d / 2, e = 0.35, t = h + rise; box(sh, 0, 0, 0, w, h, d, wall);
    sh.face([[a, h, b], [a, h, -b], [a, t, 0]], wall); sh.face([[-a, h, -b], [-a, h, b], [-a, t, 0]], wall);
    const k = rise / b, E = b + e, y = h - e * k + 0.05; sh.face([[-a - e, y, E], [a + e, y, E], [a + e, t + 0.05, 0], [-a - e, t + 0.05, 0]], roof); sh.face([[a + e, y, -E], [-a - e, y, -E], [-a - e, t + 0.05, 0], [a + e, t + 0.05, 0]], roof);
    for (const q of [-1, 1]) { for (const [u, v, pw, ph] of panes) { box(sh, u, v, q * b, pw + 0.24, ph + 0.24, 0.1, WHITE); box(sh, u, v + 0.12, q * b, pw, ph, 0.16, { c: 0x33424a, r: 0.15 }); } for (const [u, pw, ph, c] of doors) box(sh, u, 0, q * b, pw, ph, 0.14, c); }
  });
}
const MAKE = {
  farm(sh) {
    flat(sh, -30, -14, 30, 10, 0, PATH);
    house(sh, -16, 12, 13, 8, 5.4, 2.8, { c: 0xe6dcc4, r: 0.9 }, { c: 0x9a4a36, r: 0.8 }, { doors: [[0, 1.1, 2.1, { c: 0x2f5c4a, r: 0.6 }]], panes: [[-4.2, 0.9, 1.3, 1.3], [4.2, 0.9, 1.3, 1.3], [-4.2, 3.4, 1.1, 1.2], [0, 3.4, 1.1, 1.2], [4.2, 3.4, 1.1, 1.2]] });
    box(sh, -20, 5.6, 12, 0.9, 3.6, 0.9, { c: 0x8a5a45, r: 0.9 });
    house(sh, 14, 10, 20, 12, 5, 4.2, { c: 0x9e3b2c, r: 0.85 }, { c: 0x5b6166, r: 0.6, m: 0.3 }, { doors: [[0, 4.4, 4.2, { c: 0xefe9da, r: 0.8 }]], panes: [[-7, 2, 1.1, 1.1], [7, 2, 1.1, 1.1]] });
    for (const x of [28, 32.4]) { sh.lathe([x, 0, 6], 'y', [[2, 0], [2, 9], [1.4, 10.1], [0, 10.6]], { c: 0xcdd3d4, r: 0.4, m: 0.4 }, 14); for (let y = 1.5; y < 9; y += 1.5) sh.lathe([x, y, 6], 'y', [[2.03, 0], [2.03, 0.1]], DARK, 14); }
    for (let i = 0; i < 9; i++) { const x = -26 + (i % 5) * 5.2, z = -18 - Math.floor(i / 5) * 4.4; sh.lathe([x, 0.72, z], 'z', [[0, -0.62], [0.74, -0.62], [0.74, 0.62], [0, 0.62]], { c: 0xc9a85a, r: 1 }, 10); }
    for (const x of [6, 13, 20]) box(sh, x, 0, -17, 5, 0.5, 1.1, STEEL);
  },
  solar(sh) {
    for (let r = 0; r < 9; r++) { const z = -32 + r * 8; for (let i = 0; i < 6; i++) { const x = -33 + i * 13.2; sh.face([[x - 6, 0.9, z + 1.6], [x + 6, 0.9, z + 1.6], [x + 6, 2.6, z - 1.4], [x - 6, 2.6, z - 1.4]], { c: 0x16294f, r: 0.12, m: 0.3 }); sh.face([[x + 6, 0.86, z + 1.6], [x - 6, 0.86, z + 1.6], [x - 6, 2.56, z - 1.4], [x + 6, 2.56, z - 1.4]], { c: 0x8d9497, r: 0.6 }); for (const u of [-4, -2, 0, 2, 4]) sh.face([[x + u - 0.04, 0.91, z + 1.6], [x + u + 0.04, 0.91, z + 1.6], [x + u + 0.04, 2.61, z - 1.4], [x + u - 0.04, 2.61, z - 1.4]], { c: 0xc9d1d6, r: 0.4 }); for (const u of [-4.5, 4.5]) box(sh, x + u, 0, z - 0.4, 0.12, 1.9, 0.12, STEEL); } }
    box(sh, 37, 0, 32, 3, 2.4, 2.2, { c: 0x5f7a6a, r: 0.6 });
  },
  allotments(sh) {
    const crop = [0x5d8a34, 0x7fa03c, 0x3f6d33, 0x8a4f6a, 0x97a83e];
    for (let i = 0; i < 8; i++) for (const q of [-1, 1]) {
      const x = -35 + i * 10, z = q * 10.5; flat(sh, x - 4.3, z - 8.3, x + 4.3, z + 8.3, 0, EARTH); const n = rnd(i, q * 3);
      for (let r = 0; r < 5; r++) { const c = { c: crop[Math.floor(rnd(i + r, q) * 5)], r: 1 }, w = -3.4 + r * 1.55; for (let k = 0; k < 5; k++) if (rnd(i * 9 + r, k + q) < 0.85) sh.lathe([x + w, 0, z + q * (-5.6 + k * 2.1)], 'y', [[0.55, 0], [0.62, 0.3], [0, 0.55 + n * 0.5]], c, 5); }
      if (n < 0.5) house(sh, x, z + q * 6.6, 2.6, 2, 1.9, 0.6, { c: [0x6b8f8a, 0x8a6a48, 0x9a4a3a, 0x4f6f94][Math.floor(n * 8)], r: 0.85 }, DARK, { doors: [[0, 0.8, 1.7, WHITE]] });
      else if (n < 0.75) { box(sh, x, 0, z + q * 6.2, 3.4, 1.7, 2.6, PANE); for (const u of [-1.7, -0.6, 0.6, 1.7]) box(sh, x + u, 0, z + q * 6.2, 0.07, 1.75, 2.66, WHITE); sh.face([[x - 1.75, 1.7, z + q * 6.2 + 1.35], [x + 1.75, 1.7, z + q * 6.2 + 1.35], [x + 1.75, 2.5, z + q * 6.2], [x - 1.75, 2.5, z + q * 6.2]], PANE); sh.face([[x + 1.75, 1.7, z + q * 6.2 - 1.35], [x - 1.75, 1.7, z + q * 6.2 - 1.35], [x - 1.75, 2.5, z + q * 6.2], [x + 1.75, 2.5, z + q * 6.2]], PANE); }
      else { for (let k = 0; k < 6; k++) { const u = x - 2.5 + k; sh.face([[u - 0.02, 0, z + q * 5], [u + 0.04, 0, z + q * 5], [u + 0.5, 2.1, z + q * 5.6], [u + 0.44, 2.1, z + q * 5.6]], WOOD); sh.lathe([u, 0.3, z + q * 5.3], 'y', [[0.35, 0], [0.28, 0.9], [0, 1.7]], { c: 0x4f8034, r: 1 }, 5); } }
    }
    flat(sh, -39, -1.6, 39, 1.6, 0, PATH);
  },
  pitch(sh) {
    for (let i = 0; i < 12; i++) flat(sh, -52.5 + i * 8.75, -34, -43.75 + i * 8.75, 34, 0, { c: i % 2 ? 0x4f8a35 : 0x5f9a3f, r: 1 });
    const L = (x0, z0, x1, z1) => flat(sh, Math.min(x0, x1) - 0.09, Math.min(z0, z1) - 0.09, Math.max(x0, x1) + 0.09, Math.max(z0, z1) + 0.09, 0.03, { c: 0xf4f4ee, r: 0.9 }), arc = (x, z, r, a0, a1) => { const n = 28; for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, P = (t, q) => [x + Math.cos(t) * q, 0.03, z + Math.sin(t) * q]; sh.face([P(a, r - 0.09), P(b, r - 0.09), P(b, r + 0.09), P(a, r + 0.09)].reverse(), { c: 0xf4f4ee, r: 0.9 }); } };
    for (const z of [-34, 34]) L(-52.5, z, 52.5, z); for (const x of [-52.5, 0, 52.5]) L(x, -34, x, 34); arc(0, 0, 9.15, 0, 6.2832);
    for (const q of [-1, 1]) {
      const X = q * 52.5; for (const [d, w] of [[16.5, 20.16], [5.5, 9.16]]) { L(X - q * d, -w, X - q * d, w); for (const z of [-w, w]) L(X, z, X - q * d, z); } arc(X - q * 11, 0, 9.15, q > 0 ? 2.22 : -0.92, q > 0 ? 4.06 : 0.92);
      for (const z of [-3.66, 3.66]) { box(sh, X, 0, z, 0.12, 2.5, 0.12, WHITE); sh.tube([[X, 2.44, z], [X + q * 2, 0, z]], 0.03, WHITE, 4); } box(sh, X, 2.44, 0, 0.12, 0.12, 7.44, WHITE);
      for (let k = -8; k <= 8; k++) sh.face([[X + q * 0.02, 2.44, k * 0.45], [X + q * 0.02, 2.44, k * 0.45 + 0.03], [X + q * 2, 0, k * 0.45 + 0.03], [X + q * 2, 0, k * 0.45]], { c: 0xdfe4e4, r: 0.9 });
      for (const x of [-34, 34]) { const z = q * 38.5; sh.tube([[x, 0, z], [x, 15, z]], (t) => 0.2 - 0.1 * t, STEEL, 7); box(sh, x, 14.8, z - q * 0.2, 3.4, 1.6, 0.25, DARK); for (let k = 0; k < 8; k++) box(sh, x - 1.2 + (k % 4) * 0.8, 15.05 + Math.floor(k / 4) * 0.7, z - q * 0.36, 0.55, 0.45, 0.1, { c: 0xf4f6f8, r: 0.2 }); }
    }
    /* the stand looks across the pitch at the railway */
    sh.in(new THREE.Matrix4().makeTranslation(0, 0, -37), () => {
      for (let r = 0; r < 5; r++) { box(sh, 0, 0, -r * 0.8, 30, 0.45 + r * 0.42, 0.8, { c: 0xb5b2aa, r: 0.9 }); for (let i = 0; i < 40; i++) if (i % 14 !== 13) box(sh, -14.6 + i * 0.75, 0.45 + r * 0.42, -r * 0.8, 0.5, 0.42, 0.4, { c: (i + r) % 9 < 4 ? 0x1f5fa8 : 0xe9e9e4, r: 0.6 }); }
      box(sh, 0, 0, -4, 30.6, 6, 0.2, { c: 0x1f5fa8, r: 0.6 }); for (const x of [-15, -5, 5, 15]) sh.tube([[x, 0, -3.8], [x, 6.2, -3.8], [x, 5.6, 1]], 0.09, STEEL, 5); sh.face([[-15.6, 5.6, 1.4], [15.6, 5.6, 1.4], [15.6, 6.4, -4.4], [-15.6, 6.4, -4.4]], { c: 0xdadedf, r: 0.5 }); sh.face([[15.6, 5.52, 1.4], [-15.6, 5.52, 1.4], [-15.6, 6.32, -4.4], [15.6, 6.32, -4.4]], { c: 0x7f8688, r: 0.8 });
    });
    for (let x = -57; x < 57; x += 6) box(sh, x + 3, 0.2, 37.2, 5.6, 0.8, 0.08, { c: [0xd8432f, 0xf0c22e, 0x2f7fd0, 0xefefe9, 0x2f9a5a][Math.floor(rnd(x, 7) * 5)], r: 0.6 });
  },
  camp(sh) {
    const cloth = [0xe0572f, 0xf2b632, 0x2f86c4, 0x49a35c, 0xefe6d2, 0x8f5fb0];
    flat(sh, -50, -1.5, 50, 1.5, 0, PATH);
    for (let i = 0; i < 15; i++) for (const q of [-1, 1]) {
      const x = -48 + i * 6.8 + rnd(i, q) * 1.4, z = q * (8 + rnd(i, 4 * q) * 3), k = rnd(i, 11 * q), c = { c: cloth[Math.floor(rnd(i, 13 * q) * 6)], r: 0.9 }; if (k < 0.12) continue;
      if (k < 0.62) { const w = 1.3 + k, l = 1.7, h = 1.5 + k * 0.6; sh.in(new THREE.Matrix4().makeRotationY(rnd(i, q + 2) * 0.9).setPosition(x, 0, z), () => { sh.face([[-l, 0, w], [l, 0, w], [l, h, 0], [-l, h, 0]], c); sh.face([[l, 0, -w], [-l, 0, -w], [-l, h, 0], [l, h, 0]], c); sh.face([[l, 0, w], [l, 0, -w], [l, h, 0]], { ...c, k: 0.8 }); sh.face([[-l, 0, -w], [-l, 0, w], [-l, h, 0]], { ...c, k: 0.8 }); sh.face([[l + 0.01, 0, 0.4], [l + 0.01, 0, -0.4], [l + 0.01, h * 0.75, 0]], DARK); }); }
      else if (k < 0.85) { box(sh, x, 0.5, z, 5, 2.1, 2.2, { c: 0xf1efe6, r: 0.4 }); box(sh, x, 1.0, z, 5.04, 0.35, 2.24, c); for (const u of [-1.5, 1.3]) for (const e of [-1, 1]) box(sh, x + u, 1.55, z + e * 1.1, 1, 0.65, 0.06, { c: 0x2b3a44, r: 0.15 }); for (const e of [-1, 1]) sh.lathe([x, 0.34, z + e * 1.0], 'z', [[0, -0.1], [0.34, -0.1], [0.34, 0.1], [0, 0.1]], DARK, 9); sh.face([[x - 2, 2.4, z - q * 1.1], [x + 2, 2.4, z - q * 1.1], [x + 2, 2, z - q * 3.2], [x - 2, 2, z - q * 3.2]][q > 0 ? 'reverse' : 'slice'](), c); }
      else { box(sh, x, 0.7, z, 1.8, 0.07, 0.8, WOOD); for (const e of [-0.7, 0.7]) box(sh, x, 0.42, z + e, 1.8, 0.06, 0.28, WOOD); for (const u of [-0.7, 0.7]) box(sh, x + u, 0, z, 0.1, 0.7, 1.5, WOOD); }
    }
    house(sh, 0, -22, 12, 5, 2.8, 1.4, { c: 0xe9e2d0, r: 0.9 }, { c: 0x3f6d5a, r: 0.7 }, { doors: [[-3, 1, 2.1, WOOD], [3, 1, 2.1, WOOD]], panes: [[0, 1.2, 1.4, 0.8]] });
    for (let i = 0; i < 6; i++) { const x = -45 + i * 18; sh.tube([[x, 0, 2.6], [x, 5, 2.6]], 0.05, STEEL, 5); sh.face([[x, 4.9, 2.6], [x + 1.3, 4.6, 2.75], [x, 4.2, 2.6]], { c: cloth[i], r: 0.9 }); sh.face([[x, 4.2, 2.6], [x + 1.3, 4.6, 2.75], [x, 4.9, 2.6]], { c: cloth[i], r: 0.9 }); }
  },
  tractor(sh) {
    const R = { c: 0xc23a26, r: 0.4 }; box(sh, 1.1, 0.75, 0, 2.2, 0.9, 0.9, R); box(sh, -0.6, 0.7, 0, 1.5, 0.5, 1.3, R); for (const q of [-1, 1]) { for (const u of [-1.25, 0.1]) box(sh, u, 1.2, q * 0.6, 0.08, 1.35, 0.08, DARK); sh.lathe([-0.75, 0.85, q * 0.95], 'z', [[0, -0.22], [0.85, -0.22], [0.85, 0.22], [0, 0.22]], DARK, 14); sh.lathe([-0.75, 0.85, q * 0.95], 'z', [[0, -0.24], [0.4, -0.24], [0.4, 0.24], [0, 0.24]], { c: 0xe8c23a, r: 0.5 }, 10); sh.lathe([1.6, 0.48, q * 0.75], 'z', [[0, -0.14], [0.48, -0.14], [0.48, 0.14], [0, 0.14]], DARK, 12); } box(sh, -0.58, 2.5, 0, 1.6, 0.1, 1.45, R); sh.tube([[1.5, 1.6, 0.25], [1.5, 2.5, 0.25]], 0.05, DARK, 6);
    box(sh, -3.2, 0.5, 0, 1.6, 0.25, 3, { c: 0x2f6fa8, r: 0.6 }); for (let k = -4; k <= 4; k++) box(sh, -3.5, 0, k * 0.34, 0.12, 0.6, 0.05, STEEL);
  },
};

/** What lies between s0 and s1, about `origin`. */
export function landPiece(route, plan, s0, s1, origin) {
  const sh = sceneryShape(), { g, trees, end } = plan, line = route.line, mine = (s) => s >= s0 && s < s1;
  sh.in(new THREE.Matrix4().makeTranslation(-origin[0], 0, -origin[1]), () => {
    /* the meadow: squares of 24 m, halved down to 6 where a road or the shore cuts through */
    const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (let s = s0; s <= s1; s += 50) for (const o of [-OUT, OUT]) { const p = line.at(Math.min(s, line.length), o); lo[0] = Math.min(lo[0], p.x); lo[1] = Math.min(lo[1], p.z); hi[0] = Math.max(hi[0], p.x); hi[1] = Math.max(hi[1], p.z); }
    const lay = (x, z, w) => {
      const q = g.near(x + w / 2, z + w / 2), a = Math.abs(q.o); if (w === 24 && !mine(q.s)) return; if (a > OUT || a < NEAR - w || q.s < S0 || q.s > end + 8) return;
      const ok = a > NEAR && [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].every(([i, j]) => g.grass(x + i * w, z + j * w));
      if (ok) sh.face([[x, Y, z + w], [x + w, Y, z + w], [x + w, Y, z], [x, Y, z]], G); else if (w > 6) for (const i of [0, 1]) for (const j of [0, 1]) lay(x + (i * w) / 2, z + (j * w) / 2, w / 2);
    };
    for (let x = Math.floor(lo[0] / 24) * 24; x < hi[0]; x += 24) for (let z = Math.floor(lo[1] / 24) * 24; z < hi[1]; z += 24) lay(x, z, 24);
    /* and between the two lines, and on the metro's far side, up to the terminus */
    { const m = route.metro, a = trench(m).b + 2, b = m.length - 118, at = (s) => { const p = m.at(s); return g.near(p.x, p.z).s; }; let u = null, v = null; for (let s = a; s <= b; s += 4) if (mine(at(s))) { u ??= s; v = Math.min(b, s + 4); }
      if (u !== null && v > u) sweep(sh, m, u, v, [[[15.4, 0], [3.1, 0], G], [[-3.1, 0], [-7.15, 0], G]], { base: () => -0.006 }); }
    const stand = (s, o, turn, fn, y = 0.02) => { const p = line.at(s, o); sh.in(new THREE.Matrix4().makeRotationY(-p.a - turn).setPosition(p.x, y, p.z), fn); };
    for (const [s, o, hl, hw, c] of FIELDS) if (mine(s)) stand(s, o, 0, () => { const n = Math.round(hw / 1.1); for (let i = 0; i < n; i++) { const z = -hw + (2 * hw * i) / n, w = (2 * hw) / n, e = rnd(i, s) * 1.5, C = { c: c[0], r: 1 }, D = { c: c[1], r: 1, k: 0.85 }, h = c[0] === 0x5b4433 ? 0.12 : 0.5; sh.face([[-hl - e, 0, z + w * 0.5], [hl + e, 0, z + w * 0.5], [hl + e, h, z + w * 0.22], [-hl - e, h, z + w * 0.22]], C); sh.face([[-hl - e, h, z + w * 0.22], [hl + e, h, z + w * 0.22], [hl + e, 0, z], [-hl - e, 0, z]], D); sh.face([[-hl - e, 0, z + w], [hl + e, 0, z + w], [hl + e, 0, z + w * 0.5], [-hl - e, 0, z + w * 0.5]], { c: 0x4d4a2a, r: 1 }); } });
    for (const [what, s, o, , , turn] of SIGHTS) if (mine(s)) stand(s, o, turn + (o < 0 ? 0 : Math.PI), () => MAKE[what](sh));
    for (const [s, o] of MILLS) if (mine(s)) stand(s, o, 0, () => { sh.lathe([0, 0, 0], 'y', [[3, 0], [3, 0.4], [1.75, 0.4]], { c: 0xb5b2aa, r: 0.9 }, 14); sh.lathe([0, 0.4, 0], 'y', [[1.6, 0], [1.25, 20], [0.95, 44.6]], { c: 0xeef0ee, r: 0.5 }, 14); box(sh, 0, 0.4, 1.6, 1, 2.1, 0.2, DARK); });
    /* the shade under each tree: they cast no shadow from here */
    for (const t of trees) if (mine(t.s)) { const r = 3.1 * t.k, y = t.o < 0 || t.o > NEAR ? 0.0 : 0.005; for (const [q, c] of [[1, 0x2f3d1c], [0.6, 0x232f15]]) sh.face(Array.from({ length: 8 }, (_, i) => [t.x + Math.cos(-i * 0.7854) * r * q, y + (1 - q) * 0.03, t.z + Math.sin(-i * 0.7854) * r * q]), { c, r: 1 }); }
  });
  return sh;
}

/** Three blades about the origin, turning about x. */
export function rotorShape() {
  const sh = sceneryShape(), W = { c: 0xf2f4f2, r: 0.45 };
  sh.lathe([0, 0, 0], 'x', [[0, 1.3], [0.7, 0.9], [0.95, 0], [0.95, -0.9]].reverse(), W, 12);
  for (let k = 0; k < 3; k++) sh.in(new THREE.Matrix4().makeRotationX((k * Math.PI * 2) / 3), () => {
    const R = [[0.6, 0.35, 0.35], [2.6, 1.05, 0.22], [9, 0.72, 0.12], [18.5, 0.16, 0.03]]; for (let i = 0; i < 3; i++) { const [y, w, t] = R[i], [Yy, v, u] = R[i + 1]; for (const q of [-1, 1]) { const a = [[q * t, y, -w * 0.35], [0, y, w], [0, Yy, v], [q * u, Yy, -v * 0.35]], b = [[0, y, -w * 0.6], [q * t, y, -w * 0.35], [q * u, Yy, -v * 0.35], [0, Yy, -v * 0.6]]; sh.face(q > 0 ? a : a.reverse(), W); sh.face(q > 0 ? b : b.reverse(), W); } }
  });
  return sh;
}
/** Nacelle, still, behind the rotor. */
export function nacelleShape() { const sh = sceneryShape(); sh.box(-1.9, 0, 0, 5, 1.9, 1.9, 0.3, { c: 0xe6e9e7, r: 0.5 }); sh.box(-3.4, 1.2, 0, 0.3, 0.5, 0.3, 0.02, { c: 0xd8432f, r: 0.4, g: 0.4 }); return sh; }
