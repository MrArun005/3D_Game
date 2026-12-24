import { mulberry32 } from '../core/rng.js';
import { Kit, STEEL, DARK, WHITE } from './railParts.js';
import { SITE as S } from './railSiteLook.js';

/**
 * Halstead Sands: the hotels on the front (2026-12-24). Pastel plaster, round corners, a brow over every row of windows, a fin with the name in
 * neon: the seaside deco of warm coasts, all of it built here. No house, name or sign is a real one.
 *
 * Everything lies in the frame of the terminus (railPlan.js SANDS): u along the track, v to the sea. HOTELS are plots: the middle of the front,
 * the way it looks, width, depth, storeys. The front stands on z = 0 of its own frame and looks to +z; the terrace is in front of it.
 */
const BEND = -25.8, SLOPE = 0.1517, TURN = Math.atan(SLOPE), PAVE = 0.22;
/** Where the promenade's landward kerb runs, u -> v. */
export const kerb = (u) => 39.9 - Math.max(0, u - BEND) * SLOPE;
const TERRACE = 4.4, DEPTH = 15.2;
const PAINT = { pink: 0xf3b3ae, mint: 0xa6dcc6, lemon: 0xf6e2a0, sky: 0xa6d2ea, peach: 0xf7c79c, lilac: 0xcdbce6, cream: 0xf5ead2, aqua: 0x8fd4d6, coral: 0xf0917f };
const NEON = { pink: 0xff3f8e, blue: 0x35c4ff, mint: 0x3dffc0, gold: 0xffb52e, violet: 0xa765ff, red: 0xff4a3a };
/* u: the middle of the front. kind: fin (a tower in the middle), blade (a sign out over the pavement), liner (big round corners, ship's rails), ziggurat (a stepped top with portholes) */
const ROW = [
  [-246, 21, 4, 'liner', 'mint', 'gold', 'THE MARISOL'], [-222.5, 18, 6, 'fin', 'lemon', 'blue', 'DOLFINO'], [-199.5, 20, 3, 'ziggurat', 'lilac', 'pink', 'CASA ALBA'], [-176, 19, 5, 'blade', 'peach', 'mint', 'SANDPIPER'], [-153, 20, 4, 'fin', 'sky', 'red', 'THE LUMEN'],
  [-129, 21, 5, 'ziggurat', 'coral', 'gold', 'CORAL HOUSE'], [-104.5, 20, 4, 'fin', 'aqua', 'pink', 'FLAMINGO ROW'], [-81, 19, 6, 'blade', 'cream', 'red', 'SEABIRD'], [-56, 23, 4, 'liner', 'pink', 'blue', 'THE HALCYON'], [-31, 19, 5, 'fin', 'mint', 'pink', 'LA PALOMA'], [-6.5, 22, 4, 'ziggurat', 'lemon', 'violet', 'BLUE HERON'], [15.2 - 0.9, 10.5, 3, 'blade', 'sky', 'gold', 'CAFE SOL'],
  [60, 21, 5, 'liner', 'peach', 'blue', 'THE MERIDIAN'], [84, 19, 4, 'fin', 'lilac', 'mint', 'VILLA LUNA'], [107.5, 20, 6, 'ziggurat', 'aqua', 'pink', 'SUNDOWNER'], [131, 19, 4, 'blade', 'pink', 'gold', 'EL CORAZON'],
];
export const HOTELS = ROW.map(([u, w, floors, kind, paint, neon, name], i) => { const bent = u > BEND, a = bent ? -TURN : 0, v = kerb(u) - TERRACE; return { u, v, a, w, d: DEPTH, floors, kind, paint: PAINT[paint], neon: NEON[neon], name, i, h: 4.5 + (floors - 1) * 3.25 }; });
/** What you walk into: { u, v (the middle), hw, hd, a, h }. */
export const hotelSolids = () => HOTELS.map((q) => { const c = Math.cos(q.a), s = Math.sin(q.a); return { u: q.u + (s * q.d) / 2, v: q.v - (c * q.d) / 2, hw: q.w / 2, hd: q.d / 2, a: q.a, h: q.h + 1 }; });
/** Is this spot (u, v) on the hotels' ground? Other people's furniture and houses keep off it. */
export const onFront = (u, v, pad = 0) => u > -258 - pad && u < 142 + pad && v > kerb(u) - TERRACE - DEPTH - 2 - pad && v < kerb(u) + pad;

/* ------------------------------------------------------------- neon writing */
const A1 = (cx, cy, rx, ry, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const O = A1(0.3, 0.5, 0.3, 0.5, 90, 450, 16), LET = {
  A: [[[0, 0], [0.3, 1], [0.6, 0]], [[0.12, 0.36], [0.48, 0.36]]], B: [[[0, 0], [0, 1], ...A1(0.28, 0.76, 0.26, 0.24, 90, -90), [0, 0.52]], [...[[0.28, 0.52]], ...A1(0.3, 0.26, 0.28, 0.26, 90, -90), [0, 0]]], C: [A1(0.32, 0.5, 0.32, 0.5, 48, 312, 14)], D: [[[0, 0], [0, 1], ...A1(0.2, 0.5, 0.4, 0.5, 90, -90, 12), [0, 0]]],
  E: [[[0.52, 1], [0, 1], [0, 0], [0.52, 0]], [[0, 0.52], [0.42, 0.52]]], F: [[[0.52, 1], [0, 1], [0, 0]], [[0, 0.52], [0.42, 0.52]]], G: [[...A1(0.32, 0.5, 0.32, 0.5, 48, 335, 14), [0.62, 0.46], [0.36, 0.46]]], H: [[[0, 0], [0, 1]], [[0.56, 0], [0.56, 1]], [[0, 0.52], [0.56, 0.52]]], I: [[[0.05, 0], [0.05, 1]]],
  L: [[[0, 1], [0, 0], [0.5, 0]]], M: [[[0, 0], [0, 1], [0.36, 0.3], [0.72, 1], [0.72, 0]]], N: [[[0, 0], [0, 1], [0.58, 0], [0.58, 1]]], O: [O], P: [[[0, 0], [0, 1], ...A1(0.28, 0.73, 0.28, 0.27, 90, -90), [0, 0.46]]], R: [[[0, 0], [0, 1], ...A1(0.28, 0.73, 0.28, 0.27, 90, -90), [0, 0.46]], [[0.24, 0.46], [0.56, 0]]],
  S: [[...A1(0.28, 0.75, 0.27, 0.25, 35, 270, 9), ...A1(0.28, 0.25, 0.28, 0.25, 90, -145, 9)]], T: [[[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]], U: [[[0, 1], ...A1(0.29, 0.29, 0.29, 0.29, 180, 360, 9), [0.58, 1]]], V: [[[0, 1], [0.3, 0], [0.6, 1]]], W: [[[0, 1], [0.2, 0], [0.42, 0.8], [0.64, 0], [0.84, 1]]], Z: [[[0, 1], [0.56, 1], [0, 0], [0.56, 0]]], X: [[[0, 0], [0.56, 1]], [[0, 1], [0.56, 0]]], Y: [[[0, 1], [0.3, 0.5], [0.6, 1]], [[0.3, 0.5], [0.3, 0]]], K: [[[0, 0], [0, 1]], [[0.54, 1], [0, 0.42]], [[0.2, 0.6], [0.56, 0]]],
  ' ': [],
};
const wide = (ch) => (ch === ' ' ? 0.34 : Math.max(...LET[ch].flat().map((p) => p[0]))), GAP = 0.2;
export const lettersWide = (t, h) => ([...t].reduce((s, c) => s + wide(c) + GAP, 0) - GAP) * h;
/** A name in tubes h metres high, the middle of its foot at (x, y), standing out from z; `down`: one letter under the other. */
export function neon(k, t, x, y, z, h, colour, { down = false } = {}) {
  const L = [...t], step = h * 1.3; let at = x - lettersWide(t, h) / 2, top = y;
  for (const c of L) {
    const w = wide(c) * h, X = down ? x - w / 2 : at, Y = down ? top - h : y;
    for (const line of LET[c]) { const e = line.length < 6 ? h * 0.07 : 0, p = (d) => line.map(([a, b]) => [X + a * h, Y + b * h, z + d]); k.tube(p(0), h * 0.095, { c: colour, k: 0.55, r: 0.4 }, 6, e, true); k.tube(p(h * 0.105), h * 0.042, { c: colour, g: 3.6, r: 0.3 }, 6, e, true); }
    at += w + GAP * h; top -= c === ' ' ? step * 0.5 : step;
  }
}
/** A plain tube of light. */
const glow = (k, pts, colour, r = 0.03) => k.tube(pts, r, { c: colour, g: 3, r: 0.3 }, 5);

/* ------------------------------------------------------------- the building */
/** The outline from the back left round the front to the back right: [x, z, nx, nz, s], corners of radius r in n steps. */
function outline(W, D, r, n = 8) {
  const p = [[-W / 2, -D, -1, 0]]; for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n) * -Math.PI / 2; p.push([-W / 2 + r + r * Math.cos(a), -r + r * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 - (i / n) * Math.PI / 2; p.push([W / 2 - r + r * Math.cos(a), -r + r * Math.sin(a), Math.cos(a), Math.sin(a)]); } p.push([W / 2, -D, 1, 0]); return p;
}
/** A band of wall along the outline, pushed out by `d`. */
function band(k, P, y0, y1, d, o) {
  const v = P.map(([x, z, a, b], i) => { const n = [a, 0, b]; return [k.vert([x + a * d, y0, z + b * d], n, [i, 0], o), k.vert([x + a * d, y1, z + b * d], n, [i, 1], o)]; });
  for (let i = 0; i < v.length - 1; i++) { k.tri(v[i][0], v[i + 1][0], v[i + 1][1]); k.tri(v[i][0], v[i + 1][1], v[i][1]); }
}
/** The flat ring between two distances from the outline, up or down. */
function ring(k, P, y, d0, d1, up, o) {
  const n = [0, up, 0], v = P.map(([x, z, a, b]) => [k.vert([x + a * d0, y, z + b * d0], n, null, o), k.vert([x + a * d1, y, z + b * d1], n, null, o)]);
  for (let i = 0; i < v.length - 1; i++) { const [a, b] = v[i], [c, d] = v[i + 1]; if (up > 0) { k.tri(a, b, d); k.tri(a, d, c); } else { k.tri(a, d, b); k.tri(a, c, d); } }
}
const brow = (k, P, y, out, h, o) => { band(k, P, y, y + h, out, o); ring(k, P, y + h, 0, out, 1, o); ring(k, P, y, 0, out, -1, { ...o, k: 0.72 }); };
const roof = (k, W, D, r, y, o) => { const P = outline(W, D, r), c = k.vert([0, y, -D / 2], [0, 1, 0], null, o), v = P.map(([x, z]) => k.vert([x, y, z], [0, 1, 0], null, o)); for (let i = 0; i < v.length - 1; i++) k.tri(c, v[i], v[i + 1]); k.tri(c, v.at(-1), v[0]); };
const pane = (rnd) => { const q = rnd(); return q < 0.34 ? { c: [0xffd9a0, 0xffe6bd, 0xffcf8a][Math.floor(rnd() * 3)], g: 0.5, r: 0.2 } : { c: [0x27454f, 0x1f3a45, 0x2e505a][Math.floor(rnd() * 3)], r: 0.06, m: 0.25 }; };
const FR = { c: 0xf8f6ef, r: 0.45 };

/** A flat wall from x0 to x1 on z = 0 with openings [x, w, y0, y1, round?] cut in: reveals, frames, glass, a curtain or a lamp behind some. */
function wall(k, x0, x1, y0, y1, holes, o, rnd, deep = 0.17) {
  const H = holes.filter((h) => h[0] - h[1] / 2 > x0 && h[0] + h[1] / 2 < x1), X = [...new Set([x0, x1, ...H.flatMap((h) => [h[0] - h[1] / 2, h[0] + h[1] / 2])])].sort((a, b) => a - b), Y = [...new Set([y0, y1, ...H.flatMap((h) => [h[2], h[3]])])].sort((a, b) => a - b);
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) { const mx = (X[i] + X[i + 1]) / 2, my = (Y[j] + Y[j + 1]) / 2; if (!H.some((h) => Math.abs(mx - h[0]) < h[1] / 2 && my > h[2] && my < h[3])) k.wall(X[i], X[i + 1], Y[j], Y[j + 1], 0, o); }
  for (const [x, w, a, b, g] of H) {
    const l = x - w / 2, r = x + w / 2, d = -deep, q = { ...o, k: 0.8 }; k.face([[l, a, 0], [l, a, d], [l, b, d], [l, b, 0]], q); k.face([[r, a, 0], [r, a, d], [r, b, d], [r, b, 0]].reverse(), q); k.face([[l, a, 0], [r, a, 0], [r, a, d], [l, a, d]], { ...FR }); k.face([[l, b, d], [r, b, d], [r, b, 0], [l, b, 0]], { ...o, k: 0.6 });
    const p = g ?? pane(rnd), z = d + 0.01, f = 0.055, n = Math.max(1, Math.round(w / 0.95)); k.wall(l, r, a, b, d, p);
    if (!p.g && rnd() < 0.55) { const s = rnd() < 0.5 ? 1 : -1, cw = w * (0.2 + rnd() * 0.22), e = s > 0 ? r : l; k.wall(Math.min(e, e - s * cw), Math.max(e, e - s * cw), a, b, d + 0.004, { c: 0x9fa79f, r: 0.9 }); }
    k.box(x, a + f / 2, z, w, f, 0.06, 0, FR); k.box(x, b - f / 2, z, w, f, 0.06, 0, FR); for (let i = 0; i <= n; i++) k.box(l + (w * i) / n + (i === 0 ? f / 2 : i === n ? -f / 2 : 0), (a + b) / 2, z, f, b - a, 0.06, 0, FR); k.box(x, a + (b - a) * 0.72, z, w, 0.04, 0.05, 0, FR);
  }
}
/** The window that goes round a corner: glass that follows it, thin bars. */
function corner(k, P, y0, y1, p) {
  band(k, P, y0, y1, -0.1, p); ring(k, P, y0, -0.12, 0, 1, FR); ring(k, P, y1, -0.12, 0, -1, FR); band(k, P, y0, y0 + 0.05, -0.05, FR); band(k, P, y1 - 0.05, y1, -0.05, FR);
  for (let i = 0; i < P.length; i += 2) { const [x, z, a, b] = P[i]; k.put(x - a * 0.07, (y0 + y1) / 2, z - b * 0.07, Math.atan2(b, a), () => k.box(0, 0, 0, 0.07, y1 - y0, 0.05, 0, FR)); }
}

/** One hotel. `k` takes what is seen from afar, `t` the small things. */
export function hotel(k, t, q) {
  const { w: W, d: D, floors: n, kind, name } = q, rnd = mulberry32(977 + q.i * 131), o = { c: q.paint, r: 0.82 }, trim = { c: 0xfbf8f0, r: 0.6 }, deepC = { c: [0x2f8f93, 0xd9695c, 0x3c6ea8, 0xe08a4a][q.i % 4], r: 0.6 };
  const r = kind === 'liner' ? 4.2 : kind === 'blade' ? 1.6 : 1.0, P = outline(W, D, r), G = 4.5, F = 3.25, top = G + (n - 1) * F, CL = P.slice(1, 10), CR = P.slice(10, 19), flat = W / 2 - r, fin = kind === 'fin' ? 2.1 : kind === 'ziggurat' ? 2.6 : 0;
  const bays = Math.max(2, Math.round((flat - fin) / 2.6)), pitch = (flat - fin) / bays, wide = pitch - (kind === 'liner' ? 0.35 : 0.85), front = []; for (const s of [-1, 1]) for (let i = 0; i < bays; i++) front.push(s * (fin + (i + 0.5) * pitch));
  /* the ground floor: glass doors and shop windows behind a terrace */
  const warm = { c: 0xffdca6, g: 0.55, r: 0.15 }, doorAt = kind === 'blade' ? front[0] : 0;
  wall(k, -flat, flat, PAVE, G, [...(fin || kind === 'liner' ? [[0, 2.5, PAVE + 0.04, 2.95, warm]] : []), ...front.map((x) => [x, Math.min(pitch - 0.5, 2.5), x === doorAt ? PAVE + 0.04 : 0.95, 2.95, x === doorAt ? warm : rnd() < 0.7 ? { ...warm, g: 0.4 } : undefined])], { ...o, c: 0xfaf4e6 }, rnd);
  for (const C of [CL, CR]) { band(k, C, PAVE, 0.95, 0, { ...o, c: 0xfaf4e6 }); corner(k, C, 0.95, 2.95, { ...warm, g: 0.35 }); band(k, C, 2.95, G, 0, { ...o, c: 0xfaf4e6 }); }
  /* the storeys */
  for (let f = 1; f < n; f++) {
    const y = G + (f - 1) * F, a = y + 0.95, b = y + 2.45; wall(k, -flat, flat, y, y + F, front.map((x) => [x, wide, a, b]), o, rnd); const cp = pane(rnd), cq = pane(rnd);
    for (const [C, p] of [[CL, cp], [CR, cq]]) { if (r > 1.2) { band(k, C, y, a, 0, o); corner(k, C, a, b, p); band(k, C, b, y + F, 0, o); } else band(k, C, y, y + F, 0, o); }
    /* the brow, and a painted line under the sills */
    if (r > 1.2) brow(k, P, b + 0.1, 0.55, 0.13, trim); else for (const s of [-1, 1]) { const x0 = s > 0 ? fin + 0.15 : -flat, x1 = s > 0 ? flat : -fin - 0.15; k.box((x0 + x1) / 2, b + 0.17, 0.27, x1 - x0, 0.13, 0.55, 0.03, trim); }
    band(k, P, a - 0.28, a - 0.16, 0.03, { ...deepC }); if (kind === 'liner') band(k, P, a - 0.5, a - 0.38, 0.03, deepC);
  }
  /* sides and back: plainer, still with windows */
  const len = D - r, sideHoles = (y0) => Array.from({ length: 4 }, (_, i) => [(i - 1.5) * (len / 4.3), 1.25, y0 + 0.95, y0 + 2.45]);
  for (const s of [-1, 1]) k.put((s * W) / 2, 0, -r - len / 2, s > 0 ? 'X' : 'x', () => { wall(k, -len / 2, len / 2, 0, G, sideHoles(0.4), { ...o, c: 0xfaf4e6 }, rnd); for (let f = 1; f < n; f++) { const y = G + (f - 1) * F; wall(k, -len / 2, len / 2, y, y + F, sideHoles(y), o, rnd); if (r <= 1.2) for (const h of sideHoles(y)) k.box(h[0], h[3] + 0.17, 0.16, 1.7, 0.1, 0.34, 0, trim); } });
  k.put(0, 0, -D, 'z', () => { for (let f = 0; f < n; f++) { const y = f ? G + (f - 1) * F : 0, y1 = G + f * F, m = Math.floor(W / 3.2); wall(k, -W / 2, W / 2, y, y1, Array.from({ length: m }, (_, i) => [(i - (m - 1) / 2) * 3.1, 1.15, y + 1.0, y + 2.4]), { ...o, k: 0.94 }, rnd); } for (const x of [-W / 2 + 0.6, W / 2 - 0.6]) k.tube([[x, 0.1, 0.09], [x, top, 0.09]], 0.06, FR, 6); });
  /* the parapet: three lines round it, stepped up in the middle */
  const PH = 1.05; band(k, P, top, top + PH, 0, o); for (const [y, h] of [[0.12, 0.1], [0.34, 0.1], [0.56, 0.1]]) { band(k, P, top + y, top + y + h, 0.05, deepC); ring(k, P, top + y + h, 0, 0.05, 1, deepC); }
  brow(k, P, top + PH - 0.02, 0.14, 0.12, trim); band(k, [...P].reverse().map(([x, z, a, b]) => [x - a * 0.28, z - b * 0.28, -a, -b]), top + 0.1, top + PH + 0.1, 0, { ...o, k: 0.85 }); ring(k, P, top + PH + 0.1, -0.28, 0.14, 1, trim); k.put(0, 0, -D, 'z', () => { k.box(0, top + PH / 2 + 0.05, -0.14, W, PH + 0.1, 0.28, 0.02, o); });
  roof(k, W, D, r, top + 0.12, { c: 0xc9c2b4, r: 0.95, w: S.conc }); { const line = P.slice(1, 19).map(([x, z, a, b]) => [x + a * 0.2, top + PH + 0.16, z + b * 0.2]); glow(k, line, q.neon, 0.035); }
  if (fin) {                                                                                  // the tower in the middle, fluted, stepped at the top
    const h = kind === 'fin' ? top + 4.6 : top + 2.3, hw = fin; k.box(0, (G + h) / 2 - 0.35, -0.6, 2 * hw, h - G + 0.7, 1.9, 0.05, o); k.box(0, G - 0.62, 0.1, 2 * hw + 0.2, 0.18, 1.0, 0.03, trim);
    const ribs = kind === 'fin' ? 5 : 0; for (let i = 0; i < ribs; i++) { const x = (i - (ribs - 1) / 2) * (1.7 * hw) / ribs; k.box(x, (G + h) / 2, 0.42, 0.2, h - G - 0.5, 0.2, 0.05, trim); }
    if (kind === 'fin') { for (const [i, s] of [0.74, 0.5, 0.26].entries()) k.box(0, h + 0.3 + i * 0.6, -0.6, 2 * hw * s, 0.62, 1.9 * (s + 0.12), 0.05, i % 2 ? trim : o); k.tube([[0, h + 1.8, -0.6], [0, h + 5.2, -0.6]], (u) => 0.07 - 0.045 * u, STEEL, 8, 0, true); glow(k, [[-hw - 0.05, G + 0.2, 0.42], [-hw - 0.05, h - 0.1, 0.42]], q.neon, 0.04); glow(k, [[hw + 0.05, G + 0.2, 0.42], [hw + 0.05, h - 0.1, 0.42]], q.neon, 0.04); }
    else { for (const [i, s] of [1.9, 1.45].entries()) { k.box(0, top + 0.95 + i * 0.42, -0.62 + i * 0.05, 2 * hw * s, 1.9 + i * 0.84, 1.5, 0.05, o); k.box(0, top + 1.93 + i * 0.84, -0.62 + i * 0.05, 2 * hw * s + 0.16, 0.1, 1.66, 0.03, trim); } k.box(0, h + 0.05, -0.6, 2 * hw + 0.2, 0.14, 2.1, 0.03, trim); for (const e of [-1, 1]) glow(k, [[e * (hw + 0.05), G + 0.2, 0.38], [e * (hw + 0.05), h - 0.1, 0.38]], q.neon, 0.035); for (let f = 1; f < n; f++) { const y = G + (f - 0.5) * F; k.lathe([0, y, 0.34], 'z', [[0.95, 0], [0.95, 0.12], [0.72, 0.12], [0.72, 0.04]], trim, 26); k.lathe([0, y, 0.34], 'z', [[0.72, 0.04], [0, 0.041]], pane(rnd), 26); k.box(0, y, 0.4, 0.05, 1.44, 0.05, 0, FR); k.box(0, y, 0.4, 1.44, 0.05, 0.05, 0, FR); } }
  }
  /* the name */
  const LH = Math.min(1.25, (W - 2.4) / lettersWide(name, 1)), stand = (y, z, h) => { for (const e of [0.18, 0.82]) k.box(0, y + h * e, z - 0.16, lettersWide(name, h) + 0.3, 0.05, 0.05, 0, DARK); };
  if (kind === 'fin' || kind === 'blade') { const N = name.replace('THE ', ''), L = [...N].length, h = Math.min(0.95, (top - G + 1.6) / (L * 1.32)), hh = L * h * 1.3 + 0.7, y1 = top + 1.4, z0 = kind === 'fin' ? 0.62 : 0, x = kind === 'fin' ? 0 : -flat + 0.3;
    k.put(x, 0, z0, 'Z', () => { const wd = h * 1.0 + 0.5; k.box(0, y1 - hh / 2, 0.16 + wd / 2, 0.34, hh, wd, 0.06, { c: 0x14323c, r: 0.45 }); for (const y of [y1 - 0.6, y1 - hh + 0.6]) k.bar([0, y, -0.2], [0, y, 0.3], 0.05, STEEL, 6); for (const [f, s] of [['X', 1], ['x', -1]]) k.put(s * 0.17, 0, 0.16 + wd / 2, f, () => { neon(k, N, 0, y1 - 0.38, 0.05, h, q.neon, { down: true }); glow(k, [[-wd / 2 + 0.08, y1 - hh + 0.1, 0.03], [wd / 2 - 0.08, y1 - hh + 0.1, 0.03], [wd / 2 - 0.08, y1 - 0.1, 0.03], [-wd / 2 + 0.08, y1 - 0.1, 0.03], [-wd / 2 + 0.08, y1 - hh + 0.1, 0.03]], 0xfff1d0, 0.022); }); });
    if (kind === 'blade') { neon(k, name, 0.6, top + PH + 0.45, -0.2, Math.min(1.1, LH), q.neon); k.put(0.6, 0, -0.2, 'Z', () => stand(top + PH + 0.45, 0, Math.min(1.1, LH))); } }
  else if (kind === 'ziggurat') { const h = Math.min(1.2, (W * 0.62) / lettersWide(name, 1)); neon(k, name, 0, top + 2.55, 0.1, h, q.neon); k.put(0, 0, 0.1, 'Z', () => stand(top + 2.55, 0, h)); }
  else { neon(k, name, 0, top + PH + 0.5, -0.2, LH, q.neon); k.put(0, 0, -0.2, 'Z', () => stand(top + PH + 0.5, 0, LH)); for (const s of [-1, 1]) { k.tube([[s * flat, top + 0.1, -3.4], [s * flat, top + 6.6, -3.4]], (u) => 0.07 - 0.04 * u, WHITE, 8, 0, true); const f = (u, v) => [s * flat + 0.05 + u * 1.7, top + 5.2 + v * 1.1 + 0.06 * Math.sin(u * 7), -3.4 + 0.12 * Math.sin(u * 5 + s)]; for (const b of [0, 1]) k.patch(6, 1, (u, v) => f(b ? 1 - u : u, v), { c: s > 0 ? 0xf2f0e6 : q.neon, r: 0.9 }, (u, v) => [u, v]); } const R = P.slice(1, 19); for (const y of [0.35, 0.65]) k.tube(R.map(([x, z, a, b]) => [x - a * 0.4, top + PH + y, z - b * 0.4]), 0.022, WHITE, 5); }
  /* the roof garden: tank, plant, a hut for the stairs */
  k.box(W * 0.24, top + 1.3, -D * 0.62, 3.0, 2.4, 3.4, 0.03, { ...o, k: 0.95 }); k.box(W * 0.24, top + 2.55, -D * 0.62, 3.3, 0.14, 3.7, 0.03, trim); for (const [x, z] of [[-W * 0.28, -D * 0.5], [-W * 0.28 + 1.7, -D * 0.5], [-W * 0.1, -D * 0.75]]) { t.box(x, top + 0.65, z, 1.25, 0.95, 0.95, 0.04, { c: 0xc3c8c8, r: 0.45, m: 0.5, w: S.metal }); t.lathe([x, top + 1.125, z], 'y', [[0.36, 0], [0.36, 0.05], [0, 0.03]], DARK, 14); }
  /* the porch: a thin roof on round columns, light along its edge, and the terrace under it */
  const T = TERRACE, c0 = 3.45, pw = W - 1.4, cols = Math.round(pw / 3.4); k.slab(-W / 2, W / 2, -0.1, T, PAVE + 0.012, { c: [0xe9d9c2, 0xd8e4dd, 0xe8cfc6][q.i % 3], r: 0.45, w: S.tile });
  const porch = outline(pw, 3.3, 1.2).map(([x, z, a, b]) => [x, z + 3.3, a, b]); band(k, porch, c0, c0 + 0.24, 0, trim); ring(k, porch, c0 + 0.24, 0, 0, 1, trim); { const cap = (y, up, c) => { const m = k.vert([0, y, 1.6], [0, up, 0], null, c), v = porch.map(([x, z]) => k.vert([x, y, z], [0, up, 0], null, c)); for (let i = 0; i < v.length - 1; i++) up > 0 ? k.tri(m, v[i], v[i + 1]) : k.tri(m, v[i + 1], v[i]); }; cap(c0 + 0.24, 1, { c: 0xe4ddcf, r: 0.9 }); cap(c0, -1, { c: 0xfff4de, r: 0.8, g: 0.12 }); }
  band(k, porch, c0 + 0.07, c0 + 0.17, 0.03, deepC); glow(k, porch.map(([x, z, a, b]) => [x + a * 0.05, c0 + 0.29, z + b * 0.05]), q.neon, 0.032);
  for (let i = 0; i <= cols; i++) { const x = (i / cols - 0.5) * (pw - 0.9); k.lathe([x, PAVE, 2.85], 'y', [[0.24, 0, deepC], [0.24, 0.5, deepC], [0.17, 0.52, trim], [0.17, c0 - PAVE - 0.2, trim], [0.27, c0 - PAVE - 0.05, trim], [0.27, c0 - PAVE, trim]], trim, 14); }
  for (let x = -pw / 2 + 1.6; x < pw / 2 - 1; x += 3.4) t.lathe([x, c0 - 0.03, 1.6], 'y', [[0.13, 0, { c: 0xfff0cf, g: 2.2 }], [0, -0.01, { c: 0xfff0cf, g: 2.2 }]], trim, 12);
  /* tables out under the porch */
  const seat = (x, z, a, c) => t.put(x, PAVE + 0.015, z, a, () => { t.box(0, 0.45, 0, 0.42, 0.04, 0.42, 0.015, { c, r: 0.6 }); t.box(0, 0.72, -0.2, 0.42, 0.34, 0.03, 0.012, { c, r: 0.6 }); for (const e of [-0.18, 0.18]) { t.bar([e, 0, 0.18], [e, 0.45, 0.18], 0.013, FR, 5); t.bar([e, 0, -0.2], [e, 0.88, -0.2], 0.013, FR, 5); } });
  for (let i = 0; i < cols; i++) { const x = ((i + 0.5) / cols - 0.5) * (pw - 0.9); if (Math.abs(x - doorAt) < 1.7) continue; const z = 1.45 + rnd() * 0.3; t.lathe([x, PAVE + 0.015, z], 'y', [[0.24, 0], [0.22, 0.03], [0.035, 0.05], [0.035, 0.7], [0.38, 0.71], [0.38, 0.74], [0, 0.742]], FR, 18); const a = rnd() * 0.6 - 0.3; for (const e of [Math.PI / 2, -Math.PI / 2]) seat(x - Math.sin(e + a) * -0.72, z + Math.cos(e + a) * -0.72, Math.PI - e - a > Math.PI ? -e - a : e + a + Math.PI, deepC.c); t.lathe([x, PAVE + 0.755, z], 'y', [[0.05, 0], [0.05, 0.09], [0, 0.09]], { c: 0xffc46a, g: 1.6 }, 8); }
  /* green between the houses and the pavement: a low white wall, a hedge */
  for (const s of [-1, 1]) { const L = W / 2 - 2.4; t.box(s * (1.9 + L / 2), PAVE + 0.24, T - 0.35, L, 0.46, 0.5, 0.05, trim); for (let i = 0, m = Math.round(L / 0.62); i < m; i++) { const x = s * (1.9 + ((i + 0.5) / m) * L), h = 0.22 + rnd() * 0.16; t.lathe([x, PAVE + 0.44, T - 0.35], 'y', [[0.2, 0], [0.33, h * 0.5], [0.25, h], [0, h * 1.25]], { c: [0x3f7a3b, 0x4c8a41, 0x35692f][i % 3], r: 0.9 }, 7); if (rnd() < 0.6) t.lathe([x + 0.1, PAVE + 0.46 + h, T - 0.2 + rnd() * 0.1], 'y', [[0.06, 0], [0.07, 0.04], [0, 0.07]], { c: [0xff5f8f, 0xffd24a, 0xffffff][Math.floor(rnd() * 3)], r: 0.8 }, 5); } }
}
/** A low white wall along the sea side of the promenade, open every twelfth metre: [u0, u1] of each piece. */
export const SEAWALL = Array.from({ length: 33 }, (_, i) => [-256 + i * 12, -256 + i * 12 + 9.2]);
export const wallLine = (u) => kerb(u) + 8.9;
export function buildSeawall(list = SEAWALL) {
  const k = new Kit(), o = { c: 0xfaf5e9, r: 0.7 };
  for (const [a, b] of list) { const v = wallLine((a + b) / 2), t = (a + b) / 2 > BEND ? -TURN : 0, L = b - a; k.put((a + b) / 2, 0, v, t, () => {
    k.box(0, 0.5, 0, L, 0.62, 0.42, 0.06, o); k.box(0, 0.85, 0, L + 0.12, 0.1, 0.56, 0.04, { c: 0xffffff, r: 0.5 }); for (const s of [-1, 1]) { k.box(0, 0.42, s * 0.212, L - 0.5, 0.07, 0.012, 0, { c: 0x2f9fa6, r: 0.6 }); k.box(0, 0.58, s * 0.212, L - 0.5, 0.07, 0.012, 0, { c: 0xf08c7c, r: 0.6 }); k.lathe([(s * L) / 2, 0.2, 0], 'y', [[0.34, 0], [0.34, 0.86], [0.42, 0.9], [0.42, 1.0], [0.3, 1.04], [0.24, 1.2], [0, 1.28]], o, 18); }
    if (Math.round(a / 12) % 2) k.put(L / 2 + 1.4, 0.2, -1.1, 0, () => { k.lathe([0, 0, 0], 'y', [[0.2, 0], [0.2, 0.12], [0.12, 0.2], [0.085, 0.9], [0.075, 3.9], [0.13, 3.96], [0.13, 4.02]], o, 12); k.lathe([0, 4.0, 0], 'y', [[0.1, 0], [0.24, 0.14], [0.28, 0.3], [0.2, 0.5], [0, 0.58]], { c: 0xfff0d0, g: 1.7 }, 14); for (const s of [-1, 1]) { k.tube([[0, 3.3, 0], [s * 0.42, 3.36, 0], [s * 0.62, 3.6, 0]], 0.028, o, 6, 0.12); k.lathe([s * 0.62, 3.58, 0], 'y', [[0.06, 0], [0.16, 0.1], [0.18, 0.2], [0.13, 0.34], [0, 0.39]], { c: 0xfff0d0, g: 1.7 }, 12); } });
  }); }
  return k;
}

/* ------------------------------------------------------------ on the sand */
/** A striped parasol, two sunbeds under it and a table between: its foot at 0, the beds look along +x (to the sea). */
export function sunbeds(a, b) {
  const k = new Kit(), A = { c: a, r: 0.8 }, B = { c: b, r: 0.8 }, N = 16, R = 1.55, y = 2.28;
  k.tube([[0, 0, 0], [0.03, 2.62, 0]], 0.025, { c: 0xf3eee0, r: 0.4 }, 7, 0, true); k.lathe([0.03, 2.6, 0], 'y', [[0.05, 0], [0.03, 0.08], [0, 0.1]], WHITE, 8);
  for (let i = 0; i < N; i++) { const p = (j, r, h) => { const t = (j / N) * 6.28319; return [0.03 + Math.cos(t) * r, h, Math.sin(t) * r]; }, o = (i >> 1) % 2 ? A : B, u = [[0, y + 0.34], [R * 0.55, y + 0.24], [R, y], [R * 1.01, y - 0.16]]; for (let j = 0; j < 3; j++) { const f = [p(i, u[j][0], u[j][1]), p(i + 1, u[j][0], u[j][1]), p(i + 1, u[j + 1][0], u[j + 1][1]), p(i, u[j + 1][0], u[j + 1][1])]; const s = j ? f : [f[0], f[2], f[3]]; k.face(s, o); k.face([...s].reverse(), { ...o, k: 0.75, g: 0.1 }); } }
  for (const s of [-1, 1]) k.put(0.25, 0, s * 0.92, s * 0.05, () => { for (const x of [-0.75, 0.75]) for (const z of [-0.27, 0.27]) k.box(x, 0.15, z, 0.05, 0.3, 0.05, 0, WHITE); k.box(0.22, 0.32, 0, 1.4, 0.06, 0.64, 0.02, WHITE); k.box(0.22, 0.385, 0, 1.38, 0.07, 0.6, 0.03, s > 0 ? A : B); k.patch(4, 3, (u, v) => { const t = v * 0.75; return [-0.48 - t * 0.78, 0.4 + t * 0.62, (0.5 - u) * 0.6]; }, s > 0 ? A : B); k.patch(4, 3, (u, v) => { const t = v * 0.75; return [-0.5 - t * 0.78, 0.35 + t * 0.62, (u - 0.5) * 0.62]; }, WHITE); k.box(-0.93, 0.83, 0, 0.12, 0.09, 0.4, 0.04, { c: 0xffffff, r: 0.9 }); });
  k.lathe([-0.35, 0, 0], 'y', [[0.2, 0], [0.03, 0.03], [0.03, 0.42], [0.22, 0.43], [0.22, 0.46], [0, 0.461]], WHITE, 14); k.lathe([-0.3, 0.46, 0.06], 'y', [[0.03, 0], [0.04, 0.13], [0, 0.12]], { c: 0xffa23a, r: 0.15 }, 10);
  return k;
}
/** A lifeguard's hut in the colours of the front: posts, a ramp, a deck with rails, a round-ended roof. Looks along +x. */
export function guardHut(a, b, c) {
  const k = new Kit(), W = { c: 0xfbf8f0, r: 0.6 }, A = { c: a, r: 0.75 }, B = { c: b, r: 0.75 }, C = { c, r: 0.6 }, Y = 1.75;
  for (const x of [-1.7, 1.9]) for (const z of [-1.5, 1.5]) { k.box(x, Y / 2 - 0.2, z, 0.2, Y + 0.4, 0.2, 0.02, W); } for (const z of [-1.5, 1.5]) k.tube([[-1.7, 0.2, z], [1.9, Y - 0.1, z]], 0.05, W, 6);
  k.box(0.3, Y, 0, 5.2, 0.14, 3.9, 0.02, { c: 0xe9dcc2, r: 0.8, w: S.wood }); for (let i = 0; i < 9; i++) k.box(-0.5, Y + 0.2 + i * 0.255, 0, 2.7, 0.25, 2.8, 0.02, i % 2 ? A : B);
  k.box(0.88, Y + 1.32, 0, 0.06, 1.0, 1.9, 0.01, W); k.box(0.915, Y + 1.32, 0, 0.03, 0.84, 1.74, 0, { c: 0x27454f, r: 0.08, m: 0.2 }); for (const s of [-1, 1]) { k.box(-0.5, Y + 1.32, s * 1.42, 1.2, 0.8, 0.06, 0.01, W); k.box(-0.5, Y + 1.32, s * 1.455, 1.04, 0.64, 0.03, 0, { c: 0x27454f, r: 0.08, m: 0.2 }); }
  const P = outline(4.4, 5.0, 1.5, 6).map(([x, z, n, m]) => [z + 2.6, -x, m, -n]); band(k, P, Y + 2.45, Y + 2.72, 0, C); band(k, P, Y + 2.54, Y + 2.63, 0.02, W); for (const [y, up] of [[Y + 2.72, 1], [Y + 2.45, -1]]) { const m = k.vert([0.1, y, 0], [0, up, 0], null, up > 0 ? W : { ...W, k: 0.8 }), v = P.map(([x, z]) => k.vert([x, y, z], [0, up, 0], null, up > 0 ? W : { ...W, k: 0.8 })); for (let i = 0; i < v.length; i++) { const p = v[i], q = v[(i + 1) % v.length]; up > 0 ? k.tri(m, p, q) : k.tri(m, q, p); } } k.face([[-2.4, Y + 2.45, -2.2], [-2.4, Y + 2.45, 2.2], [-2.4, Y + 2.72, 2.2], [-2.4, Y + 2.72, -2.2]], C);
  for (const [x0, z0, x1, z1] of [[1.0, 1.88, 2.8, 1.88], [1.0, -1.88, 2.8, -1.88], [2.8, -1.88, 2.8, 1.88], [-1.9, 1.88, 1.0, 1.88], [-1.9, -1.88, 1.0, -1.88]]) { for (const y of [0.5, 1.0]) k.bar([x0, Y + y, z0], [x1, Y + y, z1], 0.035, W, 6); for (const [x, z] of [[x0, z0], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]]) k.box(x, Y + 0.55, z, 0.08, 1.1, 0.08, 0.01, W); }
  k.face([[-2.3, Y + 0.07, -0.7], [-2.3, Y + 0.07, 0.7], [-6.0, 0.1, 0.7], [-6.0, 0.1, -0.7]], { c: 0xd9c9a8, r: 0.85, w: S.wood }); for (const s of [-1, 1]) { k.bar([-2.3, Y + 1.0, s * 0.72], [-6.0, 1.0, s * 0.72], 0.035, W, 6); for (const t of [0, 0.5, 1]) k.box(-2.3 - 3.7 * t, (Y + 0.07) * (1 - t) + 0.52, s * 0.72, 0.07, 1.0, 0.07, 0, W); }
  k.tube([[-1.6, Y + 2.7, 1.5], [-1.6, Y + 5.2, 1.5]], 0.035, WHITE, 7, 0, true); for (const f of [0, 1]) k.patch(5, 1, (u, v) => [-1.6 - (f ? 1 - u : u) * 1.1, Y + 4.4 + v * 0.7, 1.5 + 0.1 * Math.sin((f ? 1 - u : u) * 5)], { c: 0xffc83a, r: 0.9 });
  k.lathe([2.78, Y + 0.75, 1.1], 'x', [[0.36, 0], [0.36, 0.09], [0.21, 0.09], [0.21, 0]], C, 20); return k;
}

/** The hotels i0..i1 in the terminus's frame: { kit, trim }. */
export function buildHotels(list = HOTELS) { const k = new Kit(), t = new Kit(); for (const q of list) for (const b of [k, t]) if (b === k) k.put(q.u, 0, q.v, q.a, () => t.put(q.u, 0, q.v, q.a, () => hotel(k, t, q))); return { kit: k, trim: t }; }

/* ---------------------------------------------------------------- the palms */
/** A coconut palm as triangles: { trunk, leaves } Kits would do, but the shore draws many: one Kit shape, its foot at 0. `n` leaflets a side. */
export function palmShape(h = 8.6, seed = 1, n = 11, fronds = 15, k = new Kit()) {
  const r = mulberry32(seed * 41 + 7), lean = (r() - 0.5) * 2.2, turn = r() * 6.28, T0 = (t) => [Math.cos(turn) * lean * t * t, h * t, Math.sin(turn) * lean * t * t];
  k.tube(Array.from({ length: 13 }, (_, i) => T0(i / 12)), (t) => 0.2 - 0.085 * t + (t < 0.05 ? 0.13 : 0) + (Math.round(t * 12) % 2 ? 0.012 : 0), { c: 0xa08d72, r: 0.95, w: S.wood }, 9); const T = T0(1); k.lathe([T[0], T[1] - 0.15, T[2]], 'y', [[0.13, 0], [0.19, 0.25], [0.13, 0.75], [0, 0.95]], { c: 0x7d8f4c, r: 0.8 }, 9);
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + seed; k.lathe([T[0] + Math.cos(a) * 0.27, T[1] - 0.12, T[2] + Math.sin(a) * 0.27], 'y', [[0, -0.12], [0.12, -0.02], [0.12, 0.08], [0, 0.17]], { c: i % 2 ? 0x8a6a35 : 0x9a8a3f, r: 0.7 }, 7); }
  for (let i = 0; i < fronds; i++) {
    const a = i * 2.39996 + seed, e = (i * 0.618) % 1, up = 1.15 - 1.55 * e, L = 3.1 + r() * 0.6, ca = Math.cos(a), sa = Math.sin(a), sway = (r() - 0.5) * 0.5, col = e > 0.9 ? 0x9a8f4a : [0x4f8a35, 0x5a963b, 0x437a30][i % 3];
    const at = (t) => { const f = L * (t - 0.17 * t * t * (1 + e * 0.4)), y = L * (up * t * 0.72 - 0.78 * t * t); return [T[0] + ca * f - sa * sway * t * t, T[1] + 0.35 + y, T[2] + sa * f + ca * sway * t * t]; };
    k.tube([0, 0.33, 0.66, 1].map(at), (t) => 0.035 - 0.028 * t, { c: 0x8a9a4e, r: 0.7 }, 4);
    for (let j = 1; j <= n; j++) { const t = 0.1 + (0.9 * j) / n, P = at(t), Q = at(Math.min(1, t + 0.05)), l = 0.95 * Math.sin(Math.PI * (0.16 + 0.76 * t)) * (0.9 + r() * 0.2), w = (L / n) * 0.62, dx = Q[0] - P[0], dy = Q[1] - P[1], dz = Q[2] - P[2], dl = Math.hypot(dx, dy, dz) || 1;
      for (const s of [-1, 1]) { const sx = -sa * s, sz = ca * s, sweep = 0.55, tip = [P[0] + (sx + (dx / dl) * sweep) * l * 0.86, P[1] - l * (0.34 + 0.3 * e) + (dy / dl) * sweep * l, P[2] + (sz + (dz / dl) * sweep) * l * 0.86], b = [P[0] + (dx / dl) * w, P[1] + (dy / dl) * w, P[2] + (dz / dl) * w], f = [P, tip, b], q = { c: col, r: 0.55, k: 0.72 + 0.4 * t + r() * 0.12 }; k.face(s > 0 ? f : [P, b, tip], q); k.face(s > 0 ? [P, b, tip] : f, { ...q, k: q.k * 0.72 }); } }
  }
  return k;
}
