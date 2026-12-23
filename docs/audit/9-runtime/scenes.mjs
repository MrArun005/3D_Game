/**
 * The scene gate: the same ten views of the BUILT game, on a held clock, at any preset; draws, triangles, textures,
 * buffers and programs counted on the graphics API, against docs/BUDGETS.md. Exits 1 when a view is over a budget.
 *   node docs/audit/9-runtime/scenes.mjs <dist> [presets,comma] [--pictures=dir] [--only=regex] [--gpu=webgpu] [--out=file.json]
 * Without --pictures nothing is rasterised, so a preset takes about a minute.
 */
import { serve, launch, open } from './lib.mjs'; import fs from 'node:fs'; import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname), SCENES = JSON.parse(fs.readFileSync(path.join(here, 'scenes.json')));
const [dist, presets = 'balanced'] = process.argv.slice(2).filter((a) => !a.startsWith('--')), opt = Object.fromEntries(process.argv.filter((a) => a.startsWith('--')).map((a) => { const [k, v = ''] = a.slice(2).split('='); return [k, v]; }));
export const LIMIT = { draws: 1400, tris: 4.0e6, textureMB: 512 };
const only = new RegExp(opt.only || '.'), pics = opt.pictures, W = pics ? 1280 : 640, t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);
if (pics) fs.mkdirSync(pics, { recursive: true });
const s = await serve(fs.realpathSync(dist)), b = await launch({ gpu: opt.gpu || 'webgl' }), all = {}; let bad = 0;
for (const q of presets.split(',')) {
  const { page, problems, times } = await open(b, `${s.url}?debug&nofirst&noscenes${opt.gpu === 'webgpu' ? '' : '&webgl'}&quality=${q}${opt.q ?? ''}`, { w: W, h: W * 9 / 16, mute: !pics, limit: pics ? 1500 : 420, say: (r) => say(q, JSON.stringify(r)) });
  const rows = all[q] = {}; say(q, 'booted', JSON.stringify(times)); if (times.failed) { rows.failed = times.failed; rows.problems = [...problems]; bad = 1; continue; }
  await page.evaluate(() => { window.__gpu.mute0 = window.__gpu.mute; window.start(); const st = document.createElement('style'); st.textContent = 'body>*:not(#gl):not(canvas){visibility:hidden!important}'; if (!window.__hudShown) document.head.append(st); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__rain(false); window.__hold(); });
  const step = (n, ms = 16) => page.evaluate(([n, ms]) => window.__step(ms, n), [n, ms]), settle = async (n) => { for (let i = 0; i < n; i++) { await step(5); await page.waitForTimeout(40); } };
  for (const [name, v] of Object.entries(SCENES)) {
    if (!only.test(name)) continue; const at = Date.now();
    await page.evaluate(([v]) => {
      const cam = window.camera, P = window.photo; window.__time(v.hour); window.__rain(!!v.rain);
      if (v.store) { const st = window._robbery?.stores?.list?.find((x) => x.name === v.store || x.spec?.name === v.store) ?? window.hud.stores.find((x) => (x.name ?? x.spec?.name) === v.store), T = (x, z) => [st.x + x * st.ca - z * st.sa, st.z + x * st.sa + z * st.ca], e = T(3.2, 4.2), l = T(-3, -4); v.eye = [e[0], 1.85, e[1]]; v.look = [l[0], 1.2, l[1]]; v.car = T(3, 13); }
      if (v.drive) { if (P.on) P.exit(); window.__warp(2354, 1408, -Math.PI / 2); return; }
      const c = v.car ?? [v.eye[0] - 3, v.eye[2] - 9]; if (P.on) P.exit(); window.__warp(c[0], c[1], -Math.PI / 2); P.enter();
      cam.position.set(...v.eye); cam.lookAt(...v.look); cam.updateMatrixWorld(); const d = cam.getWorldDirection(cam.position.clone()); P.yaw = Math.atan2(d.x, d.z); P.pitch = Math.asin(d.y);
    }, [v]);
    await step(3);
    if (pics) await page.evaluate(() => { window.__gpu.mute = true; });
    let peak = null, ms = [];
    await settle(v.rain ? 60 : 20);
    if (v.drive) { peak = await page.evaluate(async () => { const o = { draws: 0, tris: 0 }; const c = window.car; for (let i = 0; i < 480; i++) { c.vx = 0; c.vz = 24; await window.__step(16); const l = window.__gpu.last; o.draws = Math.max(o.draws, l.draws); o.tris = Math.max(o.tris, l.tris); } o.x = c.x; o.z = c.z; return o; }); }
    await page.evaluate(([h]) => { window.__time(h); window.__gpu.mute = window.__gpu.mute0; }, [v.hour]);
    ms = await step(pics ? 2 : 6);
    const r = await page.evaluate(async () => { await window.__step(16); window.__gpu.frame(); const i = window.renderer.info, S = window.stats.snapshot; return { ...window.__gpu.last, tris: Math.round(window.__gpu.last.tris), ...window.__gpu.read(), geometries: i.memory.geometries, chunks: window._world.chunks.size, game: { draws: S.draws, bundledDraws: S.bundledDraws, tris: Math.round(S.tris), bundledTris: Math.round(S.bundledTris) } }; });
    if (peak) r.peak = peak; r.over = Object.entries(LIMIT).filter(([k, m]) => Math.max(r[k], peak?.[k] ?? 0) > m).map(([k]) => k); if (r.over.length) bad = 1; rows[name] = r; if (opt.out) fs.writeFileSync(opt.out, JSON.stringify(all, null, 1));
    if (pics) await page.screenshot({ path: `${pics}/${name}-${q}.jpg`, type: 'jpeg', quality: 62, timeout: 300000 });
    say(q, name, `${r.draws} draws (${r.parts} parts) ${(r.tris / 1e6).toFixed(2)}M tris ${r.textureMB} MB tex ${r.programs} prog${peak ? ` peak ${peak.draws} / ${(peak.tris / 1e6).toFixed(2)}M` : ''} ${r.over.join()} (${((Date.now() - at) / 1000).toFixed(0)} s)`);
  }
  rows.problems = Object.fromEntries(problems); rows.unknownFormats = await page.evaluate(() => [...(window.__gpu.unknown ?? [])].map((x) => (+x).toString(16))); await page.close();
}
if (opt.out) fs.writeFileSync(opt.out, JSON.stringify(all, null, 1)); await b.close(); s.close(); say(bad ? 'OVER BUDGET somewhere' : 'all inside the budgets'); process.exit(bad);
