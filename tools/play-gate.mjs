// Does the BUILT game live? Starts it in a browser without a GPU (software) and fails unless frames advance, something is drawn,
// the picture is not blank, the car moves when W is held, the traffic moves, and every file it asks for comes. A check that did not run is a failure.
//   node tools/play-gate.mjs [--webgpu] [folder, dist] [more folders to look in]        exit 0 = pass
// --webgpu: frames and picture on the WebGPU backend, no driving (a key press can stall for minutes there). Run it ALONE on its
// machine: beside other browsers it failed a sound build. One try; a failure stays a failure.
// smoke-boot.mjs passes a build whose frame loop returns at once (audit 7-03); this one must not. How it was proved: docs/RELEASE.md.
// It says nothing about frame rate, looks, real graphics drivers, or a camera or display that stands still.
import http from 'node:http';
import { buildProblems } from './build-check.mjs';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const NEED = { webgl: ['booted', 'frames', 'drawn', 'picture', 'drives', 'traffic', 'files', 'noErrors'], webgpu: ['booted', 'backend', 'frames', 'picture', 'files', 'noErrors'] };
/** The verdict alone, so that a test can hold it. */
export const failed = (ok, gpu = 'webgl') => NEED[gpu].filter((k) => ok?.[k] !== true);

/** What the game writes when a model, building, prop, texture or person did not come. A sound build writes none of these; frame-time, driver and adapter notes are not among them. */
export const LOST = /^(?!\[lag\]|\[\.WebGL)(.*(no asset named|unavailable|failed|could not|not loaded|unexpected (token|end)|no part|no lot for|district not)|(asset|texture|ktx2:|kit building|kit buildings:|hero skin|vendor car|vendor cars:|tree models:|street people|street walker|character|landmark|skyline|lift bridge|showroom|tokyo tower|tokyo towers:|industrial:|terraces:|base|ultra)\b)/i;
/** Everything models/manifest.json and textures/library.json name must be there and not empty, asked for in this short drive or not. */
export function missing(roots) {
  const read = (f) => { for (const r of roots) if (existsSync(join(r, f))) return JSON.parse(readFileSync(join(r, f), 'utf8')); return null; };
  const there = (f) => roots.some((r) => { try { return statSync(join(r, f)).size > 0; } catch { return false; } });
  try {
    const m = Object.values(read('models/manifest.json')?.assets ?? {}).flatMap((a) => [a.url, ...(a.lods ?? [])]), t = Object.values(read('textures/library.json')?.materials ?? {}).flatMap((a) => [a.albedo, a.orm, a.normal]).filter(Boolean);
    if (!m.length || !t.length) return ['models/manifest.json or textures/library.json names nothing'];
    return [...new Set([...m, ...t])].filter((f) => typeof f !== 'string' || !there(f));
  } catch (e) { return [`the lists cannot be read: ${e.message}`]; }
}

function serve(roots) {
  const server = http.createServer((q, r) => {
    const path = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    for (const root of roots) {
      const f = join(root, path === '/' ? 'index.html' : path); let s = null; try { s = statSync(f); } catch { /* next folder */ }
      if (s?.isFile()) { r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'content-length': s.size }); return createReadStream(f).pipe(r); }
    }
    r.writeHead(404); r.end();
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

export async function play(roots, { gpu = 'webgl', limit = gpu === 'webgpu' ? 1200 : 600, log = () => {} } = {}) {
  const own = new URL('./browser/node_modules/playwright/index.mjs', import.meta.url);
  const { chromium } = await import(process.env.PLAYWRIGHT || (existsSync(own) ? own.href : 'playwright'));
  const t0 = Date.now(), end = t0 + limit * 1000, sec = () => Math.round((Date.now() - t0) / 1000), ok = {}, note = {}, errors = []; let closing = false;
  const gone = [...missing(roots), ...buildProblems(roots)]; ok.files = !gone.length; if (gone.length) return { bad: failed(ok, gpu), note: { missing: gone.length }, errors: gone.slice(0, 5), seconds: 0 };
  const server = await serve(roots); let browser = null;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    browser = await chromium.launch({ channel: 'chromium', headless: true, args: gpu === 'webgpu'
      ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
      : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
    page.on('pageerror', (e) => errors.push(e.message)); page.on('crash', () => errors.push('the page crashed'));
    page.on('console', (m) => { if (m.type() === 'error' && /frame error|district not loaded|GPU fault/i.test(m.text())) errors.push(m.text().slice(0, 200)); });
    /* nothing the game asks for may be missing: a city without its people drove, and passed (audit 8, R5) */
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${new URL(r.url()).pathname}`); });
    page.on('requestfailed', (r) => { if (!closing) errors.push(`not loaded: ${r.url().slice(0, 150)} ${r.failure()?.errorText ?? ''}`); });
    page.on('console', (m) => { if (['warning', 'error'].includes(m.type()) && LOST.test(m.text())) errors.push(m.text().slice(0, 200)); });
    const ask = (f) => Promise.race([page.evaluate(f).catch(() => null), wait(gpu === 'webgpu' ? 400000 : 90000).then(() => null)]);   // a page that does not answer is not a pass
    const until = async (f, good) => { let v = null; while (Date.now() < end && !errors.length) { v = await ask(f); if (v !== null && good(v)) return [true, v]; await wait(500); } return [false, v]; };
    /* headless Chromium has no swap chain for WebGPU: hand the game an ordinary texture instead, and read the picture back from it */
    if (gpu === 'webgpu') await page.addInitScript(() => {
      const C = GPUCanvasContext.prototype; C.configure = function (c) { this.__c = c; }; C.getConfiguration = function () { return this.__c; };
      C.getCurrentTexture = function () { const c = this.canvas, d = this.__c.device; if (!this.__t || this.__t.width !== c.width || this.__t.height !== c.height) { this.__t?.destroy(); this.__t = d.createTexture({ size: [c.width, c.height], format: this.__c.format, usage: 0x10 | 0x1 | 0x4 }); } window.__tex = this.__t; window.__dev = d; return this.__t; };
      const R = GPUAdapter.prototype.requestDevice; GPUAdapter.prototype.requestDevice = async function (...a) { const d = await R.apply(this, a); d.addEventListener('uncapturederror', (e) => console.error('GPU fault: ' + e.error.message)); d.lost.then((i) => console.error('GPU fault: device lost, ' + i.message)); return d; };
    });
    const texture = async () => {
      const x = window.__tex, d = window.__dev; if (!x) return { colours: 0, spread: 0 };
      const row = Math.ceil(x.width * 4 / 256) * 256, u = d.createBuffer({ size: row * x.height, usage: 1 | 8 }), e = d.createCommandEncoder();
      e.copyTextureToBuffer({ texture: x }, { buffer: u, bytesPerRow: row }, [x.width, x.height]); d.queue.submit([e.finish()]); await u.mapAsync(1);
      const p = new Uint8Array(u.getMappedRange()), seen = new Set(), n = x.width * x.height; let s = 0, q = 0;
      for (let y = 0; y < x.height; y++) for (let k = 0; k < x.width; k++) { const i = y * row + k * 4; seen.add((p[i] >> 3) << 10 | (p[i + 1] >> 3) << 5 | p[i + 2] >> 3); const l = (p[i] + p[i + 1] + p[i + 2]) / 3; s += l; q += l * l; }
      return { colours: seen.size, spread: Math.round(Math.sqrt(Math.max(0, q / n - (s / n) ** 2))) };
    };
    const state = () => ({ x: window.car.x, z: window.car.z, frames: window.__perf().frames.length, draws: window.renderer.info.render.drawCalls, cars: window.__traffic().cars.map((c) => [c.x, c.z]) });
    /* read in the same turn as the game's own frame: a WebGL canvas is empty afterwards */
    const picture = () => new Promise((done) => requestAnimationFrame(() => {
      const c = document.createElement('canvas'), w = c.width = 160, h = c.height = 90, g = c.getContext('2d'); g.drawImage(document.getElementById('gl'), 0, 0, w, h);
      const p = g.getImageData(0, 0, w, h).data, seen = new Set(); let s = 0, q = 0;
      for (let i = 0; i < p.length; i += 4) { seen.add((p[i] >> 3) << 10 | (p[i + 1] >> 3) << 5 | p[i + 2] >> 3); const l = (p[i] + p[i + 1] + p[i + 2]) / 3; s += l; q += l * l; }
      done({ colours: seen.size, spread: Math.round(Math.sqrt(Math.max(0, q / (w * h) - (s / (w * h)) ** 2))) });
    }));
    await page.goto(`http://127.0.0.1:${server.address().port}/?quality=low${gpu === 'webgl' ? '&webgl' : ''}&nowarm&debug&nodrs${gpu === 'webgl' ? '&res=1' : ''}`, { waitUntil: 'load', timeout: limit * 1000 });
    [ok.booted, note.chunks] = await until(() => (document.getElementById('boot') ? 0 : window._world?.chunks?.size ?? 0), (n) => n >= 4);
    note.ready = sec(); log(`started: ${ok.booted}, ${note.ready} s`);
    if (ok.booted) {
      ok.backend = await ask(() => window.renderer.backend.isWebGPUBackend === true) === (gpu === 'webgpu');   // a silent fall back to WebGL would test nothing
      const a = await ask(state); let s;
      [ok.frames, s] = await until(state, (v) => a && v.frames >= a.frames + 5); note.frames = s && a ? s.frames - a.frames : null; log(`frames: ${ok.frames}, ${sec()} s`);
      if (gpu === 'webgl') { note.draws = 0; for (let i = 0; i < 5; i++) note.draws = Math.max(note.draws, (await ask(state))?.draws ?? 0); ok.drawn = note.draws >= 100; }
      [ok.picture, note.picture] = ok.frames ? await until(gpu === 'webgpu' ? texture : picture, () => true) : [false, null];
      ok.picture = ok.picture && note.picture.colours >= 200 && note.picture.spread >= 12; log(`picture: ${ok.picture}, ${sec()} s`);
      if (gpu === 'webgl') {
      const from = await ask(state), gone = (v) => (from && v ? Math.hypot(v.x - from.x, v.z - from.z) : 0);
      note.rolled = +(Math.hypot((from?.x ?? NaN) - (a?.x ?? NaN), (from?.z ?? NaN) - (a?.z ?? NaN))).toFixed(2);   // before any key
      if (ok.frames && from) {
        await page.keyboard.press('Enter'); await page.keyboard.down('w');
        [ok.drives, s] = await until(state, (v) => gone(v) > 1); note.moved = +gone(s).toFixed(2); ok.drives = ok.drives && note.rolled < 0.3;
        await page.keyboard.up('w');
        note.traffic = s ? s.cars.filter((q, i) => from.cars[i] && Math.hypot(q[0] - from.cars[i][0], q[1] - from.cars[i][1]) > 0.5).length : 0; ok.traffic = note.traffic >= 3;
      }
      }
    }
  } catch (e) { errors.push('harness: ' + e.message.slice(0, 300)); } finally { closing = true; await browser?.close().catch(() => {}); server.close(); server.closeAllConnections?.(); }
  ok.noErrors = !errors.length;
  return { bad: failed(ok, gpu), note, errors, seconds: sec() };
}

if (process.argv[1] && import.meta.url.endsWith('/' + process.argv[1].split('/').pop())) {
  const a = process.argv.slice(2), dirs = a.filter((x) => x !== '--webgpu');
  const r = await play(dirs.length ? dirs : ['dist'], { gpu: a.includes('--webgpu') ? 'webgpu' : 'webgl', log: (t) => console.log('  ' + t) });
  console.log(`${r.bad.length ? 'PLAY FAIL: ' + r.bad.join(', ') : 'PLAY PASS'} in ${r.seconds} s ${JSON.stringify(r.note)} ${r.errors.slice(0, 2).join(' | ')}`);
  process.exit(r.bad.length ? 1 : 0);
}
