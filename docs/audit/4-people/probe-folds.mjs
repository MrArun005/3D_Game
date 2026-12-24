// Every way through every junction: does the path a car gets go back on itself?   RULES=fold node --import ./docs/audit/4-people/jams-rules.mjs docs/audit/4-people/probe-folds.mjs
import { readFileSync } from 'node:fs';
const R = new URL('../../../', import.meta.url), load = (p) => import(new URL(p, R));
const { Chase, street } = await load('tools/sim/police.mjs'), { District } = await load('src/world/district.js'), { COMPACT_POLY } = await load('src/world/playArea.js');
const data = () => JSON.parse(readFileSync(new URL('public/halstead-bay.district.json', R)));
for (const plan of ['compact', 'full']) { const city = street(), D = new District(data(), { play: plan === 'full' ? null : COMPACT_POLY }); city.district = city.world.district = D; const T = new Chase(city, { x: 0, z: 0, cars: 1 }).traffic, car = T.cars[0], E = T.E;
  let ways = 0, bad = 0, sharp = 0, worst = 0, uturn = 0; const dirs = new Set(), badDirs = new Set(), at = {};
  for (let e = 0; e < E.length; e++) for (const from of [E[e].a, E[e].b]) for (const lane of [0, 1]) { const far = E[e].a === from ? E[e].b : E[e].a, outs = (T.adj.get(far) ?? []).filter((q) => q !== e);
    for (const out of outs) { const nf = E[out].a === far ? E[out].b : E[out].a, o2 = (T.adj.get(nf) ?? []).filter((q) => q !== out)[0] ?? out;
      car.path = []; car.gates = []; car.pathLen = 0; car.s = 0; car.edge = e; car.node = from; car.lane = lane; car.entryD = 0; const p0 = E[e].points[0], n = T.N.get(from); car.path.push([n.x, n.y, 0]); T.__pick = out; T.__ext(car); const k0 = car.path.length; T.__pick = o2; T.__ext(car);
      ways++; dirs.add(out + ':' + far); let back = 0; const P = car.path; for (let k = Math.max(2, k0 - 7); k < P.length - 6; k++) { const a = P[k - 2], b = P[k - 1], c = P[k], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], l = Math.hypot(...u), m = Math.hypot(...v); if (l < 0.05 || m < 0.05) continue; const g = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / l / m))) * 57.3; if (g > 120) back = Math.max(back, Math.min(l, m)); else if (g > 50) sharp++; }
      if (back) { bad++; worst = Math.max(worst, back); badDirs.add(out + ':' + far); at[far] = (at[far] ?? 0) + 1; } } }
  console.log(process.env.RULES || 'none', plan, 'ways through', ways, 'go back on themselves', bad, '| directions', badDirs.size, 'of', dirs.size, '| by up to', worst.toFixed(1), 'm | kinks of 50 to 120 degrees', sharp, '|', Object.entries(at).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => k + ' x' + v).join(', ')); }
process.exit(0);
