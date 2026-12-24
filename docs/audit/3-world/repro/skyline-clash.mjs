// Does a set piece stand in a road, in water or in something else? node docs/audit/3-world/repro/skyline-clash.mjs --hosted
import { bootWorld } from '../../../../tools/inspect-world.mjs';
const a = await bootWorld({ full: true, landmarks: true }), D = a.district, L = a.landmarks;
const inside = (b, x, z, pad = 0) => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.angle), s = Math.sin(b.angle); return Math.abs(dx * c + dz * s) <= b.hw + pad && Math.abs(-dx * s + dz * c) <= b.hd + pad; };
const own = new Set(L.solids);
for (const [i, p] of L.placed.filter((p) => p.kind).entries()) { const mine = L.solids.filter((s) => s.district === p.district && Math.hypot(s.x - p.x, s.z - p.z) < 60), k = L.keepOut[i];
  let road = 0, other = new Set(), wet = 0; for (const s of mine) for (let u = -1; u <= 1; u += 0.1) for (let v = -1; v <= 1; v += 0.1) { const c = Math.cos(s.angle), n = Math.sin(s.angle), x = s.x + u * s.hw * c - v * s.hd * n, z = s.z + u * s.hw * n + v * s.hd * c; if (D.tarmacDepth(x, z) < -0.1) road++; if (D.inWater(x, z)) wet++; for (const o of a.solids) if (!o.landmark && !own.has(o) && Math.abs(o.x - x) < 80 && Math.abs(o.z - z) < 80 && inside(o, x, z)) other.add(o); }
  console.log(p.kind, 'tris', p.tris, 'height', p.height, 'solids', mine.length, '| road samples', road, 'water', wet, '| foreign solids inside', other.size, [...other].slice(0, 4).map((o) => (o.kind ?? o.tag ?? o.name ?? 'box') + ` ${o.hw.toFixed(1)}x${o.hd.toFixed(1)}`).join(', '), '| ground', (k.hw * 2).toFixed(0) + 'x' + (k.hd * 2).toFixed(0)); }
for (const p of L.picks) console.log('PICK', p.lm.name, p.lot.id, p.lot.x | 0, p.lot.y | 0, 'lot', p.lot.w | 0, p.lot.h | 0, p.lot.district);
