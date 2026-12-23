// Does the built game LIVE? node play-gate.mjs <url with ?debug> [webgl|webgpu] [limit seconds, 300]. Exit 0 only if every check passed. PLAYWRIGHT=module path.
// smoke-boot.mjs and webgpu-check.mjs pass on a build whose frameBody returns at once (session 2); this one must not.
import { inflateSync } from 'node:zlib';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const [url, gpu = 'webgl', limit = '300'] = process.argv.slice(2), t0 = Date.now(), end = t0 + limit * 1000, sec = () => ((Date.now() - t0) / 1000).toFixed(0);
const args = gpu === 'webgpu'
  ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']   // the flags of tools/webgpu-check.mjs
  : ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'];
const b = await chromium.launch({ channel: 'chromium', headless: true, args, env: gpu === 'webgpu' ? process.env : { ...process.env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' } });
const page = await b.newPage({ viewport: { width: 480, height: 270 } }), errors = [], ok = {}, note = {};
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && /frame error|GPUValidation|Uncaptured|district not loaded/i.test(m.text())) errors.push(m.text().slice(0, 200)); });
page.on('crash', () => errors.push('page crash'));
/* WebGPU has no swap chain in headless Chromium: hand the game an ordinary texture (as tools/webgpu-check.mjs does), read the picture back from it. A picture that is not constant proves that something was drawn. */
if (gpu === 'webgpu') await page.addInitScript(() => {
  const C = GPUCanvasContext.prototype; C.configure = function (c) { this.__c = c; }; C.getConfiguration = function () { return this.__c; };
  C.getCurrentTexture = function () { const c = this.canvas, d = this.__c.device; if (!this.__t || this.__t.width !== c.width || this.__t.height !== c.height) { this.__t?.destroy(); this.__t = d.createTexture({ size: [c.width, c.height], format: this.__c.format, usage: 0x10 | 0x1 | 0x4 }); } window.__tex = this.__t; window.__dev = d; return this.__t; };
  const R = GPUAdapter.prototype.requestDevice; GPUAdapter.prototype.requestDevice = async function (...a) { const d = await R.apply(this, a); d.addEventListener('uncapturederror', (e) => console.error('GPUValidation ' + e.error.message)); d.lost.then((i) => console.error('Uncaptured: device lost ' + i.message)); return d; };
});
const readTexture = async () => {
  const x = window.__tex, d = window.__dev; if (!x) return { colours: 0, spread: 0 };
  const row = Math.ceil(x.width * 4 / 256) * 256, u = d.createBuffer({ size: row * x.height, usage: 1 | 8 }), e = d.createCommandEncoder();
  e.copyTextureToBuffer({ texture: x }, { buffer: u, bytesPerRow: row }, [x.width, x.height]); d.queue.submit([e.finish()]); await u.mapAsync(1);
  const p = new Uint8Array(u.getMappedRange()), seen = new Set(); let s = 0, q = 0;
  for (let y = 0; y < x.height; y++) for (let k = 0; k < x.width; k++) { const i = y * row + k * 4; seen.add((p[i] >> 3) << 10 | (p[i + 1] >> 3) << 5 | p[i + 2] >> 3); const l = (p[i] + p[i + 1] + p[i + 2]) / 3; s += l; q += l * l; }
  const n = x.width * x.height; return { colours: seen.size, spread: Math.sqrt(q / n - (s / n) ** 2) };
};
/* every read has its own time limit: a page too busy to answer is not a pass */
const ask = (f) => Promise.race([page.evaluate(f).catch(() => null), new Promise((r) => setTimeout(() => r(null), gpu === 'webgpu' ? 240000 : 60000))]);
const until = async (f, good) => { let v = null; while (Date.now() < end) { v = await ask(f); if (v !== null && good(v)) return [true, v]; await new Promise((r) => setTimeout(r, 1000)); } return [false, v]; };
const state = () => ({ x: window.car.x, z: window.car.z, frames: window.__perf().frames.length, draws: window.renderer.info.render.drawCalls,
  traffic: window.__traffic().cars.map((c) => [c.x, c.z]) });
function look(buf) {                                               // PNG -> number of colours (5 bits a channel) and spread of brightness
  let o = 8, w = 0, h = 0, bpp = 3; const id = [];
  while (o < buf.length) { const n = buf.readUInt32BE(o), t = buf.toString('ascii', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bpp = d[9] === 6 ? 4 : 3; } else if (t === 'IDAT') id.push(d); o += 12 + n; }
  const raw = inflateSync(Buffer.concat(id)), S = w * bpp, out = Buffer.alloc(S * h), seen = new Set(); let p = 0, s = 0, q = 0;
  for (let y = 0; y < h; y++) { const f = raw[p++]; for (let x = 0; x < S; x++) { const i = y * S + x, a = x >= bpp ? out[i - bpp] : 0, u = y ? out[i - S] : 0, c = x >= bpp && y ? out[i - S - bpp] : 0; let v = raw[p++];
    if (f === 1) v += a; else if (f === 2) v += u; else if (f === 3) v += (a + u) >> 1; else if (f === 4) { const A = Math.abs(u - c), B = Math.abs(a - c), C = Math.abs(a + u - 2 * c); v += A <= B && A <= C ? a : B <= C ? u : c; } out[i] = v & 255; } }
  for (let i = 0; i < out.length; i += bpp) { seen.add((out[i] >> 3) << 10 | (out[i + 1] >> 3) << 5 | out[i + 2] >> 3); const l = (out[i] + out[i + 1] + out[i + 2]) / 3; s += l; q += l * l; }
  const n = w * h; return { colours: seen.size, spread: Math.sqrt(q / n - (s / n) ** 2) };
}
try {
  await page.goto(url, { waitUntil: 'load', timeout: limit * 1000 });
  [ok.booted, note.chunks] = await until(() => (document.getElementById('boot') ? 0 : window._world?.chunks?.size ?? 0), (n) => n >= 4);
  note.ready = sec() + ' s';
  if (ok.booted) {
    const a = await ask(state); [ok.frames, note.frames] = await until(state, (s) => a && s.frames >= a.frames + 5); note.frames = [a?.frames, note.frames?.frames];
    if (gpu !== 'webgpu') { let d = 0; for (let i = 0; i < 5; i++) d = Math.max(d, (await ask(state))?.draws ?? 0); note.draws = d; ok.drawn = d >= 100; }
    if (gpu !== 'webgpu') {   // a key press can stall for minutes under software WebGPU: driving and traffic are the WebGL job's part
    const c0 = await ask(state); await page.keyboard.press('Enter'); await page.keyboard.down('w');
    [ok.drives, note.moved] = await until(() => ({ x: window.car.x, z: window.car.z }), (s) => c0 && Math.hypot(s.x - c0.x, s.z - c0.z) > 1); note.moved = c0 && note.moved ? +Math.hypot(note.moved.x - c0.x, note.moved.z - c0.z).toFixed(2) : null;
    await page.keyboard.up('w');
    const c1 = await ask(state), went = c0 && c1 ? c1.traffic.filter((q, i) => c0.traffic[i] && Math.hypot(q[0] - c0.traffic[i][0], q[1] - c0.traffic[i][1]) > 0.5).length : 0; note.trafficMoved = `${went} of ${c1?.traffic.length}`; ok.traffic = went >= 3;
    }
    // last: with the picture taken first, the next key press never returned under the software renderer
    if (gpu === 'webgpu') note.picture = await ask(readTexture) ?? { colours: 0, spread: 0 }; else {
    await page.addStyleTag({ content: 'body > *:not(#gl) { visibility: hidden !important } #gl { visibility: visible !important }' });
    const p = look(await page.screenshot({ type: 'png', timeout: 90000 })); note.picture = p; }
    ok.picture = note.picture.colours >= 200 && note.picture.spread >= 12;
  }
} catch (e) { errors.push('harness: ' + e.message.slice(0, 200)); }
ok.noErrors = !errors.length;
const need = ['booted', 'frames', 'picture', ...(gpu === 'webgpu' ? [] : ['drawn', 'drives', 'traffic']), 'noErrors'], bad = need.filter((k) => ok[k] !== true);   // a check that never ran is a failure
console.log(`${bad.length ? 'PLAY FAIL: ' + bad.join(', ') : 'PLAY PASS'} in ${sec()} s ${JSON.stringify(note)} ${errors.slice(0, 2).join(' | ')}`);
await b.close(); process.exit(bad.length ? 1 : 0);
