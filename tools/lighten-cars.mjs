/* Turns a heavy vendor car (up to 978 parts, 71 materials, 160k triangles) into
   the same car at a browser's price:
     node tools/lighten-cars.mjs <in.glb> <out.glb> <key>
   - rigs are baked closed; the result is in game axes (nose +X, ground 0, 4.64 m)
   - triangles nobody can see are dropped: rendered from 100 directions and from
     the driver's seat. Everything in the cabin is KEPT.
   - opaque materials share one atlas (colour, normal, rough/metal); paint, glass
     and lamps stay their own material
   - glass is alpha, not transmission (which redraws the scene every frame)
   - doors and wheels are nodes of their own, so they open and turn */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsSpecular, KHRMaterialsClearcoat, KHRMaterialsEmissiveStrength, EXTTextureWebP } from '@gltf-transform/extensions';
import { quantize, prune, dedup } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';
import { readCar, toCarSpace, islands, slotUv } from './lib/carmesh.mjs';

const [IN, OUT, KEY] = process.argv.slice(2);
const CARS = {
  'camaro-350': { paint: /^CarPaint$/, card: /^(Interior|AlumR)$/ },
  'camaro-jewel': { paint: /^material$/ },
  'camaro-patrol': { paint: /^CarPaint$/, card: /int|leather|plastic|chassis|black/i, top: 1.17 },
  'corvette-c6r': { paint: /ext1$/ },
  'corvette-zr1': { paint: /Paint_Material1$/ },
  monza: { paint: /^CarPaint1$/ },
  'porsche-gt3r': { paint: /Carpaint/, cut: true, take: /^(INT_Occlusion|INT_Carbon$|EXT_EXALTS)/ },
  'f40-comp': { paint: /^Paint$/ },
};
const car = CARS[KEY]; if (!car) throw new Error('unknown car ' + KEY);
const { doc: srcDoc, parts } = await readCar(IN); const { put } = toCarSpace(parts);
let steer = null;   // the driver's eye is set from it (vendorCars.fetchKit)
{ const walk = (n) => { if (steer) return; if (/steer/i.test(n.getName())) { steer = put(n.getWorldTranslation()); return; } n.listChildren().forEach(walk); }; srcDoc.getRoot().listScenes()[0].listChildren().forEach(walk); }
const triCount = (l) => l.reduce((s, p) => s + p.idx.length / 3, 0);
const before = { tris: triCount(parts), prims: parts.length, mats: new Set(parts.map((p) => p.mat)).size, mb: statSync(IN).size / 1e6 };

/* ---- materials ---------------------------------------------------------- */
const px = new Map();
async function pixels(tex) {
  if (!tex) return null;
  if (!px.has(tex)) { const { data, info } = await sharp(Buffer.from(tex.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); px.set(tex, { data, w: info.width, h: info.height }); }
  return px.get(tex);
}
const M = new Map();
for (const p of parts) {
  const m = p.mat; if (M.has(m)) continue;
  const n = m.getName(), f = m.getBaseColorFactor(), blend = m.getAlphaMode() === 'BLEND', trans = m.getExtension('KHR_materials_transmission')?.getTransmissionFactor() > 0;
  const base = await pixels(m.getBaseColorTexture()); let solid = f[3] > 0.95, cut = false;
  if (blend && base) { let lo = 0; for (let i = 3; i < base.data.length; i += 4) if (base.data[i] < 128) lo++; cut = lo > base.data.length / 4 * 0.002; let mid = 0; for (let i = 3; i < base.data.length; i += 4) if (base.data[i] > 40 && base.data[i] < 215) mid++; if (mid > base.data.length / 4 * 0.3) solid = false; }
  const lampMask = !!m.getEmissiveTexture() && /light|lamp/i.test(n);
  let kind;
  if (trans || (blend && !solid)) kind = f[3] < 0.02 && !trans ? 'gone' : 'glass';
  else if (car.paint.test(n)) kind = 'paint';
  else if (lampMask) kind = 'lamp';
  else kind = cut ? 'cut' : 'atlas';
  if (/WINDOWS|glass/i.test(n) && blend) kind = 'glass';
  M.set(m, { m, n, kind, base });
}
for (const p of parts) {   // paint, glass and lamps keep their own texture: bake its transform into the UVs
  const k = M.get(p.mat), m = p.mat; if (k.kind === 'atlas' || k.kind === 'cut') continue;
  const f = slotUv(m.getBaseColorTexture() ? m.getBaseColorTextureInfo() : m.getEmissiveTexture() ? m.getEmissiveTextureInfo() : m.getMetallicRoughnessTextureInfo());
  for (let i = 0; i < p.uv.length; i += 2) { const [a, b] = f(p.uv[i], p.uv[i + 1]); p.uv[i] = a; p.uv[i + 1] = b; }
}
if (KEY === 'camaro-350') for (const { m, n } of M.values()) {   // the finish vehicle/camaro.js used to put on at run time
  if (n === 'tire') m.setRoughnessFactor(0.86).setMetallicFactor(0);
  if (n === 'rimMat') m.setBaseColorFactor([0.283, 0.319, 0.376, 1]).setRoughnessFactor(0.23).setMetallicFactor(0.88);
  if (n === 'misc') m.setBaseColorFactor([1, 0.053, 0.022, 1]);
}
let P = parts.filter((p) => M.get(p.mat).kind !== 'gone').map((p) => ({ ...p, k: M.get(p.mat) }));

/* ---- a welded door: clip the shell along a convex outline -------------- */
if (car.cut) {
  const POLY = [[-0.44, 0.86], [-0.42, 0.42], [-0.36, 0.2], [0.68, 0.2], [0.74, 0.5], [0.66, 0.8]];   // side view, anticlockwise from the rear top
  P = P.flatMap((p) => {
    if (p.k.kind !== 'paint') return [p];
    const S = 3 + 3 + 2, V = [], get = (i) => [...p.pos.slice(i * 3, i * 3 + 3), ...p.nor.slice(i * 3, i * 3 + 3), ...p.uv.slice(i * 2, i * 2 + 2)];
    const out = { in: [[], []], out: [] };
    for (let t = 0; t < p.idx.length; t += 3) {
      let poly = [0, 1, 2].map((k) => get(p.idx[t + k])); const z = poly.reduce((a, v) => a + v[2], 0) / 3, nz = Math.abs(poly[0][5]);
      const fan = (q, dst) => { for (let i = 1; i < q.length - 1; i++) dst.push(q[0], q[i], q[i + 1]); };
      if (Math.abs(z) < 0.66 || nz < 0.15 || poly.some((v) => v[1] > 0.95)) { fan(poly, out.out); continue; }
      for (let e = 0; e < POLY.length && poly.length > 2; e++) {
        const [ax, ay] = POLY[e], [bx, by] = POLY[(e + 1) % POLY.length], side = (v) => (bx - ax) * (v[1] - ay) - (by - ay) * (v[0] - ax);
        const inn = [], ou = [];
        poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b); (sa >= 0 ? inn : ou).push(a); if (sa * sb < 0) { const u = sa / (sa - sb), c = a.map((x, j) => x + (b[j] - x) * u); inn.push(c); ou.push(c); } });
        if (ou.length > 2) fan(ou, out.out); poly = inn;
      }
      if (poly.length > 2) fan(poly, out.in[z > 0 ? 1 : 0]);
    }
    const mk = (l, door) => { const n = l.length, q = { ...p, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), idx: Uint32Array.from({ length: n }, (_, i) => i), col: null, door }; l.forEach((v, i) => { q.pos.set(v.slice(0, 3), i * 3); q.nor.set(v.slice(3, 6), i * 3); q.uv.set(v.slice(6), i * 2); }); return q; };
    return [mk(out.out), mk(out.in[0], 'L'), mk(out.in[1], 'R')].filter((q) => q.idx.length);
  });
}

/* ---- which node does each piece ride on ---------------------------------- */
// a door is a side panel of paint, 0.9-1.5 m long, amidships; its glass, card and mirror live in its box
const pieces = []; for (const p of P) { const l = islands(p); for (const o of l) pieces.push({ p, ...o, c: [0, 1, 2].map((k) => (o.min[k] + o.max[k]) / 2), s: [0, 1, 2].map((k) => o.max[k] - o.min[k]) }); }
const doors = [];
for (const s of [-1, 1]) {
  const skins = pieces.filter((q) => (q.p.door ? (q.p.door === 'R') === (s > 0) && q.s[0] > 0.3 : q.p.k.kind === 'paint' && q.s[0] > 0.9 && q.s[0] < 1.55 && q.s[1] > 0.45 && q.s[1] < 0.85 && q.s[2] < 0.32 && Math.sign(q.c[2]) === s && Math.abs(q.c[2]) > 0.6 && Math.abs(q.c[0]) < 0.95));
  const groups = [];
  for (const q of skins.sort((a, b) => b.s[0] - a.s[0])) { const g = groups.find((h) => Math.abs(h.c[0] - q.c[0]) < 0.3); if (g) { for (const k of [0, 1, 2]) { g.min[k] = Math.min(g.min[k], q.min[k]); g.max[k] = Math.max(g.max[k], q.max[k]); } } else groups.push({ c: q.c, min: [...q.min], max: [...q.max] }); }
  groups.sort((a, b) => b.c[0] - a.c[0]).forEach((g, i) => doors.push({ name: `Door_${i ? 'R' : 'F'}${s > 0 ? 'R' : 'L'}`, s, ...g }));
}
if (car.card) for (const q of [...pieces]) {   // the trim card is welded to the cabin: lift the side-facing faces behind the door off it
  if (!car.card.test(q.p.k.n)) continue;
  for (const d of doors) {
    const { pos, idx } = q.p, mine = [], rest = [];
    for (const t of q.tris) {
      const v = [0, 1, 2].map((k) => [0, 1, 2].map((a) => pos[idx[t + k] * 3 + a])), c = [0, 1, 2].map((a) => (v[0][a] + v[1][a] + v[2][a]) / 3);
      const e = [0, 1, 2].map((a) => v[1][a] - v[0][a]), f = [0, 1, 2].map((a) => v[2][a] - v[0][a]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1;
      const inBox = v.every((w) => w[0] > d.min[0] - 0.12 && w[0] < d.max[0] + 0.06 && w[1] > d.min[1] - 0.02 && w[1] < d.max[1] + 0.12 && w[2] * d.s > 0.5);
      (inBox && (Math.abs(n[2]) / l > 0.45 || c[2] * d.s > 0.64) ? mine : rest).push(t);
    }
    if (!mine.length) continue;
    q.tris = rest; pieces.push({ ...q, tris: mine, node: d.name });
  }
}
const bones = new Set();
for (const q of pieces) {
  if (q.node || !q.tris.length) continue;
  const oneSide = q.min[2] * q.max[2] > 0;   // a windscreen banner or a roof skin spans both sides
  if (q.p.door) { q.node = `Door_F${q.p.door}`; continue; }
  if (q.p.bone) { const nm = q.p.joints[q.p.bone[q.p.idx[q.tris[0]]]]; bones.add(nm); if (/Door/.test(nm)) { q.node = /Left/.test(nm) ? 'Door_FL' : 'Door_FR'; continue; } }
  const nm = /DOOR_(LEFT|RIGHT)|GLASS_(LEFT|RIGHT)(_QUARTER)?_mm_wind/.exec(q.p.name);
  if (nm) { q.node = (nm[1] ?? nm[2]) === 'LEFT' ? 'Door_FL' : 'Door_FR'; continue; }
  for (const d of doors) {
    if (!oneSide || Math.sign(q.c[2]) !== d.s) continue;
    const zi = Math.min(Math.abs(q.min[2]), Math.abs(q.max[2])), top = car.top ?? Math.max(d.max[1] + 0.42, 1.0);
    if (car.take?.test(q.p.k.n) && zi > 0.4 && q.s[0] > 1 && q.s[1] > 0.8 && q.min[0] > d.min[0] - 0.1) { q.node = d.name; break; }
    const inX = q.min[0] > d.min[0] - 0.045 - (q.c[1] > d.max[1] ? 0.3 : 0) && q.max[0] < d.max[0] + 0.03, inY = q.min[1] > d.min[1] - 0.03 && q.max[1] < top;
    const wide = q.c[1] > 0.78 ? 0.5 : 0.6;
    const seat = /seat|leather_seats|belt|alcantara|roof|occlusion|INT_Carbon$|electronics|chassis|rubber$/i.test(q.p.k.n) && KEY !== 'monza' || /^seat|roof/i.test(q.p.k.n);
    const seal = /rubber/i.test(q.p.k.n) && /046/.test(q.p.name);
    if (inX && inY && zi > wide && !seat && !seal) { q.node = d.name; break; }
    if (/mirror/i.test(q.p.k.n + q.p.name) && Math.abs(q.c[2]) > 0.72 && Math.abs(q.c[0] - d.max[0]) < 0.45 && d.name[5] === 'F') { q.node = d.name; break; }
  }
  // a mirror pod: small, outboard of the glass, by the front edge of the front door
  if (!q.node && oneSide) for (const d of doors) if (d.name[5] === 'F' && Math.sign(q.c[2]) === d.s && Math.min(Math.abs(q.min[2]), Math.abs(q.max[2])) > 0.66 && q.c[1] > 0.7 && q.c[1] < 1.12 && q.c[0] > d.max[0] - 0.62 && q.c[0] < d.max[0] + 0.02 && q.s[0] < 0.42) q.node = d.name;
}
// wheels: find the four tyres, then take every whole piece inside each
const tyres = pieces.filter((q) => q.s[1] > 0.5 && q.s[1] < 0.8 && Math.abs(q.s[0] - q.s[1]) < 0.06 && q.s[2] < 0.45 && q.min[1] < 0.06 && Math.abs(q.c[2]) > 0.5);
const hubs = {};
for (const q of tyres) { const n = `${q.c[0] > 0 ? 'F' : 'R'}${q.c[2] > 0 ? 'R' : 'L'}`, h = hubs[n]; if (!h || q.s[1] > h.d) hubs[n] = { c: q.c, d: q.s[1], w: q.s[2] }; }
if (Object.keys(hubs).length === 4) for (const q of pieces) {
  if (q.node) continue;
  const n = `${q.c[0] > 0 ? 'F' : 'R'}${q.c[2] > 0 ? 'R' : 'L'}`, h = hubs[n], r = h.d / 2 + 0.01;
  const far = Math.max(Math.hypot(q.min[0] - h.c[0], q.min[1] - h.c[1]), Math.hypot(q.max[0] - h.c[0], q.max[1] - h.c[1])) / 1.415;
  if (Math.abs(q.c[2] - h.c[2]) > h.w / 2 + 0.06 || far > r) continue;
  const caliper = /calip|misc|brakepad/i.test(q.p.k.n + q.p.name) || (KEY === 'porsche-gt3r' && /CALIPER/.test(q.p.k.n));
  const round = Math.hypot(q.c[0] - h.c[0], q.c[1] - h.c[1]) < 0.02;
  if (q.p.k.kind === 'paint') continue;
  q.node = (caliper && !round) ? `Caliper_${n}` : `Wheel_${n}`;
}

/* ---- visibility ---------------------------------------------------------- */
let total = 0; for (const p of P) { p.t0 = total; total += p.idx.length / 3; }
const seen = new Uint8Array(total), area = new Map();
{
  const solid = P.filter((p) => ['paint', 'atlas', 'lamp'].includes(p.k.kind) || p.k.kind === 'cut'), W = 1000;
  const depth = new Float32Array(W * W), who = new Int32Array(W * W);
  const cast = (proj) => {
    depth.fill(Infinity); who.fill(-1);
    for (const p of solid) {
      const n = p.pos.length / 3, s = p.scr ??= new Float32Array(n * 3);
      for (let i = 0; i < n; i++) proj(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2], s, i * 3);
      for (let t = 0; t < p.idx.length; t += 3) {
        const a = p.idx[t] * 3, b = p.idx[t + 1] * 3, c = p.idx[t + 2] * 3;
        if (s[a + 2] <= 0 || s[b + 2] <= 0 || s[c + 2] <= 0) continue;
        const ax = s[a], ay = s[a + 1], bx = s[b], by = s[b + 1], cx = s[c], cy = s[c + 1], d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (Math.abs(d) < 1e-9) continue;
        const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) + 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(W - 1, Math.floor(Math.max(ay, by, cy) + 0.5));
        const id = p.t0 + t / 3;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / d, v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / d, w = 1 - u - v;
          if (u < -1e-3 || v < -1e-3 || w < -1e-3) continue;
          const z = u * s[a + 2] + v * s[b + 2] + w * s[c + 2], o = y * W + x;
          if (z < depth[o]) { depth[o] = z; who[o] = p.k.kind === 'cut' ? who[o] : id; if (p.k.kind === 'cut') seen[id] = 1; }
        }
      }
    }
    for (let o = 0; o < who.length; o++) if (who[o] >= 0) seen[who[o]] = 1;
  };
  for (const el of [-6, 4, 16, 34, 62, 89]) for (let i = 0; i < (el === 89 ? 1 : 20); i++) {
    const az = (i + (el % 3) / 3) * Math.PI / 10, e = el * Math.PI / 180, f = [-Math.cos(az) * Math.cos(e), -Math.sin(e), -Math.sin(az) * Math.cos(e)], r = [Math.sin(az), 0, -Math.cos(az)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], k = W / 5;
    cast((x, y, z, s, o) => { y -= 0.65; s[o] = (x * r[0] + z * r[2]) * k + W / 2; s[o + 1] = (x * u[0] + y * u[1] + z * u[2]) * k + W / 2; s[o + 2] = x * f[0] + y * f[1] + z * f[2] + 10; });
  }
  for (const ex of [-0.55, -0.3, 0]) for (const ez of [-0.36, 0.36]) for (const ey of [0.86, 1.0]) for (let i = 0; i < 6; i++) {
    const F = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]][i], U = i > 3 ? [1, 0, 0] : [0, 1, 0], R = [F[1] * U[2] - F[2] * U[1], F[2] * U[0] - F[0] * U[2], F[0] * U[1] - F[1] * U[0]];
    cast((x, y, z, s, o) => { x -= ex; y -= ey; z -= ez; const d = x * F[0] + y * F[1] + z * F[2]; s[o + 2] = d > 0.03 ? d : -1; s[o] = (x * R[0] + y * R[1] + z * R[2]) / d * W / 2 + W / 2; s[o + 1] = (x * U[0] + y * U[1] + z * U[2]) / d * W / 2 + W / 2; });
  }
}
const pieceOf = new Map();
for (const q of pieces) for (const t of q.tris) { let m = pieceOf.get(q.p); if (!m) pieceOf.set(q.p, (m = new Map())); m.set(t, q); }
let hidden = 0;
for (const p of P) {
  const n = p.idx.length / 3, keep = new Uint8Array(n), vs = new Uint8Array(p.pos.length / 3), engine = /engine|chassis|mechanics|internal/i.test(p.k.n) && !/interior/i.test(p.k.n);
  for (let t = 0; t < n; t++) {
    const q = pieceOf.get(p).get(t * 3), c = [0, 1, 2].map((j) => (p.pos[p.idx[t * 3] * 3 + j] + p.pos[p.idx[t * 3 + 1] * 3 + j] + p.pos[p.idx[t * 3 + 2] * 3 + j]) / 3);
    const cabin = c[0] > -1.25 && c[0] < 0.95 && c[1] > 0.16 && Math.abs(c[2]) < 0.8 && !engine;
    if (p.k.kind === 'glass' || cabin || q.node || seen[p.t0 + t]) keep[t] = 1;
  }
  for (let r = 0; r < 1; r++) { for (let t = 0; t < n; t++) if (keep[t]) for (let k = 0; k < 3; k++) vs[p.idx[t * 3 + k]] = 1; for (let t = 0; t < n; t++) if (!keep[t] && vs[p.idx[t * 3]] + vs[p.idx[t * 3 + 1]] + vs[p.idx[t * 3 + 2]] > 1) keep[t] = 1; }
  for (let t = 0; t < n; t++) if (!keep[t]) hidden++;
  p.keep = keep;
}

/* ---- atlas --------------------------------------------------------------- */
const mats = [...M.values()].filter((k) => ['atlas', 'cut'].includes(k.kind));
for (const k of mats) {
  k.tris = []; k.lo = [Infinity, Infinity]; k.hi = [-Infinity, -Infinity];
  k.nrm = k.m.getNormalTexture() && !k.m.getNormalTextureInfo().getTexCoord() ? await pixels(k.m.getNormalTexture()) : null;
  k.at = Object.fromEntries([['base', k.m.getBaseColorTextureInfo()], ['nrm', k.m.getNormalTextureInfo()], ['mr', k.m.getMetallicRoughnessTextureInfo()], ['occ', k.m.getOcclusionTextureInfo()], ['emi', k.m.getEmissiveTextureInfo()]].map(([a, i]) => [a, slotUv(i)]));
  k.emi1 = k.m.getEmissiveTextureInfo()?.getTexCoord() > 0; k.mr = await pixels(k.m.getMetallicRoughnessTexture()); k.occ = await pixels(k.m.getOcclusionTexture()); k.emi = k.emi1 ? null : await pixels(k.m.getEmissiveTexture());
  k.tex = k.base || k.nrm || k.mr || k.emi;
  let span = 0, len = 0, uvl = 0;
  for (const p of P) if (p.k === k) for (let t = 0; t < p.keep.length; t++) if (p.keep[t]) {
    const i = [0, 1, 2].map((q) => p.idx[t * 3 + q]);
    for (const a of [0, 1]) { const v = i.map((q) => p.uv[q * 2 + a]), sh = Math.floor(Math.min(...v) + 1e-3); k.lo[a] = Math.min(k.lo[a], Math.min(...v) - sh); k.hi[a] = Math.max(k.hi[a], Math.max(...v) - sh); }
    const d = (q, r) => Math.hypot(...[0, 1, 2].map((a) => p.pos[q * 3 + a] - p.pos[r * 3 + a])); len += d(i[0], i[1]) + d(i[1], i[2]); uvl += Math.hypot(p.uv[i[0] * 2] - p.uv[i[1] * 2], p.uv[i[0] * 2 + 1] - p.uv[i[1] * 2 + 1]);
  }
  const X = [0, 1].map((a) => Math.max(1, Math.ceil(k.hi[a] - 1e-3)));
  k.rep = X; k.flat = !k.tex || X[0] * X[1] > 4 || !isFinite(k.lo[0]);
  const t = k.tex;
  const big = /int|seat|engine|door|roof|leather|belt|decal|chassis|cab/i.test(k.n) ? 512 : 1024;
  k.w = k.flat ? 8 : Math.min(big, t.w) * X[0]; k.h = k.flat ? 8 : Math.min(big, t.h) * X[1];
  if (!k.flat && !k.base) { k.w = Math.max(64, k.w / 2 | 0); k.h = Math.max(64, k.h / 2 | 0); }
}
const PAD = 6;
function pack(size, scale) {
  const l = [...mats].sort((a, b) => b.h - a.h); let x = 0, y = 0, row = 0;
  for (const k of l) { k.pw = k.flat ? 8 : Math.max(16, Math.round(k.w * scale)); k.ph = k.flat ? 8 : Math.max(16, Math.round(k.h * scale)); const w = k.pw + PAD * 2, h = k.ph + PAD * 2; if (x + w > size) { x = 0; y += row; row = 0; } if (y + h > size || w > size) return false; k.x = x + PAD; k.y = y + PAD; x += w; row = Math.max(row, h); }
  return true;
}
let SIZE = 1024, sc = 1; if (!pack(1024, 0.8)) { SIZE = 2048; while (!pack(2048, sc)) sc *= 0.94; } else while (!pack(1024, sc)) sc *= 0.96;
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const buf = () => Buffer.alloc(SIZE * SIZE * 4), A = { base: buf(), nrm: buf(), orm: buf(), emi: buf() }; let glow = false, cutAny = false;
for (let i = 0; i < SIZE * SIZE; i++) { A.nrm[i * 4] = A.nrm[i * 4 + 1] = 128; A.nrm[i * 4 + 2] = A.nrm[i * 4 + 3] = 255; A.base[i * 4 + 3] = A.orm[i * 4 + 3] = A.emi[i * 4 + 3] = 255; }
const area4 = (t, at, r0, r1, r2, r3, out) => {
  const a = at(r0, r1), b = at(r2, r3), u0 = Math.min(a[0], b[0]), v0 = Math.min(a[1], b[1]), u1 = Math.max(a[0], b[0]), v1 = Math.max(a[1], b[1]);   // box filter over a texel footprint, wrapping
  const x0 = Math.floor(u0 * t.w), x1 = Math.max(x0 + 1, Math.ceil(u1 * t.w - 1e-6)), y0 = Math.floor(v0 * t.h), y1 = Math.max(y0 + 1, Math.ceil(v1 * t.h - 1e-6)); let n = 0; out.fill(0);
  const sx = Math.max(1, (x1 - x0) >> 3), sy = Math.max(1, (y1 - y0) >> 3);
  for (let y = y0; y < y1; y += sy) for (let x = x0; x < x1; x += sx) { const o = ((((y % t.h) + t.h) % t.h) * t.w + (((x % t.w) + t.w) % t.w)) * 4; for (let c = 0; c < 4; c++) out[c] += t.data[o + c]; n++; }
  for (let c = 0; c < 4; c++) out[c] /= n * 255; return out;
};
for (const k of mats) {
  const m = k.m, f = m.getBaseColorFactor(), ef = m.getEmissiveFactor(), es = m.getExtension('KHR_materials_emissive_strength')?.getEmissiveStrength() ?? 1, sp = m.getExtension('KHR_materials_specular'), spec = sp ? sp.getSpecularFactor() : 1, ns = m.getNormalScale();
  const s = [0, 0, 0, 0], rf = m.getRoughnessFactor(), mf = m.getMetallicFactor();
  for (let y = -PAD; y < k.ph + PAD; y++) for (let x = -PAD; x < k.pw + PAD; x++) {
    const cx = Math.max(0, Math.min(k.pw - 1, x)), cy = Math.max(0, Math.min(k.ph - 1, y)), wrap = k.rep[0] * k.rep[1] > 1 || k.flat, ux = wrap ? x : cx, uy = wrap ? y : cy;
    const R = k.flat ? [0, 0, 1, 1] : [ux / k.pw * k.rep[0], uy / k.ph * k.rep[1], (ux + 1) / k.pw * k.rep[0], (uy + 1) / k.ph * k.rep[1]], o = ((k.y + y) * SIZE + k.x + x) * 4;
    if (k.base) area4(k.base, k.at.base, ...R, s); else s.fill(1);
    for (let c = 0; c < 3; c++) A.base[o + c] = Math.round(255 * srgb(Math.min(1, lin(s[c]) * f[c])));
    A.base[o + 3] = k.kind === 'cut' ? Math.max(1, Math.round(255 * s[3])) : 255; cutAny ||= k.kind === 'cut';
    if (k.nrm && !k.flat) { area4(k.nrm, k.at.nrm, ...R, s); for (let c = 0; c < 2; c++) A.nrm[o + c] = Math.round(255 * Math.max(0, Math.min(1, 0.5 + (s[c] - 0.5) * ns))); A.nrm[o + 2] = Math.round(255 * s[2]); }
    if (k.mr) area4(k.mr, k.at.mr, ...R, s); else s.fill(1);
    A.orm[o + 1] = Math.round(255 * s[1] * rf); A.orm[o + 2] = Math.round(255 * s[2] * mf); A.orm[o + 3] = Math.max(6, Math.round(255 * Math.min(1, spec)));
    if (k.occ) area4(k.occ, k.at.occ, ...R, s); else s.fill(1); A.orm[o] = Math.round(255 * s[0]);
    if (ef.some((v) => v > 0) && !k.emi1) { if (k.emi) area4(k.emi, k.at.emi, ...R, s); else s.fill(1); for (let c = 0; c < 3; c++) { A.emi[o + c] = Math.round(255 * srgb(Math.min(1, lin(s[c]) * ef[c] * Math.min(1, es)))); if (A.emi[o + c] > 8) glow = true; } }
  }
}

/* ---- write --------------------------------------------------------------- */
const doc = new Document(), bufr = doc.createBuffer(), scene = doc.createScene('car'); if (steer) scene.setExtras({ steer: steer.map((v) => +v.toFixed(3)) });
const webp = async (name, raw, size, out, q = 88) => doc.createTexture(name).setMimeType('image/webp').setImage(new Uint8Array(await sharp(raw, { raw: { width: size, height: size, channels: 4 } }).resize(out, out).webp({ quality: q, alphaQuality: 95, exact: true, effort: 5 }).toBuffer())).setURI(name + '.webp');
doc.createExtension(EXTTextureWebP).setRequired(true);
const spx = doc.createExtension(KHRMaterialsSpecular), ccx = doc.createExtension(KHRMaterialsClearcoat), esx = doc.createExtension(KHRMaterialsEmissiveStrength);
const half = SIZE / 2;
const tB = await webp('atlas_colour', A.base, SIZE, SIZE), tN = await webp('atlas_normal', A.nrm, SIZE, half, 92), tO = await webp('atlas_orm', A.orm, SIZE, half, 90), tE = glow ? await webp('atlas_glow', A.emi, SIZE, half / 2, 85) : null;
const atlas = (name, cut) => { const m = doc.createMaterial(name).setBaseColorTexture(tB).setNormalTexture(tN).setMetallicRoughnessTexture(tO).setOcclusionTexture(tO).setRoughnessFactor(1).setMetallicFactor(1).setDoubleSided(true); m.setExtension('KHR_materials_specular', spx.createSpecular().setSpecularTexture(tO)); if (tE) m.setEmissiveTexture(tE).setEmissiveFactor([1, 1, 1]); if (cut) m.setAlphaMode('MASK').setAlphaCutoff(0.5); return m; };
const matAtlas = atlas('Trim', false), matCut = cutAny ? atlas('Trim_cut', true) : null;
const shrink = async (tex, max) => { if (!tex) return null; const im = sharp(Buffer.from(tex.getImage())), md = await im.metadata(); const s = Math.min(1, max / Math.max(md.width, md.height)); return doc.createTexture(tex.getName() || 't').setMimeType('image/webp').setURI('t.webp').setImage(new Uint8Array(await im.resize(Math.round(md.width * s), Math.round(md.height * s)).webp({ quality: 88, alphaQuality: 95, effort: 5 }).toBuffer())); };
for (const k of M.values()) {
  if (k.kind === 'atlas') { k.out = matAtlas; continue; } if (k.kind === 'cut') { k.out = matCut; continue; } if (k.kind === 'gone') continue;
  const m = k.m, f = [...m.getBaseColorFactor()], o = doc.createMaterial(k.kind === 'paint' ? 'CarPaint' : m.getName()), trans = m.getExtension('KHR_materials_transmission')?.getTransmissionFactor() > 0;
  const max = k.kind === 'paint' ? 2048 : 512;
  if (k.kind === 'glass' && trans && !k.base && !/red|amber|orange/i.test(k.n)) for (const c of [0, 1, 2]) f[c] *= 0.08;   // transmission shows what is behind, it does not paint the pane
  if (k.kind === 'glass' && trans && !k.base) f[3] = Math.max(f[3], /red|amber|orange/i.test(k.n) ? 0.42 : 0.3);
  o.setBaseColorFactor(f).setRoughnessFactor(m.getRoughnessFactor()).setMetallicFactor(m.getMetallicFactor()).setDoubleSided(true).setAlphaMode(k.kind === 'glass' ? 'BLEND' : 'OPAQUE');
  if (k.kind === 'glass') o.setRoughnessFactor(Math.max(0.03, m.getRoughnessFactor()));
  o.setBaseColorTexture(await shrink(m.getBaseColorTexture(), max)); if (k.kind !== 'glass') o.setNormalTexture(await shrink(m.getNormalTexture(), 512)); o.setMetallicRoughnessTexture(await shrink(m.getMetallicRoughnessTexture(), 512)); o.setEmissiveTexture(await shrink(m.getEmissiveTexture(), 1024)).setEmissiveFactor(m.getEmissiveFactor());
  const sp = m.getExtension('KHR_materials_specular'), cc = m.getExtension('KHR_materials_clearcoat'), es = m.getExtension('KHR_materials_emissive_strength');
  if (sp) o.setExtension('KHR_materials_specular', spx.createSpecular().setSpecularFactor(sp.getSpecularFactor())); if (k.kind === 'paint' && !cc) o.setExtension('KHR_materials_clearcoat', ccx.createClearcoat().setClearcoatFactor(0.5).setClearcoatRoughnessFactor(0.08));   // lacquer over the same colour
  if (cc) o.setExtension('KHR_materials_clearcoat', ccx.createClearcoat().setClearcoatFactor(cc.getClearcoatFactor()).setClearcoatRoughnessFactor(cc.getClearcoatRoughnessFactor())); if (es) o.setExtension('KHR_materials_emissive_strength', esx.createEmissiveStrength().setEmissiveStrength(es.getEmissiveStrength()));
  k.out = o;
}
await MeshoptSimplifier.ready;
const nodes = new Map(), pivots = { Body: [0, 0, 0] };
for (const d of doors) pivots[d.name] = [d.max[0] - 0.015, 0, d.s * (Math.max(Math.abs(d.min[2]), Math.abs(d.max[2])) - 0.075)];
for (const [n, h] of Object.entries(hubs)) pivots[`Wheel_${n}`] = pivots[`Caliper_${n}`] = h.c;
const groups = new Map();
for (const p of P) for (let t = 0; t < p.keep.length; t++) if (p.keep[t]) {
  let nd = pieceOf.get(p).get(t * 3).node ?? 'Body'; if (!pivots[nd]) nd = 'Body';
  const key = nd + '|' + (p.k.out === matAtlas ? 'atlas' : p.k.out === matCut ? 'cut' : p.k.n); let g = groups.get(key); if (!g) groups.set(key, (g = { nd, out: p.k.out, P: [], N: [], U: [], C: [], I: [], map: new Map(), col: false }));
  const k = p.k, sh = [0, 0]; if (k.x !== undefined && !k.flat) for (const a of [0, 1]) sh[a] = Math.floor(Math.min(...[0, 1, 2].map((q) => p.uv[p.idx[t * 3 + q] * 2 + a])) + 1e-3);
  for (let q = 0; q < 3; q++) {
    const i = p.idx[t * 3 + q], o = pivots[nd]; let u = p.uv[i * 2], v = p.uv[i * 2 + 1];
    if (k.x !== undefined) { if (k.flat) { u = (k.x + 4) / SIZE; v = (k.y + 4) / SIZE; } else { u = (k.x + (u - sh[0]) / k.rep[0] * k.pw) / SIZE; v = (k.y + (v - sh[1]) / k.rep[1] * k.ph) / SIZE; } }
    const pp = [0, 1, 2].map((a) => p.pos[i * 3 + a] - o[a]), nn = [...p.nor.slice(i * 3, i * 3 + 3)], id = [...pp.map((x) => Math.round(x * 2e4)), ...nn.map((x) => Math.round(x * 60)), Math.round(u * 8192), Math.round(v * 8192)].join();
    let w = g.map.get(id); if (w === undefined) { w = g.map.size; g.map.set(id, w); g.P.push(...pp); g.N.push(...nn); g.U.push(u, v); const c = p.col ? [...p.col.slice(i * 3, i * 3 + 3)] : [1, 1, 1]; if (c.some((x) => x < 0.97)) g.col = true; g.C.push(...c); }
    g.I.push(w);
  }
}
let after = 0, draws = 0;
for (const g of groups.values()) {
  let I = Uint32Array.from(g.I).filter(() => true); { const J = []; for (let i = 0; i < I.length; i += 3) if (I[i] !== I[i + 1] && I[i + 1] !== I[i + 2] && I[i] !== I[i + 2]) J.push(I[i], I[i + 1], I[i + 2]); I = Uint32Array.from(J); }
  const n = g.P.length / 3, at = new Float32Array(n * 5); for (let i = 0; i < n; i++) { at.set(g.N.slice(i * 3, i * 3 + 3), i * 5); at.set(g.U.slice(i * 2, i * 2 + 2), i * 5 + 3); }
  const paint = g.out.getName() === 'CarPaint', lim = paint ? 0.0008 : /^Wheel/.test(g.nd) ? 0.0012 : 0.002, uvw = SIZE / 1024;
  if (I.length > 600) { const [r] = MeshoptSimplifier.simplifyWithAttributes(I, Float32Array.from(g.P), 3, at, 5, [...Array(3).fill(paint ? 0.02 : 0.01), 0.5 * uvw, 0.5 * uvw], null, 3 * Math.round(I.length / 3 * (paint ? 0.45 : 0.25)), lim, ['ErrorAbsolute']); I = r; }
  const used = new Map(), J = Array.from(I, (i) => { let w = used.get(i); if (w === undefined) used.set(i, (w = used.size)); return w; }), pick = (src, k, T) => { const o = new T(used.size * k); for (const [a, b] of used) for (let j = 0; j < k; j++) o[b * k + j] = src[a * k + j]; return o; };
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(bufr);
  const pr = doc.createPrimitive().setIndices(acc('SCALAR', used.size > 65535 ? Uint32Array.from(J) : Uint16Array.from(J))).setAttribute('POSITION', acc('VEC3', pick(g.P, 3, Float32Array))).setAttribute('NORMAL', acc('VEC3', pick(g.N, 3, Float32Array))).setAttribute('TEXCOORD_0', acc('VEC2', pick(g.U, 2, Float32Array))).setMaterial(g.out);
  if (g.col) pr.setAttribute('COLOR_0', acc('VEC3', pick(g.C, 3, Float32Array)));
  let nd = nodes.get(g.nd); if (!nd) { nd = doc.createNode(g.nd).setTranslation(pivots[g.nd]); nodes.set(g.nd, nd); scene.addChild(nd); }
  nd.addChild(doc.createNode(g.nd + '_' + g.out.getName()).setMesh(doc.createMesh(g.nd + '_' + g.out.getName()).addPrimitive(pr))); after += J.length / 3; draws++;
}
doc.createNode(); await doc.transform(dedup(), prune({ keepLeaves: false, keepAttributes: true }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14, quantizeColor: 8 }));
await new NodeIO().registerExtensions(ALL_EXTENSIONS).write(OUT, doc);
console.log(KEY, JSON.stringify({ mb: [+before.mb.toFixed(1), +(statSync(OUT).size / 1e6).toFixed(2)], steer, tris: [before.tris, after], parts: [before.prims, draws], mats: [before.mats, doc.getRoot().listMaterials().length], hidden, atlas: SIZE, sc: +sc.toFixed(2), doors: doors.map((d) => d.name), hubs: Object.keys(hubs).length }));
