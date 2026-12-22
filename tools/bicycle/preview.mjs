// Pictures of the bicycles and their riders, headless, software GL.
//   SWIFTSHADER=1 SCALE=2 PLAYWRIGHT=/opt/node22/lib/node_modules/playwright/index.mjs node tools/bicycle/preview.mjs <out dir> [regex of sheets]
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url)), out = process.argv[2], only = new RegExp(process.argv[3] ?? '.'), PORT = +(process.env.PORT ?? 5342), { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
mkdirSync(out, { recursive: true });
const srv = await createServer({ root, cacheDir: out + '/.vite', logLevel: 'error', resolve: { dedupe: ['three'] }, optimizeDeps: { include: ['three', 'three/tsl'] }, server: { port: PORT, strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
await srv.listen();
const b = await chromium.launch({ channel: 'chromium', headless: true, args: process.env.SWIFTSHADER ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist'] });
const K = ['city', 'road', 'trail'], C = [0x3b6f6a, 0xb3202a, 0xd9791a], D = Math.PI / 180, sheets = {};
const side = { w: 1920, h: 640, cam: [0, 1.0, 24], at: [0, 0.55, 0], fov: 3.3, r: 4 }, row = (f) => K.map((kind, i) => ({ kind, color: C[i], x: (i - 1) * 2.0, stand: 1, crank: 1.2, ...f(kind, i) }));
sheets['bikes-side'] = { ...side, bikes: row(() => ({})) };
sheets['bikes-left'] = { ...side, cam: [0, 1.0, -24], bikes: row(() => ({})) };
for (const [i, kind] of K.entries()) { sheets[`bike-${kind}`] = { w: 1500, h: 1000, cam: [4.4, 2.3, 5.4], at: [0.08, 0.52, 0], fov: 14.5, r: 2, bikes: [{ kind, color: C[i], steer: 0.35, crank: 1.9, stand: 1, lean: kind === 'city' ? 0 : 0.15 }] }; sheets[`bike-rear-${kind}`] = { w: 1500, h: 1000, cam: [-4.4, 2.0, -5.2], at: [0.08, 0.52, 0], fov: 14.5, r: 2, bikes: [{ kind, color: C[i], steer: -0.2, crank: 0.6, stand: 0 }] }; }
for (const l of [0, 1, 2]) sheets[`lod-${l}`] = { ...side, lod: l, bikes: row(() => ({})) };
for (const [i, kind] of K.entries()) {
  const v = [1, 0, 8][i], seat = (x, a, more = {}) => ({ kind, color: C[i], x, v, crank: a * D, ...more });
  sheets[`ride-${kind}`] = { w: 1920, h: 760, cam: [0, 1.2, 26], at: [0, 0.85, 0], fov: 3.9, r: 5, bikes: [0, 90, 180, 270].map((a, k) => seat((k - 1.5) * 1.55, a)) };
  sheets[`ride-${kind}-front`] = { w: 1920, h: 860, cam: [24, 2.2, 0], at: [0, 0.9, 0], fov: 4.4, r: 5, bikes: [{ yaw: 0 }, { yaw: 35 * D }, { yaw: 90 * D }, { yaw: 150 * D }, { yaw: 215 * D }].map((m, k) => ({ ...seat(0, 60 + k * 70, m), z: (k - 2) * -1.45 })) };
  sheets[`stand-${kind}`] = { w: 1920, h: 860, cam: [8, 2.4, 24], at: [0, 0.9, 0], fov: 4.6, r: 5, bikes: [0, 1, 2, 3].map((k) => seat((k - 1.5) * 1.6, 30 + k * 90, { ride: { stand: 1 }, lean: (k % 2 ? 1 : -1) * 0.08 })) };
  sheets[`stop-${kind}`] = { w: 1920, h: 860, cam: [18, 2.4, -16], at: [0, 0.8, 0], fov: 4.6, r: 5, bikes: [0, 0.35, 0.7, 1].map((u, k) => ({ ...seat(0, 90), x: (k - 1.5) * -1.1, z: (k - 1.5) * 1.2, ride: { foot: u }, lean: u * 0.1, steer: u * 0.1 })) };
  sheets[`mount-${kind}`] = { w: 1920, h: 760, cam: [-10, 2.6, -24], at: [0, 0.9, 0], fov: 5.6, r: 7, bikes: Array.from({ length: 7 }, (_, k) => seat((k - 3) * 1.55 * -1, 90, { ride: { on: k / 6 }, stand: k < 2 ? 1 : 0, lean: 0.06 })) };
  sheets[`mount-${kind}-front`] = { ...sheets[`mount-${kind}`], cam: [24, 2.6, -8], bikes: Array.from({ length: 7 }, (_, k) => ({ ...seat(0, 90, { ride: { on: k / 6 }, stand: k < 2 ? 1 : 0, lean: 0.06 }), z: (k - 3) * 1.35 })) };
}
sheets['corner'] = { w: 1920, h: 900, cam: [20, 3, 3], at: [0, 0.8, 0], fov: 5, r: 5, bikes: K.map((kind, i) => ({ kind, color: C[i], z: (i - 1) * 2, v: [3, 5, 10][i], lean: (i === 1 ? 1 : -1) * 0.42, steer: (i === 1 ? 1 : -1) * 0.07, crank: i === 1 ? 0 : 3.14 })) };
sheets['everybody'] = { w: 1920, h: 1000, cam: [0, 2, 26], at: [0, 0.9, 0], fov: 7.3, r: 7, bikes: Array.from({ length: 12 }, (_, v) => ({ kind: K[v % 3], color: C[v % 3], v, x: ((v % 6) - 2.5) * 1.75, z: v < 6 ? 0 : -3, y: 0, crank: v * 0.9 })) };
sheets['hands'] = { w: 1920, h: 700, cam: [3.4, 2.1, 5], at: [0.35, 1.0, 0], fov: 20, r: 3, bikes: K.map((kind, i) => ({ kind, color: C[i], v: [1, 0, 8][i], x: (i - 1) * 1.05 + 0.2, z: (i - 1) * -0.75, crank: 1 })) };
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 900))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) console.log(' ', m.type(), m.text().slice(0, 900)); });
  await p.route(/bikes-preview\.html/, (r) => r.fulfill({ contentType: 'text/html', body: '<body><script type=module src="/tools/bicycle/preview.js"></script>' }));
  await p.goto(`http://localhost:${PORT}/bikes-preview.html`); await p.waitForFunction('window.ready', null, { timeout: 120000 });
  const X = +(process.env.SCALE ?? 1);
  for (const [k, o] of Object.entries(sheets)) if (only.test(k)) { const r = await p.evaluate((o) => shot(o), { ...o, w: o.w * X, h: o.h * X }); writeFileSync(`${out}/${k}.png`, Buffer.from(r.url.split(',')[1], 'base64')); console.log(k, JSON.stringify(r.stats)); }
} finally { await b.close(); await srv.close(); }
