/** Who still hangs on to streamed-out meshes: 'dispose' listeners on the materials and geometries in the scene, after each move. node listeners.mjs <dist> [webgl|webgpu] */
import { serve, launch, open } from './lib.mjs';
const s = await serve(process.argv[2]), gpu = process.argv[3] || 'webgl', b = await launch({ gpu }); const { page } = await open(b, s.url + '?debug&nofirst&noscenes&quality=low' + (gpu === 'webgl' ? '&webgl' : ''), { mute: true });
await page.evaluate(() => { window.start(); window.__hold(); });
const look = () => page.evaluate(() => { const M = new Map(), G = new Map(), L = (o) => o._listeners?.dispose?.length ?? 0; let meshes = 0, inst = 0; window.scene.traverse((o) => { if (!o.material) return; meshes++; if (o.isInstancedMesh) inst++; for (const m of [].concat(o.material)) M.set(m, L(m)); G.set(o.geometry, L(o.geometry)); }); const top = (X, f) => [...X].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([o, n]) => n + ' ' + f(o)); const sum = (X) => [...X.values()].reduce((a, n) => a + n, 0);
  return JSON.stringify({ meshes, inst, materialListeners: sum(M), geometryListeners: sum(G), topMaterials: top(M, (m) => m.name || m.type), topGeometries: top(G, (g) => g.name || g.type) }); });
await page.evaluate(() => window.__step(50, 60)); console.log('start', await look());
for (let i = 0; i < 6; i++) { const [x, z] = [[2300, 1770], [2354, 1408], [2350, 450]][i % 3]; await page.evaluate(async ([x, z]) => { window.__warp(x, z, 0); await window.__step(50, 100); }, [x, z]); console.log(i, x, z, await look()); }
await b.close(); process.exit(0);
