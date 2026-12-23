/** node small-pack.mjs <dist> [max=128] : dist/textures/small.pack, every library texture cut to its small mips, in one file (u32 length, JSON index, the files). */
import fs from 'node:fs'; import { small } from './ktx2-small.mjs'; const [dist, max = 128] = process.argv.slice(2), d = dist + '/textures/ktx2/', ix = {}, parts = []; let o = 0, was = 0;
for (const f of fs.readdirSync(d)) { const b = fs.readFileSync(d + f), s = small(b, +max); was += b.length; ix[f] = [o, s.length]; parts.push(s); o += s.length; }
let j = JSON.stringify(ix); const h = Buffer.alloc(4); h.writeUInt32LE(Buffer.byteLength(j)); fs.writeFileSync(dist + '/textures/small.pack', Buffer.concat([h, Buffer.from(j), ...parts])); console.log(`${parts.length} textures, ${was} -> ${o + j.length + 4} bytes`);
