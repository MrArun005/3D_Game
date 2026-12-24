/**
 * One visit, one release (docs/RETURNING-PLAYERS.md). index.html brings the list of its files (core/base.js RELEASE); here the page
 * makes sure that nobody answers it with files of another one:
 *   ready       waits, before the first file is asked for, until the worker in charge is one that checks what it hands out.
 *               The worker up to a23e3a4 answers from its own store by name; the new one replaces it in a moment.
 *   'moved'     the worker found that the server has other files now: load again, if the game is not up yet.
 *   settled     once the game is up, the worker keeps what a start without a network needs and clears out the rest.
 */
import { BASE, RELEASE, address, asked } from './base.js';

const here = typeof location !== 'undefined' && typeof navigator !== 'undefined' && !import.meta.env?.DEV;
const sw = here ? navigator.serviceWorker : undefined, hasCaches = here && typeof caches !== 'undefined';
export const ROOT = here ? new URL(BASE, location.href).pathname : '/';
export const CACHE = 'hb-files:' + ROOT;            // public/sw.js has the same line
const WAIT = 4000, wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** A question to the worker; null when no answer came in time. */
export const ask = (worker, msg, ms = WAIT) => new Promise((done) => {
  if (!worker) return done(null);
  const { port1, port2 } = new MessageChannel(), t = setTimeout(() => { port1.close(); done(null); }, ms);
  port1.onmessage = (e) => { clearTimeout(t); port1.close(); done(e.data); };
  try { worker.postMessage(msg, [port2]); } catch { clearTimeout(t); done(null); }
});

export const registered = sw && hasCaches ? sw.register(address('/sw.js')) : Promise.reject(new Error('no service worker here'));
registered.catch((e) => { if (sw && hasCaches) console.warn('sw:', e.message); });

/* The worker before this one hands out what it holds by name alone. It can stay in charge for minutes when an old tab is busy with it; and a
   browser may have the stores without a worker. So: take out what is not of this release, and leave what is, nobody has to fetch that
   again. Only this game's: other pages may live on the same host. */
async function dropOld() {
  if (!hasCaches) return;
  try {
    await caches.delete('halstead-bay-assets-v1');
    if (!(await caches.has('hb-offline-v1'))) return;
    if (!sw) { await caches.delete('hb-offline-v1'); return; }
    const c = await caches.open('hb-offline-v1'), code = new Set(RELEASE.code);
    await Promise.all((await c.keys()).map(async (k) => {
      const path = new URL(k.url).pathname, rel = path.slice(ROOT.length);
      if (!path.startsWith(ROOT) || path === ROOT || rel === '__version' || code.has(rel)) return;
      const h = RELEASE.files[rel], buf = h && crypto.subtle && await (await c.match(k))?.arrayBuffer();
      if (buf && short(await crypto.subtle.digest('SHA-256', buf)) === h) return;
      await c.delete(k);
    }));
  } catch { /* a private window: nothing was kept either */ }
}
const short = (d) => btoa(String.fromCharCode(...new Uint8Array(d).slice(0, 9))).replace(/\+/g, '-').replace(/\//g, '_');   // as in public/sw.js

let unchecked = !sw?.controller;                       // a first visit, a forced reload, a browser without workers: straight from the network
export const ready = (async () => {
  if (!RELEASE) return;
  if (unchecked) { if (!sw) await dropOld(); return; }
  for (const end = Date.now() + WAIT; Date.now() < end;) {
    let change; const changed = new Promise((r) => { change = () => r(null); sw.addEventListener('controllerchange', change, { once: true }); });
    const answer = await Promise.race([ask(sw.controller, { type: 'hello' }, end - Date.now()), changed]);
    sw.removeEventListener('controllerchange', change);
    if (answer?.ok) return;
  }
  console.warn('release: the old service worker is still in charge');
  unchecked = true;
  await dropOld();
})();

if (RELEASE) {
  sw?.addEventListener('message', (e) => { if (e.data?.type === 'moved') window.__again?.(); });
  (async () => {
    while (document.getElementById('boot')) await wait(500);
    /* nobody checked the files of a page without a worker: is the release still the one it started with? */
    if (unchecked) {
      const now = await fetch('/release.json', { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
      if (now?.version && now.version !== RELEASE.id && window.__again?.(true)) return;
    }
    try { sessionStorage.removeItem('hb.again'); } catch { /* no storage */ }
    await wait(4000);                                // the first moments belong to the player
    let worker = null;
    for (let i = 0; i < 40 && !worker; i++) {        // ten minutes for the old one to go; else the next visit does it
      const reg = await Promise.race([registered.then(() => sw.ready).catch(() => null), wait(15000)]);
      if ((await ask(reg?.active, { type: 'hello' }))?.ok) worker = reg.active; else if (sw) await wait(11000); else return;
    }
    if (!worker) return;
    await ask(worker, { type: 'settle', id: RELEASE.id, files: RELEASE.files, code: RELEASE.code, want: [...RELEASE.code.filter((f) => f.startsWith('assets/')), ...[...asked].map((a) => new URL(a, location.href).href)] }, 240000);
    window.__settled = true;
  })();
}
