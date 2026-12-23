/* Display copies of the player cars for the garage (world/showroom.js):
     node tools/showroom-cars.mjs                  all of them (needs sharp)
     node tools/showroom-cars.mjs bracken riva-6   only these built cars
   12k triangles (built cars) to 24-46k (liveries), one mesh per material, doors shut, wheels on.
   The eight vendor cars come from their light files and stay in that folder
   (same licences); those built in code are baked with vertex colours. */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP, KHRMaterialsClearcoat } from '@gltf-transform/extensions';
import { quantize, prune, dedup } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { mkdirSync, statSync, readdirSync } from 'node:fs';
import * as T from 'three';
import { readCar } from './lib/carmesh.mjs';

const only = process.argv.slice(2), sharp = only.length ? null : (await import('sharp')).default;
const DIR = 'public/models/vendor/sketchfab/', OUT = DIR + 'show/', OWN = 'public/models/garage/';
mkdirSync(OUT, { recursive: true }); mkdirSync(OWN, { recursive: true });
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

/** groups: Map(key -> { mat, P, N, U, C?, I }), written as one node per material */
async function write(file, groups, doc, budget) {
  const buf = doc.createBuffer(), scene = doc.createScene('car'), all = [...groups.values()], total = all.reduce((s, g) => s + g.I.length / 3, 0);
  let tris = 0;
  for (const g of all) {
    const n = g.P.length / 3, want = Math.min(1, budget / total), k = g.C ? 6 : 5, at = new Float32Array(n * k);
    for (let i = 0; i < n; i++) { at.set(g.N.slice(i * 3, i * 3 + 3), i * k); at.set(g.C ? g.C.slice(i * 3, i * 3 + 3) : g.U.slice(i * 2, i * 2 + 2), i * k + 3); }
    // weld exact duplicates first so the simplifier sees a surface, not loose triangles
    const seen = new Map(), re = new Uint32Array(n); for (let i = 0; i < n; i++) { const id = [...g.P.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 5e3)), ...at.slice(i * k, i * k + k).map((v) => Math.round(v * 200))].join(); let w = seen.get(id); if (w === undefined) seen.set(id, (w = i)); re[i] = w; }
    let I = Uint32Array.from(g.I, (i) => re[i]);
    [I] = MeshoptSimplifier.simplifyWithAttributes(I, Float32Array.from(g.P), 3, at, k, k === 6 ? [0.008, 0.008, 0.008, 0.2, 0.2, 0.2] : [0.02, 0.02, 0.02, 2, 2], null, 3 * Math.round(I.length / 3 * want), 0.025, g.C ? ['ErrorAbsolute', 'Permissive', 'Prune'] : ['ErrorAbsolute', 'Prune']   /* a livery smears if triangles may collapse across its seams */);
    const used = new Map(), J = Array.from(I, (i) => { let w = used.get(i); if (w === undefined) used.set(i, (w = used.size)); return w; });
    const pick = (src, c) => { const o = new Float32Array(used.size * c); for (const [a, b] of used) for (let j = 0; j < c; j++) o[b * c + j] = src[a * c + j]; return o; };
    const acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
    const p = doc.createPrimitive().setMaterial(g.mat).setIndices(acc('SCALAR', used.size > 65535 ? Uint32Array.from(J) : Uint16Array.from(J)))
      .setAttribute('POSITION', acc('VEC3', pick(g.P, 3))).setAttribute('NORMAL', acc('VEC3', pick(g.N, 3))).setAttribute('TEXCOORD_0', acc('VEC2', pick(g.U, 2)));
    if (g.C) p.setAttribute('COLOR_0', acc('VEC3', pick(g.C, 3)));
    scene.addChild(doc.createNode(g.mat.getName()).setMesh(doc.createMesh(g.mat.getName()).addPrimitive(p))); tris += J.length / 3;
  }
  await doc.transform(dedup(), prune({ keepAttributes: true }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 13 }));
  await io.write(file, doc);
  console.log(file, (statSync(file).size / 1e6).toFixed(2) + ' MB', tris, 'tris', all.length, 'draws');
}

for (const f of only.length ? [] : readdirSync(DIR).filter((n) => n.endsWith('.glb'))) {
  const { parts } = await readCar(DIR + f, { pose: false }), doc = new Document(), groups = new Map(), tex = new Map();
  doc.createExtension(EXTTextureWebP).setRequired(true); const ccx = doc.createExtension(KHRMaterialsClearcoat);
  const shrink = async (t, max) => { if (!t) return null; if (!tex.has(t)) tex.set(t, doc.createTexture(t.getName()).setMimeType('image/webp').setURI('t.webp').setImage(new Uint8Array(await sharp(Buffer.from(t.getImage())).resize(max, max, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82, alphaQuality: 90 }).toBuffer()))); return tex.get(t); };
  for (const p of parts) {
    const m = p.mat, glass = m.getAlphaMode() === 'BLEND', cut = m.getAlphaMode() === 'MASK', key = m.getName();
    let g = groups.get(key);
    if (!g) {
      const o = doc.createMaterial(key).setBaseColorFactor(m.getBaseColorFactor()).setRoughnessFactor(m.getRoughnessFactor()).setMetallicFactor(m.getMetallicFactor()).setAlphaMode(m.getAlphaMode()).setAlphaCutoff(0.5).setDoubleSided(true);
      o.setBaseColorTexture(await shrink(m.getBaseColorTexture(), glass ? 256 : 1024)).setMetallicRoughnessTexture(await shrink(m.getMetallicRoughnessTexture(), 512));
      if (key === 'CarPaint') { o.setExtension('KHR_materials_clearcoat', ccx.createClearcoat().setClearcoatFactor(0.6).setClearcoatRoughnessFactor(0.1)); if (f === 'camaro-350.glb') { const c = new T.Color(0x125bb4); o.setBaseColorFactor([c.r, c.g, c.b, 1]).setRoughnessFactor(0.24).setMetallicFactor(0.56); } }
      groups.set(key, (g = { mat: o, P: [], N: [], U: [], I: [], C: p.col ? [] : null, cut }));
    }
    const b = g.P.length / 3; for (const v of p.pos) g.P.push(v); for (const v of p.nor) g.N.push(v); for (const v of p.uv) g.U.push(v); for (const i of p.idx) g.I.push(i + b); if (g.C) for (let i = 0; i < p.pos.length; i++) g.C.push(p.col ? p.col[i] : 1);
  }
  await write(OUT + f, groups, doc, 24000);
}

// those built in code: every opaque finish becomes a vertex colour, so a car is two or three draws
const { buildCar, buildMaterials } = await import('../src/vehicle/model.js'), { sedans } = await import('../src/vehicle/sedans.js'), { loadHeroSkin } = await import('../src/world/vendorCars.js');
for (const id of only.length ? only : Object.keys(sedans)) {
  const carMats = buildMaterials();
  const hero = buildCar(carMats, 0xffffff); await loadHeroSkin({ carMats }, hero, id); hero.updateMatrixWorld(true);
  const doc = new Document(), groups = new Map(), ccx = doc.createExtension(KHRMaterialsClearcoat);
  hero.traverseVisible((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    const m = o.material; if (m.blending === T.AdditiveBlending || (m.transparent && m.opacity < 0.3)) return;   // a clear lamp cover would become a shut one
    const key = m.transparent ? 'glass' : m === hero.userData.finish ? 'paint' : (m.metalness ?? 0) > 0.5 ? 'metal' : 'trim';
    let g = groups.get(key);
    if (!g) { const o2 = doc.createMaterial(key).setDoubleSided(true).setRoughnessFactor(key === 'paint' ? 0.2 : key === 'metal' ? 0.25 : key === 'glass' ? 0.08 : 0.5).setMetallicFactor(key === 'paint' ? 0.6 : key === 'metal' ? 0.85 : 0.2); if (key === 'glass') o2.setAlphaMode('BLEND').setBaseColorFactor([1, 1, 1, 0.9]); if (key === 'paint') o2.setExtension('KHR_materials_clearcoat', ccx.createClearcoat().setClearcoatFactor(1).setClearcoatRoughnessFactor(0.1)); groups.set(key, (g = { mat: o2, P: [], N: [], U: [], C: [], I: [] })); }
    const G = o.geometry, pos = G.attributes.position, nor = G.attributes.normal, uv = G.attributes.uv, v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(o.matrixWorld), b = g.P.length / 3;
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); g.P.push(v.x, v.y, v.z); v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); g.N.push(v.x, v.y, v.z); g.U.push(0.5 + (uv?.getX(i) ?? 0) / 32, 0.5 + (uv?.getY(i) ?? 0) / 32); g.C.push(m.color.r, m.color.g, m.color.b); }
    const n = G.index?.count ?? pos.count, flip = o.matrixWorld.determinant() < 0; for (let i = 0; i < n; i += 3) { const a = [0, 1, 2].map((k) => b + (G.index ? G.index.getX(i + k) : i + k)); g.I.push(a[0], a[flip ? 2 : 1], a[flip ? 1 : 2]); }
  });
  let lo = Infinity; for (const g of groups.values()) for (let i = 1; i < g.P.length; i += 3) lo = Math.min(lo, g.P[i]);
  for (const g of groups.values()) for (let i = 1; i < g.P.length; i += 3) g.P[i] -= lo;
  await write(OWN + id + '.glb', groups, doc, 12000);
}
