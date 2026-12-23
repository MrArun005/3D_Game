// Session 9's own counters with and without touch. Needs lib.mjs from audit/9-runtime (30f51f7) beside it: git show origin/audit/9-runtime:docs/audit/9-runtime/lib.mjs > scripts/lib.mjs
import { serve, launch, open } from './lib.mjs'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const { devices } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [dist, how, out] = process.argv.slice(2), s = await serve(fs.realpathSync(dist)), b = await launch({});
// their page has no touch; with 'phone' the very same counters run in an iPhone context
const B = how === 'phone' ? { newPage: async () => { const c = await b.newContext({ ...devices['iPhone 15 landscape'], defaultBrowserType: undefined }); return c.newPage(); } } : b;
const { page, times } = await open(B, `${s.url}?debug&nofirst&noscenes&webgl${how === 'phone' ? '' : '&quality=mobile'}`, { mute: true, w: 844, h: 390, limit: 170 });
await page.evaluate(() => { window.start(); window.__hold(); });
const rows = []; const look = async (what) => { await page.evaluate(async () => { for (let i = 0; i < 3; i++) { window.gc(); await new Promise((r) => setTimeout(r, 60)); } }); rows.push({ what, ...await page.evaluate(() => window.__gpu.read()) }); };
await page.evaluate(() => window.__step(50, 80)); await new Promise((r) => setTimeout(r, 15000)); await page.evaluate(() => window.__step(50, 80)); await look('start');
for (const [x, z] of [[2300, 1770], [2350, 450], [3560, 2457]]) { await page.evaluate(async ([x, z]) => { window.__warp(x, z, 0); await window.__step(50, 100); }, [x, z]); } await look('three places');
const r = { counter: 'session 9 lib.mjs', how, times, rows: rows.map(({ what, textures, textureMB, targetsMB }) => ({ what, textures, textureMiB: textureMB, targetsMiB: targetsMB })) }; fs.writeFileSync(out, JSON.stringify(r, null, 1)); console.log(JSON.stringify(r)); process.exit(0);
