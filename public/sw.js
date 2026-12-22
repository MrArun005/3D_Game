/* Halstead Bay service worker (2026-09-24): the game plays offline.
   - the page (navigations): network first, the cached copy when offline --
     so a deploy is picked up on the next load, never held back;
   - /assets/* (content-hashed bundles): cache first, forever;
   - everything else same-origin (models, textures, the district file):
     cache first. Each page load checks /offline.json; a new build's version
     empties the cache, so a deploy never leaves stale models behind and a
     normal load never re-downloads what is already cached.
   SAVE OFFLINE on the title card fills the cache from /offline.json. */
const CACHE = 'hb-offline-v1';
/* The folder the game is served from: '/' on its own host, '/<repo>/' on
   GitHub Pages. Every path below hangs off it. */
const ROOT = new URL(self.registration.scope).pathname;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('hb-offline-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
async function checkVersion() {
  try {
    const res = await fetch(ROOT + 'offline.json', { cache: 'no-store' });
    if (!res.ok) return;
    const { version } = await res.clone().json();
    const cache = await caches.open(CACHE);
    const old = await cache.match(ROOT + '__version');
    const had = old ? await old.text() : null;
    if (had !== version) {
      if (had !== null) for (const k of await cache.keys()) { const p = new URL(k.url).pathname; if (p !== ROOT) await cache.delete(k); }
      await cache.put(ROOT + '__version', new Response(version));
    }
  } catch { /* offline: keep everything */ }
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith(ROOT + 'textures/ultra/')) return;   // ~150 MB of the ultra preset: the browser's own cache keeps it, never this one
  if (req.headers.has('range')) return;            // partial (audio) requests go straight to the network
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) (await caches.open(CACHE)).put(ROOT, res.clone());
        e.waitUntil(checkVersion());
        return res;
      } catch {
        return (await caches.match(ROOT)) || (await caches.match(req)) || Response.error();
      }
    })());
    return;
  }
  const hashed = url.pathname.startsWith(ROOT + 'assets/');
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    /* Never keep a PAGE under a file's address: the host answers a missing
       /assets/x.js with index.html (single-page fallback, 200 text/html).
       Cached "forever" as a hashed bundle, that left the game unable to
       start until the cache was cleared by hand. */
    const page = (res.headers.get('content-type') || '').includes('text/html') && !url.pathname.endsWith('.html');
    if (res.ok && res.type === 'basic' && !page && (hashed || !url.pathname.endsWith('offline.json'))) cache.put(req, res.clone());
    return res;
  })());
});
