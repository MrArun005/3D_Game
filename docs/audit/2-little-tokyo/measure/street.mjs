// node docs/audit/2-little-tokyo/measure/street.mjs [--compact] : pavements, lanes and what stands near the gate, on the public edition's map (whole bay).
const I = await import('../../../../tools/inspect-world.mjs');
const { parkPlan } = await import('../../../../src/world/bikePark.js').catch(() => ({}));
const W = await I.bootWorld({ full: !process.argv.includes('--compact') }), d = W.district, g = d.graph, N = new Map(g.nodes.map((n) => [n.id, n])), LT = (x, z) => d.districtAt(x, z) === 'LITTLE TOKYO';
const cell = new Map(); for (const b of W.solids) { const R = Math.hypot(b.hw, b.hd) + 1; for (let i = Math.floor((b.x - R) / 16); i <= Math.floor((b.x + R) / 16); i++) for (let j = Math.floor((b.z - R) / 16); j <= Math.floor((b.z + R) / 16); j++) { const k = i + ',' + j; (cell.get(k) ?? cell.set(k, []).get(k)).push(b); } }
const inside = (x, z, tall) => (cell.get(Math.floor(x / 16) + ',' + Math.floor(z / 16)) ?? []).some((b) => (tall ? b.height > 3 : true) && (() => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.angle), s = Math.sin(b.angle); return Math.abs(dx * c + dz * s) < b.hw && Math.abs(dz * c - dx * s) < b.hd; })());
const pav = { narrow: [], wide: [] }, line = { narrow: [0, 0], wide: [0, 0] }; let km = 0, edges = 0, nar = 0;
for (const e of g.edges) { if (e.class === 'freeway' || e.class === 'ramp') continue; for (let i = 0; i + 1 < e.points.length; i++) { const [ax, az] = e.points[i], [bx, bz] = e.points[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 50 || !LT((ax + bx) / 2, (az + bz) / 2)) continue; const ux = (bx - ax) / L, uz = (bz - az) / L, q = e.narrow ? 'narrow' : 'wide'; km += L / 1000; edges++; nar += !!e.narrow;
  for (let t = 24; t < L - 24; t += 3) for (const s of [-1, 1]) { const at = (o) => [ax + ux * t - uz * o * s, az + uz * t + ux * o * s]; let w = null; for (let o = e.width / 2 + 0.1; o < e.width / 2 + 9; o += 0.1) if (inside(...at(o), true)) { w = o - e.width / 2; break; } if (w !== null) pav[q].push(w); line[q][0]++; if (inside(...at(e.width / 2 + 2.4), true)) line[q][1]++; } } }
const pc = (a, p) => a.sort((x, y) => x - y)[Math.floor(a.length * p)]?.toFixed(1);
console.log('streets', edges, km.toFixed(1), 'km, narrowed', nar); for (const q in pav) console.log(q, 'pavement from kerb to wall, p10 median p90', pc(pav[q], 0.1), pc(pav[q], 0.5), pc(pav[q], 0.9), 'under 2 m', Math.round(100 * pav[q].filter((v) => v < 2).length / pav[q].length) + '%', 'walkers\' usual line inside a wall', Math.round(100 * line[q][1] / line[q][0]) + '%');
const near = (x, z, r) => Math.hypot(x - 2356.5, z - 1378) < r;
console.log('rails near the gate', W.solids.filter((b) => b.rail && near(b.x, b.z, 24)).map((b) => `${b.x.toFixed(1)},${b.z.toFixed(1)} length ${(2 * b.hw).toFixed(1)}`));
console.log('parked cars near', W.parked.filter((p) => near(p.x, p.z, 24)).map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`));
try { const P = parkPlan(d), L = Array.isArray(P) ? P : P.bikes ?? P.stands ?? []; console.log('bicycles', L.length, 'near the gate', L.filter((b) => near(b.x, b.z, 24)).map((b) => `${b.x.toFixed(1)},${b.z.toFixed(1)}`)); } catch (e) { console.log('bicycles: not read', e.message); }
const lanes = d.lanes ?? d.tokyoLanes ?? d.plan?.lanes; console.log('lanes', lanes?.length, 'keys', Object.keys(d).filter((k) => /lane|plan/i.test(k)));
// the proposed place: posts 9.5 m either side of the centre line at z 1374, footing 0.5 m square, solid from the ground up
const bikes = (() => { try { const P = parkPlan(d); return Array.isArray(P) ? P : P.bikes ?? P.stands ?? []; } catch { return []; } })();
for (const s of [-1, 1]) { const x = 2356.28 + s * 9.5, z = 1374, R = 1.2, dist = (px, pz) => Math.hypot(px - x, pz - z);
  const toBox = (b) => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.angle), q = Math.sin(b.angle); return Math.hypot(Math.max(0, Math.abs(dx * c + dz * q) - b.hw), Math.max(0, Math.abs(dz * c - dx * q) - b.hd)); };
  console.log('new post', x.toFixed(2), z, 'kerb', d.tarmacDepth(x, z).toFixed(2), 'nearest solid', Math.min(...W.solids.map(toBox)).toFixed(2), 'nearest prop or tree', Math.min(...[...W.props, ...W.trees].map((p) => dist(p.m.elements[12], p.m.elements[14]))).toFixed(2), 'parked car', Math.min(...W.parked.map((p) => dist(p.x, p.z))).toFixed(1), 'bicycle', Math.min(...bikes.map((p) => dist(p.x, p.z))).toFixed(1), 'lane', !!d.laneAt(x, z, 1)); }
process.exit(0);
