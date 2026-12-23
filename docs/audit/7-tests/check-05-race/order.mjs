// The place shown against the true order, when the player does odd things. node order.mjs <checkout of review/05-race>
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const R = (p) => import(pathToFileURL(resolve(process.argv[2], p)).href);
const { RaceCircuit } = await R('src/game/raceCircuit.js'), { getSampledTrack, TRACK_CHECKPOINTS } = await R('src/world/raceTrack.js');
const DT = 1 / 60, T = getSampledTrack(20), at = [0]; T.forEach((a, i) => { const b = T[(i + 1) % T.length]; at.push(at[i] + Math.hypot(b.x - a.x, b.z - a.z)); }); const LAP = at[T.length];
const spot = (s) => { const q = ((s % LAP) + LAP) % LAP; let i = at.findIndex((v) => v > q) - 1; const a = T[i], b = T[(i + 1) % T.length], k = (q - at[i]) / (at[i + 1] - at[i]); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; };
const near = (p) => { let bd = 1e9, s = 0; T.forEach((a, i) => { const b = T[(i + 1) % T.length], L = at[i + 1] - at[i], k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (L * L))), d = Math.hypot(p.x - a.x - (b.x - a.x) * k, p.z - a.z - (b.z - a.z) * k); if (d < bd) { bd = d; s = at[i] + L * k; } }); return s; };
/** `s(t, dt)` gives the player's own metres (true position on the track) and optionally a side step `off`; true order = unwrapped metres. */
function run(name, plan, secs = 400) {
  const paid = [], rc = new RaceCircuit({}, { flash() {} }, { makeCar: () => ({}) }, null, { addCash: (n) => paid.push(n) }), car = {}; rc.startCircuitRace(car); while (rc.state === 'countdown') rc.update(DT, car);
  const was = rc.rivals.map(near), gone = was.map((s) => (s > LAP / 2 ? s - LAP : s)); let S = { s: 0 }, frames = 0, wrong = 0, worst = 0, runs = 0, longest = 0; const bad = [];
  for (let t = 0; rc.state === 'racing' && t < secs; t += DT) {
    S = plan(t, S, rc); const p = S.at ?? spot(S.s); car.x = p.x; car.z = p.z; rc.update(DT, car); if (rc.state !== 'racing') break;
    rc.rivals.forEach((r, i) => { const n = near(r); let d = n - was[i]; if (d < -LAP / 2) d += LAP; if (d > LAP / 2) d -= LAP; gone[i] += d; was[i] = n; });
    if (gone.some((g) => Math.abs(g - S.s) < 3)) continue; const true_ = 1 + rc.rivals.filter((r, i) => r.finished || gone[i] > S.s).length; frames++;
    if (true_ !== rc.playerPlace) { wrong++; runs += DT; longest = Math.max(longest, runs); worst = Math.max(worst, Math.abs(true_ - rc.playerPlace)); if (bad.length < 3 && runs < 2 * DT) bad.push(`${t.toFixed(0)}s shown ${rc.playerPlace} true ${true_}`); } else runs = 0;
  }
  console.log(`${name}: ${rc.state}, place ${rc.playerPlace}, gates ${rc.playerClearedCount}, paid ${paid.join('+') || 'nothing'}; wrong ${(100 * wrong / frames).toFixed(1)}% of ${frames} frames, longest ${longest.toFixed(1)} s, off by ${worst} at most ${bad.join('; ')}`);
}
run('steady 33 m/s', (t, S) => ({ s: S.s + 33 * DT }));
run('fast, slow, stop 20 s, fast', (t, S) => ({ s: S.s + (t < 40 ? 45 : t < 60 ? 0 : t < 90 ? 20 : 45) * DT }));
run('ahead, then backwards 25 s at 20 m/s, then on', (t, S) => ({ s: S.s + (t < 60 ? 45 : t < 85 ? -20 : 42) * DT }));
run('ahead, then backwards for good', (t, S) => ({ s: S.s + (t < 40 ? 45 : -25) * DT }), 200);
run('backwards from the start', (t, S) => ({ s: S.s - 30 * DT }), 200);
run('stands on the line', () => ({ s: 0 }), 600);
/* misses gate 8 of lap 1 by 40 m to the side and drives on; true order still counts metres, the game holds you at the gate */
run('misses gate 8 and never goes back', (t, S) => { const s = S.s + 40 * DT, q = s, g = TRACK_CHECKPOINTS[8], p = spot(q); return { s, at: s < LAP && Math.hypot(p.x - g.x, p.z - g.z) < 60 ? { x: p.x, z: p.z - 45 } : p }; }, 300);
/* straight from gate to gate: the shortest way the gates allow */
{ let i = 0, L = 0; const rc = null; const G = TRACK_CHECKPOINTS; let len = 0; for (let k = 0; k < G.length; k++) len += Math.max(0, Math.hypot(G[(k + 1) % G.length].x - G[k].x, G[(k + 1) % G.length].z - G[k].z)); console.log(`lap ${LAP.toFixed(0)} m; straight between gate centres ${len.toFixed(0)} m`); }
/* the shortest line through the 26 m circles, by relaxation */
{ const G = TRACK_CHECKPOINTS, P = G.map((g) => ({ x: g.x, z: g.z })); for (let r = 0; r < 4000; r++) G.forEach((g, k) => { const a = P[(k - 1 + G.length) % G.length], b = P[(k + 1) % G.length], q = P[k]; q.x += 0.3 * ((a.x + b.x) / 2 - q.x); q.z += 0.3 * ((a.z + b.z) / 2 - q.z); const d = Math.hypot(q.x - g.x, q.z - g.z); if (d > 25) { q.x = g.x + (q.x - g.x) * 25 / d; q.z = g.z + (q.z - g.z) * 25 / d; } });
  let len = 0; P.forEach((p, k) => { const q = P[(k + 1) % P.length]; len += Math.hypot(q.x - p.x, q.z - p.z); }); console.log(`shortest line that takes every gate ${len.toFixed(0)} m, ${(100 * len / LAP).toFixed(0)}% of the lap`); }
/* three races at once after another, and a purse at the end of each */
{ const paid = [], made = [], rc = new RaceCircuit({}, { flash() {} }, { makeCar: () => (made.push(1), {}) }, null, { addCash: (n) => paid.push(n) }), car = {};
  for (let k = 0; k < 3; k++) { rc.startCircuitRace(car); let s = 0; while (rc.state !== 'finished') { if (rc.state === 'racing') { s += 45 * DT; Object.assign(car, spot(s)); } rc.update(DT, car); } if (k === 1) for (let i = 0; i < 60; i++) rc.update(DT, car); }
  rc.endRace(); for (let i = 0; i < 1200; i++) rc.update(DT, car); console.log(`three races back to back: paid ${paid.join('+')}, cars made ${made.length}, then ${rc.state}`); }
