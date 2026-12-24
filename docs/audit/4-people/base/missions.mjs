// Every story step that starts, ends or passes in Little Tokyo: can a car be driven there today, how long does it take, does the way use the trial street?
// The game's own car physics and walls, driven by tools/robot.mjs at up to 61 km/h, no traffic and no police. Three runs a leg, from slightly different starts.
//   node docs/audit/4-people/base/missions.mjs [--out=file.json]
// The station stairs are a place for feet: 30 m from them counts as there. It does not play the job: talking, robbing, fighting and hiding are covered only by the story tests (npm test).
import { writeFileSync } from 'node:fs';
import { src, seed, onTrial, route, spread } from './lib.mjs';
const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const { buildCity } = await import('../../../../tools/sim/city.mjs'), { Robot } = await import('../../../../tools/robot.mjs'), city = await buildCity({ full: true }), D = city.district, bot = new Robot(city, { seed: 1 }), d = bot.driver, car = d.car;
const { STORY_MISSIONS } = await src('game/storyMissions.js'), { campaign } = await src('game/campaign.js'), { basePlan } = await src('world/militaryBase.js'), { firstPlaces, firstTrain } = await src('game/firstTrain.js'), rail = firstPlaces(D);
const all = [firstTrain(rail), ...STORY_MISSIONS, ...campaign({ base: basePlan(D)?.spots ?? null, rail })], START = { x: 2355, z: 1408 }, LT = (p) => D.districtAt(p.x, p.z) === 'LITTLE TOKYO', memo = new Map();
const N = new Map(D.graph.nodes.map((n) => [n.id, n]));
/** The point of the road nearest to a place: [edge, metres off]. The last street is driven to there, then straight at the place. */
const beside = (p) => { let b = [null, Infinity]; for (const e of D.graph.edges) for (const id of [e.a]) for (const [x, z] of bot.lane(e, id)) { const o = Math.hypot(x - p.x, z - p.z); if (o < b[1]) b = [e, o]; } return b; };
const drive = (a, b, radius, run) => {
  const rand = seed(run); if (Math.hypot(a.x - b.x, a.z - b.z) < radius) return { ok: true, s: 0, m: 0, trial: false };
  const [last] = beside(b), ways = [[last.a, last.b], [last.b, last.a]].map(([i]) => route(D, [a.x, a.z], [N.get(i).x, N.get(i).y])), R = ways[0].metres <= ways[1].metres ? ways[0] : ways[1]; if (R.edges.at(-1) !== last) { const e = R.nodes.at(-1).id === last.a ? last.b : last.a; R.edges.push(last); R.nodes.push(N.get(e)); }
  let n = R.nodes[0].id; const lines = R.edges.map((e) => { const l = bot.lane(e, n); n = e.a === n ? e.b : e.a; return l; }); { const z = lines.at(-1); let k = 0; z.forEach((p, i) => { if (Math.hypot(p[0] - b.x, p[1] - b.z) < Math.hypot(z[k][0] - b.x, z[k][1] - b.z)) k = i; }); if (lines.length > 1) lines[lines.length - 1] = z.slice(0, Math.max(2, k + 1)); } const l = lines[0], i = Math.min(1, l.length - 2), dx = l[i + 1][0] - l[i][0], dz = l[i + 1][1] - l[i][1];
  d.put(l[i][0] + (rand() - 0.5), l[i][1] + (rand() - 0.5), Math.atan2(-dz, dx)); d.ground = undefined; const f0 = d.frames, m0 = d.metres, near = () => Math.hypot(car.x - b.x, car.z - b.z), notes = bot.places.length; let hit = null, why = null;
  const step = d.step.bind(d); d.step = (...q) => { const o = step(...q); if (hit === null && near() < radius) hit = d.frames; return o; };
  for (let k = 0; k < lines.length && hit === null; k++) if (!bot.follow(lines[k], lines[k + 1]?.[0] ?? null)) { why = bot.places.slice(notes).map((p) => `${p.kind} at ${Math.round(p.x)},${Math.round(p.z)}`).join('; ') || 'stopped'; break; }
  for (let t = 0; t < 60 * 20 && hit === null && !why; t++) bot.steer(b.x, b.z, 8); delete d.step;
  return { ok: hit !== null, s: ((hit ?? d.frames) - f0) / 60, m: Math.round(d.metres - m0), trial: R.nodes.some((p, k) => k && onTrial(p.x, p.y)[0] < 3 && onTrial(R.nodes[k - 1].x, R.nodes[k - 1].y)[0] < 3), far: Math.round(near()), why, way: R.nodes.map((n) => n.id) };
};
const rows = []; for (const M of all) { if (!M.steps.some((s) => s.target && LT(s.target))) continue; let at = START; for (const s of M.steps) { if (!s.target) continue; if (s.if && !['camp_9a', 'camp_9b'].includes(s.if)) continue; const to = s.target, radius = s.radius ?? 24;
  if (s.ride || ['platform', 'sands', 'beach'].some((k) => rail[k] === to)) { rows.push({ job: M.id, text: s.text, by: 'train' }); at = to; continue; }
  if (LT(to) || LT(at)) { const key = [at.x, at.z, to.x, to.z, radius].join(); if (!memo.has(key)) memo.set(key, [1, 2, 3].map((k) => drive(at, to, s.target === rail.stairs ? 30 : Math.max(radius, 12), k))); const g = memo.get(key); rows.push({ job: M.id, text: s.text, to: [Math.round(to.x), Math.round(to.z)], within: s.within ?? null, ok: g.filter((r) => r.ok).length, s: g.map((r) => r.s), m: g[0].m, trial: g[0].trial, far: g[0].far, way: g[0].way ?? [], why: g.map((r) => r.why).filter(Boolean)[0] ?? null }); } at = to; } }
if (arg.out) writeFileSync(arg.out, JSON.stringify(rows));
const byCar = rows.filter((r) => !r.by); console.log(`${new Set(rows.map((r) => r.job)).size} jobs touch Little Tokyo, with ${byCar.length} steps by car there (${memo.size} different ways), ${rows.length - byCar.length} by train.\nReached in all three runs: ${byCar.filter((r) => r.ok === 3).length} of ${byCar.length}. Way through the trial street: ${byCar.filter((r) => r.trial).length}.\n\n| Job | Step | Place | Reached | Metres | Seconds, middle (lowest to highest) | Time allowed | Trial street |\n|---|---|---|---|---|---|---|---|`);
for (const r of rows) console.log(r.by ? `| ${r.job} | ${r.text} | train | not driven | | | | |` : `| ${r.job} | ${r.text} | ${r.to} | ${r.ok} of 3${r.why ? ` (${r.why})` : r.ok < 3 ? ` (stopped ${r.far} m off)` : ''} | ${r.m} | ${spread(r.s, 0)} | ${r.within ?? ''} | ${r.trial ? 'yes' : ''} |`);
const near = (await src('world/stores.js')); void near; console.log('\nShops: ' + city.stores.list.map((s) => `${s.def?.name ?? s.name} ${Math.round(s.x)},${Math.round(s.z)}: ${Math.round(onTrial(s.x, s.z)[0])} m from the trial street`).join('; '));
const P = D.graph.nodes.filter((n) => (n.kind === 'cross' || n.kind === 'tee')), T = P.filter((n) => LT({ x: n.x, z: n.y })); console.log(`Courier, fare, getaway and street race pick any of ${P.length} junctions by chance; ${T.length} are in Little Tokyo, ${T.filter((n) => onTrial(n.x, n.y)[0] < 3).length} on the trial street (${T.filter((n) => onTrial(n.x, n.y)[0] < 3).map((n) => n.id)}).`);
process.exit(0);
