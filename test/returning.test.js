/**
 * A returning player gets one whole release (audit 1-01, 14-08, 14-09, 14-10). The real public/sw.js runs here with a cache and a
 * network made of maps; the whole way in a real browser, from the version live before it, is tools/returning-check.mjs.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { NAMED, PLAIN, releaseOf, short, stamp, stamped } from '../tools/offline-list.mjs';

const HOST = 'https://x.test', ROOT = '/game/', CACHE = 'hb-files:/game/', h = (t) => short(Buffer.from(t));
const at = (file) => ROOT + file;
function world({ stored = {}, site = {}, tabs = 1, full = false } = {}) {
  const w = { site, tabs, full, online: true, asked: [], told: [], stores: new Map() };
  const abs = (k) => new URL(typeof k === 'string' ? k : k.url, HOST).href, bare = (k) => k.split('?')[0];
  const store = (m) => ({
    match: async (k, o) => { const a = abs(k), key = o?.ignoreSearch ? [...m.keys()].find((x) => bare(x) === bare(a)) : a; return m.get(key)?.clone(); },
    put: async (k, r) => { if (w.full) throw new Error('QuotaExceededError'); m.set(abs(k), new Response(await r.arrayBuffer(), { headers: r.headers })); },
    delete: async (k, o) => { const a = abs(k); let n = false; for (const x of [...m.keys()]) if (o?.ignoreSearch ? bare(x) === bare(a) : x === a) n = m.delete(x); return n; },
    keys: async () => [...m.keys()].map((url) => ({ url })),
  });
  const caches = { has: async (n) => w.stores.has(n), delete: async (n) => w.stores.delete(n), keys: async () => [...w.stores.keys()], open: async (n) => { if (!w.stores.has(n)) w.stores.set(n, new Map()); return store(w.stores.get(n)); } };
  for (const [n, files] of Object.entries(stored)) w.stores.set(n, new Map(Object.entries(files).map(([p, t]) => [HOST + p, new Response(t)])));
  const net = async (r) => { const u = new URL(typeof r === 'string' ? r : r.url); w.asked.push(u.pathname); if (!w.online) throw new TypeError('no network'); const t = w.site[u.pathname]; const res = new Response(t ?? 'gone', { status: t === undefined ? 404 : 200, headers: { 'content-type': /(\/|html)$/.test(u.pathname) ? 'text/html' : 'text/plain' } }); Object.defineProperty(res, 'type', { value: 'basic' }); return res; };
  const on = {}, client = (i) => ({ url: HOST + ROOT, postMessage: (m) => w.told.push([i, m.type]) });
  const self = { registration: { scope: HOST + ROOT }, location: new URL(HOST + at('sw.js')), skipWaiting() {}, addEventListener: (k, f) => { on[k] = f; }, clients: { claim: async () => {}, get: async (i) => client(i), matchAll: async () => Array.from({ length: w.tabs }, (_, i) => client(i)) } };
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, location: self.location, URL, Response, Request, Headers, crypto, btoa, Uint8Array, caches, fetch: net });
  const run = async (k, e) => { const waits = []; let answer; on[k]({ ...e, waitUntil: (p) => waits.push(p), respondWith: (p) => { answer = p; } }); let r = null, bad = null; try { r = await answer; } catch (x) { bad = x; } const text = r && await r.text(); await Promise.all(waits); if (bad) throw bad; return r && { status: r.status, text }; };
  w.get = (p, mode = 'cors') => run('fetch', { clientId: 'a', request: { method: 'GET', url: HOST + ROOT + p, headers: new Headers(), mode } });
  w.say = async (m) => { let r; await run('message', { data: m, ports: [{ postMessage: (x) => { r = { ...x }; } }] }); return r; };
  w.held = (n = CACHE) => [...(w.stores.get(n)?.keys() ?? [])].map((k) => k.slice(HOST.length)).sort();
  return w;
}
const PLAN = 'halstead-bay.district.json';

test('an old copy is never handed out for a new file, and one that is still right is not fetched again', async () => {
  const w = world({ stored: { 'hb-offline-v1': { [ROOT + PLAN]: 'old plan', [ROOT + 'models/a.glb']: 'same' }, 'halstead-bay-assets-v1': { ['/' + PLAN]: 'old plan', '/models/manifest.json': 'list' } }, site: { [ROOT + PLAN]: 'new plan' } });
  assert.equal((await w.get(`${PLAN}?h=${h('new plan')}`)).text, 'new plan');
  assert.equal((await w.get('models/a.glb?h=' + h('same'))).text, 'same');
  assert.equal((await w.get('models/manifest.json?h=' + h('list'))).text, 'list', 'the page kept it by its address from the root of the host');
  assert.deepEqual(w.asked, [ROOT + PLAN], 'only what changed came down');
  assert.equal((await w.get(`${PLAN}?h=${h('new plan')}`)).text, 'new plan'); assert.equal(w.asked.length, 1);
});

test('a page from before, still open or out of the browser\'s own ten minutes, keeps its own files', async () => {
  const w = world({ stored: { 'hb-offline-v1': { [ROOT + 'models/a.glb']: 'old', [at('assets/main-AAAAAAAA.js')]: 'old code' } }, site: { [ROOT + 'models/a.glb']: 'new', [ROOT + 'icons/i.png']: 'icon' } });
  assert.equal((await w.get('models/a.glb')).text, 'old'); assert.equal((await w.get('assets/main-AAAAAAAA.js')).text, 'old code');
  assert.equal((await w.get('models/a.glb')).text, 'old', 'and again'); assert.equal((await w.get('icons/i.png')).text, 'icon'); assert.ok(!w.held().includes(ROOT + 'models/a.glb'));
});

test('a deploy in the middle of a load: the page is told, and the wrong file is not kept', async () => {
  const w = world({ site: { [ROOT + 'models/a.glb']: 'of the next release' } });
  const r = await w.get('models/a.glb?h=' + h('mine')); assert.equal(r.text, 'of the next release', 'better than nothing, if the page cannot load again');
  assert.deepEqual(w.told, [['a', 'moved']]); assert.deepEqual(w.held(), []);
  await w.get('models/gone.glb?h=' + h('mine')); await w.get('assets/kit-AAAAAAAA.js'); assert.equal(w.told.length, 3, 'a file that is gone says the same');
  w.site[ROOT + 'models/a.glb'] = 'mine'; assert.equal((await w.get('models/a.glb?h=' + h('mine'))).text, 'mine'); assert.equal(w.told.length, 3); assert.equal(w.held().length, 1);
});

test('full storage, or none: the game gets its files all the same', async () => {
  const w = world({ full: true, stored: { 'hb-offline-v1': { [ROOT + 'models/a.glb']: 'same' } }, site: { [ROOT + 'models/b.glb']: 'b', [ROOT]: '<html>"id":"R"' } });
  assert.equal((await w.get('models/a.glb?h=' + h('same'))).text, 'same'); assert.equal((await w.get('models/b.glb?h=' + h('b'))).text, 'b');
  assert.deepEqual(await w.say({ type: 'settle', id: 'R', files: { 'models/b.glb': h('b') }, code: [], want: [] }), { ok: true });
  assert.deepEqual(await w.say({ type: 'store', url: HOST + ROOT + 'models/b.glb?h=' + h('b') }), { ok: false }, 'SAVE OFFLINE does not claim what it could not keep');
});

test('once the game is up the old stores go, and nobody else\'s', async () => {
  const w = world({ site: { [ROOT]: '<html>"id":"R2"', [at('assets/main-BBBBBBBB.js')]: 'code' }, stored: {
    'hb-offline-v1': { [ROOT + '__version']: 'x', [ROOT + 'models/a.glb']: 'same', [ROOT + 'models/b.glb']: 'old', '/other-folder/models/a.glb': 'theirs' },
    'halstead-bay-assets-v1': { '/models/b.glb': 'old' }, 'another-game': { '/another/x': 'x' }, 'hb-files:/other-folder/': { '/other-folder/models/z.glb?h=1': 'z' },
    [CACHE]: { [ROOT + 'models/b.glb?h=past']: 'past', [at('assets/main-AAAAAAAA.js')]: 'past', [ROOT + 'fonts/f.woff2']: 'font' } } });
  const m = { type: 'settle', id: 'R2', files: { 'models/a.glb': h('same'), 'models/b.glb': h('new') }, code: ['assets/main-BBBBBBBB.js'], want: ['assets/main-BBBBBBBB.js'] };
  w.tabs = 2; await w.say(m); assert.ok(w.held().includes(at('assets/main-AAAAAAAA.js')) && w.stores.has('halstead-bay-assets-v1'), 'another tab may still need them');
  w.tabs = 1; assert.deepEqual(await w.say(m), { ok: true });
  assert.deepEqual(w.held(), [ROOT, at('assets/main-BBBBBBBB.js'), ROOT + 'fonts/f.woff2', `${ROOT}models/a.glb?h=${h('same')}`]);
  assert.deepEqual([...w.stores.keys()].sort(), ['another-game', 'hb-files:/game/', 'hb-files:/other-folder/', 'hb-offline-v1']);
  assert.deepEqual(w.held('hb-offline-v1'), ['/other-folder/models/a.glb'], 'the same game in another folder keeps its own');
});

test('without a network the game starts from the release it last finished loading', async () => {
  const w = world({ site: { [ROOT]: '<html>"id":"R1"', [ROOT + 'models/a.glb']: 'a', [ROOT + 'fonts/f.woff2']: 'font' } });
  await w.get('models/a.glb?h=' + h('a')); await w.get('fonts/f.woff2'); await w.say({ type: 'settle', id: 'R1', files: { 'models/a.glb': h('a') }, code: [], want: [] });
  const saved = world({ site: { [ROOT]: '<html>"id":"R1"' } }); assert.deepEqual(await saved.say({ type: 'page', id: 'R1' }), { ok: true }); assert.deepEqual(await saved.say({ type: 'page', id: 'R0' }), { ok: false });
  saved.online = false; assert.equal((await saved.get('', 'navigate')).text, '<html>"id":"R1"', 'SAVE OFFLINE, and the tab closed at once');
  w.site[ROOT] = '<html>"id":"R2"'; await w.get('', 'navigate');                             // seen, never finished
  w.online = false;
  assert.equal((await w.get('', 'navigate')).text, '<html>"id":"R1"'); assert.equal((await w.get('models/a.glb?h=' + h('a'))).text, 'a'); assert.equal((await w.get('fonts/f.woff2')).text, 'font');
  w.online = true; delete w.site[ROOT]; assert.equal((await w.get('', 'navigate')).text, '<html>"id":"R1"', 'the page is missing for a moment, in the middle of a deploy');
});

test('a build says what it consists of: the same files, the same release; a changed one changes its own hash only', () => {
  const d = mkdtempSync(join(tmpdir(), 'rel-')), put = (f, t) => { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), t); };
  put('index.html', '<html><body>\n<p>x</p>\n</body></html>'); put(PLAN, 'plan'); put('models/a.glb', 'a'); put('assets/main-AAAAAAAA.js', 'code'); put('city/' + 'a'.repeat(20) + '.bin', 'cell'); put('city/index.json', '{}'); put('fonts/f.woff2', 'f'); put('sw.js', 'w');
  const one = stamp(d), said = () => stamped(readFileSync(join(d, 'index.html'), 'utf8')), first = said();
  assert.deepEqual(Object.keys(first.files), ['city/index.json', PLAN, 'models/a.glb']); assert.deepEqual(first.code, ['assets/main-AAAAAAAA.js', 'city/' + 'a'.repeat(20) + '.bin']);
  assert.equal(stamp(d).id, one.id, 'stamped twice'); assert.deepEqual(said(), first); assert.deepEqual(releaseOf(d), first);
  assert.equal(JSON.parse(readFileSync(join(d, 'release.json'))).version, first.id);
  assert.ok(!readdirSync(d).includes('offline.json'), 'the worker up to a23e3a4 empties its store when it finds another version there');
  /* SAVE OFFLINE can only finish if the worker keeps every file on its list: by hash, by name, or as one of its own PLAIN ones */
  const plain = new RegExp(readFileSync('public/sw.js', 'utf8').match(/const PLAIN = \/(.*)\/;/)[1]);
  for (const f of readdirSync('public', { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name).replaceAll('\\', '/').slice(7))) if (PLAIN.test(f) && !NAMED.test(f) && !/\.(md|map)$|^(sw\.js|_headers|textures\/ultra\/.*)$/i.test(f)) assert.ok(plain.test(f), 'nobody would keep ' + f);
  put(PLAN, 'plan 2'); stamp(d); const then = said(); assert.notEqual(then.id, first.id); assert.notEqual(then.files[PLAN], first.files[PLAN]); assert.equal(then.files['models/a.glb'], first.files['models/a.glb']);
  rmSync(d, { recursive: true, force: true });
});

test('no second store in the page: only core/release.js and core/offline.js speak to the browser\'s caches', () => {
  const users = readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.js') && /\bcaches\s*\./.test(readFileSync('src/' + f, 'utf8')));
  assert.deepEqual(users.map((f) => f.replaceAll('\\', '/')).sort(), ['core/offline.js', 'core/release.js']);
  assert.match(readFileSync('src/core/release.js', 'utf8'), /'hb-files:' \+ ROOT/); assert.match(readFileSync('public/sw.js', 'utf8'), /'hb-files:' \+ ROOT/);
});
