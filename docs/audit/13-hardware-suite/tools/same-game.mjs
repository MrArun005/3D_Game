/** Is this the game of the audit (a23e3a4)? Answered from the files, not from git, because a downloaded copy has none. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const GAME = ['src', 'public', 'index.html', 'package.json', 'package-lock.json', 'tools/bake-city.mjs', 'tools/offline-list.mjs'];
/** The same number git gives a file. */
export const blob = (file) => { const b = readFileSync(file); return createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'); };
export function gameDigest(root, paths = GAME) {
  const files = [], walk = (p) => { if (statSync(join(root, p)).isDirectory()) for (const n of readdirSync(join(root, p))) walk(`${p}/${n}`); else if (!p.endsWith('.DS_Store')) files.push(p); };
  paths.forEach(walk);
  const h = createHash('sha1'); for (const p of files.sort()) h.update(`${p} ${blob(join(root, p))}\n`);
  return h.digest('hex');
}
/** gameDigest() of a23e3a4. */
export const PINNED_GAME = '20bd7505a79234bbca4e41228f1004cfee83f65e';
/** vite.config.js as it was, and with the guard that stops hosting services from publishing a branch (it changes nothing in the game). */
export const SAME_CONFIG = ['13a9072563d916ad4976ae0c3a4ed6af6ddb14de', 'bf9a047055ed773d045169f7c39f909463fe4ecd'];
