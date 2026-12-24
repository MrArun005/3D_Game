// Shared by the "before" figures (task V00). Everything runs the game's own code in node; nothing here changes it.
import { fork } from 'node:child_process';
export const src = (p) => import(new URL('../../../../src/' + p, import.meta.url));
const { mulberry32 } = await src('core/rng.js');
/** Math.random is used by the game in a few places: seeded here, so that a second run gives the same figures. */
export const seed = (n) => { Math.random = mulberry32(n * 7919 + 13); return mulberry32(n * 104729 + 7); };
export const TRIAL = [[2078, 1447], [2075, 1555], [2072, 1663]];
/** [distance from the middle of the trial street, metres along it] */
export const onTrial = (x, z) => { let best = [Infinity, 0]; for (const i of [0, 1]) { const [ax, az] = TRIAL[i], [bx, bz] = TRIAL[i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best[0]) best = [d, (i + t) * 108]; } return best; };
export const PLACES = { start: [2341, 1400], trial: [2088, 1500], east: [2618, 1500], north: [2510, 1190], regent: [2400, 1750] };
/** The nearest pavement: 2 m or more from any kerb. */
export const pavement = (D, [x, z]) => { for (let r = 0; r < 80; r++) for (let a = 0; a < 6.28; a += 0.1) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, t = D.tarmacDepth(X, Z); if (t > 2 && t < 6) return [X, Z]; } return [x, z]; };
export const q = (list, p) => { const s = [...list].sort((a, b) => a - b); if (!s.length) return NaN; const k = (s.length - 1) * p, i = Math.floor(k); return s[i] + ((s[i + 1] ?? s[i]) - s[i]) * (k - i); };
export const spread = (list, d = 1) => { const l = list.filter(Number.isFinite); return l.length ? `${q(l, 0.5).toFixed(d)} (${Math.min(...l).toFixed(d)} to ${Math.max(...l).toFixed(d)})` : '-'; };
/** Shortest way over the road graph, as nodes. */
export function route(D, from, to) {
  const G = D.graph, N = D._byId ??= new Map(G.nodes.map((n) => [n.id, n])), A = D._adj ??= (() => { const m = new Map(G.nodes.map((n) => [n.id, []])); for (const e of G.edges) { const l = Math.hypot(N.get(e.a).x - N.get(e.b).x, N.get(e.a).y - N.get(e.b).y); m.get(e.a)?.push([e.b, l, e]); m.get(e.b)?.push([e.a, l, e]); } return m; })();
  const near = ([x, z]) => G.nodes.filter((n) => A.get(n.id).length).reduce((b, n) => { const d = Math.hypot(n.x - x, n.y - z); return d < b[0] ? [d, n] : b; }, [Infinity, null])[1], a = near(from), b = near(to), dist = new Map([[a.id, 0]]), prev = new Map(), open = new Set([a.id]);
  while (open.size) { let u = null; for (const k of open) if (u === null || dist.get(k) < dist.get(u)) u = k; open.delete(u); if (u === b.id) break; for (const [v, l, e] of A.get(u)) { const n = dist.get(u) + l; if (n < (dist.get(v) ?? Infinity)) { dist.set(v, n); prev.set(v, [u, e]); open.add(v); } } }
  const out = [b], edges = []; for (let k = b.id; prev.has(k); ) { const [u, e] = prev.get(k); edges.unshift(e); out.unshift(N.get(u)); k = u; } return { nodes: out, edges, metres: dist.get(b.id) ?? Infinity };
}
/** Share a list of jobs over a few processes that each run `file` with the job list; results in order. */
export async function farm(file, jobs, n = 4) {
  const out = new Array(jobs.length), parts = Array.from({ length: Math.min(n, jobs.length) }, (_, k) => jobs.map((j, i) => [i, j]).filter(([i]) => i % Math.min(n, jobs.length) === k));
  await Promise.all(parts.map((part) => new Promise((ok, no) => { const c = fork(file, ['--worker'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] }); c.on('message', (m) => { if (m === 'ready') c.send(part); else out[m[0]] = m[1]; }); c.on('exit', (x) => (x ? no(new Error('worker ended with ' + x)) : ok())); })));
  return out;
}
export const worker = async (run) => { process.once('message', async (part) => { for (const [i, j] of part) await new Promise((r) => process.send([i, run(j)], r)); process.exit(0); }); process.send('ready'); };
