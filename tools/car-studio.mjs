// The cars alone on a road, without booting the city: seconds, not minutes. (car-shots.mjs has them in the game.)
//   node tools/car-studio.mjs <out dir> <hour,..> <id or id:level or id:far,..> [view,..]     env: W H SCALE
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
import { createServer } from 'vite'; import { mkdirSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const [out, hours, ids, views = 'front,rear'] = process.argv.slice(2), root = fileURLToPath(new URL('../', import.meta.url)), PORT = 5400 + process.pid % 400, W = +(process.env.W ?? 1100), H = +(process.env.H ?? 620); mkdirSync(out, { recursive: true });
const srv = await createServer({ root, logLevel: 'error', cacheDir: '/tmp/car-studio-vite', server: { port: PORT, strictPort: true, hmr: false, watch: null } }); await srv.listen();
const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } }); p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 900))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels|AttributeNode/.test(m.text())) console.log(' ', m.text().slice(0, 500)); });
  await p.route(/studio\.html/, (r) => r.fulfill({ contentType: 'text/html', body: '<body><script type=module src="/tools/car-studio.js"></script>' }));
  await p.goto(`http://localhost:${PORT}/studio.html`); await p.waitForFunction('window.ready', null, { timeout: 60000 });
  for (const id of ids.split(',')) for (const h of hours.split(',')) for (const v of views.split(',')) { const r = await p.evaluate((o) => window.shot(o), { id, hour: +h, view: v, w: W, h: H }); writeFileSync(`${out}/${id.replace(':', '-')}-${v}-${h}.jpg`, Buffer.from(r.url.split(',')[1], 'base64')); console.log(id, h, v, r.tris, 'tris', r.draws, 'draws'); }
} finally { await b.close(); await srv.close(); }
