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
const K = ['city', 'road', 'trail', 'moto'], C = [0x3b6f6a, 0xb3202a, 0xd9791a, 0xc4161c], D = Math.PI / 180, sheets = {};
const side = { w: 1920, h: 640, cam: [0, 1.0, 24], at: [0, 0.55, 0], fov: 3.3, r: 4 }, row = (f) => K.slice(0, 3).map((kind, i) => ({ kind, color: C[i], x: (i - 1) * 2.0, stand: 1, crank: 1.2, ...f(kind, i) }));
sheets['bikes-side'] = { ...side, bikes: row(() => ({})) };
sheets['bikes-left'] = { ...side, cam: [0, 1.0, -24], bikes: row(() => ({})) };
for (const [i, kind] of K.entries()) { sheets[`bike-${kind}`] = { w: 1500, h: 1000, cam: [4.4, 2.3, 5.4], at: [0.08, 0.52, 0], fov: 14.5, r: 2, bikes: [{ kind, color: C[i], steer: 0.35, crank: 1.9, stand: 1, lean: kind === 'city' ? 0 : 0.15 }] }; sheets[`bike-rear-${kind}`] = { w: 1500, h: 1000, cam: [-4.4, 2.0, -5.2], at: [0.08, 0.52, 0], fov: 14.5, r: 2, bikes: [{ kind, color: C[i], steer: -0.2, crank: 0.6, stand: 0 }] }; }
for (const l of [0, 1, 2]) sheets[`lod-${l}`] = { ...side, lod: l, bikes: row(() => ({})) };
for (const [i, kind] of K.entries()) {
  const v = [1, 0, 8, 0][i], seat = (x, a, more = {}) => ({ kind, color: C[i], x, v, crank: a * D, ...more });
  sheets[`ride-${kind}`] = { w: 1920, h: 760, cam: [0, 1.2, 26], at: [0, 0.85, 0], fov: 3.9, r: 5, bikes: [0, 90, 180, 270].map((a, k) => seat((k - 1.5) * 1.55, a)) };
  sheets[`ride-${kind}-front`] = { w: 1920, h: 860, cam: [24, 2.2, 0], at: [0, 0.9, 0], fov: 4.4, r: 5, bikes: [{ yaw: 0 }, { yaw: 35 * D }, { yaw: 90 * D }, { yaw: 150 * D }, { yaw: 215 * D }].map((m, k) => ({ ...seat(0, 60 + k * 70, m), z: (k - 2) * -1.45 })) };
  sheets[`stand-${kind}`] = { w: 1920, h: 860, cam: [8, 2.4, 24], at: [0, 0.9, 0], fov: 4.6, r: 5, bikes: [0, 1, 2, 3].map((k) => seat((k - 1.5) * 1.6, 30 + k * 90, { ride: { stand: 1 }, lean: (k % 2 ? 1 : -1) * 0.08 })) };
  sheets[`stop-${kind}`] = { w: 1920, h: 860, cam: [5, 2.4, -24], at: [0, 0.85, 0], fov: 4.8, r: 5, bikes: [0, 0.35, 0.7, 1].map((u, k) => ({ ...seat(0, 90), x: (k - 1.5) * -1.65, z: 0, ride: { foot: u }, lean: u * 0.1, steer: u * 0.1 })) };
  sheets[`mount-${kind}`] = { w: 1920, h: 760, cam: [-10, 2.6, -24], at: [0, 0.9, 0], fov: 5.6, r: 7, bikes: Array.from({ length: 7 }, (_, k) => seat((k - 3) * 1.55 * -1, 90, { ride: { on: k / 6 }, stand: k < 2 ? 1 : 0, lean: 0.06 })) };
  sheets[`mount-${kind}-front`] = { ...sheets[`mount-${kind}`], cam: [24, 2.6, -8], bikes: Array.from({ length: 7 }, (_, k) => ({ ...seat(0, 90, { ride: { on: k / 6 }, stand: k < 2 ? 1 : 0, lean: 0.06 }), z: (k - 3) * 1.35 })) };
}
sheets['moto'] = { w: 1900, h: 1100, cam: [0, 1.3, 9], at: [0, 0.6, 0], fov: 14, r: 2, bikes: [{ kind: 'moto', color: C[3], crank: 1.57 }] };
sheets['moto-left'] = { ...sheets['moto'], cam: [0, 1.3, -9] };
sheets['moto-race'] = { w: 1900, h: 1000, cam: [7, 1.6, 7], at: [0, 0.8, 0], fov: 22, r: 5, bikes: [0, 5, 10].map((v, i) => ({ kind: 'moto', color: [0xc4161c, 0x1c5fc4, 0x1a1c20][i], v, x: 0.6 - i * 0.7, z: (1 - i) * 1.5, crank: 1.57, lean: [0, 0.35, 0.62][i], steer: [0, 0.05, 0.06][i], ...(i === 0 ? { stunt: { tilt: 0.55, wheel1: 'back' } } : {}) })) };
sheets['corner'] = { w: 1920, h: 900, cam: [20, 3, 3], at: [0, 0.8, 0], fov: 8.4, r: 5, bikes: K.slice(0, 3).map((kind, i) => ({ kind, color: C[i], z: (i - 1) * 2, v: [3, 5, 10][i], lean: (i === 1 ? 1 : -1) * 0.42, steer: (i === 1 ? 1 : -1) * 0.07, crank: i === 1 ? 0 : 3.14 })) };
sheets['everybody'] = { w: 1920, h: 1000, cam: [0, 2, 26], at: [0, 0.9, 0], fov: 7.3, r: 7, bikes: Array.from({ length: 12 }, (_, v) => ({ kind: K[v % 3], color: C[v % 3], v, x: ((v % 6) - 2.5) * 1.75, z: v < 6 ? 0 : -3, y: 0, crank: v * 0.9 })) };
sheets['hands'] = { w: 1920, h: 700, cam: [3.4, 2.1, 5], at: [0.35, 1.0, 0], fov: 20, r: 3, bikes: K.slice(0, 3).map((kind, i) => ({ kind, color: C[i], v: [1, 0, 8][i], x: (i - 1) * 1.05 + 0.2, z: (i - 1) * -0.75, crank: 1 })) };
const S0 = { squat: 0, back: 0, free: 0, fly: 0, aside: 0 }, act = (x, y, stunt, pose, more = {}, stand = 1) => (kind, i) => ({ kind, color: C[i], v: [1, 0, 8][i], x, y, crank: Math.PI / 2, stunt, ride: { stand, stunt: { ...S0, ...pose } }, ...more });
const ACTS = [act(-4.6, 0, {}, { squat: 1 }), act(-2.9, 0, { tilt: 0.62, wheel1: 'back' }, { back: 0.25 }, {}, 0), act(-1.1, 0, { tilt: -0.6, wheel1: 'front' }, { back: 1 }), act(0.8, 0.95, {}, { free: 1, squat: 0 }), act(2.9, 0.95, {}, { fly: 1 }), act(4.8, 0.95, { whip: 1.15 }, { aside: 1 }, { steer: 0.4 })];
const FLIPS = [0.7, 1.8, 3.1, 4.6, 5.7].map((f, i) => act(-4.2 + i * 2.1, 0.5 + 0.55 * Math.sin(((i + 0.7) / 5) * Math.PI), { flip: f }, { squat: 1 }));
for (const [i, kind] of K.entries()) { sheets[`stunts-${kind}`] = { w: 1920, h: 640, cam: [0, 1.6, 24], at: [0, 1.15, 0], fov: 9.4, r: 7, bikes: ACTS.map((f) => f(kind, i)) }; sheets[`stunts-${kind}-front`] = { ...sheets[`stunts-${kind}`], cam: [16, 3.2, 18] }; sheets[`flip-${kind}`] = { ...sheets[`stunts-${kind}`], bikes: FLIPS.map((f) => f(kind, i)) }; }
sheets.kicker = { w: 1600, h: 800, cam: [-6, 2.6, 7], at: [1.3, 0.7, 0], fov: 26, r: 6, ramps: [{ x: 0, z: 0, yaw: 0 }, { x: 3, z: -3.4, yaw: Math.PI * 0.8 }], bikes: [{ kind: 'trail', color: C[2], v: 8, x: 1.75, z: 0, y: 0.47, pitch: 0.42, crank: Math.PI / 2, ride: { stand: 1, stunt: { ...S0, squat: 0.5 } } }] };
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 900))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) console.log(' ', m.type(), m.text().slice(0, 900)); });
  await p.route(/bikes-preview\.html/, (r) => r.fulfill({ contentType: 'text/html', body: '<body><script type=module src="/tools/bicycle/preview.js"></script>' }));
  await p.goto(`http://localhost:${PORT}/bikes-preview.html`); await p.waitForFunction('window.ready', null, { timeout: 120000 });
  const X = +(process.env.SCALE ?? 1);
  for (const [k, o] of Object.entries(sheets)) if (only.test(k)) { const r = await p.evaluate((o) => shot(o), { ...o, w: o.w * X, h: o.h * X }); writeFileSync(`${out}/${k}.png`, Buffer.from(r.url.split(',')[1], 'base64')); console.log(k, JSON.stringify(r.stats)); }
} finally { await b.close(); await srv.close(); }
