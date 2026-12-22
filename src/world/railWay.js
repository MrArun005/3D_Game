import * as THREE from 'three';
import { Shape3 } from './railMesh.js';
import { SITE, SIGNS } from './railSiteLook.js';
import { LINE, BENTS, LEG, EL, HALL } from './railPlan.js';
import { ACROSS, PIERS, BANK, PORTAL, trench } from './railRoute.js';

/**
 * The way itself, drawn along the paths of railRoute.js: rails with a real
 * profile on clipped concrete sleepers in ballast, the viaduct, plate-girder
 * spans over the junctions, the embankment, the wires, the metro's tunnel,
 * and the cutting it comes up through. Everything is swept along the curve in
 * chunks of CHUNK metres so that what is far or behind you is not drawn.
 */
export const CHUNK = 125, GAUGE = 0.7175;
const S = SITE, WHITE = { c: 0xf0efe8, r: 0.6 }, DARK = { c: 0x23282b, r: 0.6, m: 0.3 }, STEEL = { c: 0xa9b1b4, r: 0.38, m: 0.75 }, GREEN = { c: 0x3f7a63, r: 0.5, m: 0.15, w: S.metal }, GREY = { c: 0x7c868a, r: 0.55, m: 0.4, w: S.metal };
const CONC = { c: 0xbdb9af, r: 0.88, w: S.conc }, CONC2 = { c: 0xa29f97, r: 0.9, w: S.conc }, WIRE = { c: 0x2c3032, r: 0.5, m: 0.5 }, PORCELAIN = { c: 0xe9e4d8, r: 0.25 };
export const sceneryShape = () => new Shape3(SIGNS.cell);

/** Sweep flat strips along a path. sec: [[o, y], [o, y], look] with y from the rail head; top runs right to left, then down, then back. look may be a function of s. */
export function sweep(sh, path, s0, s1, sec, { step = 6, base = null } = {}) {
  const n = Math.max(1, Math.ceil((s1 - s0) / step)), at = Array.from({ length: n + 1 }, (_, i) => { const s = s0 + ((s1 - s0) * i) / n, p = path.at(s); return { ...p, s, c: Math.cos(p.a), n: Math.sin(p.a), b: base ? base(s) : p.y }; });
  for (const [p, q, look] of sec) {
    const dy = q[1] - p[1], dz = q[0] - p[0], l = Math.hypot(dy, dz) || 1, ny = -dz / l, nz = dy / l;
    const ring = at.map((a) => { const o = typeof look === 'function' ? look(a.s) : look, N = [-a.n * nz, ny, a.c * nz]; return [p, q].map(([z, y]) => sh.vert([a.x - a.n * z, a.b + y, a.z + a.c * z], N, null, o)); });
    for (let i = 0; i < n; i++) { const [a, d] = ring[i], [b, c] = ring[i + 1]; sh.tri(a, b, c); sh.tri(a, c, d); }
  }
}
/** Build in the path's frame at s: +x ahead, +z to the right, y from the rail head (or the ground). */
export function on(sh, path, s, o, fn, ground = false) { const p = path.at(s, o); return sh.in(new THREE.Matrix4().makeRotationY(-p.a).setPosition(p.x, ground ? 0 : p.y, p.z), () => fn(p)); }
/** A bar between two points given as [s, o, y] on the path. */
const pt = (path, [s, o, y]) => { const p = path.at(s, o); return [p.x, p.y + y, p.z]; };

/* ------------------------------------------------------------------ the track */
const RUST = { c: 0x5a4636, r: 0.85, m: 0.25 }, HEAD = { c: 0xc2c4c6, r: 0.18, m: 0.95 };
const railAt = (o) => {
  const P = (x, y) => [o + x, y]; return [
    [P(0.03, 0), P(-0.03, 0), HEAD], [P(-0.03, 0), P(-0.037, -0.01), HEAD], [P(-0.037, -0.01), P(-0.037, -0.035), RUST], [P(-0.037, -0.035), P(-0.009, -0.05), RUST], [P(-0.009, -0.05), P(-0.009, -0.125), RUST], [P(-0.009, -0.125), P(-0.07, -0.142), RUST], [P(-0.07, -0.142), P(-0.07, -0.152), RUST],
    [P(0.07, -0.152), P(0.07, -0.142), RUST], [P(0.07, -0.142), P(0.009, -0.125), RUST], [P(0.009, -0.125), P(0.009, -0.05), RUST], [P(0.009, -0.05), P(0.037, -0.035), RUST], [P(0.037, -0.035), P(0.037, -0.01), RUST], [P(0.037, -0.01), P(0.03, 0), HEAD]];
};
export function rails(sh, path, s0, s1, tracks, step = 5) { for (const o of tracks) for (const g of [-GAUGE, GAUGE]) sweep(sh, path, s0, s1, railAt(o + g), { step }); }
/** Ballast under tracks at `tracks`; its shoulders fall away unless walls hold it (`wall`). */
export function ballast(sh, path, s0, s1, tracks, wall = null) {
  const a = Math.min(...tracks), b = Math.max(...tracks), B = { c: 0xa39a8d, r: 1, w: S.ballast }, D = { c: 0x7d7063, r: 1, w: S.ballast };
  const mid = tracks.length > 1 ? [[[b - 1.35, -0.19], [b - 1.7, -0.27], B], [[b - 1.7, -0.27], [a + 1.7, -0.27], D], [[a + 1.7, -0.27], [a + 1.35, -0.19], B], [[a + 1.35, -0.19], [a - 1.35, -0.19], D]] : [];
  sweep(sh, path, s0, s1, wall
    ? [[[b + wall, -0.24], [b + 1.35, -0.19], B], [[b + 1.35, -0.19], [b - 1.35, -0.19], D], ...mid, [[a - 1.35, -0.19], [a - wall, -0.24], B]]
    : [[[b + 2.15, -0.56], [b + 1.4, -0.2], B], [[b + 1.4, -0.2], [b - 1.35, -0.19], D], ...mid, [[a - 1.35, -0.19], [a - 1.4, -0.2], D], [[a - 1.4, -0.2], [a - 2.15, -0.56], B]]);
}
export const SLEEPER_GAP = 0.64;
/** One concrete sleeper; +x along the track, rail head at y 0. */
export function sleeperGeometry() {
  const s = sceneryShape(), C = { c: 0xb4b0a6, r: 0.92, w: S.conc }, top = -0.158, end = 1.24;
  const sec = [[-end, -0.17], [-1.05, top], [-0.45, top], [-0.25, -0.18], [0.25, -0.18], [0.45, top], [1.05, top], [end, -0.17]];
  for (let i = 0; i < sec.length - 1; i++) { const [a, ya] = sec[i], [b, yb] = sec[i + 1]; s.face([[-0.1, ya, a], [-0.1, yb, b], [0.1, yb, b], [0.1, ya, a]], C); for (const q of [-1, 1]) { const r = [[q * 0.1, ya, a], [q * 0.1, yb, b], [q * 0.14, -0.3, b], [q * 0.14, -0.3, a]]; s.face(q > 0 ? r.reverse() : r, C); } }
  for (const q of [-1, 1]) { const r = [[-0.1, -0.17, q * end], [0.1, -0.17, q * end], [0.14, -0.3, q * end], [-0.14, -0.3, q * end]]; s.face(q > 0 ? r.reverse() : r, C); }
  return s.geometry();
}
/** Its pads and spring clips: only near you. */
export function clipGeometry() {
  const s = sceneryShape();
  for (const g of [-GAUGE, GAUGE]) for (const q of [-1, 1]) { s.box(0, -0.146, g + q * 0.1, 0.09, 0.022, 0.05, 0.004, { c: 0x2a2523, r: 0.8 }); s.tube([[-0.05, -0.14, g + q * 0.115], [-0.045, -0.118, g + q * 0.055], [0.045, -0.118, g + q * 0.055], [0.05, -0.14, g + q * 0.115]], 0.008, { c: 0x6b4a30, r: 0.7, m: 0.4 }, 4); }
  return s.geometry();
}
/** The covered end over the west: trains come out of the dark in it. */
export function westBox(path, origin) {
  const sh = sceneryShape(), y = path.y(0), top = y + 6.6, bot = y - 1.7, w = 4.75, L = 20;
  sh.in(new THREE.Matrix4().makeTranslation(-origin[0], 0, -origin[1]), () => on(sh, path, 0, 0, () => {
    for (const q of [-1, 1]) { sh.box(L / 2, (top + bot) / 2, q * w, L, top - bot, 0.3, 0.03, CONC); for (let x = 1.5; x < L; x += 3.4) { sh.box(x, (top + bot) / 2, q * (w + 0.2), 0.4, top - bot, 0.25, 0.03, CONC2); sh.box(x + 1.7, top - 1.5, q * (w + 0.16), 1.9, 0.8, 0.04, 0.01, { t: 'grille', c: 0x9aa2a5 }); } }
    sh.box(L / 2, top + 0.15, 0, L + 0.5, 0.35, 2 * w + 0.8, 0.05, CONC); sh.box(0.15, (top + bot) / 2, 0, 0.3, top - bot, 2 * w, 0.02, CONC); sh.box(L + 0.05, top - 0.35, 0, 0.35, 1.0, 2 * w + 0.7, 0.04, GREEN);
    sh.face([[L - 1.6, bot, w], [L - 1.6, bot, -w], [L - 1.6, top, -w], [L - 1.6, top, w]], { c: 0x020202, r: 1 });
    for (const q of [-1, 1]) sh.box(L + 0.3, top - 1.1, q * 2.9, 0.12, 0.16, 0.5, 0.02, { c: 0xffb52e, g: 1.6 });
  }, true));
  return sh;
}
/** Matrices for the sleepers of `tracks` between s0 and s1. */
export function sleepers(path, s0, s1, tracks, origin) {
  const m = new THREE.Matrix4(), out = [], a = Math.ceil(s0 / SLEEPER_GAP), b = Math.floor((s1 - 1e-6) / SLEEPER_GAP), e = new THREE.Euler();
  for (const o of tracks) for (let i = a; i <= b; i++) { const p = path.at(i * SLEEPER_GAP, o); out.push(m.makeRotationFromEuler(e.set(0, -p.a, p.g)).setPosition(p.x - origin[0], p.y, p.z - origin[1]).clone()); }
  return out;
}

/* ---------------------------------------------------------------- the viaduct */
const E = 4.32, soffit = -1.65, top = -0.34;
/** Every column line along the viaduct: s, the column's offset(s), and whether the span after it is steel. */
export const columns = () => [...BENTS.map((b) => ({ s: b.u - LINE.u0, o: LEG.v - LINE.v, o2: b.wide ? LEG.v2 - LINE.v : null, steel: b.u === -15 || b.u === 122 || b.u === 260, first: true })), ...PIERS];
const spans = () => { const c = columns(); return c.map((p, i) => ({ a: i ? p.s : 0, b: c[i + 1]?.s ?? BANK, steel: p.steel })); };
const platformSide = (s) => s > EL.u0 - LINE.u0 && s < EL.u1 - LINE.u0;

function deck(sh, path, a, b, north) {
  const wall = { c: 0xc7c3b9, r: 0.86, w: S.conc }, cap = { c: 0xd6d3ca, r: 0.8, w: S.conc };
  sweep(sh, path, a, b, [
    [[E, top], [-E, top], { c: 0x6f6b64, r: 0.95, w: S.conc }],
    ...(north ? [[[-E + 0.2, 0.78], [-E - 0.06, 0.78], cap], [[-E - 0.06, 0.78], [-E - 0.06, 0.66], cap], [[-E - 0.06, 0.66], [-E, 0.62], cap], [[-E + 0.2, top], [-E + 0.2, 0.78], wall]] : [[[-E + 0.2, top + 0.001], [-E, top + 0.001], cap]]),
    [[-E, north ? 0.62 : top], [-E, -0.62], wall], [[-E, -0.62], [-3.0, -0.92], wall], [[-3.0, -0.92], [-2.35, soffit], wall], [[-2.35, soffit], [2.35, soffit], CONC2], [[2.35, soffit], [3.0, -0.92], wall], [[3.0, -0.92], [E, -0.62], wall], [[E, -0.62], [E, 0.62], wall],
    [[E, 0.62], [E + 0.06, 0.66], cap], [[E + 0.06, 0.66], [E + 0.06, 0.78], cap], [[E + 0.06, 0.78], [E - 0.2, 0.78], cap], [[E - 0.2, 0.78], [E - 0.2, top], wall],
  ], { step: 5 });
}
function girders(sh, path, a, b) {
  const g = GREEN, f = 0.3;
  sweep(sh, path, a, b, [[[E, top], [-E, top], { c: 0x6b6964, r: 0.9, w: S.conc }], [[-E, top - 0.3], [E, top - 0.3], { c: 0x4a5a54, r: 0.7, w: S.metal }]], { step: 4 });
  for (const q of [-1, 1]) { const o = q * (E - 0.1), l = o - 0.04, r = o + 0.04; sweep(sh, path, a, b, [[[r, 0.72], [r, soffit + 0.04], g], [[l, soffit + 0.04], [l, 0.72], g]].map(([p, d, k]) => [d, p, k]), { step: 4 }); for (const [y0, y1] of [[0.7, 0.77], [soffit - 0.02, soffit + 0.05]]) sweep(sh, path, a, b, [[[o + f, y1], [o - f, y1], g], [[o - f, y1], [o - f, y0], g], [[o - f, y0], [o + f, y0], g], [[o + f, y0], [o + f, y1], g]], { step: 4 }); }
}
function girderKit(sh, path, a, b) {
  const g = GREEN, n = Math.round((b - a) / 1.7);
  for (let i = 0; i <= n; i++) on(sh, path, a + 0.1 + ((b - a - 0.2) * i) / n, 0, () => {
    for (const q of [-1, 1]) for (const z of [q * (E - 0.1) - 0.16, q * (E - 0.1) + 0.16]) sh.box(0, (0.7 + soffit) / 2, z, i % 6 ? 0.035 : 0.16, 0.7 - soffit, 0.24, 0.008, g);
    if (i % 2 === 0) sh.box(0, -1.05, 0, 0.26, 0.8, 2 * E - 0.6, 0.02, g);
    if (i % 6 === 0) for (const q of [-1, 1]) for (const y of [-1.4, -1.0, -0.6, -0.2, 0.2, 0.55]) for (const x of [-0.055, 0.055]) sh.lathe([x, y, q * (E + 0.18)], 'z', q > 0 ? [[0.026, 0], [0.02, 0.022], [0, 0.026]] : [[0, -0.026], [0.02, -0.022], [0.026, 0]], g, 6);
  });
}
function column(sh, path, p, details) {
  const y = path.y(p.s), H = y + soffit - 0.62, long = p.first ? p.o2 !== null : Math.abs(p.o) > 1, dia = p.first ? [LEG.hu, LEG.hv] : p.o ? [0.8, 0.62] : [0.95, 0.8];
  on(sh, path, p.s, 0, () => {
    const col = (o) => {
      const [w, d] = dia, k = 0.2, ring = [[-w + k, -d], [w - k, -d], [w, -d + k], [w, d - k], [w - k, d], [-w + k, d], [-w, d - k], [-w, -d + k]], up = (x, z, y0, y1, e0 = 1, e1 = 1, look = CONC) => ring.forEach(([a, b], i) => { const [c, e] = ring[(i + 1) % 8]; sh.face([[x + c * e0, y0, z + e * e0], [x + a * e0, y0, z + b * e0], [x + a * e1, y1, z + b * e1], [x + c * e1, y1, z + e * e1]], look); });
      up(0, o, 0, 0.5, 1.22, 1.22, CONC2); up(0, o, 0.5, 0.62, 1.22, 1.0, CONC2); up(0, o, 0.62, H - 0.7); up(0, o, H - 0.7, H, 1, 1.35);
      if (!details) return;
      ring.forEach(([a, b], i) => { const [c, e] = ring[(i + 1) % 8], q = 1.03; sh.face([[c * q, 0.75, o + e * q], [a * q, 0.75, o + b * q], [a * q, 1.35, o + b * q], [c * q, 1.35, o + e * q]], i % 2 ? { c: 0xf0c011, r: 0.6 } : { t: 'hazard', r: 0.6 }); });
      sh.tube([[w + 0.09, 0.3, o + 0.1], [w + 0.09, H - 0.3, o + 0.1], [w + 0.09, H + 0.3, o + 0.6]], 0.055, GREY, 8, 0.2); for (let q = 1.6; q < H - 0.6; q += 1.7) sh.box(w + 0.08, q, o + 0.1, 0.14, 0.05, 0.2, 0.01, DARK);
      sh.box(0, 2.5, o + d + 0.015, 0.42, 0.26, 0.02, 0.006, WHITE); sh.box(-w - 0.1, 1.9, o, 0.18, 0.7, 0.5, 0.02, GREY);
    };
    col(p.o); if (p.o2 != null) col(p.o2);
    /* the head: a beam that reaches out under the deck, deepest over its column */
    const w = 0.85, b0 = Math.min(-E + 0.5, p.o - 0.9, p.o2 != null ? p.o2 - 0.8 : 0), b1 = Math.max(E - 0.35, p.o + 0.9), Y = y + soffit + 0.01, t = 0.34, out = [[b1, Y - (long ? t : t)], [b1, Y], [b0, Y], [b0, Y - (p.o2 != null ? 0.62 : t)]];
    const under = p.o2 != null ? [[p.o + 0.7, Y - 0.62]] : p.o < -1 ? [[p.o - 0.7, Y - 0.63], [p.o + 0.9, Y - 0.63]] : p.o > 1 ? [[p.o - 0.9, Y - 0.63], [Math.min(b1, p.o + 0.7), Y - 0.63]] : [[-0.95, Y - 0.63], [0.95, Y - 0.63]];
    sh.in(new THREE.Matrix4().makeRotationY(-Math.PI / 2), () => sh.plate([...out, ...under].map(([a, b]) => [a, b]), -w, w, CONC));
    if (details) for (const q of [-2.1, 2.1]) for (const x of [-0.42, 0.42]) sh.box(x, Y + 0.02, q, 0.4, 0.09, 0.5, 0.01, DARK);
  }, true);
}

/* ------------------------------------------------------------------ the wires */
const CW = 4.96, low = (s) => Math.max(0, 1 - Math.abs(s - 1360) / 60);                 // under the expressway the upper wire comes down to the lower one
const upper = (s) => 1.05 - 0.82 * Math.min(1, low(s) * 1.8);
export function masts(end) {
  const list = []; for (const c of columns()) if (c.s > 26 && c.s < BANK && !(list.length && c.s - list.at(-1).s < 26)) list.push({ s: c.s, deck: true });
  for (let s = BANK + 18; s < end - 118; s += 42) if (Math.abs(s - 1360) > 27) list.push({ s, deck: false }); return list;
}
function mast(sh, path, m, end) {
  const arm = CW + upper(m.s) + 0.2, H = arm + 1.5, st = m.deck && platformSide(m.s), foot = m.deck ? -1.2 : -0.6, p = GREY;
  on(sh, path, m.s, 0, () => {
    /* an H column, laced arms, insulators; both sides unless the platform is there */
    for (const q of st ? [1] : [-1, 1]) { const z = q * (m.deck ? E + 0.2 : 4.9); for (const x of [-0.12, 0.12]) sh.box(x, (H + foot) / 2, z, 0.025, H - foot, 0.22, 0, p); sh.box(0, (H + foot) / 2, z, 0.22, H - foot, 0.02, 0, p); sh.box(0, foot + 0.1, z, 0.55, 0.05, 0.5, 0.01, p); if (!m.deck) sh.box(0, -0.7, z, 0.8, 0.35, 0.8, 0.05, CONC2); for (const x of [-0.2, 0.2]) for (const e of [-0.18, 0.18]) sh.lathe([x, foot + 0.12, z + e], 'y', [[0.03, 0], [0.03, 0.05], [0, 0.05]], DARK, 6); }
    const z1 = m.deck ? E + 0.2 : 4.9, z0 = st ? -3.0 : -z1; for (const y of [arm + 0.05, arm + 0.6]) sh.box(0, y, (z0 + z1) / 2, 0.07, 0.07, z1 - z0, 0.005, p);
    for (let z = z0, k = 0; z < z1 - 0.3; z += (z1 - z0) / 12, k++) sh.tube([[0, arm + (k % 2 ? 0.6 : 0.05), z], [0, arm + (k % 2 ? 0.05 : 0.6), z + (z1 - z0) / 12]], 0.018, p, 4);
    for (const o of [ACROSS.a, ACROSS.b]) {
      const e = o < 0 ? -0.95 : 0.95; sh.tube([[0, arm, o + e], [0, CW + 0.55, o + e]], 0.03, p, 5); sh.tube([[0, CW + 0.5, o + e], [0, CW + 0.42, o + e * 0.35], [0, CW + 0.05, o]], 0.018, p, 5); sh.tube([[0, arm, o + e], [0, CW + upper(m.s), o]], 0.014, p, 4);
      sh.lathe([0, CW + 0.62, o + e], 'y', [[0.03, 0], [0.07, 0.02], [0.03, 0.05], [0.07, 0.07], [0.03, 0.1], [0.07, 0.12], [0.03, 0.15]], PORCELAIN, 8);
    }
    const f = m.deck ? E + 0.2 : 4.9; sh.box(0, H, f, 0.9, 0.06, 0.1, 0.01, p); for (const x of [-0.38, 0, 0.38]) sh.lathe([x, H + 0.03, f], 'y', [[0.02, 0], [0.055, 0.03], [0.03, 0.06], [0.055, 0.09], [0.03, 0.12], [0.05, 0.15], [0, 0.18]], PORCELAIN, 8);
  });
  void end;
}
function wires(sh, path, a, b) {
  const L = b - a, n = Math.max(3, Math.round(L / 5)), Ha = CW + upper(a) + 1.9, Hb = CW + upper(b) + 1.9;
  for (const o of [ACROSS.a, ACROSS.b]) {
    const m = (t) => CW + upper(a) * (1 - t) + upper(b) * t - Math.min(upper(a), upper(b)) * 0.62 * 4 * t * (1 - t), at = (t, y) => pt(path, [a + L * t, o, y]);
    sh.tube(Array.from({ length: n + 1 }, (_, i) => at(i / n, CW)), 0.011, WIRE, 4); sh.tube(Array.from({ length: n + 1 }, (_, i) => at(i / n, m(i / n))), 0.01, WIRE, 4);
    for (let i = 1; i < n; i++) sh.tube([at(i / n, CW), at(i / n, m(i / n))], 0.005, WIRE, 3);
  }
  const f = (s) => (s < BANK ? E + 0.2 : 4.9); for (const x of [-0.12, 0.12]) sh.tube(Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return pt(path, [a + L * t, f(a) * (1 - t) + f(b) * t + x, Ha * (1 - t) + Hb * t - 0.18 - 3.2 * t * (1 - t) * Math.min(1, L / 42)]); }), 0.012, WIRE, 4);
}

/** Lineside: cable trough, signals, distance posts, walkway rails. */
function lineside(sh, path, s0, s1) {
  for (let s = Math.ceil(s0 / 100) * 100; s < s1; s += 100) on(sh, path, s, 0, () => { sh.box(0, 0.15, 3.55, 0.05, 0.9, 0.18, 0.008, WHITE); sh.box(0, 0.72, 3.55, 0.06, 0.2, 0.3, 0.01, { c: 0x00897b, r: 0.4 }); });
  for (const [s, o, green] of [[322, -3.75, 1], [596, 3.75, 0], [905, -3.75, 1], [1210, 3.75, 1], [1520, -3.75, 0], [1840, 3.75, 1], [1936, -3.75, 1]]) if (s >= s0 && s < s1) on(sh, path, s, o, () => {
    const d = o < 0 ? -1 : 1; sh.tube([[0, -0.4, 0], [0, 4.4, 0]], 0.06, GREY, 8); sh.box(-d * -0.02, 3.8, 0, 0.12, 1.15, 0.42, 0.03, DARK); for (const [k, c] of [[0.36, 0x37ff7c], [0, 0xffb52e], [-0.36, 0xff3a2a]]) { const lit = (k > 0) === !!green && k !== 0, e = d < 0 ? -1 : 1; sh.lathe([e * 0.07, 3.8 + k, 0], 'x', e > 0 ? [[0.1, 0, { c: lit ? c : 0x241d1a, g: lit ? 3 : 0, r: 0.2 }], [0, 0.03]] : [[0, -0.03, { c: lit ? c : 0x241d1a, g: lit ? 3 : 0, r: 0.2 }], [0.1, 0]], { c: lit ? c : 0x241d1a, g: lit ? 3 : 0 }, 12); sh.tube([[e * 0.05, 3.8 + k + 0.12, -0.12], [e * 0.24, 3.8 + k + 0.14, 0], [e * 0.05, 3.8 + k + 0.12, 0.12]], 0.02, DARK, 5); }
    for (let y = 0; y < 3.4; y += 0.32) sh.tube([[-0.16, y, 0], [0.16, y, 0]], 0.012, GREY, 4);
  });
}
/** { struct, kit, sleepers } for the Harbour Line between s0 and s1. `road(s)`: true where a street lies below (a height board goes up). */
/** Grass, bushes and trees beside the ground-level track: `open(x, z)` says where the ground is free. */
const VERGE = [5.3, 14, 27, 44, 66], noise = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
function verge(sh, route, s0, s1) {
  const path = route.line, open = route.open, a = Math.max(BANK + 6, s0), b = Math.min(s1, path.length - 122); if (!open || b <= a) return;
  const n = Math.ceil((b - a) / 12), g = { c: 0xffffff, r: 1, w: S.grass }, free = (p) => open(p.x, p.z);
  for (let i = 0; i < n; i++) for (const q of [-1, 1]) for (let j = 0; j < VERGE.length - 1; j++) {
    const u = a + ((b - a) * i) / n, v = a + ((b - a) * (i + 1)) / n, lift = (s) => (j ? 0 : Math.max(0, path.y(s) - 0.62) * 1.6), P = [path.at(u, q * (VERGE[j] + lift(u))), path.at(v, q * (VERGE[j] + lift(v))), path.at(v, q * VERGE[j + 1]), path.at(u, q * VERGE[j + 1])];
    if (!P.every(free) || !free(path.at((u + v) / 2, (q * (VERGE[j] + VERGE[j + 1])) / 2))) continue;
    const r = P.map((p) => [p.x, -0.012, p.z]); sh.face(q > 0 ? r.reverse() : r, g);
    if (!j) continue; const k = noise(u, q * j); if (k < 0.3) continue;
    const s = u + (v - u) * noise(k, 3), o = q * (VERGE[j] + (VERGE[j + 1] - VERGE[j]) * (0.2 + 0.6 * noise(k, 5))), p = path.at(s, o); if (!free(p)) continue;
    const tree = k > 0.52, h = tree ? 3.2 + 2.6 * noise(k, 7) : 0.3, R = tree ? 1.7 + noise(k, 9) : 1.0, green = [0x4d7a34, 0x5d8a3a, 0x3f6d33, 0x76963f][Math.floor(noise(k, 11) * 4)];
    if (tree) sh.lathe([p.x, -0.1, p.z], 'y', [[0.24, 0], [0.16, 0.6], [0.12, h]], { c: 0x6b5340, r: 1 }, 6);
    for (let m = 0; m < (tree ? 3 : 2); m++) { const e = noise(k, 20 + m) * 6.28, d = m ? R * 0.6 : 0, z = R * (m ? 0.72 : 1), y = h + (m ? R * (0.1 + 0.5 * noise(k, 30 + m)) : 0.3); sh.lathe([p.x + Math.cos(e) * d, y - z * 0.6, p.z + Math.sin(e) * d], 'y', [[0, 0], [z * 0.8, z * 0.25], [z, z * 0.8], [z * 0.74, z * 1.35], [0, z * 1.65]], { c: green, r: 1 }, 8); }
  }
}
export function lineChunk(route, s0, s1, origin) {
  const path = route.line, sh = sceneryShape(), kit = sceneryShape(), T = [ACROSS.a, ACROSS.b], M = new THREE.Matrix4().makeTranslation(-origin[0], 0, -origin[1]), inside = (s) => s >= s0 && s < s1;
  sh.in(M, () => {
    for (const q of spans()) {
      const a = Math.max(q.a, s0), b = Math.min(q.b, s1); if (b <= a) continue;
      if (q.steel) girders(sh, path, a, b); else { const e = [EL.u0 - LINE.u0, EL.u1 - LINE.u0].filter((s) => s > a && s < b), c = [a, ...e, b]; for (let i = 0; i < c.length - 1; i++) deck(sh, path, c[i], c[i + 1], !platformSide((c[i] + c[i + 1]) / 2)); }
    }
    for (const c of columns()) if (inside(c.s)) column(sh, path, c, false);
    /* bank and level ground */
    const a = Math.max(BANK, s0); if (a < s1) {
      const g = { c: 0xffffff, r: 1, w: S.grass }, y = (s) => path.y(s); const n = Math.ceil((s1 - a) / 6);
      for (let i = 0; i < n; i++) {                                                     // the slope's foot moves out with its height
        const u = a + ((s1 - a) * i) / n, v = a + ((s1 - a) * (i + 1)) / n, F = (s, q) => { const h = Math.max(0, y(s) - 0.62), o = q * 5.0, w = q * (5.0 + h * 1.6 + 0.35); return [path.at(s, o), path.at(s, w), h]; };
        for (const q of [-1, 1]) { const [p0, w0, h0] = F(u, q), [p1, w1, h1] = F(v, q), r = [[p0.x, h0, p0.z], [p1.x, h1, p1.z], [w1.x, -0.04, w1.z], [w0.x, -0.04, w0.z]]; sh.face(q > 0 ? r.reverse() : r, g); }
      }
      sweep(sh, path, a, s1, [[[5.0, -0.62], [-5.0, -0.62], { c: 0x8c8375, r: 1, w: S.ballast }]]);
      sweep(sh, path, a, s1, [[[-4.55, -0.5], [-4.95, -0.5], CONC2], [[-4.95, -0.5], [-4.95, -0.64], CONC2], [[-4.55, -0.64], [-4.55, -0.5], CONC2]]);
      if (inside(BANK)) on(sh, path, BANK, 0, (p) => { sh.box(0.35, (p.y - 0.34) / 2, 0, 1.1, p.y - 0.34, 2 * E + 0.5, 0.05, CONC); for (const q of [-1, 1]) { const h = p.y - 0.34; sh.in(new THREE.Matrix4().makeRotationY(0).setPosition(0, 0, q * (E + 0.1)), () => sh.plate([[0, 0], [h * 1.55, 0], [0.5, h + 0.9], [0, h + 0.9]], -0.22, 0.22, CONC)); } }, true);
    }
    verge(sh, route, s0, s1);
    ballast(sh, path, s0, s1, T, null); rails(sh, path, s0, s1, T);
  });
  kit.in(M, () => {
    for (const q of spans()) if (q.steel) { const a = Math.max(q.a, s0), b = Math.min(q.b, s1); if (b > a) girderKit(kit, path, a, b); if (inside((q.a + q.b) / 2)) on(kit, path, (q.a + q.b) / 2, 0, () => { for (const z of [-1, 1]) { kit.box(0, -1.3, z * (E + 0.27), 9.4, 0.5, 0.05, 0.01, DARK); const r = [[-4.6, -1.52, z * (E + 0.3)], [4.6, -1.52, z * (E + 0.3)], [4.6, -1.08, z * (E + 0.3)], [-4.6, -1.08, z * (E + 0.3)]]; kit.face(z > 0 ? r : [r[1], r[0], r[3], r[2]], { t: 'low', r: 0.6, g: 0.1 }); } }); }
    for (const c of columns()) if (inside(c.s)) { const was = kit.tris; void was; columnKit(kit, path, c); }
    const P = masts(path.length); P.forEach((m, i) => { if (inside(m.s)) mast(kit, path, m, path.length); if (i && inside(P[i - 1].s)) wires(kit, path, P[i - 1].s, m.s); });
    lineside(kit, path, s0, s1);
    for (const q of [-1, 1]) for (let s = Math.ceil(s0 / 2.5) * 2.5; s < Math.min(s1, BANK); s += 2.5) if (!(q < 0 && platformSide(s))) { if (spans().some((k) => k.steel && s > k.a && s < k.b)) continue; on(kit, path, s, q * (E - 0.07), () => kit.box(0, 0.93, 0, 0.05, 0.32, 0.05, 0.004, STEEL)); }
    if (s0 < BANK) for (const q of [-1, 1]) for (const k of spans()) { const a = Math.max(k.a, s0), b = Math.min(k.b, s1); if (b <= a || k.steel) continue; for (const y of [0.95, 1.09]) for (const [u, v] of q < 0 ? cut(a, b) : [[a, b]]) { const n = Math.max(1, Math.ceil((v - u) / 6)); kit.tube(Array.from({ length: n + 1 }, (_, i) => pt(path, [u + ((v - u) * i) / n, q * (E - 0.07), y])), 0.022, STEEL, 6); } }
    /* a wire fence where anyone could walk onto the track */
    if (s1 > BANK) for (const q of [-1, 1]) for (let s = Math.max(BANK + 6, Math.ceil(s0 / 3) * 3); s < s1; s += 3) {
      const O = (t) => q * (q > 0 && t > 1600 ? 4.7 : 8.6 + Math.max(0, path.y(t) - 0.62) * 1.6), p = path.at(s, O(s)), r = path.at(Math.min(s + 3, path.length), O(s + 3)); if (s > path.length - 112) break; kit.box(p.x, 0.75, p.z, 0.07, 1.6, 0.07, 0.01, GREY); for (const y of [0.25, 0.6, 0.95, 1.3, 1.5]) kit.tube([[p.x, y, p.z], [r.x, y, r.z]], 0.008, STEEL, 3);
    }
  });
  return { struct: sh, kit, sleepers: sleepers(path, s0, s1, T, origin) };
}
const cut = (a, b) => { const p = EL.u0 - LINE.u0, q = EL.u1 - LINE.u0; return b <= p || a >= q ? [[a, b]] : [[a, p], [q, b]].filter(([u, v]) => v - u > 0.1); };
function columnKit(kit, path, p) {
  on(kit, path, p.s, 0, () => {
    const H = path.y(p.s) + soffit - 0.62; for (const o of p.o2 != null ? [p.o, p.o2] : [p.o]) {
      const w = p.first ? LEG.hu : p.o ? 0.8 : 0.95, d = p.first ? LEG.hv : p.o ? 0.62 : 0.8, q = 1.03, k = 0.2, ring = [[-w + k, -d], [w - k, -d], [w, -d + k], [w, d - k], [w - k, d], [-w + k, d], [-w, d - k], [-w, -d + k]];
      ring.forEach(([a, b], i) => { const [c, e] = ring[(i + 1) % 8]; kit.face([[c * q, 0.75, o + e * q], [a * q, 0.75, o + b * q], [a * q, 1.35, o + b * q], [c * q, 1.35, o + e * q]], i % 2 ? { c: 0xf0c011, r: 0.6 } : { t: 'hazard', r: 0.6 }); });
      kit.tube([[w + 0.09, 0.3, o + 0.1], [w + 0.09, H - 0.5, o + 0.1], [w + 0.09, H + 0.2, o + 0.5]], 0.055, GREY, 8, 0.2); for (let y = 1.6; y < H - 0.6; y += 1.7) kit.box(w + 0.08, y, o + 0.1, 0.14, 0.05, 0.2, 0.01, DARK);
      if (H > 2.8) { kit.box(-w - 0.1, 1.9, o, 0.18, 0.7, 0.4, 0.02, GREY); kit.box(0, 2.5, o + d + 0.012, 0.44, 0.26, 0.02, 0.005, WHITE); }
    }
    for (const z of [-2.1, 2.1]) for (const x of [-0.42, 0.42]) kit.box(x, H + 0.65, z, 0.4, 0.1, 0.5, 0.01, DARK);
    if (H > 4) { kit.box(1.4, H + 0.55, 1.2, 1.3, 0.1, 0.2, 0.02, GREY); kit.box(1.4, H + 0.49, 1.2, 1.2, 0.03, 0.14, 0, { c: 0xfff1d6, g: 2 }); }      // light for the street below
  }, true);
}

/* ------------------------------------------------------------------ the metro */
const LAMP = 9;
/** Light in the tunnel at s, y above the rail, side: pools under each lamp. */
const pool = (s, y, o) => { const d = ((s % LAMP) + LAMP) % LAMP - LAMP / 2; return 0.05 + 0.62 / (1 + d * d * 0.35 + (y - 3.0) ** 2 * 0.16 + (o + 2.2) ** 2 * 0.12); };
export function tunnelChunk(route, s0, s1, origin, { stub = null } = {}) {
  const halls = route.stops.metro.slice(0, 2).map((s) => [s - HALL.hx, s + HALL.hx]), inHall = (s) => halls.some(([p, q]) => s > p - 0.01 && s < q + 0.01);
  const cuts = [s0, ...halls.flat().filter((s) => s > s0 && s < s1), s1], bores = cuts.slice(1).map((q, i) => [cuts[i], q]).filter(([p, q]) => !inHall((p + q) / 2));
  const path = route.metro, sh = sceneryShape(), M = new THREE.Matrix4().makeTranslation(-origin[0], 0, -origin[1]);
  const ring = [[2.5, -0.55], [2.5, 1.6], [2.42, 2.5], [2.1, 3.35], [1.5, 3.98], [0.75, 4.3], [-0.75, 4.3], [-1.5, 3.98], [-2.1, 3.35], [-2.42, 2.5], [-2.5, 1.6], [-2.5, -0.55]].reverse();
  sh.in(M, () => {
    const secs = ring.slice(0, -1).map((p, i) => { const q = ring[i + 1], y = (p[1] + q[1]) / 2, o = (p[0] + q[0]) / 2; return [q, p, (s) => ({ c: 0x8f8a80, r: 0.9, w: S.conc, g: pool(s, y, o) })]; });
    for (const [p0, p1] of bores) sweep(sh, path, p0, p1, secs.map(([p, q, l]) => [q, p, l]).map(([p, q, l]) => [p, q, l]).map(([p, q, l]) => (inward(p, q) ? [p, q, l] : [q, p, l])), { step: 1.5 });
    sweep(sh, path, s0, s1, [[[2.5, -0.27], [-2.5, -0.27], (s) => ({ c: 0x57524a, r: 1, w: S.ballast, g: pool(s, 0, 0) * 1.2 })], [[-1.62, 0.35], [-2.5, 0.35], (s) => ({ c: 0x9b968c, w: S.conc, g: pool(s, 0.4, -2) * 1.3 })], [[-1.62, -0.27], [-1.62, 0.35], (s) => ({ c: 0x8b867c, w: S.conc, g: pool(s, 0, -1.6) })]], { step: 1.5 });
    for (const g of [-GAUGE, GAUGE]) sweep(sh, path, s0, s1, railAt(g).map(([p, q, l]) => [p, q, { ...l, g: l === HEAD ? 0.55 : 0.2, m: 0 }]), { step: 6 });
    sweep(sh, path, s0, s1, [[[1.62, 0.12], [1.42, 0.12], { c: 0xd9a916, g: 0.3 }], [[1.42, 0.12], [1.42, -0.02], { c: 0xb98f12, g: 0.25 }], [[1.6, 0.02], [1.6, 0.12], { c: 0x9a7710, g: 0.2 }]], { step: 6 });      // the live rail under its cover
    for (let s = Math.ceil(s0 / 3) * 3; s < s1; s += 3) if (!inHall(s)) sweep(sh, path, s, Math.min(s + 0.22, s1), ring.slice(0, -1).map((p, i) => { const q = ring[i + 1], k = (z) => [z[0] * 0.955, z[1] > 1.6 ? 1.6 + (z[1] - 1.6) * 0.965 : z[1]], a = k(p), b = k(q), l = { c: 0x6d6a63, r: 0.8, g: pool(s, (p[1] + q[1]) / 2, p[0]) * 0.85 }; return inward(a, b) ? [a, b, l] : [b, a, l]; }), { step: 3 });
    for (let s = Math.ceil(s0 / LAMP) * LAMP + LAMP / 2; s < s1; s += LAMP) if (!inHall(s)) on(sh, path, s, 0, () => { sh.box(0, 3.0, -2.2, 1.1, 0.12, 0.14, 0.02, { c: 0xfff3d8, g: 2.4 }); sh.box(0, 3.0, -2.29, 1.24, 0.2, 0.1, 0.02, { c: 0x4a4d4e, g: 0.4 }); if (Math.round(s / LAMP) % 4 === 0) { sh.box(0, 1.9, -2.38, 0.5, 0.3, 0.03, 0.005, { c: 0x118a4a, g: 1.4 }); sh.box(0, 1.55, 2.38, 0.6, 0.9, 0.18, 0.03, { c: 0x7a8288, g: 0.3 }); } });
    for (const [y, r, c] of [[1.25, 0.045, 0x1b1d1f], [1.42, 0.045, 0x24272a], [1.6, 0.03, 0x8a2a1e], [1.76, 0.045, 0x1b1d1f]]) for (const [p0, p1] of bores) { const n = Math.ceil((p1 - p0) / 3); sh.tube(Array.from({ length: n + 1 }, (_, i) => { const s = p0 + ((p1 - p0) * i) / n; return pt(path, [s, 2.36, y - 0.045 * Math.abs(Math.sin((s / 3) * Math.PI))]); }), r, { c, g: 0.3, r: 0.6 }, 5); }
    for (let s = Math.ceil(s0 / 1.28) * 1.28; s < s1; s += 1.28) on(sh, path, s, 0, () => { const g = pool(s, 0, 0) * 1.2; sh.face([[-0.14, -0.16, 1.2], [0.14, -0.16, 1.2], [0.14, -0.16, -1.2], [-0.14, -0.16, -1.2]], { c: 0x908b81, w: S.conc, g }); });
    if (stub !== null) on(sh, path, stub, 0, () => { const r = [[0, -0.6, -2.6], [0, -0.6, 2.6], [0, 4.4, 2.6], [0, 4.4, -2.6]]; sh.face(stub < 100 ? r.reverse() : r, { c: 0x050505, g: 0.02 }); });
  });
  return sh;
}
/** Does the strip p -> q look towards the middle of the tunnel? */
const inward = (p, q) => { const ny = -(q[0] - p[0]), nz = q[1] - p[1], my = 1.8 - (p[1] + q[1]) / 2, mz = -(p[0] + q[0]) / 2; return ny * my + nz * mz > 0; };

/** Open air: the cutting, its walls and portal, then the metro's own track to the terminus. */
export function metroChunk(route, s0, s1, origin) {
  const path = route.metro, { a, b } = trench(path), sh = sceneryShape(), kit = sceneryShape(), M = new THREE.Matrix4().makeTranslation(-origin[0], 0, -origin[1]), u = Math.max(a, s0), v = Math.min(b, s1);
  sh.in(M, () => {
    if (v > u) {
      const w = 2.7, coping = { c: 0xd3cfc4, r: 0.8, w: S.conc }, n = Math.ceil((v - u) / 3), H = (s) => 0.75 - 0.35 * Math.min(1, Math.max(0, (s - b + 12) / 12));
      for (let i = 0; i < n; i++) { const p = u + ((v - u) * i) / n, q = u + ((v - u) * (i + 1)) / n; for (const k of [-1, 1]) { const A = path.at(p, k * w), B = path.at(q, k * w), C2 = path.at(p, k * (w + 0.45)), D = path.at(q, k * (w + 0.45)), h0 = H(p), h1 = H(q), f = (r, o) => sh.face(k > 0 ? r : r.reverse(), o); f([[B.x, B.y - 0.6, B.z], [A.x, A.y - 0.6, A.z], [A.x, h0, A.z], [B.x, h1, B.z]], CONC); f([[C2.x, -0.1, C2.z], [D.x, -0.1, D.z], [D.x, h1, D.z], [C2.x, h0, C2.z]], CONC); f([[A.x, h0, A.z], [C2.x, h0, C2.z], [D.x, h1, D.z], [B.x, h1, B.z]], coping); } }
      ballast(sh, path, u, v, [0], w);
    }
    if (a >= s0 && a < s1) on(sh, path, a, 0, (p) => {                                     // the portal
      const y = -p.y, o = [[-3.6, -0.7], [3.6, -0.7], [3.6, y + 1.5], [-3.6, y + 1.5]], hole = [[2.5, -0.65], [2.5, 1.6], [2.1, 3.35], [1.5, 3.98], [0.75, 4.3], [-0.75, 4.3], [-1.5, 3.98], [-2.1, 3.35], [-2.5, 1.6], [-2.5, -0.65]];
      sh.in(new THREE.Matrix4().makeRotationY(-Math.PI / 2), () => sh.plate(o.map(([z, h]) => [z, h]), -0.05, 0.7, CONC, [hole])); sh.box(0.1, y + 1.55, 0, 1.1, 0.24, 7.6, 0.04, { c: 0xd3cfc4, w: S.conc });
    });
    const g0 = Math.max(b, s0); if (g0 < s1) ballast(sh, path, g0, s1, [0], null);
    if (s1 > a) rails(sh, path, Math.max(a, s0), s1, [0]);
    const t0 = Math.max(a, s0); if (t0 < s1) sweep(sh, path, t0, Math.min(s1, path.length - 4), [[[1.62, 0.14], [1.4, 0.14], { c: 0xe0b013, r: 0.5 }], [[1.4, 0.14], [1.4, 0.0], { c: 0xc99c0f, r: 0.5 }], [[1.62, 0.0], [1.62, 0.14], { c: 0xc99c0f, r: 0.5 }]]);
  });
  kit.in(M, () => {
    if (a >= s0 && a < s1) on(kit, path, a, 0, (p) => { const y = -p.y; kit.box(0.78, y + 0.86, 0, 0.08, 0.9, 5.4, 0.02, DARK); kit.face([[0.83, y + 0.5, 2.6], [0.83, y + 0.5, -2.6], [0.83, y + 1.22, -2.6], [0.83, y + 1.22, 2.6]], { t: 'metHS', g: 0.9 }); for (const q of [-1, 1]) { kit.box(1.2, 3.6, q * 2.55, 0.5, 0.12, 0.2, 0.02, { c: 0xfff3d8, g: 2 }); } });
    for (let s = Math.ceil(Math.max(u, s0) / 2) * 2; s < v; s += 2) for (const q of [-1, 1]) { const A = path.at(s, q * 2.92), B = path.at(Math.min(s + 2, v), q * 2.92); kit.box(A.x, 1.15, A.z, 0.05, 0.9, 0.05, 0.004, GREEN); for (const y of [0.95, 1.25, 1.58]) kit.tube([[A.x, y, A.z], [B.x, y, B.z]], 0.02, GREEN, 5); if (Math.round(s / 2) % 6 === 0) on(kit, path, s, q * 2.62, (p) => { kit.box(0, 2.4 - 0, 0, 0.3, 0.22, 0.1, 0.02, { c: 0xfff3d8, g: p.y < -1.6 ? 1.6 : 0.4 }); kit.tube([[0, -0.4, 0], [0, 2.3, 0]], 0.03, GREY, 5); }); }
    if (s1 > b) for (let s = Math.max(b, Math.ceil(s0 / 3) * 3); s < Math.min(s1, path.length - 112); s += 3) { const p = path.at(s, 3.4), r = path.at(s + 3, 3.4); kit.box(p.x, 0.75, p.z, 0.07, 1.6, 0.07, 0.01, GREY); for (const y of [0.25, 0.6, 0.95, 1.3, 1.5]) kit.tube([[p.x, y, p.z], [r.x, y, r.z]], 0.008, STEEL, 3); }
  });
  void PORTAL; return { struct: sh, kit, sleepers: sleepers(path, Math.max(a, s0), Math.max(s1, a), [0], origin) };
}
