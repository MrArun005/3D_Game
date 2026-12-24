// Road widths by district, measured a second way: every 10 m along each road, away from junctions, walk out to both sides until the game says "not tarmac"
// (district.tarmacDepth) and give the point to the district on its left and the one on its right, half each. Whole bay. node docs/audit/4-people/probe-widths.mjs
import fs from 'node:fs';
import { District } from '../../../src/world/district.js';
const D = new District(JSON.parse(fs.readFileSync(new URL('../../../public/halstead-bay.district.json', import.meta.url)))), R = {}, tokyo = {};
let off = 0;
for (const s of D.segments) {
  if (!['street', 'arterial', 'boundary'].includes(s.cls)) continue;
  const L = Math.hypot(s.bx - s.ax, s.bz - s.az), dx = (s.bx - s.ax) / L, dz = (s.bz - s.az) / L;
  for (let u = 5; u < L; u += 10) {
    const x = s.ax + dx * u, z = s.az + dz * u; 
    const out = (k) => { let w = 0; while (w < 40 && D.tarmacDepth(x - dz * k * w, z + dx * k * w) < 0) w += .25; return w; }, w = out(1) + out(-1); if (w > s.half * 2 + 3) { off++; continue; }   // looking up a side street: a junction

    for (const k of [1, -1]) { let n = null; for (const o of [s.half + 6, s.half + 14, s.half + 26]) if ((n = D.districtAt(x - dz * k * o, z + dx * k * o))) break;
      const r = R[(n ?? 'NOWHERE') + ', ' + s.cls] ??= { n: 0, w: 0, wide: 0, h: {} }; r.n++; r.w += w; r.wide += w >= 25.5; const b = Math.round(w / 2) * 2; r.h[b] = (r.h[b] ?? 0) + 1; }
  }
}
for (const [k, r] of Object.entries(R).sort()) console.log(k.padEnd(26), `${(r.n / 200).toFixed(1).padStart(5)} km of kerb side, mean ${(r.w / r.n).toFixed(1)} m, ${(100 * r.wide / r.n).toFixed(0)}% 26 m or wider; widths ${Object.entries(r.h).filter(([, c]) => c > r.n * .03).map(([w, c]) => `${w}: ${(100 * c / r.n).toFixed(0)}%`).join(', ')}`);
console.log('left out, at junctions:', off, 'points');
// Little Tokyo's ordinary streets that are still wide: whose blocks lie on the two sides?
const S = {}; for (const s of D.segments) { if (s.cls !== 'street') continue; const L = Math.hypot(s.bx - s.ax, s.bz - s.az), dx = (s.bx - s.ax) / L, dz = (s.bz - s.az) / L, x = (s.ax + s.bx) / 2, z = (s.az + s.bz) / 2;
  const side = (k) => { for (const o of [6, 14, 26, 40]) { const n = D.districtAt(x - dz * k * (s.half + o), z + dx * k * (s.half + o)); if (n) return n; } return 'none'; }, two = [side(1), side(-1)].sort(); if (!two.includes('LITTLE TOKYO')) continue;
  const q = S[`${(s.half * 2).toFixed(0)} m, ${two.join(' | ')}`] ??= { L: 0, at: [] }; q.L += L; q.at.push(`${x.toFixed(0)},${z.toFixed(0)}`); }
for (const [k, q] of Object.entries(S).sort()) console.log(k, `${(q.L / 1000).toFixed(2)} km`, q.at.slice(0, 6).join('  '));
for (const b of D.blocks) if (b.district === 'LITTLE TOKYO' && !(D.buildingsByBlock.get(b.id) ?? []).length) console.log('Tokyo block without a building', b.id, b.type, 'at', b.x.toFixed(0), (b.z ?? b.y).toFixed(0), `${b.w.toFixed(0)} x ${b.h.toFixed(0)} m`);
