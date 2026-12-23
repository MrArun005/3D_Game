// Is any crossing painted? Every flat, upward triangle of every mesh just above the road, whatever its material, in the built compact city. node docs/audit/4-people/probe-paint.mjs
import { buildCity } from '../../../tools/sim/city.mjs';
const T = [], mats = {}; let chunks = 0;
const c = await buildCity({ onChunk: (_, g) => {
  if (!g?.traverse) return; chunks++; g.updateMatrixWorld(true);
  g.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes?.position) return; const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = o.matrixWorld.elements, v = [[], [], []];
    const M = Array.isArray(o.material) ? o.material[0] : o.material, name = `${M?.name || M?.type}#${M?.color?.getHexString?.() ?? ''}`;
    for (let i = 0; i + 2 < n; i += 3) { for (let j = 0; j < 3; j++) { const k = ix ? ix.getX(i + j) : i + j, x = p.getX(k), y = p.getY(k), z = p.getZ(k); v[j] = [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
      if (Math.min(v[0][1], v[1][1], v[2][1]) < .012 || Math.max(v[0][1], v[1][1], v[2][1]) > .08) continue;
      const area = Math.abs((v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) - (v[2][0] - v[0][0]) * (v[1][2] - v[0][2])) / 2; if (area < .02 || area > 40) continue;
      T.push([(v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][2] + v[1][2] + v[2][2]) / 3, area, name]); mats[name] = (mats[name] ?? 0) + 1; } }); } });
const { district } = c, { junctionHalves, ZEBRA_DEPTH } = await import('../../../src/game/traffic.js'), G = district.graph, N = new Map(G.nodes.map((n) => [n.id, n])), JH = junctionHalves(G.edges);
console.log('chunks', chunks, 'flat triangles just above the road', T.length, JSON.stringify(mats));
for (const where of ['LITTLE TOKYO', null]) { let n = 0, some = 0, most = 0, full = 0, stop = 0;
  for (const e of G.edges) { if (e.class === 'freeway' || e.class === 'ramp') continue; for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) { const q = N.get(a), r = N.get(b); if (!q || !r || !['cross', 'tee'].includes(q.kind) || where && district.districtAt(q.x, q.y) !== where) continue;
    const L = Math.hypot(r.x - q.x, r.y - q.y); if (L < 40) continue; const ux = (r.x - q.x) / L, uz = (r.y - q.y) / L, jh = Math.max(e.width / 2, JH.get(a) ?? 0) + 1.2; let A = 0, st = 0;
    for (const [x, z, ar] of T) { const f = (x - q.x) * ux + (z - q.y) * uz, s = Math.abs((z - q.y) * ux - (x - q.x) * uz); if (s > e.width / 2 || f < jh || f > jh + ZEBRA_DEPTH + 2.6) continue; f < jh + ZEBRA_DEPTH ? A += ar : st += ar; }
    n++; const k = A / (e.width * ZEBRA_DEPTH); if (k > .01) some++; if (k > .25) full++; most = Math.max(most, k); if (st > .3) stop++; } }
  console.log(where ?? 'whole compact city', `approaches ${n}, with a stop line ${stop}, with any paint where the crossing would be ${some}, a quarter or more of it painted (a zebra is about 40%) ${full}, most ${(most * 100).toFixed(0)}%`); }
const s = N.get(district.shibuya?.node?.id ?? 1016); console.log('scramble node', s.id, s.x, s.y, 'triangles within 14 m of its middle', JSON.stringify(T.filter((t) => Math.hypot(t[0] - s.x, t[1] - s.y) < 14).map((t) => t[3]).reduce((o, k) => (o[k] = (o[k] ?? 0) + 1, o), {})));
process.exit(0);
