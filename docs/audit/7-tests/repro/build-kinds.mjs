// node build-kinds.mjs <folder that holds a checkout called rel, with a finished dist>. Works on copies.
// one missing file of each kind (from dist; and from dist and public/ together), then session 8's 320 at once
import { cpSync, readdirSync, rmSync, readFileSync, mkdirSync } from 'node:fs'; import { join, extname, dirname } from 'node:path';
const S = process.argv[2], rel = S + '/rel'; const { buildProblems } = await import(rel + '/tools/build-check.mjs'); const { play } = await import(rel + '/tools/play-gate.mjs');
const walk = (d, p = '') => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name), p + e.name + '/') : [p + e.name]));
const all = walk(rel + '/dist'), kinds = new Map(); for (const f of all) { const k = dirname(f) + ' *' + extname(f) + (/\.lod\d/.test(f) ? ' lod' : ''); if (!kinds.has(k)) kinds.set(k, f); }
const T = S + '/kinds'; rmSync(T, { recursive: true, force: true }); mkdirSync(T); cpSync(rel + '/dist', T + '/dist', { recursive: true }); cpSync(rel + '/public', T + '/public', { recursive: true });
let bad = 0, n = 0; const is = (x, w) => { n++; if (!x) { bad++; console.log('NOT SEEN', w); } };
is(!buildProblems([T + '/dist'], T + '/public').length, 'the sound copy passes');
for (const [k, f] of kinds) { rmSync(join(T, 'dist', f)); is(buildProblems([T + '/dist'], T + '/public').some((l) => l.includes(f)), k);
  let both = false; try { rmSync(join(T, 'public', f)); both = true; } catch { /* the build makes it */ } if (both) { is(buildProblems([T + '/dist'], T + '/public').some((l) => l.includes(f)), k + ' (both)'); cpSync(join(rel, 'public', f), join(T, 'public', f)); } cpSync(join(rel, 'dist', f), join(T, 'dist', f)); }
console.log(`${kinds.size} kinds, ${all.length} files, ${n} tries, ${bad} not seen`);
const m = Object.values(JSON.parse(readFileSync(rel + '/dist/models/manifest.json')).assets), lod = m.flatMap((a) => a.lods ?? []).map((f) => f.slice(1)), take = [...new Set([...lod, ...all.filter((f) => /^(models\/garage|textures\/ultra|share|licenses)|^assets\/kit/.test(f)), ...all.filter((f) => /^models\/vendor/.test(f))])].slice(0, 320);
for (const f of take) rmSync(join(T, 'dist', f), { force: true }); const r = await play([T + '/dist']); console.log(`${take.length} files gone: ${r.bad.length ? 'PLAY FAIL' : 'PLAY PASS'}`, r.errors.slice(0, 2)); rmSync(T, { recursive: true }); process.exit(0);
