// node docs/audit/2-little-tokyo/measure/screens.mjs : (1) which way each street screen looks, how far the road is and what stands in front; (2) how many plots could take the two missing types.
const I = await import('../../../../tools/inspect-world.mjs');
const { roofsNear } = await import('../../../../src/world/districtWorld.js');
const W = await I.bootWorld({}), d = W.district;
const hit = (x, z) => W.solids.filter((b) => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.angle), s = Math.sin(b.angle); return Math.abs(dx * c + dz * s) < b.hw && Math.abs(dz * c - dx * s) < b.hd; });
for (const [i, r] of roofsNear(d, 2350, 1350, 350, 9).entries()) { if (i < 3) continue; const nx = -Math.sin(r.angle), nz = Math.cos(r.angle), at = (k, s = 1) => [r.x + s * nx * (r.d / 2 + k), r.z + s * nz * (r.d / 2 + k)];
  let f = null; for (let k = 1; k < 40 && f === null; k += 0.5) if (hit(...at(k)).length) f = k;
  console.log('screen', i, Math.round(r.x), Math.round(r.z), 'road from 4 m in front', d.tarmacDepth(...at(4)).toFixed(1), 'behind', d.tarmacDepth(...at(4, -1)).toFixed(1), 'first building in front at', f, 'm, height', f && Math.max(...hit(...at(f)).map((b) => b.height)).toFixed(1), 'roof assumed', r.h.toFixed(1)); }
process.exit(0);
