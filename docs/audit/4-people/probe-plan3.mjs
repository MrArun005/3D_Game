// Starting numbers the plan did not have (V07, V08, V09). Whole bay, node: every prop and facade piece the game really puts down.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import { buildCity } from '../../../tools/sim/city.mjs';
const root = new URL('../../../public/', import.meta.url).pathname, raw = JSON.parse(fs.readFileSync(root + 'models/manifest.json')), man = raw.assets ?? raw, put = [];
await buildCity();                                  // brings three in the way the game does
const { InstanceBatch } = await import('../../../src/world/catalogue.js'), add = InstanceBatch.prototype.add;
InstanceBatch.prototype.add = function (name, m, ...r) { const e = m.elements ?? m; put.push([name, e[12], e[13], e[14]]); return add.call(this, name, m, ...r); };
const { world, district: D } = await buildCity({ full: true });
const by = {}; for (const [n] of put) by[n] = (by[n] ?? 0) + 1; console.log('placed', put.length, 'pieces of', Object.keys(by).length, 'kinds');
// V07: the largest flat face that wears plastic_signage, per asset
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), big = [];
for (const [n, d] of Object.entries(man)) { if (!d.materials?.includes('plastic_signage') || !by[n]) continue; let doc; try { doc = await io.read(root + (d.lods?.[0] ?? d.url).replace(/^\//, '')); } catch (e) { console.log('not read', n, e.message.slice(0, 60)); continue; }
  const plane = {}; for (const node of doc.getRoot().listNodes()) for (const p of node.getMesh()?.listPrimitives() ?? []) { if (!/plastic_signage/.test(p.getMaterial()?.getName() ?? '')) continue; const M = node.getWorldMatrix(), A = p.getAttribute('POSITION'), I = p.getIndices(), v = (i) => { const e = A.getElement(i, []); return [0, 1, 2].map((k) => M[k] * e[0] + M[4 + k] * e[1] + M[8 + k] * e[2] + M[12 + k]); };
    for (let t = 0; t < I.getCount(); t += 3) { const [a, b, c] = [0, 1, 2].map((k) => v(I.getScalar(t + k))), u = b.map((q, k) => q - a[k]), w = c.map((q, k) => q - a[k]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(...x); if (!L) continue; const N = x.map((q) => q / L), key = N.map((q) => q.toFixed(1)).join() + '|' + N.reduce((s, q, k) => s + q * a[k], 0).toFixed(2); plane[key] = (plane[key] ?? 0) + L / 2; } }
  const m = Math.max(0, ...Object.values(plane)); if (m > 1.5) big.push([n, m.toFixed(1) + ' m2', by[n] + ' placed']); }
console.log('V07 faces over 1.5 m2 that wear plastic_signage:', big.map((b) => b.join(' ')).join('; '));
// V08: how many buildings in these districts get any ground-floor piece, and how much of the street side stays bare is not counted
const boxes = [...world.solidsByChunk.values()].flat().filter((b) => b.hw && b.height > 5);
for (const d of ['VELLERY ROW', 'ASHMOOR', 'OLD QUARTER']) { const B = boxes.filter((b) => b.district === d), g = put.filter(([n]) => /^facade\/ground_/.test(n)), kinds = {}; let n = 0; for (const b of B) { const c = Math.cos(b.angle ?? 0), s = Math.sin(b.angle ?? 0), here = g.filter(([, x, , z]) => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * c + dz * s) < b.hw + 1.5 && Math.abs(-dx * s + dz * c) < b.hd + 1.5; }); if (here.length) n++; for (const h of here) kinds[h[0].slice(7)] = (kinds[h[0].slice(7)] ?? 0) + 1; } console.log('V08', d, `${n} of ${B.length} buildings have a ground-floor piece;`, JSON.stringify(kinds)); }
// V09: the plan's rule "75% of a 4 m grid within 8 m of something that stands there", today, and for bare paving with a lamp every d metres
const solid = [...world.solidsByChunk.values()].flat(), things = [...put.filter(([, , y]) => y < 2).map(([, x, , z]) => [x, z]), ...[...world.parkedByChunk.values()].flat().map((p) => [p.x, p.z]), ...solid.map((b) => [b.x, b.z])], cell = new Map(); for (const [x, z] of things) { const k = `${Math.floor(x / 8)},${Math.floor(z / 8)}`; (cell.get(k) ?? cell.set(k, []).get(k)).push([x, z]); }
const near = (x, z) => { const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of cell.get(`${i + a},${j + b}`) ?? []) if (Math.hypot(q[0] - x, q[1] - z) <= 8) return true; return false; };
const S = []; for (const b of D.blocks) { if (b.type === 'park' || (D.buildingsByBlock.get(b.id) ?? []).length) continue; const c = Math.cos(b.angle), s = Math.sin(b.angle), bz = b.z ?? b.y; let n = 0, k = 0; for (let u = -b.w / 2 + 2; u < b.w / 2; u += 4) for (let v = -b.h / 2 + 2; v < b.h / 2; v += 4) { n++; k += near(b.x + u * c - v * s, bz + u * s + v * c); } S.push([b.id, b.district, k / n]); }
console.log(`V09 rule today: ${S.filter((q) => q[2] >= .75).length} of ${S.length} empty blocks already reach 75%; Little Tokyo:`, S.filter((q) => q[1] === 'LITTLE TOKYO').map((q) => `${q[0]} ${(100 * q[2]).toFixed(0)}%`).join(', '));
for (const d of [12, 14, 16, 18]) { let n = 0, k = 0; for (let u = 2; u < 112; u += 4) for (let v = 2; v < 82; v += 4) { n++; const f = (q) => Math.abs(q - (Math.round((q - d / 2) / d) * d + d / 2)); k += Math.hypot(f(u), f(v)) <= 8; } console.log(`V09 bare paving, one lamp every ${d} m: ${(100 * k / n).toFixed(0)}% of the points`); }
