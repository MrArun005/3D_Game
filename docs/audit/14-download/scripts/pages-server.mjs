/** A stand-in for GitHub Pages on localhost, with a slow line in front of it.
 *  node pages-server.mjs <dist> <port> [mbit=0 (no limit)] [rttMs=0] [log.jsonl]
 *  Copied from the live site's own headers (raw/live-headers.txt): served under /nightfall-drive/, HTTP/2, gzip only,
 *  gzip on html js json css wasm glb bin svg, max-age=600, weak ETags, 206 on Range.
 *  The line: one bucket for the whole server (a player has one line), first byte after one RTT, 3 RTT more for a new connection.
 *  Not modelled: TCP slow start, loss, jitter. Real first seconds are a little slower than this. */
import http2 from 'node:http2'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process'; import os from 'node:os';
const [dist, port, mbit = 0, rtt = 0, log] = process.argv.slice(2), PRE = '/nightfall-drive/';
const T = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', json: 'application/json; charset=utf-8', css: 'text/css; charset=utf-8', wasm: 'application/wasm', glb: 'model/gltf-binary', bin: 'application/octet-stream', svg: 'image/svg+xml', ktx2: 'image/ktx2', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', webmanifest: 'application/manifest+json', txt: 'text/plain', pack: 'application/octet-stream' };
const GZ = new Set(['html', 'js', 'json', 'css', 'wasm', 'glb', 'bin', 'svg', 'webmanifest', 'txt', 'mtl', 'obj']);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crt-')); execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-keyout', dir + '/k', '-out', dir + '/c', '-days', '9', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
const cache = new Map(), out = log && log !== '-' ? fs.createWriteStream(log) : null;
const body = (f, ext) => { let b = cache.get(f); if (!b) { const raw = fs.readFileSync(f); b = { raw, gz: GZ.has(ext) ? zlib.gzipSync(raw, { level: 6 }) : null }; cache.set(f, b); } return b; };
const rate = +mbit * 125000 / 1000; let free = performance.now(); const CH = 16384;     // bytes a ms; `free`: when the line is next idle
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function send(s, buf) { let n = 0; try { for (let o = 0; o < buf.length; o += CH) { const c = buf.subarray(o, o + CH); if (rate) { const now = performance.now(); free = Math.max(free, now) + c.length / rate; if (free - now > 1) await wait(free - now); } if (s.destroyed) return n; n += c.length; if (!s.write(c)) await new Promise((r) => { const k = () => { s.off('drain', k); s.off('close', k); r(); }; s.on('drain', k); s.on('close', k); }); } s.end(); } catch { /* gone */ } return n; }
const srv = http2.createSecureServer({ key: fs.readFileSync(dir + '/k'), cert: fs.readFileSync(dir + '/c'), allowHTTP1: false, settings: { maxConcurrentStreams: 100, initialWindowSize: 1 << 24 } });
srv.on('session', (x) => { x.born = performance.now(); x.setLocalWindowSize?.(1 << 24); x.on('error', () => {}); });
srv.on('stream', async (s, h) => {
  s.on('error', () => {}); const t = Date.now(), p = decodeURIComponent(h[':path'].split('?')[0]);
  if (+rtt) await wait(+rtt + (performance.now() - s.session?.born < 5 ? 3 * rtt : 0)); if (s.destroyed) return;
  let f = p.startsWith(PRE) ? path.join(dist, p.slice(PRE.length) || 'index.html') : null; const ok = f && fs.existsSync(f) && fs.statSync(f).isFile(), ext = ok ? path.extname(f).slice(1) : 'html';
  if (!ok) { s.respond({ ':status': 404, 'content-type': 'text/html' }); s.end('no'); out?.write(JSON.stringify({ t, p, st: 404, n: 0 }) + '\n'); return; }
  const b = body(f, ext), st = fs.statSync(f), r = /bytes=(\d+)-(\d*)/.exec(h.range ?? ''), gz = !r && b.gz && /gzip/.test(h['accept-encoding'] ?? ''), etag = `${gz ? 'W/' : ''}"${st.mtimeMs.toString(16)}-${st.size.toString(16)}"`;
  const H = { ':status': 200, 'content-type': T[ext] ?? 'application/octet-stream', 'cache-control': 'max-age=600', etag, 'access-control-allow-origin': '*', 'accept-ranges': 'bytes', 'timing-allow-origin': '*' };
  if ((h['if-none-match'] ?? '').replace('W/', '') === etag.replace('W/', '')) { s.respond({ ...H, ':status': 304 }, { endStream: true }); out?.write(JSON.stringify({ t, p, st: 304, n: 0, sw: h['service-worker'] ? 1 : 0 }) + '\n'); return; }
  let buf = gz ? b.gz : b.raw; if (gz) H['content-encoding'] = 'gzip'; if (r) { const a = +r[1], z = r[2] ? +r[2] : buf.length - 1; H[':status'] = 206; H['content-range'] = `bytes ${a}-${z}/${buf.length}`; buf = buf.subarray(a, z + 1); }
  H['content-length'] = buf.length; s.respond(H, { endStream: h[':method'] === 'HEAD' }); const n = h[':method'] === 'HEAD' ? 0 : await send(s, buf);
  out?.write(JSON.stringify({ t, d: Date.now() - t, p: p.slice(PRE.length) || 'index.html', st: H[':status'], n, raw: b.raw.length, m: h[':method'], cut: n < buf.length ? 1 : undefined }) + '\n');
});
srv.listen(+port, () => console.log('up', port, mbit, rtt));
