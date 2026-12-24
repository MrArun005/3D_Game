// Is the finished build whole? It must hold exactly: public/ without the six files left out on purpose, the scripts and styles its
// own code names, the baked city, index.html, release.json and .nojekyll. Nothing missing, nothing changed, nothing extra.
// And public/ itself must hold exactly what tools/public-files.txt says, so that a file lost from both, or changed in both, is seen.
//   node tools/build-check.mjs --list     after adding or changing a file in public/: writes that list anew. Read the difference before you commit it.
// ci.mjs asks this at the end of the build, and play-gate.mjs again before it starts the browser.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { releaseOf, short, stamped } from './offline-list.mjs';

/** The six files of public/ that are not published, and why. A new one in the same folders is a fault until somebody decides about it. */
const WARDROBE = 'made from Ready Player Me exports without a licence (THIRD_PARTY.md: do not ship)';
export const LEFT_OUT = {
  'models/avatar/male.wardrobe.glb': WARDROBE, 'models/avatar/female.wardrobe.glb': WARDROBE, 'models/avatar/README.md': 'belongs to those two',
  'models/lib/README.md': 'a note about example figures that may not be passed on; there are none here',
  'models/metro/train_ride.glb': 'its licence is not recorded (THIRD_PARTY.md: do not ship)',
  _headers: 'settings only Cloudflare reads',
};
const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const walk = (d, p = '') => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name), p + e.name + '/') : [p + e.name]));
const LIST = fileURLToPath(new URL('public-files.txt', import.meta.url));
const sha = (b) => createHash('sha256').update(b).digest('hex');
/** "sha256 size path" for every file of public/, in the order of their names. */
export const listOf = (pub = PUBLIC) => walk(pub).sort().map((f) => { const b = readFileSync(join(pub, f)); return `${sha(b)} ${b.length} ${f}`; }).join('\n') + '\n';

/** Files that the game's code names in full and public/ does not have. Any one of them fails the build; there is no list of excuses. Paths put together from pieces: test/modelFiles.test.js for the models. */
export function named(src = fileURLToPath(new URL('../src', import.meta.url)), pub = PUBLIC) {
  const code = walk(src).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(src, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
  return [...new Set([...code.matchAll(/['"`(]\.?\/?((?:basis|boot|fonts|icons|models|share|terrain|textures)\/[\w\-./]+\.\w+)['"`)?]/g)].map((m) => m[1]))].filter((f) => !existsSync(join(pub, f)));
}

/** The faults, by file. `roots` are looked through in order, as the play gate serves them. */
export function buildProblems(roots, pub = PUBLIC, list = LIST) {
  const no = [], known = new Set(), where = (f) => roots.map((r) => join(r, f)).find((p) => existsSync(p));
  const need = (f) => { known.add(f); const p = where(f); if (!p) no.push(`missing: ${f}`); return p ? readFileSync(p) : null; };
  const json = (f) => { const b = need(f); try { return b && JSON.parse(b.toString('utf8')); } catch { no.push(`cannot be read: ${f}`); return null; } };
  try {
    const want = new Set(readFileSync(list, 'utf8').trim().split('\n')), have = new Set(listOf(pub).trim().split('\n'));
    for (const l of want) if (!have.has(l)) no.push(`public/ does not have what tools/public-files.txt says: ${l}`);
    for (const l of have) if (!want.has(l)) no.push(`public/ has what tools/public-files.txt does not say: ${l}`);
    const ours = walk(pub).filter((f) => !Object.hasOwn(LEFT_OUT, f)); if (ours.length < 100) no.push('public/ is not here to compare with');
    for (const f of ours) { const b = need(f); if (b && !b.equals(readFileSync(join(pub, f)))) no.push(`not the file from public/: ${f}`); }
    known.add('.nojekyll'); if (!where('.nojekyll')) no.push('missing: .nojekyll');
    // from the page to every script, style and helper that one of them names
    const names = (b) => new Set((b?.toString('utf8') ?? '').match(/[\w.-]+-[\w-]{8}\.(?:js|css|wasm)\b/g)), queue = [...names(need('index.html'))]; let scripts = 0;
    while (queue.length) { const f = 'assets/' + queue.pop(); if (known.has(f)) continue; const b = need(f); scripts++; if (b && !b.length) no.push(`empty: ${f}`); if (/\.(js|css)$/.test(f)) queue.push(...names(b)); }
    if (scripts < 2) no.push('index.html names no scripts');
    const cells = Object.values(json('city/index.json') ?? {}); if (!cells.length) no.push('the baked city is empty');
    for (const c of cells) { const b = need('city/' + c); if (b && sha(b).slice(0, 20) + '.bin' !== c) no.push(`changed: city/${c}`); }
    // the list in the page is what keeps a returning player on one release: every hash in it must be the file's own
    const said = stamped(need('index.html')?.toString('utf8') ?? ''); if (!said) no.push('index.html does not say what the release consists of (tools/offline-list.mjs is the last step)');
    for (const [f, h] of Object.entries(said?.files ?? {})) { const p = where(f); if (!p) no.push(`the page lists a missing file: ${f}`); else if (short(readFileSync(p)) !== h) no.push(`the page has another hash for: ${f}`); }
    if (said) for (const r of roots.slice(0, 1)) { const is = releaseOf(r); if (is.id !== said.id || JSON.stringify(is) !== JSON.stringify(said)) no.push('changed after tools/offline-list.mjs: the release is not the one its page names'); }
    const saved = json('release.json'); if (said && saved?.version !== said.id) no.push('release.json and index.html name two releases'); let bytes = 0;
    if (where('offline.json')) no.push('offline.json is back: the old service worker would throw everything away (tools/offline-list.mjs)');
    if (!saved?.files?.length) no.push('release.json lists nothing');
    for (const f of saved?.files ?? []) { const p = where(f.slice(1)); if (p) bytes += readFileSync(p).length; else no.push(`release.json lists a missing file: ${f}`); }
    if (saved && bytes !== saved.bytes) no.push(`the files of release.json have ${bytes} bytes, not ${saved.bytes}: one was changed or cut off after the build`);
    for (const f of new Set(roots.flatMap((r) => walk(r)))) if (!known.has(f)) no.push(`does not belong in the build: ${f}`);
  } catch (e) { no.push(`the build cannot be read: ${e.message}`); }
  return no;
}
if (process.argv[2] === '--list' && import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync(LIST, listOf());
