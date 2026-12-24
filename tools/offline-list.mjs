// The last step of a build. Writes into dist/index.html what this release consists of: every file the game can ask for with the
// hash of its content (core/base.js reads it, public/sw.js checks it; docs/RETURNING-PLAYERS.md). And dist/release.json: the files
// for the SAVE OFFLINE button. The same files give the same release id, whenever and wherever they were built.
//   node tools/offline-list.mjs [folder, dist]
// Its name was offline.json up to a23e3a4. It must not come back under that name: the worker of that version throws all it holds away
// when it finds another version there, with the files that have not changed and those an open tab still needs.
// Not in release.json: what must not ship (THIRD_PARTY.md), notices, source maps, the ultra textures.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const SKIP = [/^models\/avatar\//, /\.md$/i, /\.map$/, /^release\.json$/, /^_headers$/, /^\.nojekyll$/, /^index\.html$/, /^sw\.js$/, /^textures\/ultra\//];
/* asked for by index.html, the style sheet or the browser itself, so without a hash; or by nobody */
export const PLAIN = /^(boot|fonts|icons|share|licenses)\/|^(index\.html|sw\.js|release\.json|manifest\.webmanifest|_headers|\.nojekyll)$|\.(md|map)$/i;
export const NAMED = /^assets\/|^city\/\w+\.bin$/;        // the hash is in the name
const TAG = /\s*<script type="application\/json" id="release">[^<]*<\/script>\s*/;
/** The page without the list: the same before and after stamping. */
const bare = (html) => { const h = html.replace(TAG, '\n'), at = h.lastIndexOf('</body>'); return at < 0 ? h : h.slice(0, at).trimEnd() + '\n' + h.slice(at); };
const walk = (d, p = '') => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name), p + e.name + '/') : [p + e.name])).sort();
const sha = (b) => createHash('sha256').update(b).digest();
/** 12 characters, 72 bits: what public/sw.js works out too. */
export const short = (b) => sha(b).subarray(0, 9).toString('base64url');

/** What the files of a build say it is. */
export function releaseOf(dist) {
  const files = {}, code = [], all = [];
  for (const f of walk(dist)) {
    if (f === 'release.json' || f === '.nojekyll') continue;                 // made after this list
    const b = readFileSync(join(dist, f)), h = short(f === 'index.html' ? bare(b.toString('utf8')) : b);
    all.push(f + ' ' + h);
    if (NAMED.test(f)) { if (!f.endsWith('.map')) code.push(f); } else if (!PLAIN.test(f)) files[f] = h;
  }
  return { id: short(all.join('\n')), files, code };
}
/** What index.html says, or null. */
export const stamped = (html) => { try { return JSON.parse(html.match(TAG)[0].replace(/<[^>]*>/g, '')); } catch { return null; } };

export function stamp(dist) {
  const page = join(dist, 'index.html'), html = bare(readFileSync(page, 'utf8')), release = releaseOf(dist);
  const at = html.lastIndexOf('</body>'); if (at < 0) throw new Error('index.html has no </body> to write the list before');
  writeFileSync(page, html.slice(0, at).trimEnd() + `\n  <script type="application/json" id="release">${JSON.stringify(release)}</script>\n` + html.slice(at));
  const files = []; let bytes = 0;
  for (const rel of walk(dist)) {
    if (SKIP.some((r) => r.test(rel))) continue;
    // a library PNG with a KTX2 twin is only the fallback (catalogue.js loads the KTX2): ~12 MB not worth an offline copy
    const twin = rel.match(/^textures\/([^/]+)\.png$/);
    if (twin && existsSync(join(dist, 'textures', 'ktx2', twin[1] + '.ktx2'))) continue;
    files.push('/' + rel); bytes += readFileSync(join(dist, rel)).length;
  }
  writeFileSync(join(dist, 'release.json'), JSON.stringify({ version: release.id, bytes, files }));
  return { files: files.length, bytes, id: release.id };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const r = stamp(process.argv[2] ?? 'dist');
  console.log(`release.json: ${r.files} files, ${(r.bytes / 1e6).toFixed(1)} MB, release ${r.id}`);
}
