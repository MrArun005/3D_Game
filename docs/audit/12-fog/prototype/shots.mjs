/* Pictures of every option from the same six cameras: node shots.mjs <port of server.mjs> <out dir> <scene,scene> [option,option]
   City scenes want a server on the compact city; harbour and mountain one with &pass&fullmap (README.md). Each scene is placed once and held
   still, so two pictures differ by the air alone. `twice`: the option drawn again, and again from 10 cm further on (shimmer). */
import fs from 'node:fs'; import path from 'node:path';
export const SCENES = {
  noon: { pos: [2358, 1.7, 1562], look: [2354, 5, 1420], hour: 12 }, sunset: { pos: [2363, 1.35, 1410], look: [2356, 2.8, 1520], hour: 18.6 },
  night: { pos: [2358, 1.7, 1562], look: [2354, 5, 1420], hour: 22 }, rain: { pos: [2358, 1.7, 1562], look: [2354, 5, 1420], hour: 22.5, rain: true, wait: 90 },
  harbour: { pos: [3300, 7, 2985], look: [2750, 70, 1500], hour: 15 }, mountain: { pos: [2262, 81, -103], look: [2150, 60, 300], hour: 9 },
};
const [port, out, scenes, opts] = process.argv.slice(2), TWICE = new Set(['noon', 'night']);
const ask = async (js, file) => { const r = await fetch(`http://localhost:${port}/${file ? `pic?file=${encodeURIComponent(file)}` : 'eval'}`, { method: 'POST', body: js }), t = await r.text(); if (!r.ok) throw new Error(t); return JSON.parse(t); };
fs.mkdirSync(out, { recursive: true }); const dir = path.resolve(out), here = path.dirname(new URL(import.meta.url).pathname);
await ask(fs.readFileSync(`${here}/page.js`, 'utf8')); const names = opts ? opts.split(',') : Object.keys((await ask('return window.__airNames')).v), log = {};
for (const s of scenes.split(',')) {
  console.log(s, JSON.stringify((await ask(`return __place(${JSON.stringify(SCENES[s])})`)).v));
  for (const n of names) {
    const r = await ask(`return __draw('${n}')`, `${dir}/${s}-${n}.png`); log[`${s}-${n}`] = r.v; console.log(s, n, JSON.stringify(r.v), r.ms + ' ms');
    if (TWICE.has(s)) { await ask(`return __draw('${n}')`, `${dir}/${s}-${n}.again.png`); await ask(`const c = window.__camera; c.translateX(0.1); c.updateMatrixWorld(); const r = __draw('${n}'); return r`, `${dir}/${s}-${n}.moved.png`); await ask('const c = window.__camera; c.translateX(-0.1); c.updateMatrixWorld(); return 1'); }
    fs.writeFileSync(`${dir}/counts-${scenes.replaceAll(',', '-')}.json`, JSON.stringify(log, null, 1));
  }
}
