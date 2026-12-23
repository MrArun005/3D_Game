/* 11-01, 11-05, 11-12: boots the real game on a desktop-sized page and writes down what it asks for.
 *   npx vite --port 5199 --strictPort     (in another shell, from the root)
 *   node docs/audit/11-benchmarks-and-techniques/repro/picture.cjs balanced
 * Counts only: the page is drawn by software through WebGL, so no time here says anything about a player's machine.
 * MSAA = the sample counts of the multisampled buffers it makes. SMAA = its 160 x 560 area table being uploaded.
 * Lights = every light in the scene at 22:00 that is visible with intensity above 0. */
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const preset = process.argv[2] || 'balanced';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 860 } }); const got = new Map(), errors = [];
  p.on('requestfinished', (r) => { const u = new URL(r.url()).pathname; if (/textures\/.*\.(png|ktx2)$/.test(u)) got.set(u, (got.get(u) || 0) + 1); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    const t = window.__audit = { samples: {}, smaa: 0, scenes: [] };
    window.__THREE_DEVTOOLS__ = new EventTarget(); window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => { if (e.detail?.isScene) t.scenes.push(e.detail); });
    const G = WebGL2RenderingContext.prototype, r = G.renderbufferStorageMultisample;
    G.renderbufferStorageMultisample = function (a, n, ...x) { t.samples[n] = (t.samples[n] || 0) + 1; return r.call(this, a, n, ...x); };
    for (const k of ['texStorage2D', 'texImage2D']) { const f = G[k]; G[k] = function (...a) { if (a.includes(160) && a.includes(560)) t.smaa++; return f.apply(this, a); }; }
  });
  await p.goto(`http://localhost:5199/?webgl&debug&time=22&quality=${preset}`, { waitUntil: 'commit' });
  const t0 = Date.now(); let size = 0, quiet = Date.now(), out = null;
  while (Date.now() - t0 < 170000) {
    await new Promise((r) => setTimeout(r, 3000));
    if (got.size !== size) { size = got.size; quiet = Date.now(); }
    out = await p.evaluate(() => { const t = window.__audit, L = {};
      for (const s of t.scenes) s.traverseVisible((o) => { if (o.isLight && o.intensity > 0) { const w = o.matrixWorld.elements, k = `${o.type} i=${+o.intensity.toFixed(2)} reach=${o.distance ?? '-'}`; (L[k] ??= []).push([w[12] | 0, w[14] | 0]); } });
      return { samples: t.samples, smaa: t.smaa, L, q: window.__quality?.name ?? window.__quality, boot: !!document.querySelector('#boot') }; }).catch(() => out);
    if (!out?.boot && size > 40 && Date.now() - quiet > 24000) break;
  }
  const png = [...got.keys()].filter((u) => /png$/.test(u)), k = [...got.keys()].filter((u) => /ktx2$/.test(u)), mb = (l) => (l.reduce((s, u) => s + (fs.existsSync('public' + u) ? fs.statSync('public' + u).size : 0), 0) / 1e6).toFixed(2);
  const twice = png.filter((u) => got.has(u.replace(/^\/textures\/(.*)\.png$/, '/textures/ktx2/$1.ktx2')));
  console.log(JSON.stringify({ preset, seconds: (Date.now() - t0) / 1000 | 0, stillLoading: out?.boot, preset_in_game: out?.q?.name ?? out?.q, multisampled: out?.samples, smaaTable: out?.smaa, ktx2: k.length, ktx2MB: mb(k), png: png.length, pngMB: mb(png), pngAlsoAsKtx2: twice.length, errors: errors.slice(0, 3) }));
  for (const [n, at] of Object.entries(out?.L ?? {})) console.log('  light', at.length, 'x', n, JSON.stringify(at.slice(0, 8)));
  await b.close();
})();
