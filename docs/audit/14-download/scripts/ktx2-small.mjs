/** Cut a KTX2 file down to its mips of `max` texels a side or less: a complete, smaller KTX2. Works on the shipped files (one layer, one face; ETC1S global data is kept). */
export function small(b, max) {
  const w = b.readUInt32LE(20), h = b.readUInt32LE(24), L = b.readUInt32LE(40); let skip = 0; while (Math.max(w >> skip, h >> skip) > max && skip < L - 1) skip++; if (!skip) return b;
  const n = L - skip, lv = Array.from({ length: L }, (_, i) => [0, 8, 16].map((k) => Number(b.readBigUInt64LE(80 + 24 * i + k)))), at = (k) => [b.readUInt32LE(k), b.readUInt32LE(k + 4)], [dO, dL] = at(48), [kO, kL] = at(56), sO = Number(b.readBigUInt64LE(64)); let sg = b.subarray(sO, sO + Number(b.readBigUInt64LE(72))); const sc = b.readUInt32LE(44);
  if (sc === 1 && sg.length) { const H = Buffer.from(sg.subarray(0, 20)), images = sg.subarray(20, 20 + L * 20), rest = sg.subarray(20 + L * 20); sg = Buffer.concat([H, images.subarray(skip * 20), rest]); }   // ETC1S: one image record a level, largest first
  const head = Buffer.from(b.subarray(0, 80 + 24 * n)), parts = [head]; let o = head.length; const put = (x, al = 1) => { const pad = (al - (o % al)) % al; if (pad) { parts.push(Buffer.alloc(pad)); o += pad; } const p = o; parts.push(x); o += x.length; return p; };
  head.writeUInt32LE(Math.max(1, w >> skip), 20); head.writeUInt32LE(Math.max(1, h >> skip), 24); head.writeUInt32LE(n, 40);
  head.writeUInt32LE(put(b.subarray(dO, dO + dL), 4), 48); if (kL) head.writeUInt32LE(put(b.subarray(kO, kO + kL), 4), 56); if (sg.length) { head.writeBigUInt64LE(BigInt(put(sg, 8)), 64); head.writeBigUInt64LE(BigInt(sg.length), 72); }
  for (let i = n - 1; i >= 0; i--) { const [p, l, u] = lv[i + skip]; const q = put(b.subarray(p, p + l), sc ? 1 : 16); [q, l, u].forEach((v, k) => head.writeBigUInt64LE(BigInt(v), 80 + 24 * i + 8 * k)); }
  return Buffer.concat(parts);
}
