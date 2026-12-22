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

const work = process.argv[2], OUT = new URL('../../public/models/humans/', import.meta.url).pathname;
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
  amara: { hair: [1900, 480, 150], cloth: [1650, 0, 0] },
  omar: { ease: [0, 0, 0], easeLow: [.003, .005, .009] },     // dungarees go over the shirt
  kenji: { ease: [0, .003, .007] },                           // a suit: jacket and trousers are one region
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

const doc = new Document(), b = doc.createBuffer(), scene = doc.createScene('humans');
const meta = { version: 1, joints: man.joints.slice(0, 22), fingers: man.joints.slice(22), bones: man.bones, parents: man.parents, regions: man.regions, people: [] };
for (const p of man.people) {
  who = p.name;
  const buzz = !p.parts.some(q => q.kind === 'hair');
  const groups = [p.parts.filter(q => BODY.includes(q.kind)), ...p.parts.filter(q => !BODY.includes(q.kind)).map(q => [q])].map((g) => pool(Object.assign(g, { hair: !buzz })));
  markShared(groups[0]);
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
