// node docs/audit/2-little-tokyo/measure/widths.mjs : the streets of Little Tokyo by width (kerb to kerb), whole bay, and what the mean becomes under a proposal. Lengths here count overlapping roads twice: use blocks.mjs for lengths.
import fs from 'node:fs'; import { District } from '../../../../src/world/district.js';
const d = new District(JSON.parse(fs.readFileSync(new URL('../../../../public/halstead-bay.district.json', import.meta.url)))), T = 'LITTLE TOKYO', rows = {};
let L0 = 0, A0 = 0; const inner = {};
for (const s of d.segments) { const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1, x = (s.ax + s.bx) / 2, z = (s.az + s.bz) / 2, nx = -(s.bz - s.az) / L, nz = (s.bx - s.ax) / L, w = s.half * 2;
  if (s.cls !== 'street' && s.cls !== 'arterial' && s.cls !== 'boundary') continue; const at = (k) => d.districtAt(x + nx * k, z + nz * k), a = [18, 30, 45].map(at).find(Boolean), b = [-18, -30, -45].map(at).find(Boolean); if (a !== T && b !== T) continue;
  const k = `${s.cls} ${w.toFixed(0)} m, ${a === T && b === T ? 'Little Tokyo on both sides' : 'edge, shared with ' + (a === T ? b : a)}`; rows[k] = (rows[k] ?? 0) + L; if (s.cls === 'street' && [0, 18, -18, 30, -30].map(at).find(Boolean) === T) { L0 += L; A0 += L * w; const q = `${w.toFixed(0)} ${a === T && b === T}`; inner[q] = (inner[q] ?? 0) + L; } }
for (const [k, v] of Object.entries(rows).sort((p, q) => q[1] - p[1])) console.log((v / 1000).toFixed(2), 'km', k);
console.log('session 10 way of counting: mean', (A0 / L0).toFixed(1), 'over', (L0 / 1000).toFixed(1), 'km'); console.log(inner);
