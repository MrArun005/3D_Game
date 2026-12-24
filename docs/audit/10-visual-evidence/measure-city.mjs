/* Road widths by class and empty blocks by district, counted from the plan as the game reads it.
   Run in a checkout: node docs/audit/10-visual-evidence/measure-city.mjs */
import fs from 'node:fs';
import { District } from '../../../src/world/district.js';
const d = new District(JSON.parse(fs.readFileSync(new URL('../../../public/halstead-bay.district.json', import.meta.url))));
const roads = {}, land = {};
for (const s of d.segments) { const L = Math.hypot(s.bx - s.ax, s.bz - s.az); for (const k of [s.cls, 'all']) { const r = roads[k] ??= { L: 0, area: 0, wide: 0 }; r.L += L; r.area += L * s.half * 2; if (s.half * 2 >= 26) r.wide += L; } }
for (const s of d.segments) {      // by district: whichever lies beside the road
  const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1, x = (s.ax + s.bx) / 2, z = (s.az + s.bz) / 2;
  let name = null; for (const k of [0, 18, -18, 30, -30]) if ((name = d.districtAt(x - (s.bz - s.az) / L * k, z + (s.bx - s.ax) / L * k))) break;
  if (s.cls !== 'street' && s.cls !== 'arterial') continue;
  const r = roads[`${name ?? 'between districts'}, ${s.cls}`] ??= { L: 0, area: 0, wide: 0 }; r.L += L; r.area += L * s.half * 2; if (s.half * 2 >= 26) r.wide += L;
}
for (const [k, r] of Object.entries(roads)) console.log(`${k}: ${(r.L / 1000).toFixed(1)} km, mean ${(r.area / r.L).toFixed(1)} m wide, ${(100 * r.wide / r.L).toFixed(0)}% is 26 m or wider`);
for (const b of d.blocks) { const list = d.buildingsByBlock.get(b.id) ?? []; for (const k of [b.district, 'ALL']) { const q = land[k] ??= { n: 0, empty: 0, parks: 0, area: 0, built: 0 }; q.n++; if (!list.length) b.type === 'park' ? q.parks++ : q.empty++; q.area += b.w * b.h; q.built += list.reduce((a, f) => a + f.w * f.d, 0); } }
for (const [k, q] of Object.entries(land)) console.log(`${k}: ${q.n} blocks, ${q.empty} empty (not parks), ${q.parks} parks, ${(q.built / q.area).toFixed(2)} of the land built`);
