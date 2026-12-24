// Pictures of the hotels and palms of Halstead Sands without the game round them: node tools/seafront-preview.mjs <out> x,y,z,lx,ly,lz,name[,night] ...   (u, y, v of the terminus)
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs';
const root = fileURLToPath(new URL('../', import.meta.url)), [,, out, ...views] = process.argv, PORT = +(process.env.PORT ?? 5351), { chromium } = createRequire(process.env.PW ?? '/opt/node22/lib/node_modules/')('playwright'); fs.mkdirSync(out, { recursive: true });
const srv = await createServer({ root, cacheDir: out + '/.vite', logLevel: 'error', resolve: { dedupe: ['three'] }, optimizeDeps: { include: ['three', 'three/tsl', 'three/webgpu'] }, server: { port: PORT, strictPort: true, hmr: false, watch: null, fs: { strict: false } } }); await srv.listen();
const b = await chromium.launch({ channel: 'chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 600), e.stack?.slice(0, 400)));
  await p.route(/front-preview\.html/, (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"><script type=module src="/tools/preview/seafront.js"></script>' })); await p.goto(`http://localhost:${PORT}/front-preview.html`); await Promise.race([p.waitForFunction('window.ready', null, { timeout: 50000 }), new Promise((_, no) => p.once('pageerror', no))]); console.log(await p.evaluate(() => JSON.stringify(ready)));
  for (const v of views) { const a = v.split(','); await p.evaluate(([e, n]) => look(e, n), [a.slice(0, 6).map(Number), a[7] === 'night']); await p.screenshot({ path: `${out}/${a[6]}.jpg`, type: 'jpeg', quality: 88 }); }
} finally { await b.close(); await srv.close(); }
