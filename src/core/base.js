/**
 * Where the game is served from (2026-12-12, for GitHub Pages).
 *
 * Every asset path in src/ is written from the site root ('/models/...'),
 * which is only right when the game owns the whole host (Cloudflare, Vercel,
 * the dev server). GitHub Pages serves a project at /<repo>/, where those
 * paths point at somebody else's site. Rather than rewrite ~60 call sites
 * (and the next one somebody adds), the three places a path leaves the game
 * are taught the base:
 *   - three's loaders (GLTF, OBJ, textures, KTX2 + its transcoder) all go
 *     through DefaultLoadingManager -> setURLModifier;
 *   - fetch() (district, manifest, offline list, the audio cache) is wrapped;
 *   - the service worker and its cache keys use url() (core/offline.js).
 * index.html and CSS are Vite's own job (`--base`).
 *
 * With the default base '/', url() returns its input and nothing is wrapped:
 * the existing hosts run exactly the code they ran before. Build for a
 * sub-path with `vite build --base=./` (relative: it then works under ANY
 * folder, whatever the repository is called).
 *
 * main.js imports this FIRST: core/offline.js fetches at import time.
 */
import * as THREE from 'three';

export const BASE = (import.meta.env && import.meta.env.BASE_URL) || '/';

/** A site-root path ('/models/x.glb') as this deployment serves it. Anything else is returned untouched. */
export function url(p) {
  if (BASE === '/' || typeof p !== 'string') return p;
  if (p[0] !== '/' || p[1] === '/') return p;   // relative, or protocol-relative
  return BASE + p.slice(1);
}

if (BASE !== '/') {
  THREE.DefaultLoadingManager.setURLModifier(url);
  if (typeof globalThis.fetch === 'function') {
    const raw = globalThis.fetch.bind(globalThis);
    globalThis.fetch = (input, init) => raw(typeof input === 'string' ? url(input) : input, init);
  }
}
