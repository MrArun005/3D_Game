// The checks of CI, the same here as on GitHub (.github/workflows/ci.yml calls this file).
//   node tools/ci.mjs            all of it, on your own machine; nothing is published
//   node tools/ci.mjs tests 0 3 | build | play | play-webgpu
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Fewer tests than this in a part of three, or in all, and it fails. It only goes up: after adding tests raise it, and lower it only for a test you removed on purpose. */
export const FLOOR = { 3: [398, 552, 266], 1: [1216] };
/** Which part a test file belongs to: by its name, so that a new file does not move the others about. */
export const partOf = (name, of) => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % of;
/** What is wrong with node's summary ("# skipped 0" ...). A test that was skipped, put off, stopped or never written into the summary has not passed. */
export function testProblems(tap, floor) {
  const no = [], n = (k) => { const m = tap.match(new RegExp(`^# ${k} (\\d+)$`, 'm')); return m ? +m[1] : null; };
  for (const k of ['fail', 'cancelled', 'skipped', 'todo']) if (n(k) !== 0) no.push(`${k}: ${n(k) ?? 'not said'}`);
  if (!(floor > 0 && n('tests') >= floor)) no.push(`only ${n('tests') ?? 'an unknown number of'} tests ran, at least ${floor} are expected`);
  if (n('pass') !== n('tests')) no.push(`${n('pass')} of ${n('tests')} passed`);
  return no;
}

const [what = 'all', part = '0', of = '1'] = process.argv.slice(2);
const run = (cmd, args, env = {}) => { const r = spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } }); if (r.status !== 0) { console.log(`FAILED: ${cmd} ${args.slice(0, 4).join(' ')}`); process.exit(1); } };
const steps = {
  tests() {
    const files = readdirSync('test').filter((f) => f.endsWith('.test.js')).sort().filter((f) => partOf(f, +of) === +part);
    if (!files.length || !(+part < +of)) { console.log('FAILED: no tests in this part'); process.exit(1); }
    const out = join(mkdtempSync(join(tmpdir(), 'tests-')), 'summary.tap');
    run(process.execPath, ['--test', '--test-reporter=spec', '--test-reporter-destination=stdout', '--test-reporter=tap', `--test-reporter-destination=${out}`, ...files.map((f) => 'test/' + f)]);
    const no = testProblems(readFileSync(out, 'utf8'), FLOOR[of]?.[+part]);
    if (no.length) { console.log('FAILED: ' + no.join(', ')); process.exit(1); }
  },
  build() {   // the public edition: what THIRD_PARTY.md marks "do not ship" is taken out of the result, not out of your folder
    run('npx', ['vite', 'build', '--base=./'], { VITE_HOSTED: '1' });
    for (const f of ['models/avatar', 'models/lib', 'models/metro', '_headers']) rmSync('dist/' + f, { recursive: true, force: true });
    run(process.execPath, ['tools/bake-city.mjs']); run(process.execPath, ['tools/offline-list.mjs']);
    writeFileSync('dist/.nojekyll', '');
  },
  play() { run(process.execPath, ['tools/play-gate.mjs', 'dist']); },
  'play-webgpu'() { run(process.execPath, ['tools/play-gate.mjs', '--webgpu', 'dist']); },   // alone on its machine
  all() { steps.tests(); steps.build(); steps.play(); steps['play-webgpu'](); console.log('All local checks passed. This is not a release: see docs/RELEASE.md'); },
};
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!Object.hasOwn(steps, what)) { console.log('unknown step ' + what); process.exit(1); }
  steps[what]();
}
