/* Die while a film (Shift+P) runs: does the film stop? node film-death.mjs <dist> [port] (1-28) */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'); const root = path.resolve(process.argv[2]);
const type = { html: 'text/html', js: 'text/javascript', json: 'application/json', css: 'text/css', wasm: 'application/wasm' };
const srv = http.createServer((q, s) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', type[f.split('.').pop()] ?? 'application/octet-stream'); fs.createReadStream(f).pipe(s); }).listen(0);
const b = await chromium.launch({ channel: 'chromium', env: { ...process.env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' }, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl-egl'] });
const p = await b.newPage({ viewport: { width: 480, height: 300 } }); p.setDefaultTimeout(400000); p.on('pageerror', (e) => console.log('error', e.message.slice(0, 150)));
await p.goto(`http://localhost:${srv.address().port}/?debug&quality=low&webgl&nowarm&nocrowd&notraffic&norail&noacts&nobikes&nobase&rpg`, { waitUntil: 'commit' });
await p.waitForFunction(() => window._world?.chunks?.size >= 9 && !document.querySelector('#boot') && window.hud?.garage?.jobs, null, { polling: 500 }); await p.keyboard.press('Space'); await p.waitForFunction(() => __dbg().started);
const now = (n) => p.evaluate(() => ({ filming: document.body.classList.contains('filming'), onFoot: onFoot.active, car: [__car().x, __car().z].map(Math.round), feet: [onFoot.x, onFoot.z].map(Math.round) })).then((o) => console.log(n, JSON.stringify(o)));
await now('before'); await p.keyboard.press('Shift+KeyP'); await p.waitForFunction(() => document.body.classList.contains('filming')); await p.waitForTimeout(15000); await now('film');
await p.evaluate(() => __hurt(1)); await p.waitForTimeout(3000); await now('died +3 s'); await p.waitForTimeout(40000); await now('died +43 s'); await b.close(); srv.close();
