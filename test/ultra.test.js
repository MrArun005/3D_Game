/* ULTRA 4K (2026-12-22): only by hand, nothing of it anywhere else, and maps
   that are what their table says: size, seams, brightness, weight. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { PRESETS, FIELDS, QUALITY_NAMES, resolveQuality, qualityLabel, nextLower, SlowWatch } from '../src/core/quality.js';
import { renderScale } from '../src/core/renderer.js';
import { ULTRA_SETS, ultraUrl, ultraTexture, ultraOn, enableUltra, disableUltra, ultraReady, ultraBytes } from '../src/world/ultraTextures.js';
import { Catalogue } from '../src/world/catalogue.js';

const DIR = 'public/textures/ultra/';
const SLOTS = ['albedo', 'normal', 'orm'];
const FILES = Object.keys(ULTRA_SETS).flatMap((n) => SLOTS.map((s) => `${n}_${s}.ktx2`));

test('ultra is there to pick, and only by hand', () => {
  assert.ok(QUALITY_NAMES.includes('ultra'));
  for (const f of FIELDS) assert.ok(f in PRESETS.ultra, f);
  assert.equal(qualityLabel('ultra'), 'ULTRA 4K'); assert.equal(qualityLabel('high'), 'HIGH');
  assert.equal(nextLower('ultra'), 'high');
  assert.equal(PRESETS.ultra.pixelBudget, 3840 * 2160); assert.equal(PRESETS.ultra.shadows, 'full');
  const none = { getItem: () => null }, saved = { getItem: () => 'ultra' };
  assert.equal(resolveQuality({ search: '?quality=ultra', storage: none }).name, 'ultra');
  assert.equal(resolveQuality({ search: '', storage: saved }).name, 'ultra');
  for (const isLite of [true, false]) for (const mobile of [true, false]) {
    assert.notEqual(resolveQuality({ isLite, mobile, search: '', storage: none }).name, 'ultra', 'Auto never picks it');
    assert.notEqual(resolveQuality({ isLite, mobile, search: '?quality=auto', storage: saved }).name, 'ultra');
  }
  assert.equal(resolveQuality({ mobile: true, search: '?quality=ultra', storage: saved }).name, 'mobile', 'nor does a phone');
});

test('every other preset is value for value what it was before ultra', () => {
  const { ultra, ...rest } = PRESETS;
  assert.equal(createHash('sha256').update(JSON.stringify(rest)).digest('hex').slice(0, 16), '5b96de065b596a20', 'changed a preset on purpose? put its new hash here');
  // ... and the same drawing buffer in the browser: 3840 on the long side for them all, ultra included
  globalThis.location = { search: '' };
  try {
    const all = Object.values(PRESETS).map((p) => renderScale(1920, 1080, false, p.pixelBudget));
    assert.ok(all.every((s) => s === all[0]), String(all));
  } finally { delete globalThis.location; }
});

/* Every texture URL a catalogue boot asks for, and the objects it gets. */
async function boot() {
  const asked = [], load = THREE.TextureLoader.prototype.load, f = globalThis.fetch, info = console.info;
  THREE.TextureLoader.prototype.load = function (url) { asked.push(url); const t = new THREE.Texture(); t.image = { complete: true, width: 1 }; return t; };
  globalThis.fetch = async (url) => { const b = fs.readFileSync('public' + url); return { ok: true, status: 200, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer }; };
  console.info = () => {};
  try { const c = await new Catalogue().load({ hasFeature: () => false, backend: {} }); return { asked, c }; }
  finally { THREE.TextureLoader.prototype.load = load; globalThis.fetch = f; console.info = info; }
}
const fakeKtx = (got, fail = () => false) => ({
  workerConfig: { bptcSupported: true }, dispose() {},
  load(url, ok, _, no) { got.push(url); queueMicrotask(() => { if (fail(url)) return no(new Error('404')); const t = new THREE.CompressedTexture([{ data: new Uint8Array(16), width: 4, height: 4 }], 4, 4); ok(t); }); },
});

test('the loading rule: not one ultra file without enableUltra(), all of the raised sets with it', async () => {
  assert.equal(ultraOn(), false);
  assert.equal(ultraUrl('/textures/asphalt_albedo.png'), null); assert.equal(ultraTexture('/textures/asphalt_albedo.png', true, 16), null);
  const plain = await boot();
  assert.equal(plain.asked.length, 87); assert.ok(plain.asked.every((u) => !u.includes('ultra')));
  const got = [];
  try {
    assert.equal(enableUltra({}, () => fakeKtx(got)), true);
    const u = await boot(); await ultraReady();
    assert.equal(new Set(got).size, got.length, 'each file once'); assert.ok(got.length > 50);
    for (const url of got) assert.ok(fs.existsSync('public' + url), url);
    assert.equal(u.asked.length, plain.asked.length - got.length, 'the rest load as always');
    const t = ultraTexture('/textures/brick_red_albedo.png', true, 16);
    assert.equal(t.colorSpace, THREE.SRGBColorSpace); assert.equal(t.anisotropy, 16); assert.equal(t.wrapS, THREE.RepeatWrapping);
    assert.equal(ultraTexture('/textures/brick_red_orm.png', false, 16).colorSpace, THREE.NoColorSpace);
    assert.equal(ultraUrl('/textures/foliage_albedo.png'), null, 'a set nobody raised');
  } finally { disableUltra(); }
  const src = fs.readFileSync('src/main.js', 'utf8');
  assert.match(src, /const ULTRA = quality\.name === 'ultra';\nif \(ULTRA && !enableUltra\(/, 'the only switch');
  assert.equal(src.match(/enableUltra\(/g).length, 1);
  assert.match(src, /warmArtMaterials\(\);\n +if \(ULTRA\) await ultraReady\(/, 'the walls are asked for before the wait, or they download twice and pop in');
});

test('a file that fails or never comes is replaced by the ordinary PNG before the game starts', async () => {
  const load = THREE.TextureLoader.prototype.load, warn = console.warn, got = [];
  THREE.TextureLoader.prototype.load = function (url, ok) { const t = new THREE.Texture(); t.image = { complete: true, width: 512 }; queueMicrotask(() => ok(t)); return t; };
  console.warn = () => {};
  try {
    const k = fakeKtx(got, (u) => u.includes('albedo')), was = k.load;
    k.load = (u, ...a) => (u.includes('_orm') ? got.push(u) : was(u, ...a));      // the ORM hangs for ever
    enableUltra({}, () => k);
    const [a, n, o] = SLOTS.map((s) => ultraTexture(`/textures/bark_${s}.png`, s === 'albedo', 8));
    await ultraReady(() => {}, 30);
    assert.equal(a.image.width, 512); assert.equal(a.flipY, true); assert.equal(!!a.isCompressedTexture, false);
    assert.equal(n.isCompressedTexture, true); assert.equal(n.flipY, false);
    assert.equal(o.image.width, 512);
    n.onUpdate(n); assert.equal(n.mipmaps.length, 0, 'uploaded: no second copy kept');
  } finally { disableUltra(); THREE.TextureLoader.prototype.load = load; console.warn = warn; }
  assert.equal(enableUltra({}, () => ({ workerConfig: {} })), false, 'no compressed format: ordinary textures, not 85 MB a map');
  assert.equal(enableUltra({ backend: { device: { limits: { maxTextureDimension2D: 2048 } } } }, () => fakeKtx([])), false);
  assert.equal(ultraOn(), false);
});

test('the shipped files: the sizes of the table, full mip chains, and inside the limits', () => {
  assert.deepEqual(fs.readdirSync(DIR).sort(), [...FILES].sort());
  let down = 0, card = 0;
  for (const [name, { size }] of Object.entries(ULTRA_SETS)) SLOTS.forEach((s, i) => {
    const b = fs.readFileSync(`${DIR}${name}_${s}.ktx2`);
    assert.equal(b.readUInt32LE(20), size[i], name + s); assert.equal(b.readUInt32LE(24), size[i]);
    assert.equal(b.readUInt32LE(40), Math.log2(size[i]) + 1, `${name}_${s}: every mip, or it shimmers`);
    assert.ok(b.length < 25e6, `${name}_${s} ${b.length}`);                     // Cloudflare Pages refuses more; the brief said 50
    down += b.length; card += ultraBytes(b);
  });
  assert.ok(down < 155e6, `download ${down}`);
  assert.ok(card * 2 < 1.5e9, `card ${card}: twice, because the kit and the art walls each hold their own`);
  // the generator's table is the game's table
  const py = fs.readFileSync('tools/ultra-textures.py', 'utf8');
  for (const [name, { tile, size }] of Object.entries(ULTRA_SETS)) assert.match(py, new RegExp(`'${name}': +\\(${String(tile).replace('.', '\\.')}(\\.0)?, ${size.join(', ')}\\)`), name);
});

/* The game's own transcoder, in node. */
async function decoder() {
  const ctx = vm.createContext({ console, WebAssembly, performance, TextDecoder, URL, process: undefined, self: {}, document: undefined });
  vm.runInContext(fs.readFileSync('public/basis/basis_transcoder.js', 'utf8') + '\nself.BASIS = BASIS;', ctx);
  const M = { wasmBinary: fs.readFileSync('public/basis/basis_transcoder.wasm') };
  await new Promise((ok, no) => { M.onRuntimeInitialized = ok; Promise.resolve(ctx.self.BASIS(M)).catch(no); });
  M.initializeBasis();
  return (file, side) => {
    const k = new M.KTX2File(new Uint8Array(fs.readFileSync(file)));
    assert.ok(k.isValid() && k.startTranscoding(), file);
    let l = 0; while (k.getWidth() >> l > side) l++;
    const n = k.getWidth() >> l, out = new Uint8Array(k.getImageTranscodedSizeInBytes(l, 0, 0, 13));
    assert.ok(k.transcodeImage(out, l, 0, 0, 13, 0, -1, -1), file);
    k.close(); k.delete();
    return { n, px: out };
  };
}
const lin = Float32Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));

test('decoded: no seam at the edge of a tile, and the brightness of the ordinary set', async () => {
  const read = await decoder();
  const lib = JSON.parse(fs.readFileSync('public/textures/library.json', 'utf8')).materials;
  for (const name of Object.keys(ULTRA_SETS)) {
    const old = read(`public/textures/ktx2/${name}_albedo.ktx2`, 512);
    const mean = ({ n, px }, of = (v) => lin[v]) => [0, 1, 2].map((c) => { let s = 0; for (let i = c; i < px.length; i += 4) s += of(px[i]); return s / n / n; });
    const now = read(`${DIR}${name}_albedo.ktx2`, 512), a = mean(old), b = mean(now);
    const Y = (v) => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    assert.ok(Math.abs(Y(b) / Y(a) - 1) < 0.04, `${name}: brightness ${Y(a).toFixed(4)} -> ${Y(b).toFixed(4)}`);
    b.forEach((v, i) => assert.ok(Math.abs(v - a[i]) < 0.012, `${name} channel ${i}: ${a[i]} -> ${v}`));
    if (lib[name]?.orm) {
      const o = mean(read(`public/textures/ktx2/${name}_orm.ktx2`, 512), (v) => v / 255), p = mean(read(`${DIR}${name}_orm.ktx2`, 512), (v) => v / 255);
      p.forEach((v, i) => assert.ok(Math.abs(v - o[i]) < 0.03, `${name} ORM ${i}: ${o[i]} -> ${v}`));
    }
    /* A seam is a step across the wrap bigger than the steps beside it. Read
       against the biggest ordinary row and column, since a joint may lie there. */
    for (const s of SLOTS) {
      const { n, px } = read(`${DIR}${name}_${s}.ktx2`, 1024);
      const step = (x, across) => { let d = 0; for (let y = 0; y < n; y++) for (let c = 0; c < 3; c++) { const i = across ? y * n + x : x * n + y, j = across ? y * n + ((x + 1) % n) : ((x + 1) % n) * n + y; d += Math.abs(px[i * 4 + c] - px[j * 4 + c]); } return d / n; };
      for (const across of [true, false]) {
        let top = 0; for (let x = 0; x < n - 1; x += 1) top = Math.max(top, step(x, across));
        assert.ok(step(n - 1, across) <= top * 1.1 + 0.5, `${name}_${s} ${across ? 'left/right' : 'top/bottom'}: ${step(n - 1, across).toFixed(2)} against ${top.toFixed(2)}`);
      }
    }
  }
});

test('nothing of it reaches the offline copy', () => {
  assert.match(fs.readFileSync('tools/offline-list.mjs', 'utf8'), /\^textures\\\/ultra\\\//);
  const on = {}, self = { registration: { scope: 'https://x.test/game/' }, addEventListener: (k, f) => { on[k] = f; } };
  vm.runInNewContext(fs.readFileSync('public/sw.js', 'utf8'), { self, location: { origin: 'https://x.test' }, URL, Response, caches: { has: async () => false, open: async () => ({ match: async () => ({ hit: true }) }) }, fetch: async () => ({}) });
  const taken = (url) => { let r = false; on.fetch({ request: { method: 'GET', url, headers: new Headers(), mode: 'cors' }, respondWith: () => { r = true; }, waitUntil: () => {} }); return r; };
  assert.equal(taken('https://x.test/game/textures/ktx2/asphalt_albedo.ktx2'), true);
  assert.equal(taken('https://x.test/game/textures/ultra/asphalt_albedo.ktx2'), false);
});

test('SlowWatch speaks once, for a machine that is really slow', () => {
  const run = (fps, s, w = new SlowWatch()) => { let n = 0; for (let t = 0; t < s; t += 1 / fps) n += w.frame(1 / fps); return n; };
  assert.equal(run(60, 120), 0); assert.equal(run(45, 120), 0);
  assert.equal(run(25, 120), 1); assert.equal(run(3, 120), 1, 'a slide show counts');
  assert.equal(run(25, 20), 0, 'not while the city still loads');
  const w = new SlowWatch(); run(60, 20, w); run(25, 5, w); run(60, 20, w); assert.equal(run(25, 5, w), 0, 'a busy moment is not a slow machine');
  for (let i = 0; i < 100; i++) assert.equal(new SlowWatch({ warm: 0 }).frame(5), false, 'a tab in the background');
});
