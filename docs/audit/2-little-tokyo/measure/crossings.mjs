// node docs/audit/2-little-tokyo/measure/crossings.mjs : road paint round each Little Tokyo crossroads, from the built chunks. A zebra would lie between the kerb of the junction and the stop line.
import fs from 'node:fs';
const I = await import('../../../../tools/inspect-world.mjs');
const { DistrictWorld } = await import('../../../../src/world/districtWorld.js');
const { junctionHalves, ZEBRA_DEPTH } = await import('../../../../src/game/traffic.js');
const tris = [], seen = new Set(), up = DistrictWorld.prototype.update;
DistrictWorld.prototype.update = function (...a) { const r = up.apply(this, a);
  for (const [k, g] of this.chunks) { if (seen.has(k)) continue; seen.add(k); g.updateMatrixWorld?.(true);
    g.traverse((o) => { if (!o.isMesh || (o.material !== this.assets.mat.paint && o.material !== this.assets.mat.paintWarm)) return; const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count;
      for (let i = 0; i < n; i += 3) { let x = 0, z = 0; for (let j = 0; j < 3; j++) { const v = ix ? ix.getX(i + j) : i + j; x += p.getX(v) / 3; z += p.getZ(v) / 3; } tris.push([x, z]); } }); }
  return r; };
const W = await I.bootWorld({}), d = W.district, JH = junctionHalves(d.graph.edges), N = new Map(d.graph.nodes.map((n) => [n.id, n]));
let approaches = 0, withPaint = 0, nodes = new Set(), stop = 0, most = 0, zebra = 0;
for (const e of d.graph.edges) { if (e.class === 'freeway' || e.class === 'ramp') continue;
  for (const [id, other] of [[e.a, e.b], [e.b, e.a]]) { const n = N.get(id), m = N.get(other); if (!n || !m || n.kind !== 'cross' || d.districtAt(n.x, n.y) !== 'LITTLE TOKYO') continue;
    const L = Math.hypot(m.x - n.x, m.y - n.y); if (L < 40) continue; const ux = (m.x - n.x) / L, uz = (m.y - n.y) / L, jh = Math.max(e.width / 2, JH.get(id)); approaches++; nodes.add(id); let z = 0, s = 0;
    for (const [x, y] of tris) { const a = (x - n.x) * ux + (y - n.y) * uz, b = Math.abs(-(x - n.x) * uz + (y - n.y) * ux); if (b > e.width / 2) continue; if (a > jh + 1.2 && a < jh + 1.2 + ZEBRA_DEPTH) z++; if (a > jh + 1.2 + ZEBRA_DEPTH + 1 && a < jh + 1.2 + ZEBRA_DEPTH + 2.2) s++; }
    if (z) withPaint++; most = Math.max(most, z / Math.floor((e.width - 3.2) / 1.45 + 1) / 2); if (z >= Math.floor((e.width - 3.2) / 1.45 + 1) * 2) zebra++; if (s) stop++; } }
const s = N.get(d.shibuya?.node?.id ?? 1016); const inside = tris.filter(([x, z]) => Math.hypot(x - s.x, z - s.y) < 14).length;
console.log('chunks', seen.size, 'paint triangles', tris.length, '| Little Tokyo crossroads', nodes.size, 'approaches', approaches, '| with paint at the stop line', stop, '| with any paint where a zebra belongs', withPaint, 'the fullest has', Math.round(most * 100) + '% of the triangles a zebra needs, with a full zebra', zebra, '| scramble', s.id, 'paint triangles within 14 m of its middle', inside);
process.exit(0);
