// Is the finished build whole? It must hold exactly: public/ without what is left out on purpose, the scripts and styles its own
// code names, the baked city, index.html, offline.json and .nojekyll. Nothing missing, nothing changed, nothing extra.
// ci.mjs asks this at the end of the build, and play-gate.mjs again before it starts the browser.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** What THIRD_PARTY.md marks "do not ship", and a file only Cloudflare reads. */
export const LEFT_OUT = ['models/avatar', 'models/lib', 'models/metro', '_headers'];
const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const walk = (d, p = '') => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name), p + e.name + '/') : [p + e.name]));
const out = (f) => LEFT_OUT.some((o) => f === o || f.startsWith(o + '/'));

/** The faults, by file. `roots` are looked through in order, as the play gate serves them. */
export function buildProblems(roots, pub = PUBLIC) {
  const no = [], known = new Set(), where = (f) => roots.map((r) => join(r, f)).find((p) => existsSync(p));
  const need = (f) => { known.add(f); const p = where(f); if (!p) no.push(`missing: ${f}`); return p ? readFileSync(p) : null; };
  const json = (f) => { const b = need(f); try { return b && JSON.parse(b.toString('utf8')); } catch { no.push(`cannot be read: ${f}`); return null; } };
  try {
    const ours = walk(pub).filter((f) => !out(f)); if (ours.length < 100) no.push('public/ is not here to compare with');
    for (const f of ours) { const b = need(f); if (b && !b.equals(readFileSync(join(pub, f)))) no.push(`not the file from public/: ${f}`); }
    known.add('.nojekyll'); if (!where('.nojekyll')) no.push('missing: .nojekyll');
    // from the page to every script, style and helper that one of them names
    const names = (b) => new Set((b?.toString('utf8') ?? '').match(/[\w.-]+-[\w-]{8}\.(?:js|css|wasm)\b/g)), queue = [...names(need('index.html'))]; let scripts = 0;
    while (queue.length) { const f = 'assets/' + queue.pop(); if (known.has(f)) continue; const b = need(f); scripts++; if (b && !b.length) no.push(`empty: ${f}`); if (/\.(js|css)$/.test(f)) queue.push(...names(b)); }
    if (scripts < 2) no.push('index.html names no scripts');
    const cells = Object.values(json('city/index.json') ?? {}); if (!cells.length) no.push('the baked city is empty');
    for (const c of cells) { const b = need('city/' + c); if (b && createHash('sha256').update(b).digest('hex').slice(0, 20) + '.bin' !== c) no.push(`changed: city/${c}`); }
    const list = json('offline.json'); let bytes = 0;
    if (!list?.files?.length) no.push('offline.json lists nothing');
    for (const f of list?.files ?? []) { const p = where(f.slice(1)); if (p) bytes += readFileSync(p).length; else no.push(`offline.json lists a missing file: ${f}`); }
    if (list && bytes !== list.bytes) no.push(`the files of offline.json have ${bytes} bytes, not ${list.bytes}: one was changed or cut off after the build`);
    for (const f of new Set(roots.flatMap((r) => walk(r)))) if (!known.has(f)) no.push(`does not belong in the build: ${f}`);
  } catch (e) { no.push(`the build cannot be read: ${e.message}`); }
  return no;
}
