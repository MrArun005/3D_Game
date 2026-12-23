/** node repack-city.mjs <dist> [outdir] : the baked Regent Street cells (dist/city/*.bin) written smaller, and how long they take to open.
 *  Numbers are rounded to a grid far below what an eye can see (1 mm, 1/1000 of a colour) and packed with meshopt, whose decoder the game already ships, then gzip.
 *  Opened again they are the SAME typed arrays, so nothing that draws them changes. The index keeps its order (flat varyings read the first corner). */
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const [dist, outDir] = process.argv.slice(2), root = path.resolve(dist, '..'), req = createRequire(root + '/x.js'); const { MeshoptEncoder, MeshoptDecoder } = await import(pathToFileURL(req.resolve('meshoptimizer')));
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const STEP = process.env.COARSE ? { position: 256, normal: 127, uv: 256, color: 512, emit: 255, flick: 1, surf: 256 } : { position: 1000, normal: 1000, uv: 1000, color: 2000, emit: 1000, flick: 1, surf: 4096 };   // steps to one unit
export function encode(raw) {
  const n = raw.readUInt32LE(0), info = JSON.parse(raw.subarray(4, 4 + n)), ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length); let o = 4 + Math.ceil(n / 4) * 4; const parts = [], err = {}, v2 = [];
  for (const [name, size, type, len] of info.fields) { const T = { Float32Array, Uint16Array, Uint32Array }[type], a = new T(ab, o, len); o += a.byteLength;
    if (name === 'index') { const u = Uint32Array.from(a), e = MeshoptEncoder.encodeIndexSequence(new Uint8Array(u.buffer), len, 4); parts.push(e); v2.push([name, size, type, len, 'seq', e.length]); continue; }
    const s = STEP[name], q = new Int32Array(len); let lo = Infinity, hi = -Infinity, m = 0; for (let i = 0; i < len; i++) { q[i] = Math.round(a[i] * s); m = Math.max(m, Math.abs(q[i] / s - a[i])); } err[name] = m;
    const lows = Array.from({ length: size }, (_, k) => { let l = 2 ** 31; for (let i = k; i < len; i += size) l = Math.min(l, q[i]); return l; }); for (let i = 0; i < len; i++) hi = Math.max(hi, q[i] - lows[i % size]);
    const wide = hi > 65535, st = wide ? size * 4 : Math.ceil(size / 2) * 4, w = wide ? size : st / 2, p = new (wide ? Uint32Array : Uint16Array)(len / size * w); for (let i = 0; i < len / size; i++) for (let k = 0; k < size; k++) p[i * w + k] = q[i * size + k] - lows[k];
    const e = MeshoptEncoder.encodeVertexBuffer(new Uint8Array(p.buffer), len / size, st); parts.push(e); v2.push([name, size, type, len, wide ? 'u32' : 'u16', e.length, s, lows, st]); }
  const head = Buffer.from(JSON.stringify({ ...info, fields: v2 })), pad = Buffer.alloc((4 - (head.length % 4)) % 4), L = Buffer.alloc(4); L.writeUInt32LE(head.length); return { bytes: zlib.gzipSync(Buffer.concat([L, head, pad, ...parts]), { level: 9 }), err };
}
export function decode(buf) { const n = buf.readUInt32LE(0), info = JSON.parse(buf.subarray(4, 4 + n)); let o = 4 + Math.ceil(n / 4) * 4; const out = {};
  for (const [name, size, type, len, how, bytes, s, lows, st] of info.fields) { const src = buf.subarray(o, o + bytes); o += bytes; if (how === 'seq') { const t = new Uint8Array(len * 4); MeshoptDecoder.decodeIndexSequence(t, len, 4, src); out[name] = new Uint32Array(t.buffer); continue; }
    const c = len / size, t = new Uint8Array(c * st); MeshoptDecoder.decodeVertexBuffer(t, c, st, src); const p = new (how === 'u32' ? Uint32Array : Uint16Array)(t.buffer), w = p.length / c, f = out[name] = new Float32Array(len); for (let i = 0; i < c; i++) for (let k = 0; k < size; k++) f[i * size + k] = (p[i * w + k] + lows[k]) / s; }
  return { ...info, out }; }
const d = dist + '/city/', index = JSON.parse(fs.readFileSync(d + 'index.json')); const share = {}; let was = 0, now = 0, rawB = 0, ms0 = 0, ms1 = 0, worst = 0; const errs = {}; if (outDir) fs.mkdirSync(outDir, { recursive: true });
for (const f of Object.values(index)) { const z = fs.readFileSync(d + f); let t = performance.now(); const raw = zlib.gunzipSync(z); ms0 += performance.now() - t; const { bytes, err } = encode(raw); was += z.length; now += bytes.length; rawB += raw.length; for (const v of decode(zlib.gunzipSync(bytes)).fields) share[v[0]] = (share[v[0]] ?? 0) + v[5]; for (const k in err) errs[k] = Math.max(errs[k] ?? 0, err[k]);
  t = performance.now(); const back = decode(zlib.gunzipSync(bytes)); const m = performance.now() - t; ms1 += m; worst = Math.max(worst, m); if (back.out.index.length !== back.tris * 3) throw Error('index'); if (outDir) fs.writeFileSync(path.join(outDir, f), bytes); }
if (outDir) fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index));
console.log(JSON.stringify({ cells: Object.keys(index).length, rawMB: rawB / 1e6, nowMB: was / 1e6, packedMB: now / 1e6, share, openMs: { now: ms0, packed: ms1, worstCell: worst }, worstError: errs }, null, 1));
