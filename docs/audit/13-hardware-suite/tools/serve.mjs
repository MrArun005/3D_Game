/** The benchmark's own little web server. Nothing leaves this computer and its Wi-Fi.
 *  node docs/audit/13-hardware-suite/tools/serve.mjs            Mac only:   http://localhost:8813/
 *  node docs/audit/13-hardware-suite/tools/serve.mjs --phone    and the phone: https://<this Mac>:8814/ (own certificate, made here)
 *  Finished runs are saved in docs/audit/13-hardware-suite/results/. */
import http from 'node:http';
import https from 'node:https';
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const here = dirname(fileURLToPath(import.meta.url)), SUITE = resolve(here, '../suite'), ROOT = resolve(here, '../../../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const GAME = resolve(arg('game', join(ROOT, 'dist'))), OUT = resolve(arg('out', resolve(here, '../results')));
const PORT = +arg('port', 8813), PHONE = process.argv.includes('--phone');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
const PACK = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.webmanifest']), packed = new Map();   // what a real host sends compressed: the byte counts should be a player's

/** An address -> a file inside one of the two folders, or null. */
export function fileFor(url, suite = SUITE, game = GAME) {
  let p; try { p = decodeURIComponent(new URL(url, 'http://x').pathname); } catch { return null; }
  if (p.includes('\0')) return null;
  const inGame = p === '/game' || p.startsWith('/game/'), base = inGame ? game : suite, rel = inGame ? p.slice(6) : p.slice(1);
  const f = resolve(base, rel || 'index.html');
  return f !== base && !f.startsWith(base + sep) ? null : f;              // a folder's index.html is found by serve()
}

let saved = 0, stored = 0;
function save(req, res) {
  const say = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  let host = ''; try { host = new URL(req.headers.origin).host; } catch { /* none sent */ }
  if (host !== req.headers.host || saved >= 200 || stored > 300e6) { req.resume(); return say(403, { ok: false }); }     // only our own page, and not for ever
  const parts = []; let size = 0;
  req.on('data', (b) => { size += b.length; if (size > 30e6) { say(413, { ok: false }); req.destroy(); } else parts.push(b); });
  req.on('end', () => {
    try {
      const run = JSON.parse(Buffer.concat(parts).toString('utf8'));
      if (run?.kind !== 'nightfall-bench') return say(400, { ok: false });
      const clean = (s) => String(s ?? '').replace(/[^a-z0-9-]+/gi, '-').slice(0, 40);
      const name = `${clean(run.startedAt?.slice(0, 19))}-${clean(run.device?.short)}-${clean(run.mode)}.json`;
      mkdirSync(OUT, { recursive: true }); writeFileSync(join(OUT, name), JSON.stringify(run)); saved++; stored += size;
      console.log(`Saved: ${join(OUT, name)}`); say(200, { ok: true, name });
    } catch { say(400, { ok: false }); }
  });
}

function serve(req, res) {
  if (req.method === 'POST' && req.url === '/save') return save(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  let f = fileFor(req.url), st = null;
  if (f && f === join(GAME, 'sw.js')) f = null;            // without its service worker (and with no-store below) every load is a first load
  try { st = f && statSync(f); if (st?.isDirectory()) { f = join(f, 'index.html'); st = statSync(f); } } catch { st = null; }
  if (!st?.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('not here'); }       // a real 404, never a page in a file's place
  const ext = extname(f).toLowerCase(), tag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
  const head = {
    'Content-Type': TYPE[ext] ?? 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    /* Both together: a finer clock (Chrome) and a way to ask for memory. Everything here is our own, so nothing is shut out. */
    'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin',
  };
  if (PACK.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    let z = packed.get(f); if (z?.tag !== tag) packed.set(f, z = { tag, data: gzipSync(readFileSync(f)) });
    res.writeHead(200, { ...head, 'Content-Encoding': 'gzip', 'Content-Length': z.data.length, Vary: 'Accept-Encoding' });
    return res.end(req.method === 'HEAD' ? undefined : z.data);
  }
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');                                             // Safari asks for sound in pieces
  let from = 0, to = st.size - 1, code = 200;
  if (m && (m[1] || m[2])) {
    from = m[1] ? +m[1] : Math.max(0, st.size - +m[2]); to = m[1] && m[2] ? Math.min(+m[2], to) : to;
    if (from > to) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
    code = 206; head['Content-Range'] = `bytes ${from}-${to}/${st.size}`;
  }
  res.writeHead(code, { ...head, 'Accept-Ranges': 'bytes', 'Content-Length': Math.max(0, to - from + 1) });
  if (req.method === 'HEAD' || !st.size) return res.end();
  createReadStream(f, { start: from, end: to }).on('error', () => res.destroy()).pipe(res);
}

/** This computer's addresses in its own network (the ranges that do not exist on the internet). */
export const isLocal = (ip) => /^(10|192\.168|172\.(1[6-9]|2\d|3[01])|169\.254)\./.test(ip);
const wifi = () => Object.values(networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal && isLocal(a.address)).map((a) => a.address);
/** A certificate for these addresses only, good for three days. The key never touches the disk: openssl hands both over
 *  directly (no -keyout, no -out), and they are gone when this window closes. Only the settings, no secret, are a file for a moment. */
export function certificate(ips, openssl = 'openssl') {
  const dir = mkdtempSync(join(tmpdir(), 'nightfall-bench-'));
  try {
    const conf = join(dir, 'c.cnf');
    writeFileSync(conf, `[req]\ndistinguished_name=d\nx509_extensions=e\nprompt=no\n[d]\nCN=Nightfall Drive benchmark\n[e]\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=${ips.map((i) => `IP:${i}`).join(',')}\n`);
    const both = execFileSync(openssl, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '3', '-config', conf], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const part = (what) => new RegExp(`-----BEGIN ${what}-----[^-]+-----END ${what}-----`).exec(both)?.[0], key = part('(?:RSA )?PRIVATE KEY'), cert = part('CERTIFICATE');
    if (!key || !cert) throw new Error('openssl gave no certificate');
    return { key, cert };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!existsSync(join(GAME, 'index.html'))) { console.error('The game is not built yet. First run:\n  node docs/audit/13-hardware-suite/tools/build.mjs'); process.exit(1); }
  const busy = (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${e.port} is taken: the benchmark is probably running already in another window.` : e.message); process.exit(1); };
  http.createServer(serve).on('error', busy).listen(PORT, '127.0.0.1', () => console.log(`\nOn this computer, open:   http://localhost:${PORT}/\n`));
  if (PHONE) {
    const ips = wifi();
    if (!ips.length) console.log('No address in a home or office network found: the phone cannot reach this computer. Is the Wi-Fi on?');
    else {
      let c; try { c = certificate(ips); } catch { console.error('openssl could not make the certificate; see "If it does not work" in HOW-TO.md.'); process.exit(1); }
      for (const ip of ips) https.createServer(c, serve).on('error', busy).listen(PORT + 1, ip, () => console.log(`On the phone (same Wi-Fi), open:   https://${ip}:${PORT + 1}/\n`));
    }
  }
  console.log('Leave this window open while you measure. Ctrl+C stops it.');
}
