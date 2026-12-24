/* Draws and triangles are the whole frame on both backends (audit 13-06), and the
   texture figure is a sum, not a guess (13-04). Runs three's own Info class. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Info from '../node_modules/three/src/renderers/common/Info.js';
import { Stats, countReplays } from '../src/ui/stats.js';

globalThis.addEventListener ??= () => {};   // the F3 key
const mesh = { isMesh: true };
/** A renderer that records and replays the way three r185's _renderBundle does. */
function fake(webgpu = true) {
  const r = { info: new Info(), _currentRenderBundle: null, backend: webgpu ? { beginBundle() {}, finishBundle() {}, addBundle() {} } : {} };
  r.draw = (tris, k = 1) => r.info.update(mesh, tris * 3, k);
  r.bundle = (b, record) => {
    if (record) { r.backend.beginBundle(); r._currentRenderBundle = b; record(); r._currentRenderBundle = null; r.backend.finishBundle({}, b); }
    r.backend.addBundle({}, b);
  };
  /** A nested pass while a chunk is recorded: core/renderer.js puts the pointer away and back. */
  r.nested = (fn) => { const outer = r._currentRenderBundle; r._currentRenderBundle = null; fn(); r._currentRenderBundle = outer; };
  return r;
}
const read = (s, r) => { s.sample(r); return [s.snapshot.draws, s.snapshot.tris, s.snapshot.replayedDraws, s.snapshot.replayedTris]; };

test('WebGPU: a chunk counts once when recorded, and again every time it is replayed', () => {
  const r = fake(), s = new Stats(r), view = {}, shadow = {};
  const record = () => { r.draw(100); r.nested(() => r.bundle(shadow, () => r.draw(40, 2))); r.draw(10, 5); };
  r.bundle(view, record); r.draw(7);
  assert.deepEqual(read(s, r), [4, 100 + 80 + 50 + 7, 0, 0], 'the first frame: three counted all of it');
  r.info.reset(); r.bundle(shadow); r.bundle(view); r.draw(7);
  assert.deepEqual(read(s, r), [4, 237, 3, 230], 'the next frame shows the same picture and the same count');
  r.info.reset(); r.bundle(shadow); r.bundle(shadow); r.bundle(view);
  assert.deepEqual(read(s, r), [4, 80 + 80 + 150, 4, 310], 'a second shadow pass is work too');
  r.info.reset(); r.bundle(view, () => r.draw(3));
  assert.deepEqual(read(s, r), [1, 3, 0, 0], 'recorded afresh');
  r.info.reset(); r.bundle(view);
  assert.deepEqual(read(s, r), [1, 3, 1, 3], 'and the old note is gone');
});
test('WebGL: three has counted the chunks already, nothing is added', () => {
  const r = fake(false), update = r.info.update, s = new Stats(r);
  assert.equal(s.replays, null); assert.equal(r.info.update, update);
  r.draw(100); r.draw(10, 5);
  assert.deepEqual(read(s, r), [2, 150, 0, 0]);
});
test('installed once however often it is asked for', () => {
  const r = fake(), a = countReplays(r), add = r.backend.addBundle;
  assert.equal(countReplays(r), a); assert.equal(r.backend.addBundle, add);
});
test('the texture figure is the sum three keeps', () => {
  const r = fake(false), s = new Stats(r); r.info.memory.textures = 321; r.info.memory.texturesSize = 531 * 1048576;
  s.sample(r); assert.equal(s.snapshot.textureMB, 531);
});
test('a compressed texture is booked with its real bytes, and leaves with them', () => {
  const r = fake(false), info = r.info, tex = (n) => ({ isCompressedTexture: true, isTexture: true, width: 4096, height: 4096, mipmaps: [{ data: new Uint8Array(n) }, { data: new Uint8Array(n / 4) }] });
  const early = tex(400), late = tex(800); info.createTexture(early); assert.equal(info.memory.texturesSize, 1, 'what three says');
  new Stats(r); assert.equal(info.memory.texturesSize, 500); info.createTexture(late); assert.equal(info.memory.texturesSize, 1500);
  info.destroyTexture(early); info.destroyTexture(late); assert.equal(info.memory.texturesSize, 0); assert.equal(info.memory.total, 0);
});
test('a texture booked while its image was loading is booked again at its real size', () => {
  const r = fake(false), info = r.info, t = { isTexture: true, type: 1009, format: 1023, width: 1, height: 1 }; r.backend.createTexture = () => {}; new Stats(r);
  r.backend.createTexture(t); info.createTexture(t); assert.equal(info.memory.texturesSize, 4, 'the stand-in, booked once');
  t.width = t.height = 512; r.backend.createTexture(t); assert.equal(info.memory.texturesSize, 512 * 512 * 4);
  info.destroyTexture(t); assert.equal(info.memory.texturesSize, 0); assert.equal(info.memory.total, 0);
});
test('a compressed file that arrives late counts too', () => {
  const r = fake(false), info = r.info, t = { isTexture: true, type: 1009, format: 1023, width: 1, height: 1 }; r.backend.createTexture = () => {}; new Stats(r);
  r.backend.createTexture(t); info.createTexture(t);
  Object.assign(t, { isCompressedTexture: true, mipmaps: [{ data: new Uint8Array(4000) }, { data: new Uint8Array(1000) }] }); r.backend.createTexture(t); assert.equal(info.memory.texturesSize, 5000);
  info.destroyTexture(t); assert.equal(info.memory.texturesSize, 0);
});
test('ULTRA: a file whose levels are dropped once uploaded, before three books it, keeps its bytes in the count', () => {
  const r = fake(false), info = r.info, t = { isTexture: true, isCompressedTexture: true, mipmaps: [{ data: new Uint8Array(4000) }, { data: new Uint8Array(1000) }] }; r.backend.createTexture = () => {}; new Stats(r);
  r.backend.createTexture(t); t.mipmaps = []; info.createTexture(t);                       // the order of three r185: make, onUpdate (ultraTextures.js), book
  assert.equal(info.memory.texturesSize, 5000); info.destroyTexture(t); assert.equal(info.memory.texturesSize, 0); assert.equal(info.memory.total, 0);
});
test('shader programs are counted, and a hitch while new ones are built says so', () => {
  const r = fake(false), s = new Stats(r), warn = console.warn; console.warn = () => {};
  try {
    r.info.createProgram({ code: 'a' }); s.sample(r); assert.equal(s.snapshot.programs, 1); s.update(0.016, null, r);
    r.info.createProgram({ code: 'b' }); r.info.createProgram({ code: 'c' }); s.sample(r); assert.equal(s.snapshot.programs, 3); s.update(0.016, null, r);
    assert.equal(s.samples.at(-1).compiles, 2); assert.match(s.samples.at(-1).cause, /2 new shader programs/);
  } finally { console.warn = warn; }
});
test('WebGPU: a texture refreshed with its mipmaps costs a draw a level', () => {
  const r = fake(); let ran = 0; r.backend.textureUtils = { _generateMipmaps() { ran++; } }; const s = new Stats(r);
  r.backend.textureUtils._generateMipmaps({ mipLevelCount: 10, depthOrArrayLayers: 1 }); r.backend.textureUtils._generateMipmaps({ mipLevelCount: 3, depthOrArrayLayers: 6 });
  assert.deepEqual(read(s, r), [21, 21, 0, 0]); assert.equal(ran, 2);
});
const near = (s, r) => { s.sample(r); return Math.round(s.snapshot.pictureMB * 1048576); };
test('WebGPU: the four-sample copies are counted, the sample three books is not counted twice, and they leave with the target', () => {
  const r = fake(), data = new Map(), tex = (name, format, w = 100, h = 50) => ({ name, format, isTexture: true, isDepthTexture: /depth/.test(format), w, h });
  r.backend.get = (t) => data.get(t) ?? {};
  r.backend.textureUtils = {
    createTexture(t) { const g = (n) => ({ width: t.w, height: t.h, depthOrArrayLayers: 1, format: t.format, sampleCount: n }); data.set(t, t.plain ? { texture: g(1) } : t.isDepthTexture ? { texture: g(4) } : { texture: g(1), msaaTexture: g(4) }); },
    destroyTexture(t) { data.delete(t); },
  };
  const s = new Stats(r), make = (t, booked) => { r.backend.textureUtils.createTexture(t); r.info.memoryMap.set(t, booked); return t; };
  make({ ...tex('leaf', 'rgba8unorm'), plain: true }, 20000); assert.equal(near(s, r), 0, 'an ordinary texture is no picture buffer');
  const hdr = make(tex('output', 'rgba16float'), 40000), depth = make(tex('depth', 'depth24plus'), 20000);
  assert.equal(near(s, r), 5000 * 8 * 4 + 5000 * 4 * 3); assert.equal(near(s, r), 220000, 'the same the frame after');
  r.backend.textureUtils.destroyTexture(hdr); r.backend.textureUtils.destroyTexture(depth); assert.equal(near(s, r), 0);
});
test('WebGL: every renderbuffer is counted by format and samples, resized and let go', () => {
  const r = fake(false), nothing = () => {}; r.backend.gl = { bindRenderbuffer: nothing, renderbufferStorage: nothing, renderbufferStorageMultisample: nothing, deleteRenderbuffer: nothing };
  const s = new Stats(r), gl = r.backend.gl, a = {}, b = {};
  gl.bindRenderbuffer(1, a); gl.renderbufferStorageMultisample(1, 4, 0x881A, 100, 50); gl.bindRenderbuffer(1, b); gl.renderbufferStorage(1, 0x81A6, 100, 50);
  assert.equal(near(s, r), 5000 * 8 * 4 + 5000 * 4);
  gl.bindRenderbuffer(1, a); gl.renderbufferStorageMultisample(1, 4, 0x881A, 10, 5); assert.equal(near(s, r), 50 * 8 * 4 + 20000, 'a new size replaces the old');
  gl.deleteRenderbuffer(a); gl.deleteRenderbuffer(b); gl.deleteRenderbuffer(null); assert.equal(near(s, r), 0);
});
test('nobody adds the bundles a second time', () => {
  for (const f of ['src/ui/stats.js', 'src/game/photo.js', 'src/game/commands.js', 'src/main.js']) assert.doesNotMatch(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), /bundledDraws|bundledTris|bundleStats/, f);
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /new Stats\(renderer\)/);
});
test('counting leaves no garbage behind each frame', { skip: !globalThis.gc }, () => {
  const r = fake(), s = new Stats(r), chunks = Array.from({ length: 30 }, () => ({})); for (const c of chunks) r.bundle(c, () => r.draw(5));
  const frame = () => { r.info.reset(); for (const c of chunks) { r.bundle(c); r.bundle(c); } for (let i = 0; i < 100; i++) r.draw(3); s.sample(r); };
  for (let i = 0; i < 20000; i++) frame(); gc(); const a = process.memoryUsage().heapUsed; for (let i = 0; i < 20000; i++) frame();
  assert.ok(process.memoryUsage().heapUsed - a < 20000 * 16, 'under 16 bytes a frame');
});
