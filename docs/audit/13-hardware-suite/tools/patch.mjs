/** `git apply` for a Mac without git: changes to files that exist, every line around a change must be there exactly, or nothing is written. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

export function patched(text, hunks) {
  const a = text.split('\n'), out = []; let at = 0;
  for (const h of hunks) {
    const start = h.from - 1; if (start < at) throw new Error('the pieces of the patch overlap');
    out.push(...a.slice(at, start)); at = start;
    for (const l of h.lines) { const s = l.slice(1); if (l[0] !== '+') { if (a[at] !== s) throw new Error(`line ${at + 1} is not what the patch expects`); at++; } if (l[0] !== '-') out.push(s); }
  }
  return [...out, ...a.slice(at)].join('\n');
}
export function read(patch) {
  const files = []; let left = 0, right = 0;
  for (const l of patch.split('\n')) {
    const h = files.at(-1)?.hunks.at(-1);
    if (left > 0 || right > 0) { if (l[0] === '\\') continue; if (!' +-'.includes(l[0] || '?')) throw new Error('a broken patch'); h.lines.push(l); if (l[0] !== '+') left--; if (l[0] !== '-') right--; continue; }
    const f = /^\+\+\+ b\/(.+)$/.exec(l), m = /^@@ -(\d+)(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(l);
    if (/^(new file|deleted file|rename|Binary)/.test(l)) throw new Error('only changes to files that exist');
    if (f) files.push({ path: f[1], hunks: [] }); else if (m) { left = +(m[2] ?? 1); right = +(m[3] ?? 1); files.at(-1).hunks.push({ from: +m[1], lines: [] }); }
  }
  if (left || right || !files.length) throw new Error('a broken patch'); return files;
}
export function applyPatch(patch, root) {
  const done = read(patch).map(({ path, hunks }) => { const f = resolve(root, path); if (!f.startsWith(resolve(root) + sep)) throw new Error(`outside the folder: ${path}`); try { return [f, patched(readFileSync(join(root, path), 'utf8'), hunks)]; } catch (e) { throw new Error(`${path}: ${e.message}`); } });
  for (const [f, text] of done) writeFileSync(f, text);
}
