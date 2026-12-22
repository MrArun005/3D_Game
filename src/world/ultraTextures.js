import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

/* The 2048 / 4096 texture sets of the ULTRA 4K preset (tools/ultra-textures.py
   draws them, tools/ultra-ktx2.mjs encodes them).

   The rule: nothing here is asked for unless main.js called enableUltra(), and
   main.js calls it for `quality.name === 'ultra'` alone. Until then ultraUrl()
   answers null and every loader takes the road it always took: same files,
   same objects, same memory. test/ultra.test.js holds that.

   Loaded FIRST, never swapped in later: three does not re-create a texture on
   the card when its size or format changes, and a recorded chunk bundle keeps
   the old one. So the loaders get an empty texture, the boot card waits for
   ultraReady(), and a file that fails or is late is replaced by the ordinary
   PNG before the first frame. */

// tile: metres one repeat covers where the player gets closest to it.
// was: the same for the ordinary set, where that differs. size: [colour, normal, ORM].
const at = (tile, a, n, o, was) => ({ tile, size: [a, n, o], was });
export const ULTRA_SETS = {
  asphalt: at(4.6, 4096, 4096, 2048, 9.2),
  pavement_slab: at(2.4, 4096, 4096, 2048),
  brick_red: at(2, 4096, 4096, 2048),
  concrete_precast: at(2.4, 4096, 4096, 2048),
  plaster_worn: at(2, 4096, 4096, 2048),
  car_paint: at(1, 1024, 4096, 2048),
  stone_dressed: at(0.667, 2048, 2048, 1024),
  concrete_cast: at(1.2, 2048, 2048, 1024),
  kerb_stone: at(2.4, 2048, 2048, 1024),
  metal_painted: at(1, 2048, 2048, 1024),
  metal_galv: at(1, 2048, 2048, 1024),
  metal_rust: at(1, 2048, 2048, 1024),
  timber_bare: at(1, 2048, 2048, 1024),
  timber_painted: at(1, 2048, 2048, 1024),
  brick_painted: at(1, 2048, 2048, 1024),
  fabric_awning: at(1, 2048, 2048, 1024),
  plastic_signage: at(1, 2048, 2048, 1024),
  tyre_rubber: at(0.4, 2048, 2048, 1024),
  bark: at(1, 2048, 2048, 1024),
  grass: at(1, 2048, 2048, 1024),
};

/** Bytes on the card of one KTX2 with all its mips, from its header, at the
 *  8 bits a texel of BC7 / ASTC 4x4 (the most a desktop card will take). */
export function ultraBytes(head) {
  const v = new DataView(head.buffer, head.byteOffset, head.byteLength);
  let w = v.getUint32(20, true), h = v.getUint32(24, true), n = 0;
  for (let l = v.getUint32(40, true); l > 0; l--, w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) n += Math.ceil(w / 4) * Math.ceil(h / 4) * 16;
  return n;
}

let on = null;   // { ktx, jobs, files, done, late }

/** The ultra twin of an ordinary texture path, or null: not on ultra, or not a raised set. */
export function ultraUrl(path) {
  const m = on && /^\/textures\/([a-z_]+)_(albedo|normal|orm)\.png$/.exec(path);
  return m && ULTRA_SETS[m[1]] ? `/textures/ultra/${m[1]}_${m[2]}.ktx2` : null;
}
export const ultraOn = () => !!on;

/** Ultra needs a compressed format the card knows (without one a 4096 map would
 *  unpack to 85 MB) and 4096 texels a side. False: the preset runs on the ordinary set. */
export function enableUltra(renderer, make = () => new KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer)) {
  try {
    const ktx = make(), c = ktx.workerConfig ?? {}, b = renderer?.backend;
    const side = b?.device?.limits?.maxTextureDimension2D ?? b?.gl?.getParameter?.(b.gl.MAX_TEXTURE_SIZE) ?? 4096;
    if (side < 4096 || !(c.astcSupported || c.bptcSupported || c.etc2Supported)) return false;
    on = { ktx, jobs: [], files: new Map(), done: 0, late: [] };
    return true;
  } catch (e) { console.warn('ultra textures:', e.message); return false; }
}
export function disableUltra() { on?.ktx.dispose?.(); on = null; }   // tests

/* Fill an empty texture in place: every material that shares the object gets it. */
function fill(t0, t, flipY) {
  t0.image = t.image; t0.mipmaps = t.mipmaps; t0.format = t.format; t0.type = t.type;
  t0.isCompressedTexture = !!t.isCompressedTexture; t0.generateMipmaps = t.generateMipmaps;
  t0.minFilter = t.minFilter; t0.magFilter = t.magFilter; t0.flipY = flipY;
  /* Uploaded: drop this side's copy (half a gigabyte in all). `mipmaps` is read
     only while uploading, and nothing in src/ clones these textures. */
  t0.onUpdate = () => { if (t0.isCompressedTexture) t0.mipmaps = []; t0.onUpdate = null; };
  t0.needsUpdate = true;
}

/** The ultra texture for an ordinary path, or null (then load as always). The
 *  object is empty until its file is in; ultraReady() says when they all are. */
export function ultraTexture(path, srgb, aniso) {
  const url = ultraUrl(path);
  if (!url) return null;
  const s = on, t0 = new THREE.Texture();
  t0.wrapS = t0.wrapT = THREE.RepeatWrapping;
  t0.anisotropy = aniso;
  t0.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  let full = false, end;
  s.jobs.push(new Promise((r) => { end = r; }));
  const finish = () => { s.done++; end(); };
  const take = (t, flipY) => { if (full) return; full = true; fill(t0, t, flipY); finish(); };
  const plain = () => { if (!full) new THREE.TextureLoader().load(path, (t) => take(t, true), undefined, () => { if (!full) { full = true; finish(); } }); };
  // One download however many textures wear it (the kit and the art walls repeat a set at different scales).
  if (!s.files.has(url)) s.files.set(url, new Promise((ok, no) => s.ktx.load(url, ok, undefined, no)));
  s.files.get(url).then((t) => take(t, false), (e) => { console.warn('ultra', url, e?.message ?? e); plain(); });
  s.late.push(plain);
  return t0;
}

/* The built cars (vehicle/sedans.js) mix their own finish and never wore the
   library's paint. On ultra they share the paint map the catalogue loaded;
   whichever comes first, the car or the map, waits for the other. */
export function ultraPaint(map) {
  if (!on || !map) return;
  on.paint = map;
  for (const m of on.bare ?? []) wearPaint(m);
  on.bare = null;
}
export function wearPaint(mat) {
  if (!on || !mat) return;
  if (!on.paint) { (on.bare ??= []).push(mat); return; }
  mat.normalMap = on.paint;
  mat.needsUpdate = true;
}

/** Resolves when every ultra texture asked for so far is filled. Past `limit`
 *  ms the ones still on their way take the ordinary PNG instead. */
export async function ultraReady(progress = () => {}, limit = 120000) {
  const s = on;
  if (!s) return;
  const tick = setInterval(() => progress(s.done, s.jobs.length), 250);
  const late = setTimeout(() => { console.warn(`ultra: ${s.jobs.length - s.done} textures late, using the ordinary ones`); s.late.forEach((f) => f()); }, limit);
  for (let n = -1; n !== s.jobs.length;) { n = s.jobs.length; await Promise.all(s.jobs); }
  clearInterval(tick); clearTimeout(late);
  s.files.clear(); s.late.length = 0;      // the unpacked levels go with the last texture that holds them
}
