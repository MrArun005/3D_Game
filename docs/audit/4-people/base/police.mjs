// Police today: how long until somebody reaches you. You stand still on foot; the crime is reported once and nobody has to witness it.
//   node docs/audit/4-people/base/police.mjs [--seeds=20] [--stars=1,3] [--places=start,trial,east,regent] [--cars=26] [--out=file.json]
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { src, seed, PLACES, pavement, q, farm, worker } from './lib.mjs';
const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('='))), CAP = 180;
if ('worker' in arg) {
  const { Chase } = await import('../../../../tools/sim/police.mjs'), { buildCity } = await import('../../../../tools/sim/city.mjs'), city = await buildCity({ full: true }), D = city.district;
  await worker(({ place, stars, s, cars }) => {
    const rand = seed(s), P = PLACES[place], me = pavement(D, [P[0] + (rand() - 0.5) * 50, P[1] + (rand() - 0.5) * 50]), c = new Chase(city, { x: me[0], z: me[1], cars }), T = c.traffic; T.rand = rand; for (const v of T.cars) v.live = false;
    c.run(20, null, 1 / 60); c.t = 0; c.crime(stars); const r = { place, stars, s, car: null, officer: null, arrest: null, shot: null, lost: null };
    c.run(CAP, () => { for (const p of T.police) if (p.live && Math.hypot(p.x - c.me.x, p.z - c.me.z) < 40) r.car ??= c.t; const o = c.officers[0]; if (o && o.d < 25) r.officer ??= c.t; if (c.arrests) { r.arrest = c.first.arrest; return true; } if (T.wanted <= 0) { r.lost = c.t; return true; } }, 1 / 60);
    r.shot = c.first.shot ?? null; return r;
  });
} else {
  const jobs = []; for (const place of (arg.places ?? 'start,trial,east,regent').split(',')) for (const stars of (arg.stars ?? '1,3').split(',').map(Number)) for (let s = 1; s <= +(arg.seeds ?? 20); s++) jobs.push({ place, stars, s, cars: +(arg.cars ?? 26) });
  const R = await farm(fileURLToPath(import.meta.url), jobs, +(arg.procs ?? 4)); if (arg.out) writeFileSync(arg.out, JSON.stringify(R));
  const line = (g, k) => { const l = g.map((r) => r[k]).filter((v) => v !== null); return l.length ? `${q(l, 0.5).toFixed(0)} (${Math.min(...l).toFixed(0)} to ${Math.max(...l).toFixed(0)}), ${l.length} of ${g.length}` : `never, 0 of ${g.length}`; };
  console.log(`Seconds after the crime: middle (lowest to highest), and in how many runs it happened within ${CAP} s. Difficulty easy, as the game starts.\n\n| You stand at | Stars | A police car within 40 m | An officer on foot within 25 m | First shot | Arrest | Stars gone by themselves |\n|---|---|---|---|---|---|---|`);
  for (const k of [...new Set(jobs.map((j) => j.place + '|' + j.stars))]) { const [place, stars] = k.split('|'), g = R.filter((r) => r.place === place && r.stars === +stars); console.log(`| ${place} | ${stars} | ${['car', 'officer', 'shot', 'arrest', 'lost'].map((f) => line(g, f)).join(' | ')} |`); }
}
