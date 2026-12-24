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
 * url() also puts the hash of the file's content into its address (RELEASE
 * below), so that a page and its files are always of one release. Without that
 * list and with the default base '/' (dev server, tests) it returns its input
 * and nothing is wrapped. Build for a
 * sub-path with `vite build --base=./` (relative: it then works under ANY
 * folder, whatever the repository is called).
 *
 * main.js imports this FIRST: core/offline.js fetches at import time.
 */
import * as THREE from 'three';

export const BASE = (import.meta.env && import.meta.env.BASE_URL) || '/';

/* The files of this release with the hash of their content, written into index.html by tools/offline-list.mjs:
   { id, files: { 'models/x.glb': hash }, code: ['assets/...', 'city/...'] }. Null under the dev server and in the tests. */
export const RELEASE = (() => { try { return JSON.parse(document.getElementById('release').textContent); } catch { return null; } })();
const FILES = RELEASE?.files ?? {};

/** A site-root path ('/models/x.glb') as this deployment serves it, with the hash of its content where the release has one:
 *  then no cache on the way can answer with another release's file. Anything else is returned untouched. */
export function address(p) {
  if (typeof p !== 'string' || p[0] !== '/' || p[1] === '/') return p;   // relative, or protocol-relative
  const q = p.indexOf('?'), h = FILES[(q < 0 ? p : p.slice(0, q)).slice(1)];
  return (BASE === '/' ? p : BASE + p.slice(1)) + (h ? (q < 0 ? '?h=' : '&h=') + h : '');
}
/** What the game has asked for: core/release.js has it kept for a start without a network. */
export const asked = new Set();
export function url(p) { const a = address(p); if (RELEASE && a !== p) asked.add(a); return a; }

if (BASE !== '/' || RELEASE) {
  THREE.DefaultLoadingManager.setURLModifier(url);
  if (typeof globalThis.fetch === 'function') {
    const raw = globalThis.fetch.bind(globalThis);
    globalThis.fetch = (input, init) => raw(typeof input === 'string' ? url(input) : input, init);
  }
}
