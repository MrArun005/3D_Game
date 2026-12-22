// Encode the ULTRA texture PNGs (tools/ultra-textures.py) into
// public/textures/ultra/<set>_<slot>.ktx2, read by the `ultra` preset only.
//
//   node tools/ultra-ktx2.mjs PNGDIR [set ...]     encode, then print the table
//   ... --slots=albedo,orm                         only those maps (the normals take minutes)
//   node tools/ultra-ktx2.mjs                      the table alone
//
// Needs toktx (KTX-Software 4.3, free) on the PATH or in $TOKTX.
// Colour and ORM are ETC1S: 4 bits a texel on the card, small to download.
// Normal maps are where ETC1S shows (14 degrees of mean error on the brick,
// against 5), so every set whose relief the player sees at arm's length is
// UASTC: 8 bits a texel, ~1.2 bytes a texel of download. That is most of the
// budget (docs/BUDGETS.md, "Ultra"), so sets with little relief, or none the
// player gets near, stay ETC1S.
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { ULTRA_SETS, ultraBytes } from '../src/world/ultraTextures.js';

const UASTC = new Set(['asphalt', 'pavement_slab', 'brick_red', 'concrete_precast', 'plaster_worn', 'car_paint',
  'stone_dressed', 'concrete_cast', 'metal_painted', 'timber_bare', 'bark']);
const OUT = 'public/textures/ultra';
const SLOTS = ['albedo', 'normal', 'orm'];
const args = process.argv.slice(2), pick = args.find((a) => a.startsWith('--slots='))?.slice(8).split(',') ?? SLOTS;
const [dir, ...only] = args.filter((a) => !a.startsWith('--'));

if (dir) {
  mkdirSync(OUT, { recursive: true });
  const jobs = Object.keys(ULTRA_SETS).filter((n) => !only.length || only.includes(n)).flatMap((n) => pick.map((s) => [n, s]));
  const run = async () => {
    for (let job; (job = jobs.shift());) {
      const [name, slot] = job;
      const enc = slot === 'normal' && UASTC.has(name)
        ? ['--encode', 'uastc', '--uastc_quality', '2', '--uastc_rdo_l', '1', '--uastc_rdo_d', '1024', '--zcmp', '19']
        : ['--encode', 'etc1s', '--clevel', '2', '--qlevel', slot === 'albedo' ? '200' : '255'];
      await new Promise((ok, no) => execFile(process.env.TOKTX ?? 'toktx', ['--t2', ...enc, '--threads', '1', '--genmipmap', '--lower_left_maps_to_s0t0',
        '--assign_oetf', slot === 'albedo' ? 'srgb' : 'linear', '--target_type', 'RGB', `${OUT}/${name}_${slot}.ktx2`, `${dir}/${name}_${slot}.png`], (e) => (e ? no(e) : ok())));
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, run));
}

const png = (f) => { const b = readFileSync(f); return b.readUInt32BE(16); };
const mb = (n) => (n / 1e6).toFixed(1);
let down = 0, card = 0;
console.log('| Surface | Was | Now (colour / normal / ORM) | Texels per metre | Download MB | GPU MB (once) |\n|---|---|---|---|---|---|');
for (const [name, { tile, was, size }] of Object.entries(ULTRA_SETS)) {
  const files = SLOTS.map((s) => `${OUT}/${name}_${s}.ktx2`), bytes = files.map((f) => statSync(f).size);
  const gpu = files.reduce((n, f) => n + ultraBytes(readFileSync(f).subarray(0, 48)), 0);
  const old = png(`public/textures/${name}_albedo.png`), d = bytes.reduce((a, b) => a + b, 0);
  down += d; card += gpu;
  console.log(`| ${name} | ${old} | ${size.join(' / ')} | ${Math.round(old / (was ?? tile))} -> ${Math.round(Math.max(...size) / tile)} | ${mb(d)} | ${mb(gpu)} |`);
}
console.log(`| **all** | | | | **${mb(down)}** | **${mb(card)}** |`);
