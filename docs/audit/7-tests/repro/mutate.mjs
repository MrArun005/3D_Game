// Plants one fault at a time in a COPY of the repository and runs the named tests: node mutate.mjs <copy> <faults.json>. Never point it at the repository itself.
// each: name, file, from (string), to, tests
import fs from 'node:fs'; import { spawnSync } from 'node:child_process';
process.chdir(process.argv[2]);
const M = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
for (const m of M) { const o = fs.readFileSync(m.file, 'utf8'); if (!o.includes(m.from)) { console.log('NOFIND', m.name); continue; }
  fs.writeFileSync(m.file, o.replace(m.from, () => m.to));
  try { const r = spawnSync('node', ['--test', '--test-reporter=tap', ...m.tests.map((t) => `test/${t}.test.js`)], { encoding: 'utf8' });
    const fails = [...r.stdout.matchAll(/^\s*not ok \d+ - (.*)$/gm)].map((x) => x[1]); console.log(`${fails.length ? 'CAUGHT  ' : 'SURVIVED'} ${m.name} (${r.stdout.match(/^# tests (\d+)/m)?.[1]} tests)${fails.length ? ' by: ' + [...new Set(fails)].slice(0, 5).join(' | ').slice(0, 260) : ''}`);
  } finally { fs.writeFileSync(m.file, o); } }
