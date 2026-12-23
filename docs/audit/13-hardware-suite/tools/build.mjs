/** Builds the PUBLIC edition of the game into dist/ (what .github/workflows/pages.yml publishes) and notes which code it is.
 *  node docs/audit/13-hardware-suite/tools/build.mjs */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const PINNED = 'a23e3a499d14946fe640531d6e19a2651a273ee8';                          // the commit the audit is about
const GAME = ['src', 'public', 'index.html', 'vite.config.js', 'package.json', 'package-lock.json', 'tools/bake-city.mjs', 'tools/offline-list.mjs'];
const git = (...a) => { try { return execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const run = (cmd, args, env = {}) => {
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } });
  if (r.status !== 0) { console.error(`\nThe build stopped at: ${cmd} ${args.join(' ')}`); process.exit(1); }
};

if (!existsSync(join(root, 'node_modules/vite'))) run('npm', ['ci']);
run(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--base=./'], { VITE_HOSTED: '1' });
for (const d of ['avatar', 'lib', 'metro']) rmSync(join(root, 'dist/models', d), { recursive: true, force: true });   // pages.yml removes these before it builds: the public game has never had them
run(process.execPath, ['tools/bake-city.mjs']);
run(process.execPath, ['tools/offline-list.mjs']);

const names = git('diff', '--name-only', PINNED, '--', ...GAME), loose = git('status', '--porcelain', '--', ...GAME);
const info = {
  commit: git('rev-parse', 'HEAD'), src: git('rev-parse', 'HEAD:src'), pinned: PINNED,
  samePinnedGame: names === null || loose === null ? null : names === '' && loose === '',
  uncommitted: loose === null ? null : loose !== '', edition: 'public (VITE_HOSTED=1)', builtAt: new Date().toISOString(),
};
writeFileSync(join(root, 'dist/bench-build.json'), JSON.stringify(info, null, 1));
console.log(info.samePinnedGame ? 'Built: the game exactly as it is at a23e3a4.' : 'Built: NOT the same game files as a23e3a4 (the result file says so).');
