/**
 * Why the counts climb: the car is put down in two places by turns, everything unhooked is collected, and what is alive is counted.
 * Shaders are also counted with three's own object numbers (buffer1234) taken out of their text.
 *   node docs/audit/9-runtime/leak.mjs <dist> [webgl|webgpu] [quality=low] [turns=6] [out.json]
 */
import { serve, launch, open } from './lib.mjs'; import fs from 'node:fs';
const [dist, gpu = 'webgl', quality = 'low', turns = '6', out] = process.argv.slice(2), s = await serve(fs.realpathSync(dist)), b = await launch({ gpu }), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);
const { page, problems } = await open(b, `${s.url}?debug&nofirst&noscenes${gpu === 'webgl' ? '&webgl' : ''}&quality=${quality}`, { mute: true }); await page.evaluate(() => { window.start(); window.__hold(); });
const rows = [], look = async (what) => { await page.evaluate(async () => { for (let i = 0; i < 4; i++) { window.gc(); await new Promise((r) => setTimeout(r, 80)); } }); rows.push({ what, ...await page.evaluate(() => { const i = window.renderer.info; return { heapMB: +(performance.memory.usedJSHeapSize / 1e6).toFixed(1), ...window.__gpu.read(), geometries: i.memory.geometries, threePrograms: i.memory.programs, chunks: window._world.chunks.size }; }) }); say(JSON.stringify(rows.at(-1))); };
await page.evaluate(() => window.__step(50, 60)); await look('start');
for (let i = 1; i <= +turns; i++) { for (const [n, x, z] of [['A Regent Street', 2300, 1770], ['B Little Tokyo', 2354, 1408], ['C north', 2350, 450]]) { await page.evaluate(async ([x, z]) => { window.__warp(x, z, 0); await window.__step(50, 120); }, [x, z]); await look(`${i} ${n}`); } }
if (out) fs.writeFileSync(out, JSON.stringify({ gpu, quality, rows, problems: [...problems.keys()].slice(0, 10) }, null, 1)); await b.close(); s.close(); process.exit(0);
