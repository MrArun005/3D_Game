// The checks of CI, the same here as on GitHub (.github/workflows/ci.yml calls this file).
//   node tools/ci.mjs            all of it, on your own machine; nothing is published
//   node tools/ci.mjs tests 0 3 | build | play | play-webgpu
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildProblems, named, KNOWN_ABSENT, LEFT_OUT } from './build-check.mjs';

/** Exactly so many tests in a part of three, and in all. After adding tests put the new numbers here (the failure names them); a lower number only for a test you removed on purpose. */
export const COUNT = { 3: [398, 553, 291], 1: [1242] };
/** Which part a test file belongs to: by its name, so that a new file does not move the others about. */
export const partOf = (name, of) => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % of;
/** What is wrong with a run, from what node's runner reported (tools/test-events.mjs). A test or group that was skipped, put off, left out, empty or stopped has not passed. */
export function testProblems(events, count) {
  let all; try { all = events.trim().split('\n').map((l) => JSON.parse(l)); } catch { return ['the report of the tests cannot be read']; }
  const c = all.at(-1)?.counts, no = all.filter((e) => e.off).map((e) => `${e.off}: ${e.name}`);
  if (!c) return [...no, 'the tests did not finish'];
  for (const k of ['failed', 'cancelled', 'skipped', 'todo']) if (c[k] !== 0) no.push(`${k}: ${c[k] ?? 'not said'}`);
  if (!(count > 0 && c.tests === count)) no.push(`${c.tests ?? 'an unknown number of'} tests ran, ${count} are expected`);
  if (c.passed !== c.tests) no.push(`${c.passed} of ${c.tests} passed`);
  return no;
}
/** Tests that are only a name: node passes and counts them. */
export const hollow = (code) => [...code.matchAll(/\b(?:test|it)(?:\.only)?\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1\s*,?\s*(?:\{[^{}]*\}\s*,?\s*)?\)/g)].map((m) => m[2]);

const [what = 'all', part = '0', of = '1'] = process.argv.slice(2);
const run = (cmd, args, env = {}) => { const r = spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } }); if (r.status !== 0) { console.log(`FAILED: ${cmd} ${args.slice(0, 4).join(' ')}`); process.exit(1); } };
const steps = {
  tests() {
    const files = readdirSync('test').filter((f) => f.endsWith('.test.js')).sort().filter((f) => partOf(f, +of) === +part);
    if (!files.length || !(+part < +of)) { console.log('FAILED: no tests in this part'); process.exit(1); }
    const names = files.flatMap((f) => hollow(readFileSync('test/' + f, 'utf8')).map((n) => `${f}: ${n}`));
    if (names.length) { console.log('FAILED: tests without a body: ' + names.join(', ')); process.exit(1); }
    const out = join(mkdtempSync(join(tmpdir(), 'tests-')), 'events.jsonl');
    run(process.execPath, ['--expose-gc', '--test', '--test-reporter=spec', '--test-reporter-destination=stdout', '--test-reporter=./tools/test-events.mjs', `--test-reporter-destination=${out}`, ...files.map((f) => 'test/' + f)]);
    const no = testProblems(readFileSync(out, 'utf8'), COUNT[of]?.[+part]);
    if (no.length) { console.log('FAILED: ' + no.join(', ')); process.exit(1); }
  },
  build() {   // the public edition: what THIRD_PARTY.md marks "do not ship" is taken out of the result, not out of your folder
    run('npx', ['vite', 'build', '--base=./'], { VITE_HOSTED: '1' });
    for (const f of Object.keys(LEFT_OUT)) rmSync('dist/' + f, { recursive: true, force: true });
    run(process.execPath, ['tools/bake-city.mjs']); run(process.execPath, ['tools/offline-list.mjs']);
    writeFileSync('dist/.nojekyll', '');
    const absent = named(), no = [...buildProblems(['dist']), ...absent.filter((f) => !KNOWN_ABSENT.includes(f)).map((f) => `the game names a file that public/ does not have: ${f}`)];
    for (const f of absent.filter((x) => KNOWN_ABSENT.includes(x))) console.log(`KNOWN FAULT, not mended yet: the game asks for ${f}, which does not exist`);
    if (no.length) { console.log(`FAILED: ${no.length} faults in the build: ${no.slice(0, 20).join(', ')}`); process.exit(1); }
  },
  play() { run(process.execPath, ['tools/play-gate.mjs', 'dist']); },
  'play-webgpu'() { run(process.execPath, ['tools/play-gate.mjs', '--webgpu', 'dist']); },   // alone on its machine
  all() { steps.tests(); steps.build(); steps.play(); steps['play-webgpu'](); console.log('All local checks passed. This is not a release: see docs/RELEASE.md'); },
};
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!Object.hasOwn(steps, what)) { console.log('unknown step ' + what); process.exit(1); }
  steps[what]();
}
