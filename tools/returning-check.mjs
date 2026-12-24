// Does a returning player get the whole new game? Two real builds, one after the other from the same address, with their own sw.js, in a real browser.
//   node tools/returning-check.mjs <build that is live> <new build> [--at=/nightfall-drive/] [--only=back,again,code,offline,soon,midload,full,noworker,tabs,stuck,save] [--host=pages|vercel|cloudflare] [--browser=webkit]
// Both builds come from `node tools/ci.mjs build` (the live one from its own commit). A third release is made here from the new one.
// A browser may keep the page of GitHub Pages for ten minutes: the server here says 1 s, as if the last visit was longer ago (`soon`: 600 s).
// Every file the page is given is compared with the release it belongs to. Counts only: a software renderer, nothing about frame rate.
import http from 'node:http';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { stamp, stamped } from './offline-list.mjs';

const [LIVE, NEXT] = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((d) => resolve(d)), opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const AT = opt('at', '/nightfall-drive/'), HOST = opt('host', 'pages'), ONLY = opt('only', 'back,again,code,offline,soon,midload,full,noworker,tabs,stuck,save').split(','), on = (k) => ONLY.includes(k);
const own = new URL('./browser/node_modules/playwright/index.js', import.meta.url), pw = createRequire(import.meta.url)(existsSync(own) ? own.pathname : process.env.PLAYWRIGHT_CJS || '/opt/node22/lib/node_modules/playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const sha = (b) => createHash('sha256').update(b).digest('hex'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), t0 = Date.now(), say = (...a) => console.log(`${Math.round((Date.now() - t0) / 1000)}s`.padStart(5), ...a);
let bad = 0; const check = (ok, what) => { if (!ok) bad++; say(ok ? '  ok  ' : '  BAD ', what); };

/* the third release: another plan, another asset list, one other model, other code; everything else the same */
const tmp = mkdtempSync(join(tmpdir(), 'returning-')), variant = (from, name, { data = true } = {}) => {
  const d = join(tmp, name); cpSync(from, d, { recursive: true, filter: (f) => !f.includes('textures/ultra') });
  if (data) for (const f of ['halstead-bay.district.json', 'models/manifest.json']) { const j = JSON.parse(readFileSync(join(d, f))); j.marker = name; writeFileSync(join(d, f), JSON.stringify(j)); }
  const main = readFileSync(join(d, 'index.html'), 'utf8').match(/assets\/(index-[\w-]{8})\.js/)[1], to = 'index-' + sha(name).slice(0, 8);
  for (const f of ['index.html', ...readdirSync(join(d, 'assets')).map((x) => 'assets/' + x)]) if (/\.(js|html|css)$/.test(f)) { const t = readFileSync(join(d, f), 'utf8'); if (t.includes(main + '.js')) writeFileSync(join(d, f), t.replaceAll(main + '.js', to + '.js')); }
  renameSync(join(d, `assets/${main}.js`), join(d, `assets/${to}.js`)); writeFileSync(join(d, `assets/${to}.js`), readFileSync(join(d, `assets/${to}.js`), 'utf8') + `\n//${name}`);
  if (stamped(readFileSync(join(d, 'index.html'), 'utf8'))) stamp(d); else { const j = JSON.parse(readFileSync(join(d, 'offline.json'))); j.version = name; writeFileSync(join(d, 'offline.json'), JSON.stringify(j)); }   // a build from before the list in the page
  return d;
};

let keepS = 1, site = LIVE, log = [], after = null, off = false;
const server = http.createServer((q, r) => {
  const path = decodeURIComponent(q.url.split('?')[0]); after?.(path);
  if (off) return q.destroy();
  if (path.endsWith('/never')) return;                      // a request that does not end: it keeps the old worker in charge
  if (!path.startsWith(AT)) { log.push({ path, status: 404, n: 0, gz: 0 }); r.writeHead(404); return r.end(); }
  let f = path.slice(AT.length) || 'index.html', p = join(site, f), type = TYPES[extname(f)] || 'application/octet-stream';
  if (!existsSync(p) || !statSync(p).isFile()) { if (HOST !== 'cloudflare') { log.push({ path: f, status: 404, n: 0, gz: 0 }); r.writeHead(404); return r.end(); } p = join(site, 'index.html'); type = 'text/html'; }
  const b = readFileSync(p), tag = `"${sha(b).slice(0, 16)}"`, asset = f.startsWith('assets/') && HOST !== 'pages', big = /^(models|textures)\//.test(f);
  const age = HOST === 'pages' ? `max-age=${keepS}` : asset ? 'public, max-age=31536000, immutable' : type === 'text/html' ? 'no-cache' : big ? (HOST === 'vercel' ? 'public, max-age=31536000, immutable' : 'public, max-age=3600, stale-while-revalidate=86400') : 'public, max-age=0, must-revalidate';
  const head = { 'content-type': type, 'cache-control': age, etag: tag };
  if (q.headers['if-none-match'] === tag) { log.push({ path: f, status: 304, n: 0, gz: 0 }); r.writeHead(304, head); return r.end(); }
  const gz = /\.(ktx2|png|jpg|webp|woff2)$/.test(f) ? b.length : gzipSync(b, { level: 1 }).length;
  log.push({ path: f, status: 200, n: q.method === 'HEAD' ? 0 : b.length, gz: q.method === 'HEAD' ? 0 : gz }); r.writeHead(200, { ...head, 'content-length': b.length }); r.end(q.method === 'HEAD' ? undefined : b);
});
await new Promise((r) => server.listen(0, r));
const ORIGIN = `http://localhost:${server.address().port}`, URL_ = `${ORIGIN}${AT}?quality=low&webgl&nofirst`, mb = (n) => (n / 1e6).toFixed(2) + ' MB';
const spent = () => { const got = log.filter((l) => l.status === 200); return `${got.length} files, ${mb(got.reduce((s, l) => s + l.n, 0))} (${mb(got.reduce((s, l) => s + l.gz, 0))} compressed), ${log.filter((l) => l.status === 304).length} asked and unchanged`; };
const kind = opt('browser', 'chromium'), browser = await pw[kind].launch(kind === 'chromium' ? { channel: 'chromium', env: { ...process.env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' }, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl-egl'] } : {});
const fresh = (o = {}) => browser.newContext({ viewport: { width: 320, height: 180 }, ...o });

async function open(ctx, { init } = {}) {
  const page = await ctx.newPage(), v = { page, given: [], loads: 0, errors: [], waits: [] };
  if (init) await page.addInitScript(init);
  await page.addInitScript(() => { window.requestAnimationFrame = (f) => setTimeout(() => { window.ticks = (window.ticks ?? 0) + 1; f(performance.now()); }, 4); window.cancelAnimationFrame = clearTimeout; let r; Object.defineProperty(window, 'renderer', { configurable: true, get: () => r, set(x) { r = x; const d = x.render; x.render = function (...a) { if ((window.ticks ?? 0) % 12) return; return d.apply(this, a); }; } }); });
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) { v.loads++; v.given = []; v.waits = []; } });
  page.on('pageerror', (e) => v.errors.push(e.message));
  page.on('response', (r) => { const u = new URL(r.url()), f = u.pathname.slice(AT.length) || 'index.html'; if (u.protocol !== 'http:' || u.origin !== ORIGIN || r.request().method() !== 'GET' || r.status() !== 200) return; const list = v.given; v.waits.push(Promise.race([r.body().then((b) => list.push([f, sha(b)])), wait(90000).then(() => { if (list === v.given && !list.some(([x]) => x === f)) check(false, 'the check could not read ' + f); })]).catch(() => {})); });
  if (opt('watch')) { let last = ''; const w = setInterval(async () => { const m = await Promise.race([page.evaluate(async () => { const r = await navigator.serviceWorker?.getRegistration(); return `${document.getElementById('bootmsg')?.textContent ?? 'no card'} | in charge ${navigator.serviceWorker?.controller?.state} | ${['installing', 'waiting', 'active'].map((k) => k + ' ' + (r?.[k]?.state ?? '-')).join(', ')}`; }).catch((e) => 'page: ' + e.message.slice(0, 60)), wait(900).then(() => 'busy')]); if (m !== last && m !== 'busy') say('     .', last = m); }, 1000); page.on('close', () => clearInterval(w)); }
  await page.goto(URL_, { waitUntil: 'commit', timeout: 150000 });
  return v;
}
const up = async (v) => { await v.page.waitForFunction(() => window._world && window._catalogue && !document.querySelector('#boot'), null, { timeout: 240000, polling: 300 }); await wait(1500); await Promise.allSettled(v.waits); };
/** Which files of this load are not those of the release `d`? The font, icons and loading picture count too. */
const strangers = (v, d) => v.given.filter(([f, h]) => !/^(release|offline)\.json$/.test(f) && (!existsSync(join(d, f)) || sha(readFileSync(join(d, f))) !== h)).map(([f]) => f);
const alive = async (v) => { const a = await v.page.evaluate(() => window.ticks); await wait(1500); return (await v.page.evaluate(() => window.ticks)) > a; };
const stores = (v) => v.page.evaluate(async () => Object.fromEntries(await Promise.all((await caches.keys()).map(async (k) => [k, (await (await caches.open(k)).keys()).length]))));
const settled = (v) => v.page.waitForFunction(() => window.__settled || !document.getElementById('release') || !navigator.serviceWorker, null, { timeout: 240000, polling: 300 }).then(() => wait(1000));
const whole = async (v, d, what) => { await up(v); const s = strangers(v, d); check(v.given.length > 60 && !s.length, `${what}: ${v.given.length} files, ${s.length} of another release${s.length ? ': ' + s.slice(0, 6).join(', ') : ''}`); check(await alive(v), `${what}: the game runs`); if (v.errors.length) check(false, 'errors: ' + v.errors.slice(0, 3).join(' | ')); };
const twice = async (ctx) => { for (const n of [1, 2]) { const v = await open(ctx); await up(v); await wait(1500); if (n === 2) await v.page.evaluate(() => { localStorage.setItem('hb.story', JSON.stringify(['crew_1', 'crew_2'])); localStorage.setItem('hb.best', '61.25'); localStorage.setItem('hb.test', 'mine'); caches.open('another-game').then((c) => c.put('/another/x', new Response('x'))); }); await wait(500); await v.page.close(); } };

/* the save in one document (core/saves.js): what it says, without the clock and who wrote it last */
const quietly = async (ctx, fn, arg) => { const p = await ctx.newPage(); await p.goto(ORIGIN + AT + 'icons/icon-192.png'); const r = await p.evaluate(fn, arg); await p.close(); return r; };
const saved = async (ctx) => { const { 'hb.save': raw, 'hb.save.kept': kept } = await quietly(ctx, () => ({ ...localStorage })), d = JSON.parse(raw ?? 'null')?.data; if (d) delete d['hb.clock']; return { data: d && JSON.stringify(Object.entries(d).sort()), kept }; };
const seed = (ctx) => quietly(ctx, () => { const d = JSON.parse(localStorage.getItem('hb.save')); Object.assign(d.data, { 'hb.cash': 4321, 'hb.best': 61.25, 'hb.of_a_later_release': 'keep me' }); localStorage.setItem('hb.save', JSON.stringify(d)); localStorage.setItem('hb.save.kept', JSON.stringify([{ at: 1, why: 'test', raw: '{"v":1,"data":{"hb.cash":9}}' }])); });
const same = async (ctx, was, what) => { const now = await saved(ctx); check(!!was.data && was.data.includes('4321') && now.data === was.data, `${what}: hb.save says the same`); check(!!was.kept && now.kept === was.kept, `${what}: hb.save.kept is the same, letter for letter`); if (now.data !== was.data) say('   was', was.data, 'now', now.data); if (now.kept !== was.kept) say('   was', was.kept, 'now', (now.kept ?? '').slice(0, 600)); };

const NEW = variant(NEXT, 'plan-2'), CODE = variant(NEW, 'code-3', { data: false }), DATA = variant(NEW, 'plan-4'), ctx = await fresh();
try {
  if (on('back')) {
    say(`A. was here twice on the live version, comes back once after the release (${HOST}, ${AT})`);
    await twice(ctx); say('   had', JSON.stringify(await (async () => { const p = await ctx.newPage(); await p.goto(ORIGIN + AT + 'icons/icon-192.png'); const s = await stores({ page: p }); await p.close(); return s; })()));
    site = NEW; log = []; const v = await open(ctx); await whole(v, NEW, 'first visit');
    check((await v.page.evaluate(() => _catalogue.manifest.marker)) === 'plan-2', 'the running game holds the new asset list'); say('   came down until it ran:', spent());
    const start = Date.now(); await settled(v); say('   settled after', Date.now() - start, 'ms; in all:', spent());
    const ls = await v.page.evaluate(() => ({ ...localStorage })); check(ls['hb.story'] === '["crew_1","crew_2"]' && ls['hb.best'] === '61.25' && ls['hb.test'] === 'mine', 'the save is untouched'); if (ls['hb.save']) check(/crew_2/.test(ls['hb.save']) && JSON.parse(ls['hb.save']).data['hb.best'] === 61.25, 'and hb.save has taken it over');
    const s = await stores(v); check(!('hb-offline-v1' in s) && !('halstead-bay-assets-v1' in s) && s['another-game'] === 1, 'old stores gone, the other game\'s kept: ' + JSON.stringify(s)); await v.page.close();
  }
  if (on('again')) { say('B. the same release again'); log = []; const v = await open(ctx); await whole(v, NEW, 'second visit'); await settled(v); say('   came down:', spent(), log.filter((l) => l.status === 200).map((l) => l.path).join(' ').slice(0, 300)); await v.page.close(); }
  if (on('code')) { say('C. a release that changes code only'); let was = null; if (await quietly(ctx, () => !!localStorage.getItem('hb.save'))) { await seed(ctx); const p = await open(ctx); await up(p); await wait(6000); await p.page.close(); was = await saved(ctx); } site = CODE; log = []; const v = await open(ctx); await whole(v, CODE, 'visit'); await settled(v); say('   came down:', spent()); check(log.reduce((n, l) => n + l.gz, 0) < 2e6, 'under 2 MB compressed'); await v.page.close(); if (was) await same(ctx, was, 'the update'); }
  if (on('offline')) { say('D. without a network'); off = true; const v = await open(ctx); await whole(v, on('code') ? CODE : NEW, 'offline'); await v.page.close(); off = false; }
  if (on('soon')) {
    say('   (E.) back within the ten minutes for which GitHub Pages lets a browser keep the page'); const c = await fresh(); keepS = 600; site = LIVE; await twice(c); site = NEW; const v = await open(c); await up(v); const o = strangers(v, LIVE), n = strangers(v, NEW);
    check(!o.length || !n.length, `one release, ${o.length ? 'the new' : 'the old'} one: ${Math.min(o.length, n.length)} strangers ${(o.length < n.length ? o : n).slice(0, 5).join(', ')}`); check(await alive(v), 'the game runs'); await v.page.close(); const w = await open(c); await up(w); const old = !strangers(w, LIVE).length; await whole(w, old ? LIVE : NEW, `a second one in that time, ${old ? 'the old' : 'the new'} game`); keepS = 1; await c.close();
  }
  if (on('midload')) {
    say('E. a release in the middle of a load'); for (const [who, c] of [['returning', ctx], ['new here', await fresh()]]) {
      site = CODE; let n = 0; after = (p) => { if (/\/(models|textures)\//.test(p) || (who === 'returning' && p.endsWith('/release.json'))) if (++n === (who === 'returning' ? 1 : 25)) { site = DATA; say('   released now, at', p); } };
      if (who === 'returning') { const p = await c.newPage(); await p.goto(ORIGIN + AT + 'icons/icon-192.png'); await p.evaluate(async () => { for (const k of await caches.keys()) if (k.startsWith('hb-files')) { const s = await caches.open(k); for (const r of await s.keys()) if (/manifest\.json|props\//.test(r.url)) await s.delete(r); } }); await p.close(); }
      const was = who === 'returning' && await quietly(c, () => !!localStorage.getItem('hb.save')) ? (await seed(c), await saved(c)) : null;
      const v = await open(c); await up(v); await wait(6000); if (v.loads > 1) await up(v); await Promise.allSettled(v.waits); say('   loads:', v.loads, strangers(v, CODE).length ? '(the new one)' : '(all of the one it began with, from what was already here)'); await whole(v, strangers(v, CODE).length ? DATA : CODE, who); after = null; await v.page.close(); if (was) await same(c, was, 'loaded again in the middle'); if (c !== ctx) await c.close(); }
  }
  if (on('full')) {
    say('F. full storage'); const c = await fresh(); site = LIVE; await twice(c); site = NEW; const p = await c.newPage(), cdp = await c.newCDPSession(p); await cdp.send('Storage.overrideQuotaForOrigin', { origin: ORIGIN, quotaSize: 1e6 }); 
    const v = await open(c); await whole(v, NEW, 'full'); await settled(v); say('   holds', JSON.stringify(await stores(v)), await v.page.evaluate(() => navigator.storage.estimate().then((e) => `${e.usage} of ${e.quota} bytes`))); check((await v.page.evaluate(() => localStorage.getItem('hb.best'))) === '61.25', 'the save is untouched'); await v.page.close(); const w = await open(c); await whole(w, NEW, 'full, again'); await c.close();
  }
  if (on('noworker')) { say('G. a browser without service workers'); const c = await fresh({ serviceWorkers: 'block' }), init = () => { delete Navigator.prototype.serviceWorker; }; site = LIVE; for (let i = 0; i < 2; i++) { const v = await open(c, { init }); await up(v); await v.page.close(); } site = NEW; const v = await open(c, { init }); await whole(v, NEW, 'visit'); say('   holds', JSON.stringify(await stores(v))); await c.close(); }
  if (on('tabs')) {
    say('H. two tabs'); const c = await fresh(); site = LIVE; await twice(c); const a = await open(c); await up(a); site = NEW; log = []; const b = await open(c); await whole(b, NEW, 'the new tab, the old one still open'); say('   came down for the new tab:', spent()); check(await alive(a), 'the old tab still runs'); check(a.loads === 1, 'and was not loaded again under the player');
    say('   holds', JSON.stringify(await stores(b))); await b.page.close(); await a.page.reload({ waitUntil: 'commit' }); await wait(500); await whole(a, NEW, 'the old tab after a reload'); await settled(a); const s = await stores(a); check(!('hb-offline-v1' in s) && !('halstead-bay-assets-v1' in s), 'now the old stores are gone: ' + JSON.stringify(s)); await c.close();
  }
  if (on('stuck')) {
    say('I. an old tab keeps the old worker in charge'); const c = await fresh(); site = LIVE; await twice(c); const a = await open(c); await up(a); await a.page.evaluate(() => { fetch('models/never').catch(() => {}); }); await wait(500); site = NEW; log = []; const b = await open(c); await whole(b, NEW, 'the new tab');
    say('   came down:', spent(), '; still waiting:', await b.page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting), JSON.stringify(await stores(b))); check(await alive(a), 'the old tab still runs'); await a.page.close(); await b.page.close(); log = []; const d = await open(c); await whole(d, NEW, 'the next visit'); await settled(d); say('   came down:', spent()); const s = await stores(d); check(!('hb-offline-v1' in s) && !('halstead-bay-assets-v1' in s), 'the old stores are gone: ' + JSON.stringify(s)); await c.close();
  }
  if (on('save')) {
    say('J. SAVE OFFLINE'); const c = await fresh(); site = NEW; log = []; const v = await open(c); await v.page.waitForSelector('#bootoffline:not([hidden])', { state: 'attached', timeout: 60000 }); await v.page.evaluate(() => { window.theButton = document.getElementById('bootoffline'); theButton.click(); }); await up(v);
    const n = JSON.parse(readFileSync(join(NEW, 'release.json'))).files.length; let held = 0; for (let i = 0; i < 120 && held < n; i++) { await wait(1000); held = await v.page.evaluate(async () => { const k = (await caches.keys()).find((x) => x.startsWith('hb-files')); return (await (await caches.open(k)).keys()).length; }); }
    await wait(1500); const t = await v.page.evaluate(() => theButton.textContent); check(!/FAILED/.test(t), 'the button says: ' + t); check(held >= n, `${held} files kept, ${n} on the list`); await v.page.close(); off = true; const w = await open(c); await whole(w, NEW, 'offline'); off = false; await c.close();
  }
} catch (e) { check(false, 'stopped: ' + e.message.slice(0, 400)); }
await browser.close(); server.close(); rmSync(tmp, { recursive: true, force: true });
say(bad ? `FAILED: ${bad}` : 'All of it passed'); process.exit(bad ? 1 : 0);
