/* How many people stand near the big crossing, and does anybody cross? Counted in the
   game's own Crowd, 80 people as on the balanced preset. No picture, no graphics card.
   Buildings are not loaded, so nobody is kept out of a wall: a real street has no more.
   Run in a checkout with node_modules: node docs/audit/10-visual-evidence/measure-crossing.mjs */
import { registerHooks } from 'node:module';
import fs from 'node:fs';
import * as THREE from 'three/webgpu';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const { District } = await import('../../../src/world/district.js'), { Crowd } = await import('../../../src/game/crowd.js');
const d = new District(JSON.parse(fs.readFileSync(new URL('../../../public/halstead-bay.district.json', import.meta.url))));
const near = d.nodes ?? d.graph.nodes, list = near.values ? [...near.values()] : near, n = list.find((q) => q.id === 1016), nx = n.x, nz = n.z ?? n.y;
const mean = (v) => (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1);
for (const seed of [0, 1, 2]) {
  const c = new Crowd(new THREE.Scene(), d, 80), me = { x: nx + 14, z: nz + 14, speed: 0, onFoot: true }, a = [], b = [], crossed = new Set();
  for (let i = 0; i < seed * 997; i++) c.rand();
  c.tokyo = true;
  for (let f = 0; f < 60 * 120; f++) {
    c.update(me, 1 / 60);
    const live = c.people.filter((p) => p.live);
    if (f > 1800 && f % 60 === 0) { const far = (r) => live.filter((p) => Math.hypot(p.x - nx, p.z - nz) < r).length; a.push(far(30)); b.push(far(60)); }
    for (const p of live) if (p.cross) crossed.add(p);
  }
  console.log(`seed ${seed}: within 30 m of the middle ${mean(a)} people on average (most ${Math.max(...a)}), within 60 m ${mean(b)}; crossed in 120 s: ${crossed.size}`);
}
