import * as THREE from 'three';
import { mouthCode, openMouth } from './humanMouth.js';

/**
 * What a person can wear or have on their head, as pieces the fleet draws in
 * the same call as the body (world/humans.js). A person is four pieces in a
 * row: body, hair, headwear, gear; which ones is a matter of four numbers per
 * instance, so any hair goes with any head and none of it is a draw.
 *
 * Pieces are stored against an ANCHOR: the skull, the chest or the hips. The
 * skull is a box (`skullOf`) that every head has in its own size, so a cap made
 * once sits on all twelve. Everything new here is made in code; the bodies' own
 * hair is cut off their shipped meshes at load.
 */
export const REG = { asis: 0, top: 1, bottom: 2, hair: 3, accent: 4, shoe: 5, eye: 6, skin: 7, kit: 8 };
export const ANCHOR = { body: 0, skull: 1, chest: 2, hips: 3 };
const HEAD = 5, CHEST = 3, HIPS = 0;

/** Skin at the cheek, linear, as painted in the atlas: what a tint is measured against (sampled once with tools). */
export const SKIN_OF = {
  marcus: [0.672, 0.397, 0.262], raj: [0.287, 0.12, 0.065], andre: [0.1, 0.04, 0.02], walter: [0.847, 0.462, 0.27], kenji: [0.73, 0.418, 0.262], omar: [0.305, 0.153, 0.089],
  leo: [0.863, 0.474, 0.301], emma: [0.768, 0.515, 0.376], amara: [0.153, 0.048, 0.024], yuki: [0.815, 0.479, 0.314], priya: [0.323, 0.141, 0.08], ruth: [0.716, 0.337, 0.191],
};
/** Whose hair each style is cut from. */
export const HAIR_FROM = { parted: 'leo', short: 'marcus', slick: 'raj', spiky: 'kenji', ponytail: 'emma', afro: 'amara', bob: 'yuki', bob2: 'ruth', long: 'priya' };
/** Made here: a shell off the skull, with or without a knot behind. */
export const HAIR_MADE = ['crew', 'bun'];

/** Where things are on a body, in metres, from its near mesh `m` and rest joints `r`. */
export function measure(m, r, sex) {
  const j = (i) => [r[i * 3], r[i * 3 + 1], r[i * 3 + 2]], eye = [-9, 0, 0]; let n = 0, top = 0;
  let hemY = 9, collarY = 0, sleeveZ = 0, front = -9;
  for (let i = 0; i < m.n; i++) {
    const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], g = m.look[i * 4];
    if (g === REG.eye && z > 0) { eye[0] = Math.max(eye[0], x); eye[1] += y; eye[2] += z; n++; }
    if (g === REG.top) { sleeveZ = Math.max(sleeveZ, Math.abs(z)); if (Math.abs(z) < 0.1) { hemY = Math.min(hemY, y); collarY = Math.max(collarY, y); } }
    if (g === REG.skin) top = Math.max(top, y);
  }
  eye[1] /= n; eye[2] /= n;
  for (let i = 0; i < m.n; i++) if (m.look[i * 4] === REG.skin && m.pos[i * 3 + 1] > eye[1] + 0.03) front = Math.max(front, m.pos[i * 3]);
  const depth = sex === 'f' ? 0.19 : 0.203, hx = depth / 2, foot = j(20), arm = j(11);
  let wide = 0; const up = top - eye[1], mid = front - hx;
  for (let i = 0; i < m.n; i++) if (m.look[i * 4] === REG.skin) { const x = (m.pos[i * 3] - mid) / hx, y = (m.pos[i * 3 + 1] - eye[1]) / up; if (y > 0.27 && y < 0.5 && x > -0.5 && x < 0.3) wide = Math.max(wide, Math.abs(m.pos[i * 3 + 2]) / (depth * 0.345)); }
  return {
    ear: Math.max(1, wide || 1.06) * 1.03, eye, hemY, collarY, sleeveZ, shoulderZ: Math.abs(arm[2]), armY: arm[1], wristZ: Math.abs(j(13)[2]), hipY: j(18)[1], ankleY: foot[1], footZ: Math.abs(foot[2]),
    skull: { c: [front - hx, eye[1], 0], h: [hx, top - eye[1], depth * 0.345] }, chest: { c: j(CHEST), h: sex === 'f' ? [0.93, 0.93, 0.9] : [1, 1, 1] }, hips: { c: j(HIPS), h: sex === 'f' ? [0.95, 0.95, 0.95] : [1, 1, 1] },
  };
}

/** The hairline over the brow, how it rises to the front, and at the temples. */
export const HAIRLINE = [0.02, 0.6, 0.1];
/** How far a point of the skull box lies above the hairline (0 on it, + in the hair). */
export const overHairline = (x, y, z) => {
  const f = Math.max(0, x), b = Math.max(0, -x), a = Math.min(1, Math.abs(z));
  return y - (HAIRLINE[0] + HAIRLINE[1] * f ** 1.5 - 0.62 * Math.min(1, b * 1.6) + HAIRLINE[2] * a * f);
};

/* ---------------------------------------------------------------- pieces out of meshes */
/** A subset of `m`'s triangles as its own mesh, vertices renumbered. `move(p, n)` edits a vertex. */
export function cut(m, keep, move = null, extra = {}) {
  const map = new Int32Array(m.n).fill(-1), from = [], index = [];
  for (let t = 0; t < m.index.length; t += 3) {
    const a = m.index[t], b = m.index[t + 1], c = m.index[t + 2];
    if (!keep(a, b, c)) continue;
    for (const v of [a, b, c]) { if (map[v] < 0) { map[v] = from.length; from.push(v); } index.push(map[v]); }
  }
  const n = from.length, g = blank(n);
  from.forEach((v, i) => {
    for (let k = 0; k < 3; k++) { g.pos[i * 3 + k] = m.pos[v * 3 + k]; g.nrm[i * 3 + k] = m.nrm[v * 3 + k]; }
    g.uv[i * 2] = m.uv[v * 2]; g.uv[i * 2 + 1] = m.uv[v * 2 + 1];
    for (let k = 0; k < 4; k++) { g.joints[i * 4 + k] = m.joints[v * 4 + k]; g.weights[i * 4 + k] = m.weights[v * 4 + k]; g.look[i * 4 + k] = m.look[v * 4 + k]; }
    move?.(g, i);
  });
  g.index = Uint32Array.from(index);
  return Object.assign(g, extra);
}
const blank = (n) => ({ n, pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), uv: new Float32Array(n * 2), joints: new Uint8Array(n * 4), weights: new Uint8Array(n * 4), look: new Uint8Array(n * 4), anchor: 0 });
const join = (parts) => {
  const n = parts.reduce((s, p) => s + p.n, 0), g = blank(n), index = []; let o = 0;
  for (const p of parts) {
    for (const [k, w] of [['pos', 3], ['nrm', 3], ['uv', 2], ['joints', 4], ['weights', 4], ['look', 4]]) g[k].set(p[k], o * w);
    for (const i of p.index) index.push(i + o);
    o += p.n;
  }
  g.index = Uint32Array.from(index); g.anchor = parts[0].anchor;
  return g;
};
const toBox = (g, i, { c, h }) => { for (let k = 0; k < 3; k++) { g.pos[i * 3 + k] = (g.pos[i * 3 + k] - c[k]) / h[k]; g.nrm[i * 3 + k] *= h[k]; } unit(g.nrm, i * 3); };
const unit = (a, o) => { const l = Math.hypot(a[o], a[o + 1], a[o + 2]) || 1; a[o] /= l; a[o + 1] /= l; a[o + 2] /= l; };
const isReg = (m, r) => (a) => m.look[a * 4] === r;

export const bodyOf = (m) => { const hair = isReg(m, REG.hair); return cut(m, (a) => !hair(a)); };
/** A person's own hair, in their skull box; `under` keeps what shows below a hat. */
export function hairOf(m, at, under = false) {
  const hair = isReg(m, REG.hair), { c, h } = at.skull, y = (v) => (m.pos[v * 3 + 1] - c[1]) / h[1];
  return cut(m, (a, b, d) => hair(a) && (!under || Math.max(y(a), y(b), y(d)) < 0.42), (g, i) => toBox(g, i, at.skull), { anchor: ANCHOR.skull });
}
/** A vertex of plain cheek: where to take skin colour from. */
function cheekOf(m, { c, h }) {
  let cheek = 0, best = 9;
  for (let i = 0; i < m.n; i++) if (m.look[i * 4] === REG.skin) { const d = Math.hypot((m.pos[i * 3] - c[0]) / h[0] - 0.25, (m.pos[i * 3 + 1] - c[1]) / h[1] + 0.7, m.pos[i * 3 + 2] / h[2] - 0.8); if (d < best) { best = d; cheek = i; } }
  return cheek;
}
/** The back of `from`'s head and neck on somebody whose own was cut away under their hair (leo: open behind the ears, and seen as soon as he wears another's). */
function napeOf(from, a, to, b, slim = 0, front = 0.42) {
  const q = (v) => [(from.pos[v * 3] - a.skull.c[0]) / a.skull.h[0], (from.pos[v * 3 + 1] - a.skull.c[1]) / a.skull.h[1], from.pos[v * 3 + 2] / a.skull.h[2]], skin = isReg(from, REG.skin);
  const cheek = cheekOf(to, b.skull);
  return cut(from, (...t) => t.every((v) => { const [x, y, z] = q(v); return skin(v) && x < (y < -0.3 && Math.abs(z) > 0.45 ? front : 0.02) && y < 0.35 && y > -1.5 && Math.abs(z) < 1.02; }), (g, i) => {
    toBox(g, i, a.skull); const low = Math.min(1, Math.max(0, (-0.45 - g.pos[i * 3 + 1]) / 0.6)), out = g.pos[i * 3] > -0.12 || g.pos[i * 3 + 1] > -0.75 ? -0.005 : slim ? -0.001 : 0.0015; g.pos[i * 3 + 2] *= 1 - slim * low; for (let k = 0; k < 3; k++) g.pos[i * 3 + k] = g.pos[i * 3 + k] * b.skull.h[k] + b.skull.c[k] + g.nrm[i * 3 + k] * out;      // inside the hair, over the neck
    g.uv[i * 2] = to.uv[cheek * 2]; g.uv[i * 2 + 1] = to.uv[cheek * 2 + 1]; g.look[i * 4 + 1] = 235;
  });
}
/** The skull's own skin above the hairline, pushed out `mm` and called hair: a crew cut, or what lies flat under a bun. */
export function shellOf(m, at, mm, under = false) {
  const { c, h } = at.skull, q = (v) => [(m.pos[v * 3] - c[0]) / h[0], (m.pos[v * 3 + 1] - c[1]) / h[1], m.pos[v * 3 + 2] / h[2]];
  const up = (v) => { const [x, y, z] = q(v); return Math.abs(z) > 1.12 && y < 0.3 ? -1 : overHairline(x, y, z); };
  const skin = isReg(m, REG.skin);
  return cut(m, (a, b, d) => skin(a) && [a, b, d].every((v) => m.joints[v * 4] === HEAD || m.joints[v * 4] === 4) && Math.min(up(a), up(b), up(d)) > -0.16 && (!under || Math.max(q(a)[1], q(b)[1], q(d)[1]) < 0.42), (g, i) => {
    const o = i * 3, x = (g.pos[o] - c[0]) / h[0], y = (g.pos[o + 1] - c[1]) / h[1], z = g.pos[o + 2] / h[2], k = (mm / 1000) * Math.min(1, Math.max(0.15, 0.15 + overHairline(x, y, z) * 2.4));
    for (let e = 0; e < 3; e++) g.pos[o + e] += g.nrm[o + e] * k;
    toBox(g, i, at.skull); g.uv[i * 2] = -1; g.uv[i * 2 + 1] = 0; g.look[i * 4] = REG.hair; g.look[i * 4 + 1] = 235;
  }, { anchor: ANCHOR.skull });
}

/* ---------------------------------------------------------------- pieces out of three's shapes */
/** Tint slots a kit piece can take instead of a colour of its own. */
export const SLOT = { top: 't0', bottom: 't1', hair: 't2', accent: 't3', shoe: 't4', trim: 't5' };
const packed = (hex) => { const c = new THREE.Color(hex), b = (v) => Math.round(Math.min(1, v) * 255); return b(c.r) + b(c.g) * 256 + b(c.b) * 65536; };
/** Geometry in anchor space -> a piece hung on `bone`. `colour` hex or a SLOT; `rough` 0..1, over 1 is metal. */
function piece(geo, colour, anchor, bone, rough = 0.8, region = REG.kit, ao = 255) {
  const src = geo.index ? geo : geo, p = src.attributes.position, nr = src.attributes.normal, g = blank(p.count);
  g.pos.set(p.array); g.nrm.set(nr.array);
  const u = region === REG.hair ? -1 : typeof colour === 'string' && colour[0] === 't' ? -1 - Number(colour[1]) : packed(colour);
  for (let i = 0; i < g.n; i++) { g.uv[i * 2] = u; g.uv[i * 2 + 1] = rough; g.joints[i * 4] = Array.isArray(bone) ? bone[i] : bone; g.weights[i * 4] = 255; g.look[i * 4] = region; g.look[i * 4 + 1] = ao; }
  g.index = Uint32Array.from(src.index ? src.index.array : Array.from({ length: g.n }, (_, i) => i)); g.anchor = anchor;
  return g;
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** The part of a unit ball above `lo` (radians from the pole). */
const dome = (seg, rings, lo = Math.PI / 2) => new THREE.SphereGeometry(1, seg, rings, 0, Math.PI * 2, 0, lo);
/** A sleeve through rings [y, x centre, half depth, half width], squared like a body. */
function sleeve(rings, seg, sq = 0.72) {
  const g = new THREE.CylinderGeometry(1, 1, 1, seg, rings.length - 1, true), p = g.attributes.position, s = (v) => Math.sign(v) * Math.abs(v) ** sq;
  for (let i = 0; i < p.count; i++) { const r = rings[Math.floor(i / (seg + 1))]; p.setXYZ(i, r[1] + s(p.getX(i)) * r[2], r[0], s(p.getZ(i)) * r[3]); }
  g.computeVertexNormals();
  return g;
}
/** A strap: a flat ribbon `w` wide through points, facing away from `mid`. */
function strap(pts, w, mid, close = false) {
  const V = pts.map((p) => new THREE.Vector3(...p)), M = new THREE.Vector3(...mid), pos = [], idx = [], n = V.length, m = n + (close ? 1 : 0);
  for (let i = 0; i < m; i++) {
    const a = V[i % n], t = new THREE.Vector3().subVectors(V[close ? (i + 1) % n : Math.min(n - 1, i + 1)], V[close ? (i - 1 + n) % n : Math.max(0, i - 1)]).normalize();
    const out = a.clone().sub(M).normalize(), side = new THREE.Vector3().crossVectors(t, out).normalize().multiplyScalar(w / 2);
    pos.push(a.x - side.x, a.y - side.y, a.z - side.z, a.x + side.x, a.y + side.y, a.z + side.z);
    if (i) { const o = i * 2; idx.push(o - 2, o, o - 1, o - 1, o, o + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const C = { navy: 0x161f36, dark: 0x14161c, vest: 0x1a1d24, badge: 0xc9a227, hi: 0x2f7fd0, strip: 0xe9ecf2, brass: 0xd0a548, silver: 0xb9bec6, leather: 0x4a3222, glass: 0x10151c };
const S = ANCHOR.skull, B = ANCHOR.chest, H = ANCHOR.hips;

/** Headwear and gear at level `l` (0 near, 1 mid, 2 far), by name. Skull pieces are in skull boxes: eyes at y 0, crown at y 1, brow at x 1. */
export const MAKERS = {
  /* ---- on the head */
  policeCap: (l) => {
    const n = [20, 10, 7][l], out = [
      piece(sleeve([[0.72, 0, 1.13, 1.2], [0.44, 0, 1.12, 1.19]], n, 1), C.dark, S, HEAD, 0.6),
      piece(dome(n, [5, 3, 2][l]).scale(1.36, 0.52, 1.46).translate(-0.02, 0.7, 0), C.navy, S, HEAD, 0.85),
      piece(new THREE.CylinderGeometry(1, 1, 0.045, l === 2 ? 5 : 14, 1, false, 0.3, Math.PI - 0.6).scale(1.24, 1, 1.12).rotateZ(-0.25).translate(0.26, 0.42, 0), C.dark, S, HEAD, 0.25)];
    if (l < 2) out.push(piece(box(0.1, 0.3, 0.42, 1.24, 0.75, 0), C.badge, S, HEAD, 1.35));
    return out;
  },
  /** An officer's dress cap: a wider crown, a gold band, an eagle's worth of brass. */
  dressCap: (l) => {
    const n = [22, 10, 7][l], out = [
      piece(sleeve([[0.74, 0, 1.13, 1.2], [0.46, 0, 1.12, 1.19]], n, 1), l ? C.dark : 0x9c7c2e, S, HEAD, 0.6),
      piece(dome(n, [6, 3, 2][l]).scale(1.46, 0.6, 1.62).rotateZ(0.09).translate(0, 0.72, 0), SLOT.top, S, HEAD, 0.85),
      piece(new THREE.CylinderGeometry(1, 1, 0.045, l === 2 ? 5 : 16, 1, false, 0.3, Math.PI - 0.6).scale(1.26, 1, 1.12).rotateZ(-0.25).translate(0.26, 0.44, 0), 0x0d0d10, S, HEAD, 0.18)];
    if (l < 2) out.push(piece(box(0.1, 0.42, 0.5, 1.28, 0.84, 0), C.brass, S, HEAD, 1.3));
    return out;
  },
  /** A soldier's soft cap: straight sides, a flat top, a short peak. */
  fieldCap: (l) => [
    piece(sleeve([[1.06, -0.1, 0.62, 0.7], [1.02, -0.07, 0.93, 1.0], [0.86, -0.02, 1.08, 1.16], [0.34, 0, 1.13, 1.2]].slice(l ? 1 : 0), [18, 9, 6][l], 0.95), SLOT.trim, S, HEAD, 0.9),
    piece(new THREE.CircleGeometry(1, [18, 9, 6][l]).rotateX(-Math.PI / 2).scale(l ? 0.93 : 0.62, 1, l ? 1 : 0.7).translate(l ? -0.07 : -0.1, l ? 1.02 : 1.06, 0), SLOT.trim, S, HEAD, 0.9),
    piece(new THREE.CylinderGeometry(1, 1, 0.05, l === 2 ? 5 : 12, 1, false, 0.45, Math.PI - 0.9).scale(1.12, 1, 1.02).rotateZ(-0.26).translate(0.72, 0.42, 0), SLOT.trim, S, HEAD, 0.9),
  ],
  helmet: (l) => [
    piece(dome([20, 10, 7][l], [7, 4, 2][l], 1.72).scale(1.32, 1.12, 1.42).translate(-0.04, 0.24, 0), C.vest, S, HEAD, 0.7),
    ...(l < 2 ? [piece(box(0.16, 0.3, 1.6, 1.22, 0.66, 0), C.dark, S, HEAD, 0.35)] : []),
  ],
  baseballCap: (l) => [
    piece(dome([18, 9, 6][l], [6, 3, 2][l]).scale(1.14, 0.84, 1.2).translate(-0.02, 0.34, 0), SLOT.trim, S, HEAD, 0.9),
    piece(new THREE.CylinderGeometry(1, 1, 0.05, l === 2 ? 5 : 12, 1, false, 0.42, Math.PI - 0.84).scale(1.16, 1, 0.98).rotateZ(-0.16).translate(0.62, 0.4, 0), SLOT.trim, S, HEAD, 0.9),
  ],
  beanie: (l) => [
    piece(dome([18, 9, 6][l], [6, 3, 2][l]).scale(1.14, 0.96, 1.21).translate(-0.05, 0.3, 0), SLOT.trim, S, HEAD, 0.98),
    ...(l < 2 ? [piece(sleeve([[0.56, -0.03, 1.17, 1.24], [0.24, -0.02, 1.2, 1.27]], [18, 9][l], 1), SLOT.trim, S, HEAD, 0.98, REG.kit, 205)] : []),
  ],
  sunHat: (l) => [
    piece(dome([18, 9, 6][l], [5, 3, 2][l]).scale(1.14, 0.74, 1.2).translate(-0.02, 0.42, 0), SLOT.trim, S, HEAD, 0.95),
    piece(new THREE.CylinderGeometry(1, 1, 0.05, [22, 11, 7][l]).scale(1.86, 1, 1.95).translate(0, 0.42, 0), SLOT.trim, S, HEAD, 0.95),
  ],
  glasses: (l) => (l === 2 ? [] : spectacles(l, C.dark, 0.3, false)),
  shades: (l) => (l === 2 ? [piece(box(0.1, 0.22, 1.5, 1.02, 0.02, 0), C.glass, S, HEAD, 0.2)] : spectacles(l, C.dark, 0.3, true)),

  /* ---- on the body */
  policeKit: (l) => [...vest(l, false), ...belt(l)],
  swatKit: (l) => [...vest(l, true), ...belt(l)],
  hivis: (l) => vest(l, false, true),
  backpack: (l) => [
    piece(l ? box(0.13, 0.36, 0.26, -0.185, 0.01, 0) : pad(0.13, 0.38, 0.27, 0.045, -0.185, 0.01, 0), SLOT.trim, B, CHEST, 0.85),
    ...(l ? [] : [piece(pad(0.05, 0.18, 0.2, 0.02, -0.262, -0.06, 0), SLOT.trim, B, CHEST, 0.85, REG.kit, 210)]),
    ...(l === 2 ? [] : [-1, 1].map((s) => piece(strap([[-0.12, 0.12, 0.085 * s], [-0.045, 0.187, 0.09 * s], [0.05, 0.165, 0.095 * s], [0.118, 0.07, 0.1 * s], [0.125, -0.03, 0.115 * s], [0.03, -0.12, 0.165 * s]].slice(0, 6), 0.045, [0, 0, 0.09 * s]), C.dark, B, CHEST, 0.8))),
  ],
  /** Slung across: the strap over the left shoulder, the bag on the right hip. */
  shoulderBag: (l) => [
    piece(l ? box(0.24, 0.19, 0.075, 0.03, 0.02, 0.225) : pad(0.25, 0.2, 0.08, 0.03, 0.03, 0.02, 0.225), SLOT.trim, H, HIPS, 0.55),
    ...(l === 2 ? [] : [piece(strap([[0.02, -0.14, 0.2], [0.1, -0.05, 0.14], [0.143, 0.05, 0.05], [0.09, 0.155, -0.06], [-0.03, 0.195, -0.1], [-0.12, 0.13, -0.06], [-0.13, 0, 0.05], [-0.09, -0.12, 0.17]], 0.03, [0, 0.02, 0.02], true), SLOT.trim, B, CHEST, 0.55, REG.kit, 200)]),
  ],
  /** A hood lying on the shoulders. */
  hood: (l) => {
    const g = new THREE.TorusGeometry(1, 0.42, [8, 5, 3][l], [18, 9, 6][l]), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), back = Math.max(0, -x); p.setXYZ(i, -0.035 + x * (0.085 + 0.045 * back), 0.262 + z * (0.05 + 0.06 * back) - 0.05 * back - 0.03 * Math.max(0, x), -y * (0.092 + 0.012 * back)); }
    g.computeVertexNormals();
    return [piece(g, SLOT.top, B, CHEST, 0.95, REG.kit, 225)];
  },
  /** A cook's apron: bib, waist, skirt, and the strings behind. */
  apron: (l) => {
    const n = [14, 7, 4][l], arc = (rings, a) => { const g = new THREE.CylinderGeometry(1, 1, 1, n, rings.length - 1, true, Math.PI / 2 - a, 2 * a), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = rings[Math.floor(i / (n + 1))], sq = (v) => Math.sign(v) * Math.abs(v) ** 0.74, th = Math.atan2(p.getX(i), p.getZ(i)); p.setXYZ(i, r[1] + sq(Math.sin(th)) * r[2], r[0], sq(Math.cos(th)) * r[3]); } g.computeVertexNormals(); return g; };
    const bone = (g) => { const p = g.attributes.position; return Array.from({ length: p.count }, (_, i) => (p.getY(i) > 0.19 ? CHEST : p.getY(i) > 0.09 ? 1 : HIPS)); };
    const bib = arc([[0.4, 0.04, 0.165, 0.15], [0.26, 0.05, 0.172, 0.18], [0.12, 0.045, 0.165, 0.19]], 0.66), skirt = arc([[0.12, 0.035, 0.175, 0.2], [0, 0.03, 0.182, 0.222], [-0.2, 0.035, 0.195, 0.235], [-0.4, 0.04, 0.205, 0.24]], 1.35);
    return [piece(bib, SLOT.trim, H, bone(bib), 0.92), piece(skirt, SLOT.trim, H, bone(skirt), 0.92),
      ...(l ? [] : [piece(sleeve([[0.135, 0.02, 0.163, 0.203], [0.1, 0.02, 0.167, 0.206]], 20), SLOT.trim, H, 1, 0.92, REG.kit, 200)]),
      ...(l === 2 ? [] : [-1, 1].map((s) => piece(strap([[0.18, 0.39, 0.13 * s], [0.11, 0.5, 0.115 * s], [0.0, 0.565, 0.1 * s], [-0.075, 0.55, 0.045 * s], [-0.088, 0.54, 0]], 0.022, [0, 0.4, 0]), SLOT.trim, H, CHEST, 0.92)))];
  },
};
function spectacles(l, hex, r, dark) {
  const out = [];
  for (const s of [-1, 1]) {
    out.push(piece(l ? box(0.03, 0.25, 0.52, 1.06, -0.02, 0.44 * s) : new THREE.TorusGeometry(1, 0.13, 4, 14).rotateY(Math.PI / 2).scale(0.12, 0.125, 0.27).translate(1.07, -0.02, 0.45 * s), dark && l ? C.glass : hex, S, HEAD, r));
    if (dark && !l) out.push(piece(new THREE.CircleGeometry(1, 14).rotateY(Math.PI / 2).scale(1, 0.125, 0.27).translate(1.075, -0.02, 0.45 * s), C.glass, S, HEAD, 0.08));
    if (!l) out.push(piece(box(1.0, 0.03, 0.03, 0.56, 0.03, 0.98 * s), hex, S, HEAD, r));
  }
  if (!l) out.push(piece(box(0.03, 0.03, 0.26, 1.1, 0.02, 0), hex, S, HEAD, r));
  return out;
}
/** A soft box. */
function pad(w, h, d, r, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3(), H2 = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.set(...[v.x, v.y, v.z].map((a, k) => Math.max(-H2[k], Math.min(H2[k], a)))); v.sub(q); if (v.lengthSq() > 0) v.setLength(r); v.add(q); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return g.translate(x, y, z);
}
function vest(l, swat, hivis = false) {
  const w = swat ? 0.012 : 0, n = [20, 10, 6][l], hex = hivis ? 0xd8e02a : swat ? C.dark : C.vest, strip = hivis || swat ? C.strip : C.hi;
  const rings = [[0.175, 0.04, 0.12 + w, 0.135 + w], [0.13, 0.05, 0.15 + w, 0.178 + w], [0.05, 0.057, 0.165 + w, 0.2 + w], [-0.06, 0.057, 0.165 + w, 0.202 + w], [-0.2, 0.05, 0.155 + w, 0.198 + w]];
  const out = [piece(sleeve(l === 2 ? [rings[0], rings[1], rings[4]] : rings, n), hex, B, CHEST, 0.85)], add = (g, c, r) => out.push(piece(g, c, B, CHEST, r));
  if (l === 2) return out;
  if (hivis) { add(sleeve([[0.0, 0.057, 0.169, 0.206], [-0.045, 0.057, 0.169, 0.206]], n), strip, 0.4); return out; }
  add(box(0.012, 0.05, 0.15, 0.219 + w, 0.075, 0), strip, 0.6); add(box(0.012, 0.06, 0.24, -0.108 - w, 0.06, 0), strip, 0.6);
  if (l === 1) return out;
  add(box(0.014, 0.034, 0.028, 0.216 + w, 0.085, -0.115), C.badge, 1.3); add(box(0.034, 0.085, 0.045, 0.19 + w, 0.09, 0.13), C.dark, 0.5);
  for (const z of swat ? [-0.11, -0.035, 0.04, 0.115] : [-0.1, 0.1]) add(pad(0.04, 0.09, 0.062, 0.012, 0.217 + w, -0.1, z), C.dark, 0.8);
  return out;
}
function belt(l) {
  const n = [20, 10, 6][l], out = [piece(sleeve([[0.045, 0.036, 0.137, 0.2], [0.02, 0.036, 0.14, 0.203], [-0.012, 0.036, 0.14, 0.203]].slice(l ? 1 : 0), n), C.dark, H, HIPS, 0.45)], add = (g, c, r) => out.push(piece(g, c, H, HIPS, r));
  if (l === 2) return out;
  add(box(0.075, 0.17, 0.045, 0.03, -0.07, 0.212), C.dark, 0.5);
  if (l === 1) return out;
  add(box(0.03, 0.045, 0.06, 0.172, 0.015, 0), C.badge, 1.3); add(box(0.05, 0.07, 0.04, 0.06, 0.0, -0.215), C.dark, 0.5); add(box(0.035, 0.075, 0.05, 0.15, -0.005, -0.11), C.dark, 0.5);
  return out;
}
/* every piece's own anchor goes into its vertices, so one name may hang on two */
const tagged = (p) => { p.anchors = new Uint8Array(p.n).fill(p.anchor); return p; };
const joinTagged = (list) => { const g = join(list); g.anchors = new Uint8Array(g.n); let o = 0; for (const p of list) { g.anchors.set(p.anchors, o); o += p.n; } return g; };

/** The same from 34 m on, as a cap of its own: the simplifier left holes in the crown of the far skulls. */
function farShell(mm, under) {
  const g = new THREE.SphereGeometry(1.02 + mm / 100, 10, 7), p = g.attributes.position, up = (i) => overHairline(p.getX(i), p.getY(i), p.getZ(i)), src = g.index.array, keep = [];
  for (let t = 0; t < src.length; t += 3) { const v = [src[t], src[t + 1], src[t + 2]]; if (Math.max(...v.map(up)) > 0.05 && Math.min(...v.map(up)) > (Math.max(...v.map((i) => p.getX(i))) > 0.6 ? -0.3 : -0.55) && (!under || Math.max(...v.map((i) => p.getY(i))) < 0.75)) keep.push(...v); }
  g.setIndex(keep);
  return piece(g, 0, S, HEAD, 0, REG.hair, 235);
}
/** The knot of a bun, in skull boxes. */
const knot = (l) => piece(new THREE.SphereGeometry(1, [14, 8, 5][l], [9, 5, 3][l]).scale(0.46, 0.33, 0.62).translate(-1.22, 0.42, 0), 0, S, HEAD, 0.7, REG.hair, 225);

/** Heads that are open under the hair they came with (the scalp it hid was cut away), and those open down to the neck. */
export const OPEN = new Set(['marcus', 'kenji', 'omar', 'leo', 'emma', 'yuki', 'priya', 'ruth']), OPEN_NAPE = new Set(['leo', 'yuki', 'priya', 'ruth']);
/** A plain skull just inside theirs, so that nothing is seen through other hair but a scalp. */
function linerOf(m, { skull: { c, h } }, l, nape) {
  const g = new THREE.SphereGeometry(1, [16, 8][l], [10, 4][l]), p = g.attributes.position, src = g.index.array, keep = [];
  for (let i = 0; i < p.count; i++) { let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; if (y < 0) { const r = (0.94 - 0.24 * y * y) / Math.max(0.3, Math.hypot(x, z)); x *= r; z *= r; y *= 0.85; } const k = 0.95 + 0.08 * Math.min(1, Math.max(0, overHairline(x, y, z) * 2.5)); p.setXYZ(i, x * k, y * k, z * k); }      // the shader tucks it in with the rest of the skull
  // open down to the neck: the patch behind does the rest
  const want = (x, y, z) => y > (nape ? -0.1 : -0.8) && overHairline(x, y, z) > (x > 0.2 ? -0.02 : -0.4);
  for (let t = 0; t < src.length; t += 3) if ([0, 1, 2].every((k) => want(p.getX(src[t + k]), p.getY(src[t + k]), p.getZ(src[t + k])))) keep.push(src[t], src[t + 1], src[t + 2]);
  g.setIndex(keep); g.computeVertexNormals();
  const o = piece(g, 0, ANCHOR.body, HEAD, 0, REG.skin, 235), cheek = cheekOf(m, { c, h });
  for (let i = 0; i < o.n; i++) { for (let k = 0; k < 3; k++) o.pos[i * 3 + k] = o.pos[i * 3 + k] * h[k] + c[k]; o.uv[i * 2] = m.uv[cheek * 2]; o.uv[i * 2 + 1] = m.uv[cheek * 2 + 1]; }
  return o;
}

/**
 * Every piece at every level: { name: [near, mid, far] }, names `body:marcus`,
 * `hair:bob`, `under:bob` (what a hat leaves showing), `head:policeCap`,
 * `gear:apron`. `lods[level][person]` are the shipped meshes, `at` measure()'s.
 */
export function buildParts(people, lods, at) {
  const out = {}, put = (name, make) => { out[name] = [0, 1, 2].map((l) => { const p = make(l); return p.anchors ? p : tagged(p); }); };
  const who = (n) => people.findIndex((p) => p.name === n);
  const a = Math.max(0, who('andre'));
  people.forEach((p, v) => put('body:' + p.name, (l) => {
    const m = lods[l][v], list = [bodyOf(m)];
    if (!l) { const inside = openMouth(list[0], at[v].eye, blank); if (inside) list.push(inside); }
    if (l < 2 && OPEN_NAPE.has(p.name)) list.push(napeOf(lods[l && p.sex === 'f' ? 2 : l][a], at[a], m, at[v], p.sex === 'f' ? 0.22 : 0, l ? 0.02 : 0.42));
    if (OPEN.has(p.name) && l < (OPEN_NAPE.has(p.name) && p.sex === 'f' ? 1 : 2)) list.push(linerOf(m, at[v], l, OPEN_NAPE.has(p.name)));
    return list.length > 1 ? join(list) : list[0];
  }));
  for (const [style, name] of Object.entries(HAIR_FROM)) { const v = who(name); if (v < 0) continue; put('hair:' + style, (l) => hairOf(lods[l][v], at[v])); put('under:' + style, (l) => hairOf(lods[l][v], at[v], true)); }
  const shell = (l, mm, under = false) => (l === 2 ? farShell(mm, under) : shellOf(lods[l][a], at[a], mm, under));
  put('hair:crew', (l) => shell(l, 9)); put('under:crew', (l) => shell(l, 7, true));
  put('hair:bun', (l) => joinTagged([shell(l, 15), knot(l)].map(tagged))); put('under:bun', (l) => joinTagged([shell(l, 12, true), knot(l)].map(tagged)));
  for (const [name, make] of Object.entries(MAKERS)) put((HEADWEAR.has(name) ? 'head:' : 'gear:') + name, (l) => { const list = make(l); return list.length ? joinTagged(list.map(tagged)) : tagged(Object.assign(blank(0), { index: new Uint32Array(0) })); });
  return out;
}
/** Which way out of the skull each style has hair close over it: COVER_W longitudes by COVER_H latitudes a style, 0..255, soft at the edge and with the notches between locks closed. */
export const COVER_W = 64, COVER_H = 32, STYLES = [...Object.keys(HAIR_FROM), ...HAIR_MADE];
export function coverMap(parts) {
  const W = COVER_W, H = COVER_H, out = new Uint8Array(W * H * STYLES.length);
  const spread = (a, r, best) => { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) { const c = Math.max(0.2, Math.cos(((y + 0.5) / H - 0.5) * Math.PI)), rx = Math.min(W / 2, Math.ceil(r / c)); for (let x = 0; x < W; x++) { let v = a[y * W + x]; for (let j = -r; j <= r; j++) for (let i = -rx; i <= rx; i++) { if ((i * c) ** 2 + j * j > r * r + 0.5) continue; const Y = Math.min(H - 1, Math.max(0, y + j)); v = best(v, a[Y * W + ((x + i + W) % W)]); } o[y * W + x] = v; } } return o; };
  STYLES.forEach((style, k) => {
    const g = parts['hair:' + style]?.[0]; if (!g) return;
    let a = new Float32Array(W * H); const N = 9;
    for (let t = 0; t < g.index.length; t += 3) for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) {
      const w = [i / N, j / N, 1 - (i + j) / N], p = [0, 1, 2].map((e) => w.reduce((s, f, n) => s + f * g.pos[g.index[t + n] * 3 + e], 0)), r = Math.hypot(...p);
      if (r < 0.6 || r > 1.75) continue;
      const x = Math.floor((Math.atan2(p[2], p[0]) / (2 * Math.PI) + 0.5) * W) % W, y = Math.min(H - 1, Math.floor((Math.asin(p[1] / r) / Math.PI + 0.5) * H)); a[y * W + x] = 1;
    }
    const shut = style.startsWith('bob') ? 5 : 3; a = spread(spread(a, shut, Math.max), shut, Math.min);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { s += a[Math.min(H - 1, Math.max(0, y + j)) * W + ((x + i + W) % W)]; n++; } out[(k * H + y) * W + x] = Math.round((s / n) * 255); }
  });
  return out;
}
export const HEADWEAR = new Set(['policeCap', 'dressCap', 'fieldCap', 'helmet', 'baseballCap', 'beanie', 'sunHat', 'glasses', 'shades']);
/** Hats press the hair down; spectacles do not. */
export const HATS = new Set(['policeCap', 'dressCap', 'fieldCap', 'helmet', 'baseballCap', 'beanie', 'sunHat']);

/**
 * All pieces of one level as two float textures' worth of numbers: four texels
 * a vertex, one float a corner. -> { verts, vertRows, index, indexRows, range: { name: [first corner, corners] } }
 */
export const VERT_W = 1024, INDEX_W = 1024;
export function packParts(parts, level) {
  const names = Object.keys(parts), nv = names.reduce((s, n) => s + parts[n][level].n, 0), ni = names.reduce((s, n) => s + parts[n][level].index.length, 0);
  const vertRows = Math.ceil((nv * 4) / VERT_W), indexRows = Math.ceil(ni / INDEX_W), verts = new Float32Array(vertRows * VERT_W * 4), index = new Float32Array(indexRows * INDEX_W), range = {};
  let v0 = 0, c0 = 0;
  for (const name of names) {
    const g = parts[name][level];
    for (let i = 0; i < g.n; i++) {
      const o = (v0 + i) * 16, w = g.weights, s = w[i * 4] + w[i * 4 + 1] + w[i * 4 + 2] + w[i * 4 + 3] || 1, J = g.joints;
      verts.set([g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2], g.look[i * 4],
        g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2], g.look[i * 4 + 1] / 255,
        J[i * 4] + J[i * 4 + 1] * 64, J[i * 4 + 2] + J[i * 4 + 3] * 64, w[i * 4] / s, w[i * 4 + 1] / s,
        w[i * 4 + 2] / s, g.uv[i * 2], g.uv[i * 2 + 1], g.anchors[i] || -mouthCode(g.look[i * 4 + 2], g.look[i * 4 + 3])], o);      // a body's own points have no anchor: how they go with the mouth is there instead
    }
    /* A body's head and neck go last, so whoever looks out of it can be drawn without them (humans.js `self`). */
    const isHead = (t) => { let h = 0; for (let k = 0; k < 3; k++) { const v = g.index[t + k]; for (let b = 0; b < 4; b++) { const j = g.joints[v * 4 + b]; if (j === 4 || j === 5) h += g.weights[v * 4 + b]; } } return h > 1.2; };
    let at = c0, below = g.index.length; const body = name.startsWith('body:'), put = (t) => { for (let k = 0; k < 3; k++) index[at++] = v0 + g.index[t + k]; };
    if (body) { const top = []; for (let t = 0; t < g.index.length; t += 3) if (isHead(t)) top.push(t); else put(t); below = at - c0; top.forEach(put); } else for (let t = 0; t < g.index.length; t += 3) put(t);
    range[name] = [c0, g.index.length, below]; v0 += g.n; c0 += g.index.length;
  }
  return { verts, vertRows, index, indexRows, range };
}
