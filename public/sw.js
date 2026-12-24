/* The game's service worker (rewritten 2026-12-24, docs/RETURNING-PLAYERS.md): one visit, one release.
   - The page is asked from the network every time; it carries the list of its release: every file with the hash of its content.
   - It asks for files as models/x.glb?h=<hash>. Such an answer is kept under that very address, and only after its content was
     checked against the hash. So a new release can never be given an old file, an unchanged file is never fetched twice, and
     two tabs of two releases do not disturb each other.
   - assets/ and city/*.bin have the hash in their name. Everything else (font, icons, loading picture) comes from the network,
     the copy only without one.
   - What a browser still holds from before (OLD) is used where the content is still right, then removed.
   This file does not name a release: it stays the same from one deploy to the next. */
const ROOT = new URL(self.registration.scope).pathname;      // '/' on its own host, '/<repo>/' on GitHub Pages
const CACHE = 'hb-files:' + ROOT;                            // other games may live on the same host
const OLD = ['hb-offline-v1', 'halstead-bay-assets-v1'];
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const open = () => caches.open(CACHE).catch(() => null);     // null: this browser keeps nothing for us, the game plays from the network
const hash = async (buf) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', buf)).slice(0, 9))).replace(/\+/g, '-').replace(/\//g, '_');
const made = (buf, from) => new Response(buf, { status: 200, headers: { 'content-type': from.headers.get('content-type') || 'application/octet-stream' } });
const fixed = (path) => path.startsWith(ROOT + 'assets/') || /^city\/\w+\.bin$/.test(path.slice(ROOT.length));
/* a host may answer a missing file with index.html and "200": never keep a page under a file's address */
const isPage = (res, path) => (res.headers.get('content-type') || '').includes('text/html') && !path.endsWith('.html');
/* full storage, a private window: then it is not kept, and that is all */
const keep = async (cache, key, res) => { try { await cache.put(key, res); return true; } catch { return false; } };

/** A copy from before this worker, if its content is the one asked for (`h`; without one the name has to do). It moves over. */
async function fromOld(cache, u, h) {
  for (const name of OLD) {
    try {
      if (!(await caches.has(name))) continue;
      const c = await caches.open(name);
      /* the second of them was filled by the page with addresses from the host's root, whatever folder the game was in */
      for (const p of new Set([u.pathname, '/' + u.pathname.slice(ROOT.length)])) {
        const old = await c.match(u.origin + p, { ignoreSearch: true });
        if (!old || isPage(old, p)) continue;
        const buf = await old.arrayBuffer();
        if (h && (await hash(buf)) !== h) continue;
        await c.delete(u.origin + p, { ignoreSearch: true });      // first: the storage may be full
        await keep(cache, u.href, made(buf, old));
        return made(buf, old);
      }
    } catch { /* the network has it */ }
  }
  return null;
}

/** One file whose address says what is in it. `moved` is called when the server has something else: another release is out. */
async function file(href, later = (p) => p, moved = () => {}) {
  const u = new URL(href), h = u.searchParams.get('h'), cache = await open();
  if (cache) {
    const hit = await cache.match(u.href).catch(() => null) || await fromOld(cache, u, h);
    if (hit) return hit;
  }
  let res, buf;
  for (const mode of ['default', 'reload']) {                      // the second time past the browser's own cache
    res = await fetch(u.href, { cache: mode });
    if (!h) { if (res.ok && !isPage(res, u.pathname)) { if (cache) later(keep(cache, u.href, res.clone())); } else moved(); return res; }
    buf = await res.arrayBuffer();
    if (res.ok && (await hash(buf)) === h) { if (cache) later(keep(cache, u.href, made(buf, res))); return made(buf, res); }
  }
  moved();
  return res.ok ? made(buf, res) : new Response(buf, { status: res.status });
}

async function page(req) {
  const saved = async () => (await open())?.match(ROOT);
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    return res.ok || res.type === 'opaqueredirect' ? res : (await saved()) || res;
  } catch { return (await saved()) || Response.error(); }
}

/** An address without a hash: the few things that never have one, or a page from before this worker. That page gets its own old
 *  files while there are any (they stay where they are), so it stays one release too. */
const PLAIN = /^(boot|fonts|icons|share|licenses)\/|^manifest\.webmanifest$/;
async function other(req, later) {
  const cache = await open(), rel = new URL(req.url).pathname.slice(ROOT.length);
  if (!PLAIN.test(rel)) {
    try { if (await caches.has(OLD[0])) { const hit = await (await caches.open(OLD[0])).match(req, { ignoreSearch: true }); if (hit) return hit; } } catch { /* the network has it */ }
    return fetch(req);
  }
  try {
    const res = await fetch(req);
    if (cache && res.ok && res.type === 'basic' && !isPage(res, new URL(req.url).pathname)) later(keep(cache, req.url, res.clone()));
    return res;
  } catch (e) { const hit = await cache?.match(req.url); if (hit) return hit; throw e; }
}

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(ROOT)) return;
  if (url.pathname.startsWith(ROOT + 'textures/ultra/')) return;   // ~150 MB of the ultra preset: the browser's own cache keeps it, never this one
  if (req.headers.has('range')) return;                            // partial (audio) requests go straight to the network
  if (req.mode === 'navigate') { if ([ROOT, ROOT + 'index.html'].includes(url.pathname)) e.respondWith(page(req)); return; }
  if (/^(release\.json|offline\.json|sw\.js|index\.html)?$/.test(url.pathname.slice(ROOT.length))) return;
  /* holds the worker open until everything is stored */
  let done; e.waitUntil(new Promise((r) => { done = r; }));
  const waits = [], hold = (p) => { waits.push(p); return p; };
  const answer = (url.searchParams.has('h') || fixed(url.pathname) ? file(req.url, hold, () => hold(tell(e.clientId))) : other(req, hold));
  answer.catch(() => {}).then(() => Promise.allSettled(waits)).then(done);
  e.respondWith(answer);
});
const tell = async (id) => { try { (await self.clients.get(id))?.postMessage({ type: 'moved' }); } catch { /* it is gone */ } };

/** The page itself, if the server still has the one of this release. */
async function keepPage(id) {
  try {
    const cache = await open(), res = await fetch(self.location.origin + ROOT, { cache: 'no-cache' }), text = await res.text();
    return !!cache && res.ok && text.includes(`"id":"${id}"`) && await keep(cache, ROOT, new Response(text, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  } catch { return false; }                                        // no network: the last one stays
}

/** The game is up. Keep what it needs to start again without a network, and drop what no release needs any more. */
async function settle({ id, files, code, want }) {
  const cache = await open(), here = (p) => self.location.origin + ROOT + p;
  if (!cache) return;
  const list = [...want]; await Promise.all(Array.from({ length: 4 }, async () => { while (list.length) { const u = new URL(list.shift(), here('')); if (u.origin === self.location.origin && !u.pathname.startsWith(ROOT + 'textures/ultra/') && (u.searchParams.has('h') || fixed(u.pathname))) await file(u.href).catch(() => {}); } }));
  await keepPage(id);
  /* another tab may run another release and still need its files: next time then */
  if ((await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => new URL(c.url).pathname.startsWith(ROOT)).length > 1) return;
  const need = new Set([...Object.entries(files).map(([p, h]) => here(p) + '?h=' + h), ...code.map(here)]);
  /* what somebody saved for playing offline is worth keeping, where it has not changed */
  if (await caches.has(OLD[0])) {
    const old = await caches.open(OLD[0]);
    for (const k of await old.keys()) {
      const p = new URL(k.url).pathname; if (!p.startsWith(ROOT)) continue;     // the same game in another folder of this host
      const rel = p.slice(ROOT.length), h = files[rel], u = new URL(here(rel) + (h ? '?h=' + h : ''));
      if (need.has(u.href) && !(await cache.match(u.href))) await fromOld(cache, u, h);
      await old.delete(k);
    }
    if (!(await old.keys()).length) await caches.delete(OLD[0]);
  }
  await caches.delete(OLD[1]);
  for (const k of await cache.keys()) { const u = new URL(k.url); if ((u.searchParams.has('h') || fixed(u.pathname)) && !need.has(u.href)) await cache.delete(k); }
}

self.addEventListener('message', (e) => {
  const m = e.data ?? {}, say = (r) => e.ports[0]?.postMessage(r);
  if (m.type === 'hello') say({ ok: true });
  if (m.type === 'settle') e.waitUntil(settle(m).then(() => say({ ok: true }), () => say({ ok: false })));
  if (m.type === 'page') e.waitUntil(keepPage(m.id).then((ok) => say({ ok })));
  if (m.type === 'store') e.waitUntil((async () => {
    const waits = [], cache = await open(), u = new URL(m.url); let wrong = false;
    if (u.searchParams.has('h') || fixed(u.pathname)) await file(u.href, (p) => { waits.push(p); return p; }, () => { wrong = true; });
    else await other(new Request(u.href), (p) => { waits.push(p); return p; });
    await Promise.all(waits);
    say({ ok: !wrong && !!(await cache?.match(u.href)) });
  })().catch(() => say({ ok: false })));
});
