// Second round against review/01-release (de4b542). Changes only the copy you name, and puts it back. Publishes nothing.
//   node release-round2.mjs <checkout with node_modules and a finished dist>      then, by hand: node tools/play-gate.mjs <checkout>/../thinned
import { readFileSync, writeFileSync, rmSync, readdirSync, statSync, cpSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const at = resolve(process.argv[2]), load = (f) => import(pathToFileURL(join(at, f)).href);
const { workflowProblems, signed } = await load('tools/release-check.mjs'), { partOf } = await load('tools/ci.mjs');
// 1. a skipped group of tests, and a test without a body
let n = 0; while (partOf(`zz${n}.test.js`, 3) !== 2) n++;
const f = join(at, `test/zz${n}.test.js`);
for (const [name, code] of [['group of eight failing tests, switched off with describe.skip', "import { test, describe } from 'node:test'; describe.skip('off', () => { for (let i = 0; i < 8; i++) test('t' + i, () => { throw new Error('red'); }); });"], ['a test without a body', "import { test } from 'node:test'; test('an idea');"]]) {
  writeFileSync(f, code); const r = spawnSync(process.execPath, ['tools/ci.mjs', 'tests', '2', '3'], { cwd: at }); rmSync(f); console.log(r.status === 0 ? 'OPEN   ' : 'closed ', name);
}
// 2. files of the finished build that nothing looks at: manifest.json names levels of detail that missing() does not read
const m = Object.values(JSON.parse(readFileSync(join(at, 'dist/models/manifest.json'))).assets), lods = m.flatMap((a) => a.lods ?? []);
console.log(`       manifest.json names ${lods.length} level-of-detail files; missing() reads only "url"`);
if (process.argv[3]) {      // a list of the paths the game asked for, one a line: thins a copy down to those and the listed ones
  const asked = new Set(readFileSync(process.argv[3], 'utf8').split('\n').map((l) => l.trim())), t = Object.values(JSON.parse(readFileSync(join(at, 'dist/textures/library.json'))).materials);
  const keep = new Set([...asked, '/index.html', ...m.map((a) => a.url), ...t.flatMap((a) => [a.albedo, a.orm, a.normal])]), to = join(at, '../thinned'); cpSync(join(at, 'dist'), to, { recursive: true });
  let gone = 0; const walk = (d, p) => { for (const e of readdirSync(d)) { const q = join(d, e); if (statSync(q).isDirectory()) walk(q, `${p}/${e}`); else if (!keep.has(`${p}/${e}`)) { rmSync(q); gone++; } } }; walk(to, ''); console.log(`       ${gone} files taken out, now run play-gate on ${to}`);
}
// 3. the workflow test without its fingerprint, and signatures
const files = Object.fromEntries(['ci.yml', 'release.yml'].map((x) => [x, readFileSync(join(at, '.github/workflows', x), 'utf8')]));
const T = [['a shell that does nothing', 'ci.yml', '      - run: node tools/ci.mjs play\n', '      - run: node tools/ci.mjs play\n        shell: "true {0}"\n'], ['an extra command, key written with an escape', 'ci.yml', '      - run: node tools/ci.mjs build\n', '      - run: node tools/ci.mjs build\n      - "r\\u0075n": echo x\n'], ['a condition, key written with an escape', 'ci.yml', '    name: build\n', '    name: build\n    "\\u0069f": false\n'],
  ['NODE_OPTIONS for the whole file', 'ci.yml', 'jobs:\n', 'env: { NODE_OPTIONS: "--import=./x.mjs" }\njobs:\n'], ['CI with the right to publish', 'ci.yml', '  contents: read\n', '  contents: read\n  pages: write\n'], ['a release started by a push', 'release.yml', '  workflow_dispatch:\n', '  push:\n  workflow_dispatch:\n'], ['another environment', 'release.yml', 'name: github-pages\n', 'name: other\n'], ['files of another run', 'release.yml', 'run-id: "${{ inputs.ci_run }}"', 'run-id: "1"']];
for (const [name, x, a, b] of T) { if (!files[x].includes(a)) throw new Error(name); const g = { ...files, [x]: files[x].replace(a, b) }; console.log(`${workflowProblems(g).length ? 'closed ' : 'OPEN   '} ${name}${workflowProblems(g, null).length ? '' : ' (only the fingerprint sees it)'}`); }
for (const e of [{ date: '2020-01-01' }, { by: 'x', what: 'x' }]) console.log(signed({ result: 'pass', by: 'A', date: '2026-12-24', what: 'played', ...e }) ? 'OPEN   ' : 'closed ', 'signed with', JSON.stringify(e));
