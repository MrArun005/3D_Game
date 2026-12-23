// The checks of CI, the same here as on GitHub (.github/workflows/ci.yml calls this file).
//   node tools/ci.mjs            all of it, on your own machine; nothing is published
//   node tools/ci.mjs tests 0 3 | build | play | play-webgpu
import { spawnSync } from 'node:child_process';
import { readdirSync, rmSync, writeFileSync } from 'node:fs';

const [what = 'all', part = '0', of = '1'] = process.argv.slice(2);
const run = (cmd, args, env = {}) => { const r = spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } }); if (r.status !== 0) { console.log(`FAILED: ${cmd} ${args.slice(0, 4).join(' ')}`); process.exit(1); } };
const steps = {
  tests() {
    const files = readdirSync('test').filter((f) => f.endsWith('.test.js')).sort().filter((_, i) => i % +of === +part);
    if (!files.length || !(+part < +of)) { console.log('FAILED: no tests in this part'); process.exit(1); }
    run(process.execPath, ['--test', ...files.map((f) => 'test/' + f)]);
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
if (!Object.hasOwn(steps, what)) { console.log('unknown step ' + what); process.exit(1); }
steps[what]();
