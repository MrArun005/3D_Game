/** node docs/audit/check.mjs <slice> : one row per file, findings well formed, and every place they name exists.
 *  Files are read at the audited commit, not from the folder: later repairs must not change what was reviewed. */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const SHA = 'a23e3a499d14946fe640531d6e19a2651a273ee8', known = new Map();
const lines = (p) => { if (!known.has(p)) { let n = -9; try { n = execFileSync('git', ['cat-file', 'blob', `${SHA}:${p}`], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\n').length; } catch { if (/^(docs\/audit|node_modules)\//.test(p) && fs.existsSync(p)) n = fs.readFileSync(p, 'utf8').split('\n').length; } known.set(p, n); } return known.get(p); };
const s = process.argv[2], dir = `docs/audit/${s}`, bad = [], say = (m) => bad.push(m);
const list = fs.readFileSync(`docs/audit/slices/${s}.txt`, 'utf8').trim().split('\n'), rows = fs.readFileSync(`${dir}/files.csv`, 'utf8').trim().split('\n').slice(1), seen = new Map();
for (const r of rows) { const p = r.split(',')[0].replaceAll('"', ''); if (seen.has(p)) say(`twice: ${p}`); seen.set(p, r); }
for (const f of list) if (!seen.has(f)) say(`no row: ${f}`);
for (const f of seen.keys()) if (!list.includes(f)) say(`not on the slice: ${f}`);
const read = { read: 0, skimmed: 0, 'not read': 0 };
for (const [f, r] of seen) { const c = r.split(','), k = c[2]?.trim().replaceAll('"', ''); if (!(k in read)) say(`${f}: read is "${k}"`); else read[k]++; const n = lines(f); if (Math.abs(n - +c[1]) > 1) say(`${f}: ${c[1]} lines written, ${n} there`); }
const F = JSON.parse(fs.readFileSync(`${dir}/findings.json`, 'utf8')), ids = new Set();
for (const f of F) {
  for (const k of ['id', 'title', 'severity', 'kind', 'where', 'evidence', 'how', 'effect', 'fix', 'effort', 'phase']) if (f[k] === undefined || f[k] === '') say(`${f.id}: no ${k}`);
  if (ids.has(f.id)) say(`${f.id} twice`); ids.add(f.id); if (!/^P[012]$/.test(f.severity)) say(`${f.id}: severity ${f.severity}`); if (!/^(read|ran|measured|suspected)$/.test(f.how)) say(`${f.id}: how ${f.how}`);
  for (const w of [].concat(f.where ?? [])) { const m = /^(.+?):(\d+)/.exec(w); if (!m || lines(m[1]) < 0) say(`${f.id}: ${w} is not a place`); else if (+m[2] > lines(m[1])) say(`${f.id}: ${w} is past the end`); }
}
/* Proposals: the owner's nine fields, and every P0 and P1 answered by one. */
const P = fs.existsSync(`${dir}/proposals.json`) ? JSON.parse(fs.readFileSync(`${dir}/proposals.json`, 'utf8')) : (say('no proposals.json'), []), answered = new Set(P.flatMap((x) => [].concat(x.answers ?? [])));
for (const x of P) for (const k of ['id', 'title', 'answers', 'current', 'limitation', 'solution', 'quality', 'cost', 'complexity', 'dependsOn', 'accept', 'verify']) if (x[k] === undefined || x[k] === '') say(`${x.id}: no ${k}`);
for (const f of F) if (f.severity !== 'P2' && !answered.has(f.id)) say(`${f.id} (${f.severity}) has no proposal`);
if (fs.readFileSync(`${dir}/REPORT.md`, 'utf8').split('\n').length > 151) say('REPORT.md is over 150 lines');
console.log(`${s}: ${list.length} files, ${JSON.stringify(read)}, ${F.length} findings`); for (const b of bad.slice(0, 40)) console.log('  -', b); process.exit(bad.length ? 1 : 0);
