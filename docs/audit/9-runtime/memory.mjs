/**
 * Does it level off? The same round again and again: the benchmark road once, then fifteen seconds in each of eight far places,
 * then forty seconds of a chase; after every round the garbage is collected and everything alive is counted.
 *   node docs/audit/9-runtime/memory.mjs <dist> [simulated minutes=60] [quality] [out.json] [webgl|webgpu]
 * 50 ms of game time a frame, draws dropped: an hour of play in about half an hour here.
 */
import { serve, launch, open } from './lib.mjs'; import fs from 'node:fs'; import path from 'node:path';
const [dist, mins = '60', quality = 'balanced', out, gpu = 'webgl'] = process.argv.slice(2), s = await serve(fs.realpathSync(dist)), b = await launch({ gpu }), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);
const { page, times, problems } = await open(b, `${s.url}?debug&nofirst&noscenes${gpu === 'webgl' ? '&webgl' : ''}&quality=${quality}`, { mute: true }); say('booted', JSON.stringify(times));
await page.addScriptTag({ path: path.join(path.dirname(new URL(import.meta.url).pathname), 'roads.js') });
await page.evaluate(() => { window.start(); window.__hold(); });
const PLACES = [[2160, 1564], [2300, 1770], [1879, 2107], [2350, 450], [499, 1391], [3662, 1221], [1181, 1120], [3560, 2457]], DT = 50, rows = []; let sim = 0;
const run = async (secs) => { for (let i = 0; i < secs * 1000 / DT; i += 40) { await page.evaluate(async (dt) => { await window.__step(dt, 40); window.__keepDriving?.(); }, DT); sim += 40 * DT / 1000; } };
const look = async (what) => { await page.evaluate(async () => { for (let i = 0; i < 3; i++) { window.gc(); await new Promise((r) => setTimeout(r, 60)); } }); const r = await page.evaluate(() => { let n = 0; window.scene.traverse(() => n++); const i = window.renderer.info.memory; return { heapMB: +(performance.memory.usedJSHeapSize / 1e6).toFixed(1), ...window.__gpu.read(), geometries: i.geometries, objects: n, chunks: window._world.chunks.size, dom: document.getElementsByTagName('*').length, laps: window.__laps ?? 0, longest: Object.entries({ cars: window.traffic.cars.length, police: window.traffic.police.length, people: window.crowd?.people?.length }).map(([k, v]) => k + ' ' + v).join(', ') }; }); rows.push({ minute: +(sim / 60).toFixed(1), what, ...r }); say(JSON.stringify(rows.at(-1))); if (out) fs.writeFileSync(out, JSON.stringify({ gpu, quality, dtMs: DT, rows, problems: Object.fromEntries([...problems].filter(([k]) => !/\[lag\]/.test(k))) }, null, 1)); };
await run(4); await look('start');
for (let round = 1; sim < +mins * 60; round++) {
  await page.evaluate(() => { window.stopFilm({ download: false }); }); await page.evaluate(() => { const R = window.ROUTE; window.__warp(R[0][0], R[0][1], 0); window.__drive(); }); await run(150); await look(`round ${round}: road`);
  await page.evaluate(() => { window.stopFilm({ download: false }); });
  for (const [x, z] of PLACES) { await page.evaluate(([x, z]) => window.__warp(x, z, 0), [x, z]); await run(12); } await look(`round ${round}: eight places`);
  await page.evaluate(() => { window.__warp(2354, 1408, -Math.PI / 2); window.__wanted(3); }); await run(40); await page.evaluate(() => window.__wanted(0)); await run(4); await look(`round ${round}: chase`);
}
await b.close(); s.close(); process.exit(0);
