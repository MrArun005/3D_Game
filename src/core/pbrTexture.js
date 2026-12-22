import { TextureLoader, Texture } from 'three';

/**
 * The library's PNGs, for the five places that load them outside the catalogue.
 *
 * Everywhere but on a handheld this IS `new TextureLoader().load(url)`. A
 * handheld (main.js calls shareCompressed) gets the KTX2 twin of the same file
 * instead: the catalogue has fetched it anyway, so 23 PNGs (6.2 MB) are not
 * downloaded a second time, and the GPU keeps a quarter of the bytes. The
 * texture comes back at once and is filled in place, as in catalogue.js.
 */
let ktx2 = null;

/** `loader`: a KTX2Loader that has detected the renderer's formats, or null to go back to PNG. */
export function shareCompressed(loader) { ktx2 = loader; }
export const sharedKtx2 = () => ktx2;

export const twinOf = (url) => (/^\/textures\/[^/]+\.png$/.test(url) ? url.replace(/^\/textures\/(.*)\.png$/, '/textures/ktx2/$1.ktx2') : null);

export function fillTexture(t0, t) {
  t0.image = t.image; t0.mipmaps = t.mipmaps; t0.format = t.format; t0.type = t.type;
  t0.isCompressedTexture = !!t.isCompressedTexture; t0.generateMipmaps = t.generateMipmaps;
  t0.minFilter = t.minFilter; t0.magFilter = t.magFilter; t0.flipY = t.flipY;
  t0.premultiplyAlpha = t.premultiplyAlpha; t0.unpackAlignment = t.unpackAlignment;
  t0.needsUpdate = true;
}

export function loadTexture(url, onLoad, onError) {
  const twin = ktx2 && twinOf(url);
  if (!twin) return new TextureLoader().load(url, onLoad, undefined, onError);
  const t0 = new Texture();
  ktx2.load(twin, (t) => { fillTexture(t0, t); onLoad?.(t0); }, undefined,
    () => new TextureLoader().load(url, (t) => { fillTexture(t0, t); t0.flipY = true; onLoad?.(t0); }, undefined, onError));
  return t0;
}
export const loadTextureAsync = (url) => new Promise((res, rej) => loadTexture(url, res, rej));
