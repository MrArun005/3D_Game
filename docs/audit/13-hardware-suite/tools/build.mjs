/** Builds the PUBLIC edition of the game into dist/ (what .github/workflows/pages.yml publishes) and notes which code it is.
 *  node docs/audit/13-hardware-suite/tools/build.mjs
 *  With --haze: the same game with the haze prototype of docs/audit/12-fog in it, in its own folder (haze-build/), nothing else touched. */
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPatch } from './patch.mjs';
import { gameDigest, SAME_CONFIG, PINNED_GAME, blob } from './same-game.mjs';

const HAZE = process.argv.includes('--haze'), repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..'), root = HAZE ? join(repo, 'docs/audit/13-hardware-suite/haze-build') : repo, proto = join(repo, 'docs/audit/12-fog/prototype');
const PINNED = 'a23e3a499d14946fe640531d6e19a2651a273ee8';                          // the commit the audit is about
const git = (...a) => { try { return execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
/** Which commit this is: from git, or from the file GitHub fills in when it packs a download (.gitattributes); null when neither knows. */
const commitOf = () => { if (existsSync(join(repo, '.git'))) return git('rev-parse', 'HEAD'); try { return /^[0-9a-f]{40}$/.exec(readFileSync(join(repo, 'docs/audit/13-hardware-suite/COMMIT'), 'utf8').trim())?.[0] ?? null; } catch { return null; } };
const run = (cmd, args, env = {}, cwd = root) => {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
  if (r.status !== 0) { console.error(`\nThe build stopped at: ${cmd} ${args.join(' ')}`); process.exit(1); }
};

if (!existsSync(join(repo, 'node_modules/vite'))) run('npm', ['ci'], {}, repo);
if (HAZE) {
  rmSync(root, { recursive: true, force: true }); mkdirSync(root);
  for (const f of ['src', 'tools', 'index.html', 'viewer.html', 'package.json', 'package-lock.json', 'vite.config.js']) cpSync(join(repo, f), join(root, f), { recursive: true });
  for (const f of ['public', 'node_modules']) symlinkSync(join(repo, f), join(root, f), 'dir');
  applyPatch(readFileSync(join(proto, 'game.patch'), 'utf8'), root); cpSync(join(proto, 'air'), join(root, 'src/air'), { recursive: true });
}
run(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--base=./'], { VITE_HOSTED: '1' });
for (const d of ['avatar', 'lib', 'metro']) rmSync(join(root, 'dist/models', d), { recursive: true, force: true });   // pages.yml removes these before it builds: the public game has never had them
run(process.execPath, ['tools/bake-city.mjs']);
run(process.execPath, ['tools/offline-list.mjs']);

const game = gameDigest(repo);                                                       // from the files themselves: a downloaded copy has no git
const same = game === PINNED_GAME && SAME_CONFIG.includes(blob(join(repo, 'vite.config.js')));
if (HAZE) cpSync(join(proto, 'options.json'), join(root, 'dist/options.json'));
const info = {
  commit: commitOf(), game, src: gameDigest(root, ['src']), pinned: PINNED,
  samePinnedGame: !HAZE && same, ...(HAZE ? { prototype: '12-fog', prototypeFiles: gameDigest(proto, ['air', 'game.patch', 'options.json']), onPinnedGame: same } : {}),
  edition: 'public (VITE_HOSTED=1)', builtAt: new Date().toISOString(),
};
writeFileSync(join(root, 'dist/bench-build.json'), JSON.stringify(info, null, 1));
console.log(HAZE ? `Built: ${same ? 'the game of a23e3a4' : 'NOT the game of a23e3a4, but this one'} with the haze prototype in it.` : info.samePinnedGame ? 'Built: the game exactly as it is at a23e3a4.' : 'Built: NOT the same game files as a23e3a4 (the result file says so).');
