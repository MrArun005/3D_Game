/**
 * Every model the code names is in the repository. A file on somebody's own
 * disk does not count: the Old Quarter tenements pointed at one that git
 * ignores, and no player could ever have had it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (f) => readFileSync(ROOT + f, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$|\s\/\/ .*$/gm, '');
const sources = readdirSync(ROOT + 'src', { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => 'src/' + f);
/* what git holds; without git (an unpacked archive) what is on the disk */
let held = null;
try { held = new Set(execFileSync('git', ['ls-files', '-z', '--', 'public/models'], { cwd: ROOT, maxBuffer: 1 << 26 }).toString().split('\0').filter(Boolean)); } catch { /* no git */ }
const has = (url) => (held?.size ? held.has('public' + url) : existsSync(ROOT + 'public' + url));

const names = new Map();                                                    // url -> who names it
const add = (url, by) => names.set(url.split('?')[0], by);
const TYPES = 'glb|gltf|obj|mtl|bin|json|ktx2|png|jpe?g|webp';

test('every model named in the source is in the repository', () => {
  for (const f of sources) for (const [, url] of read(f).matchAll(new RegExp(`['"\`](/models/[^'"\`\\s$]+\\.(?:${TYPES}))(?=[?'"\`])`, 'g'))) add(url, f);
  assert.ok(names.size >= 15, `${names.size} names found: has the way they are written changed?`);
  assert.deepEqual([...names].filter(([u]) => !has(u)).map(([u, f]) => `${f} asks for ${u}`), []);
});

/* Names put together from a folder and a list. A new line of that kind has to
   be entered here with its list, or the test below fails. */
const quoted = (f, name) => [...read(f).match(new RegExp(`${name} = \\[([^\\]]*)\\]`))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const LISTS = {
  'src/world/tokyoTowers.js': () => quoted('src/world/tokyoTowers.js', 'FILES').map((n) => `/models/buildings/${n}.glb`),
  'src/world/terraceModels.js': async () => Object.values((await import('../src/world/terraceModels.js')).TERRACES).flat().map((n) => `/models/buildings/${n}.glb`),
  'src/world/treeModels.js': async () => {
    const plain = Object.entries({ ...(await import('../src/world/treeModels.js')).TREE_FILES, ...(/poplar: ?'(\w+)'/.test(read('src/world/treeModels.js')) && { poplar: 'tree_poplar' }) });
    const fine = [...read('src/world/forestMaterials.js').match(/const atlas = \{([\s\S]*?)\n\}/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
    assert.ok(fine.includes('poplar'), 'the poplar has no plain model to fall back on');
    return [...plain.map(([, n]) => `/models/vegetation/${n}.glb`), ...fine.map((n) => `/models/vegetation/forest/${n}.glb`)];
  },
  'src/world/kitBuildings.js': async () => Object.entries((await import('../src/world/kitBuildings.js')).KITS).flatMap(([kit, k]) => [...k.files, ...(k.tall ?? [])].map((n) => `/models/vendor/kenney/${kit}/${n}.glb`)),
  'src/world/industrialYard.js': () => quoted('src/world/industrialYard.js', 'FILES').map((n) => `/models/buildings/${n}.glb`),
  'src/game/people.js': () => quoted('src/game/people.js', 'VARIANTS').map((n) => `/models/characters/${n}.glb`),
  'src/game/character.js': async () => (await import('../src/game/character.js')).CHARACTERS,
  'src/world/showroom.js': async () => {
    const [{ CATALOGUE }, { displayFile }, { sedans }] = await Promise.all([import('../src/game/garage.js'), import('../src/world/showroom.js'), import('../src/vehicle/sedans.js')]);
    return CATALOGUE.filter((c) => c.file in sedans).map((c) => displayFile(c.file));
  },
  'src/world/vendorCars.js': async () => Object.values((await import('../src/world/vendorCars.js')).BODIES).flatMap((b) => (b.src === 'q' ? ['obj', 'mtl'].map((e) => `/models/vendor/quaternius/cars/${b.file}.${e}`) : b.src === 'k' ? [`/models/vendor/kenney/cars/${b.file}.glb`] : [])),
};

test('so is every model whose name is put together from a list', async () => {
  const built = sources.filter((f) => /`[^`\n]*\$\{[^`\n]*\.(?:glb|gltf|obj|mtl)`|\+ ?'\.(?:glb|gltf|obj|mtl)'/.test(read(f)));
  assert.deepEqual(built.filter((f) => !LISTS[f]), [], 'puts model names together and is not in LISTS');
  for (const [f, list] of Object.entries(LISTS)) {
    const urls = await list(); assert.ok(urls.length, `${f}: nothing listed`);
    assert.deepEqual(urls.filter((u) => !has(u)), [], `${f} asks for files nobody has`);
  }
});

test('and every file of the catalogue', () => {
  const manifest = JSON.parse(readFileSync(ROOT + 'public/models/manifest.json', 'utf8')).assets;
  assert.deepEqual(Object.values(manifest).flatMap((a) => [a.url, ...(a.lods ?? [])]).filter((u) => !has(u)), []);
});
