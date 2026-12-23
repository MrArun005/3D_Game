/**
 * node docs/audit/inventory.mjs [--strict] : the master inventory, docs/audit/INVENTORY.csv.
 * Every file git holds at the pinned commit, one row each: from the commit itself, not from a list somebody wrote.
 * Readers' files.csv are taken from their branches (origin/audit/<slice>) or from docs/audit/<slice>/ once merged.
 * --strict: fails unless every readable first-party file was read whole, or has its reason written down.
 */
import { execFileSync as sh } from 'node:child_process';
import fs from 'node:fs';
export const SHA = 'a23e3a499d14946fe640531d6e19a2651a273ee8';
const git = (...a) => sh('git', a, { maxBuffer: 1 << 30 }), text = (...a) => git(...a).toString(), tryText = (...a) => { try { return sh('git', a, { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch { return null; } };
const all = text('ls-tree', '-r', '-l', '-z', SHA).split('\0').filter(Boolean).map((l) => { const [m, p] = l.split('\t'), [, , blob, size] = m.split(/\s+/); return { path: p, blob, size: +size }; });
const slices = fs.readdirSync('docs/audit/slices').map((f) => f.replace('.txt', '')), who = new Map(), rows = new Map(), finds = new Map(), twice = [];
for (const s of slices) {
  for (const p of fs.readFileSync(`docs/audit/slices/${s}.txt`, 'utf8').trim().split('\n')) { if (who.has(p)) twice.push(p); who.set(p, s); }
  const dir = `docs/audit/${s}`, csv = fs.existsSync(`${dir}/files.csv`) ? fs.readFileSync(`${dir}/files.csv`, 'utf8') : tryText('show', `origin/audit/${s}:${dir}/files.csv`), json = fs.existsSync(`${dir}/findings.json`) ? fs.readFileSync(`${dir}/findings.json`, 'utf8') : tryText('show', `origin/audit/${s}:${dir}/findings.json`);
  for (const l of csv ? csv.trim().split('\n').slice(1) : []) { const c = l.split(','); rows.set(c[0].replaceAll('"', ''), { read: c[2]?.replaceAll('"', '').trim(), state: c.at(-2)?.replaceAll('"', '').trim() }); }
  try { for (const f of json ? JSON.parse(json) : []) for (const w of new Set([].concat(f.where).map((x) => x.replace(/:\d.*$/, '')))) finds.set(w, [...(finds.get(w) ?? []), f.id]); } catch (e) { console.log(`${s}: findings.json: ${e.message}`); }
}
/* Built code of others is compared, not read: byte for byte what the package we lock ships. */
const same = (p, blob) => { const m = /(?:^|\/)(basis_transcoder\.(?:js|wasm))$/.exec(p), f = m && `node_modules/three/examples/jsm/libs/basis/${m[1]}`; return !!f && fs.existsSync(f) && fs.readFileSync(f).equals(git('cat-file', 'blob', blob)); };
/* What nobody reads line by line, and why. */
const why = (p) => /package-lock\.json$/.test(p) ? 'generated: lock file' : /^(public|assets)\//.test(p) ? 'asset or its data: accounted for by family in 8-tools-docs-licences' : /^docs\/(shots|media)|\.(png|jpe?g|webp|gif|mp4|webm)$/.test(p) ? 'picture or recording' : /district\.json$/.test(p) ? 'generated city data' : null;
const n = { read: 0, compared: 0, skimmed: 0, 'not read': 0, waiting: 0, asset: 0, orphan: 0 }, out = [`# commit ${SHA}`, 'path,bytes,lines,blob,reviewer,status,state,findings'];
for (const f of all) {
  const s = who.get(f.path), r = rows.get(f.path), reason = s ? null : why(f.path), lines = s ? text('cat-file', 'blob', f.blob).split('\n').length : '';
  const status = s ? (r?.read === 'not read' && same(f.path, f.blob) ? 'compared' : r?.read ?? 'waiting') : reason ? 'asset' : 'orphan'; n[status] = (n[status] ?? 0) + 1;
  out.push([/,/.test(f.path) ? `"${f.path}"` : f.path, f.size, lines, f.blob.slice(0, 10), s ?? '', s ? status : reason ?? 'ASSIGNED TO NOBODY', r?.state ?? '', (finds.get(f.path) ?? []).join(' ')].join(','));
}
fs.writeFileSync('docs/audit/INVENTORY.csv', out.join('\n') + '\n');
const gone = [...who.keys()].filter((p) => !all.some((f) => f.path === p)); console.log(`${all.length} files at ${SHA.slice(0, 7)}:`, JSON.stringify(n), twice.length ? `assigned twice: ${twice}` : '', gone.length ? `not in the commit: ${gone}` : '');
for (const l of out) if (/ASSIGNED TO NOBODY/.test(l)) console.log('  -', l);
if (process.argv.includes('--strict') && (n.waiting || n.skimmed || n['not read'] || n.orphan || twice.length || gone.length)) process.exit(1);
