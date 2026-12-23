/* One browser that stays open: boots the patched game once, then takes small orders over HTTP (picture scripts are quick, a boot is minutes).
   node server.mjs <game url> <port> [software: swiftshader|llvmpipe]      POST /eval  body = JS, run in the page; the answer comes back as JSON
   POST /pic?file=x.jpg&q=0.9   body = JS that draws; the canvas is saved right after it. GET /log */
import http from 'node:http'; import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [url, port = '4300', soft = 'swiftshader'] = process.argv.slice(2), W = +(process.env.W ?? 1280), H = +(process.env.H ?? 720), log = [], t0 = Date.now(), say = (s) => { log.push(`${((Date.now() - t0) / 1000).toFixed(0)}s ${s}`); console.log(log.at(-1)); };
const args = soft === 'webgpu' ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : soft === 'llvmpipe' ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const b = await chromium.launch({ channel: 'chromium', headless: true, args, env: soft === 'llvmpipe' ? { ...process.env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' } : process.env });
const page = await b.newPage({ viewport: { width: W, height: H } }), seen = new Map();
page.on('pageerror', (e) => say('PAGEERR ' + e.message.slice(0, 400)));
page.on('console', (m) => { const t = m.text(), k = t.slice(0, 120); if (!['error', 'warning'].includes(m.type())) return; seen.set(k, (seen.get(k) ?? 0) + 1); if (seen.get(k) === 1 && seen.size < 80) say(m.type() + ' ' + t.slice(0, 900)); });
await page.addInitScript(() => { localStorage.setItem('hb.first.off', '1'); });
await page.addInitScript(() => {          // the clock can be taken over, so that waiting for streaming costs frames, not minutes
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), q = []; let on = false, vt = 0, drift = 0;
  performance.now = () => (on ? vt + (drift = Math.min(drift + 0.0002, 12)) : now()); window.requestAnimationFrame = (cb) => (on ? q.push(cb) : raf(cb));
  window.__hold = () => { vt = now(); on = true; }; window.__step = (ms) => { vt += ms; drift = 0; for (const cb of q.splice(0)) cb(vt); };
});
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); let body = ''; for await (const c of req) body += c;
  try {
    if (u.pathname === '/log') return res.end(log.join('\n') + '\n');
    if (u.pathname === '/quit') { res.end('bye\n'); await b.close(); process.exit(0); }
    const t = Date.now(), r = await page.evaluate(async ([js, pic, q]) => { const v = await (0, eval)(`(async()=>{${js}\n})()`); if (!pic) return { v }; const c = document.getElementById('gl') ?? document.querySelector('canvas'); return { v, pic: c.toDataURL(pic, q) }; }, [body, u.pathname === '/pic' ? (u.searchParams.get('file').endsWith('png') ? 'image/png' : 'image/jpeg') : null, +(u.searchParams.get('q') ?? 0.95)]);
    if (r.pic) fs.writeFileSync(u.searchParams.get('file'), Buffer.from(r.pic.split(',')[1], 'base64'));
    res.end(JSON.stringify({ ms: Date.now() - t, v: r.v }) + '\n');
  } catch (e) { res.statusCode = 500; res.end('ERR ' + e.message.slice(0, 1500) + '\n'); }
}).listen(+port);
await page.goto(url, { waitUntil: 'commit', timeout: 300000 }); say('open');
