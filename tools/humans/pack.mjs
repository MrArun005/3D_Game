// Halstead Bay's people, step 2 of 2: LODs and the shipped GLB.
//   node tools/humans/pack.mjs <work dir from build.py>
// Writes public/models/humans/humans.glb (one mesh per person and LOD, attributes
// POSITION NORMAL TEXCOORD_0 JOINTS_0 WEIGHTS_0 and _LOOK = region, AO) and
// public/models/humans/skeleton.json (the rig contract, palettes, LOD counts).
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const work = process.argv[2], OUT = process.argv[3] ? process.argv[3] + '/' : new URL('../../public/models/humans/', import.meta.url).pathname;
const man = JSON.parse(readFileSync(`${work}/people.json`)), bin = readFileSync(`${work}/people.bin`);
const buf = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length);
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;

/* triangle targets per part and LOD; the face is what you look at */
const TARGET = {
  face: [1900, 440, 190], scalp: [360, 80, 30], hand: [760, 200, 110], skin: [520, 110, 40],
  buzz: [900, 230, 80],                       // a shaved head is all outline
  cloth: [2300, 840, 300], shoe: [640, 160, 56], hair: [1250, 340, 110], eye: [120, 20, 8],
};
const BODY = ['face', 'scalp', 'hand', 'skin'];

const F = ([o, n]) => new Float32Array(buf, o, n), U8 = ([o, n]) => new Uint8Array(buf, o, n), U32 = ([o, n]) => new Uint32Array(buf, o, n);

/** Join parts into one vertex pool, remembering which part each vertex came from. */
function pool(parts) {
  let n = 0; const g = { kind: [], pos: [], nrm: [], uv: [], j: [], w: [], look: [], index: [], part: [] };
  parts.forEach((p, k) => {
    const pos = F(p.pos), nrm = F(p.nrm), uv = F(p.uv), w = F(p.weights), j = U8(p.joints), r = U8(p.region), ao = F(p.ao);
    g.pos.push(...pos); g.nrm.push(...nrm); g.uv.push(...uv); g.j.push(...j); g.w.push(...w);
    for (let i = 0; i < p.n; i++) { g.look.push(r[i], ao[i]); g.part.push(k); }
    for (const i of U32(p.index)) g.index.push(i + n);
    g.kind.push(p.kind === 'scalp' && !parts.hair ? 'buzz' : p.kind); n += p.n;
  });
  g.n = n; g.index = new Uint32Array(g.index); g.pos = new Float32Array(g.pos);
  // attributes the collapse should respect: normal, uv, region/AO, dominant weights
  const A = 3 + 2 + 2; g.attr = new Float32Array(n * A);
  for (let i = 0; i < n; i++) g.attr.set([g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2], g.uv[i * 2], g.uv[i * 2 + 1], g.look[i * 2], g.look[i * 2 + 1]], i * A);
  return g;
}

/* cards need their triangles more than a leotard does */
const EXTRA = {
  amara: { hair: [1900, 480, 150], cloth: [1650, 0, 0], hidden: 0 },     // a cropped top: you see up under its hem
  omar: { ease: [0, 0, 0], easeLow: [.003, .005, .009] },     // dungarees go over the shirt
  kenji: { ease: [0, .003, .007], jacket: true },                           // a suit: jacket and trousers are one region
  andre: { hidden: .4 },                                      // broad shoulders under a thin tee
};
let who = '';
/* Past the near LOD:
   - triangles no light reaches (linings, the mouth, skin deep in a sleeve) go:
     once coarse they cut through the layer above them;
   - cloth and bare skin share one budget by area, so bare legs are not given
     the few triangles an ankle needs;
   - cloth is eased outward to stay clear of the skin, tops more than trousers
     and skirts because they hang over them (this one at every LOD);
   - occlusion gets a floor, since one dark hem vertex now shades a whole panel. */
const HIDDEN = .1, BY_AREA = [0, 1080, 430], EASE = [.004, .006, .010], EASE_LOW = [0, .001, .002], AO_MIN = [0, .45, .65];
let budget = {};
const goal = (k, lod) => (lod && budget[k]) || (EXTRA[who]?.[k] ?? TARGET[k])[lod];
const seen = (g, index) => { const o = []; for (let i = 0; i < index.length; i += 3) if (Math.max(...[0, 1, 2].map(k => g.look[index[i + k] * 2 + 1])) >= HIDDEN) o.push(index[i], index[i + 1], index[i + 2]); return new Uint32Array(o); };

const LODW = JSON.parse(process.env.LODW ?? 'null') ?? [[.35, 1.5, .2, .12], [.03, .3, .1, .02], [.008, .08, .05, .005]];     // normal, uv, region, AO
function run(g, index, target, lock, { weights = LODW[0], flags = [] } = {}) {
  if (index.length / 3 <= target) return index;
  /* The simplifier scales positions by the mesh's extent, so on a 1.8 m body a
     5 cm bite out of a hem costs .03 while a normal swings by 1. Past the near
     LOD the outline has to outweigh everything else or the hems, jaws and
     cuffs are what gets eaten. */
  const [N, T, R, O] = weights;
  const W = [N, N, N, T, T, R, O];
  return MeshoptSimplifier.simplifyWithAttributes(index, g.pos, 3, g.attr, 7, W, lock, Math.floor(target) * 3, 1, flags)[0];
}

/** One LOD of a group: every part to its own target, then (body) a pass over the borders. */
function level(g, lod) {
  let index = lod ? g.seen : g.bare;
  const total = g.kind.reduce((s, k) => s + goal(k, lod), 0);
  const flags = lod && g.kind[0] === 'hair' || lod === 2 && g.kind[0] === 'cloth' ? ['Permissive'] : [], weights = LODW[lod];
  if (g.kind.length === 1) {
    // shirt and trousers, left and right shoe: separate shells, each its share by area, so no shell is starved
    // (crumbs under 2 % -- buttons, buckles, hair cards -- share one pool)
    const all = split(g, index), whole = areaOf(g, index), big = all.filter(s => areaOf(g, s) > whole * .02), crumbs = all.filter(s => !big.includes(s)).flatMap(s => [...s]);
    const shells = g.kind[0] === 'hair' ? [index] : crumbs.length ? [...big, new Uint32Array(crumbs)] : big;
    const size = shells.map(s => areaOf(g, s) ** .8), sum = size.reduce((a, c) => a + c, 0);       // .8: a little extra for the small ones
    index = new Uint32Array(shells.flatMap((s, i) => [...run(g, s, total * size[i] / sum, null, { weights, flags })]));
  }
  else {
    const out = [];
    g.kind.forEach((k, id) => {
      const own = []; for (let i = 0; i < index.length; i += 3) if (g.part[index[i]] === id) own.push(index[i], index[i + 1], index[i + 2]);
      // border positions shared with another part stay put in this pass
      out.push(run(g, new Uint32Array(own), goal(k, lod) * 1.12, g.shared, { weights, flags }));
    });
    index = new Uint32Array(out.flatMap(a => [...a]));
    index = run(g, index, total, null, { weights, flags });
  }
  return index;
}

/** Connected shells of an index buffer (welded by position). */
function split(g, index) {
  const id = new Map(), rep = new Int32Array(g.n), p = Int32Array.from({ length: g.n }, (_, i) => i);
  for (let i = 0; i < g.n; i++) { const k = `${g.pos[i * 3].toFixed(5)},${g.pos[i * 3 + 1].toFixed(5)},${g.pos[i * 3 + 2].toFixed(5)}`; if (!id.has(k)) id.set(k, i); rep[i] = id.get(k); }
  const f = (i) => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; };
  for (let i = 0; i < index.length; i += 3) { const a = f(rep[index[i]]); p[f(rep[index[i + 1]])] = a; p[f(rep[index[i + 2]])] = f(a); }
  const out = new Map();
  for (let i = 0; i < index.length; i += 3) { const r = f(rep[index[i]]); (out.get(r) ?? out.set(r, []).get(r)).push(index[i], index[i + 1], index[i + 2]); }
  return [...out.values()].map(a => new Uint32Array(a));
}
function areaOf(g, idx) {
  let s = 0; const P = g.pos;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[c + k] - P[a + k]);
    s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return s;
}

function markShared(g) {
  const seen = new Map(); g.shared = new Uint8Array(g.n);
  for (let i = 0; i < g.n; i++) {
    const k = `${g.pos[i * 3].toFixed(5)},${g.pos[i * 3 + 1].toFixed(5)},${g.pos[i * 3 + 2].toFixed(5)}`;
    (seen.get(k) ?? seen.set(k, []).get(k)).push(i);
  }
  for (const v of seen.values()) if (v.some(i => g.part[i] !== g.part[v[0]])) for (const i of v) g.shared[i] = 1;
}

/**
 * What lies under a garment and too close to it. The AO test above cannot see
 * it: where a body pokes through a tight shirt it is out in the light, and that
 * is exactly where it shows (Andre's right shoulder, 2026-12-22). A vertex is
 * covered when a triangle of the garment is within `reach` of it, facing the
 * same way. Covered ones are tucked in to lie CLEAR beneath the garment, and a
 * triangle covered at all three corners, with no hem, cuff or collar within
 * HEM, is dropped: whatever the pose there is a whole shirt above it.
 * Changes g.pos; -> { index: what is left of `index`, poke: vertices that were outside, dropped }.
 */
const REACH = .014, HEM = .014, CLEAR = .006;
function tuck(g, index, over, reach = REACH) {
  const cell = .03, cellOf = (p, x = 0, y = 0, z = 0) => `${Math.floor(p[0] / cell) + x},${Math.floor(p[1] / cell) + y},${Math.floor(p[2] / cell) + z}`;
  const put = (m, p, v) => { const k = cellOf(p); (m.get(k) ?? m.set(k, []).get(k)).push(v); };
  const near = (m, p) => { const o = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) { const v = m.get(cellOf(p, x, y, z)); if (v) o.push(...v); } return o; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const name = (p) => p.map(x => x.toFixed(5)).join();
  const faces = new Map(), rims = new Map();
  for (const c of over) {
    const P = (i) => [c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]], edges = new Map();
    for (let i = 0; i < c.index.length; i += 3) {
      const [A, B, C] = [P(c.index[i]), P(c.index[i + 1]), P(c.index[i + 2])], u = sub(B, A), v = sub(C, A), m = cross(u, v), L = Math.hypot(...m); if (L < 1e-12) continue;
      const f = { A, u, v, n: m.map(x => x / L) }, at = new Set();
      for (let a = 0; a <= 6; a++) for (let b = 0; b <= 6 - a; b++) { const q = A.map((x, k) => x + u[k] * a / 6 + v[k] * b / 6), k = cellOf(q); if (!at.has(k)) { at.add(k); put(faces, q, f); } }
      for (const [a, b] of [[A, B], [B, C], [C, A]]) { const k = [name(a), name(b)].sort().join('|'); edges.set(k, edges.has(k) ? null : [a, b]); }
    }
    for (const e of edges.values()) if (e) for (let a = 0; a <= 4; a++) { const q = e[0].map((x, k) => x + (e[1][k] - x) * a / 4); put(rims, q, q); }
  }
  // one answer per position, so vertices split at a seam stay together
  const spots = new Map(); for (const i of new Set(index)) { const k = name([g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]); (spots.get(k) ?? spots.set(k, []).get(k)).push(i); }
  const covered = new Uint8Array(g.n); let poke = 0;
  for (const own of spots.values()) {
    const p = [0, 1, 2].map(k => g.pos[own[0] * 3 + k]), n = [0, 1, 2].map(k => own.reduce((s, i) => s + g.nrm[i * 3 + k], 0) / own.length); let best = null, d = reach;
    for (const f of near(faces, p)) {
      if (dot(f.n, n) < .5) continue;                       // a lining faces the other way
      const w = sub(p, f.A), h = dot(w, f.n); if (Math.abs(h) >= d) continue;
      const uu = dot(f.u, f.u), vv = dot(f.v, f.v), uv = dot(f.u, f.v), wu = dot(w, f.u), wv = dot(w, f.v), D = uu * vv - uv * uv, a = (vv * wu - uv * wv) / D, b = (uu * wv - uv * wu) / D;
      if (a < -.02 || b < -.02 || a + b > 1.02) continue;
      d = Math.abs(h); best = { h, n: f.n };
    }
    if (!best) continue;
    if (best.h > -.0005) poke++;
    if (best.h > -CLEAR) for (const i of own) for (let k = 0; k < 3; k++) g.pos[i * 3 + k] -= best.n[k] * (best.h + CLEAR);
    if (!near(rims, p).some(q => Math.hypot(...sub(q, p)) < HEM)) for (const i of own) covered[i] = 1;
  }
  const keep = []; for (let i = 0; i < index.length; i += 3) if (!(covered[index[i]] && covered[index[i + 1]] && covered[index[i + 2]])) keep.push(index[i], index[i + 1], index[i + 2]);
  return { index: new Uint32Array(keep), poke, dropped: (index.length - keep.length) / 3 };
}

/** Close pinholes: rings of up to `most` open edges (the build cut hidden skin triangle by triangle and left a few in Amara's back). */
function close(g, index, most = 8) {
  const at = (i) => [0, 1, 2].map(k => g.pos[i * 3 + k].toFixed(5)).join(), edges = new Map(), next = new Map(), add = [];
  for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) { const a = index[i + k], b = index[i + (k + 1) % 3]; edges.set(at(a) + '|' + at(b), [a, b]); }
  for (const [k, [a, b]] of edges) { const [p, q] = k.split('|'); if (p !== q && !edges.has(q + '|' + p)) next.set(q, [a, p, next.has(q)]); }   // the rim, walked backwards
  const done = new Set();
  for (const start of next.keys()) {
    const ring = []; let k = start; while (next.has(k) && !done.has(k) && !next.get(k)[2] && ring.length <= most) { done.add(k); ring.push(next.get(k)[0]); k = next.get(k)[1]; }
    if (k === start && ring.length > 2 && ring.length <= most) for (let i = 1; i + 1 < ring.length; i++) add.push(ring[0], ring[i], ring[i + 1]);
  }
  return { index: new Uint32Array([...index, ...add]), added: add.length / 3 };
}

const doc = new Document(), b = doc.createBuffer(), scene = doc.createScene('humans');
const meta = { version: 1, joints: man.joints.slice(0, 22), fingers: man.joints.slice(22), bones: man.bones, parents: man.parents, regions: man.regions, people: [] };
for (const p of man.people) {
  who = p.name;
  const buzz = !p.parts.some(q => q.kind === 'hair');
  const groups = [p.parts.filter(q => BODY.includes(q.kind)), ...p.parts.filter(q => !BODY.includes(q.kind)).map(q => [q])].map((g) => pool(Object.assign(g, { hair: !buzz })));
  markShared(groups[0]);
  const [body, cloths] = [groups[0], groups.filter(g => g.kind[0] === 'cloth')], skin = tuck(body, body.index, cloths);
  if (skin.poke) body.index = skin.index;
  const holes = close(body, body.index); body.index = holes.index; if (holes.added) console.log(p.name.padEnd(8), holes.added, 'triangles close pinholes in the skin');
  console.log(p.name.padEnd(8), skin.poke, 'skin vertices were outside the cloth,', skin.poke ? skin.dropped : 0, 'covered triangles dropped');
  if (EXTRA[who]?.jacket) for (const g of cloths) {          // trousers run on up inside the jacket
    const [jacket, trousers, ...rest] = split(g, g.index).sort((a, c) => areaOf(g, c) - areaOf(g, a)), t = tuck(g, trousers, [{ pos: g.pos.slice(), index: jacket }], .03);
    g.index = new Uint32Array([jacket, t.index, ...rest].flatMap(a => [...a])); console.log(p.name.padEnd(8), t.dropped, 'triangles of trousers inside the jacket dropped');
  }
  const area = { cloth: 0, skin: 0 };
  for (const g of groups) {
    g.seen = seen(g, g.index);
    // near: only skin under clothes goes (a mouth may be looked into, a lining may swing open)
    g.bare = g.index.filter((_, i) => /cloth|shoe|hair|face|eye/.test(g.kind[g.part[g.index[i - i % 3]]]) || [0, 1, 2].some(k => g.look[g.index[i - i % 3 + k] * 2 + 1] >= (EXTRA[who]?.hidden ?? HIDDEN)));
    g.kind.forEach((k, id) => { if (k in area) area[k] += areaOf(g, g.seen.filter((_, i) => g.part[g.seen[i - i % 3]] === id)); }); }
  const tris = [], verts = [];
  for (let lod = 0; lod < 3; lod++) {
    budget = Object.fromEntries(Object.entries(area).map(([k, a]) => [k, BY_AREA[lod] * a / (area.cloth + area.skin)]));
    const pos = [], nrm = [], uv = [], jo = [], we = [], look = [], index = [];
    for (const g of groups) {
      const idx = level(g, lod), map = new Map(), cloth = g.kind[0] === 'cloth';
      for (const i of idx) {
        if (!map.has(i)) {
          map.set(i, pos.length / 3);
          const out = !cloth ? 0 : g.look[i * 2] === man.regions.bottom ? (EXTRA[who]?.easeLow ?? EASE_LOW)[lod] : (EXTRA[who]?.ease ?? EASE)[lod];
          pos.push(...[0, 1, 2].map(k => g.pos[i * 3 + k] + g.nrm[i * 3 + k] * out)); nrm.push(...g.nrm.slice(i * 3, i * 3 + 3)); uv.push(g.uv[i * 2], g.uv[i * 2 + 1]);
          const w = g.w.slice(i * 4, i * 4 + 4).map(x => Math.round(x * 255)); w[0] += 255 - w.reduce((a, c) => a + c, 0);
          we.push(...w); jo.push(...g.j.slice(i * 4, i * 4 + 4).map((x, k) => (w[k] ? x : 0)));
          look.push(g.look[i * 2], Math.round(Math.max(g.look[i * 2 + 1], AO_MIN[lod]) * 255), 0, 0);
        }
        index.push(map.get(i));
      }
    }
    const acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(b);
    const prim = doc.createPrimitive().setIndices(acc('SCALAR', new Uint16Array(index)))
      .setAttribute('POSITION', acc('VEC3', new Float32Array(pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(nrm)))
      .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(uv))).setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(jo)))
      .setAttribute('WEIGHTS_0', acc('VEC4', new Uint8Array(we)).setNormalized(true)).setAttribute('_LOOK', acc('VEC4', new Uint8Array(look)));
    const name = `${p.name}_l${lod}`;
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
    tris.push(index.length / 3); verts.push(pos.length / 3);
  }
  meta.people.push({ name: p.name, sex: p.sex, hipHeight: p.offsets[0][1], offsets: p.offsets, palette: p.palette, tris, verts });
  console.log(p.name.padEnd(8), 'tris', tris.join(' / '), 'verts', verts.join(' / '));
}
meta.reference = { man: 'marcus', woman: 'emma' };
await doc.transform(prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }));
mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
await io.write(OUT + 'humans.glb', doc);
writeFileSync(OUT + 'skeleton.json', JSON.stringify(meta).replaceAll('{"name"', '\n{"name"') + '\n');
console.log('humans.glb', (statSync(OUT + 'humans.glb').size / 1e6).toFixed(2), 'MB');
