/* Slice 11 tries to prove 12-01, 13-01 and 13-03 wrong in the real game (public edition, headless, WebGL drawn by software: counts and pictures, no times).
 *   VITE_HOSTED=1 npx vite --port 5199 --strictPort      (another shell, from the root)
 *   node docs/audit/11-benchmarks-and-techniques/repro/cross-12-13.cjs sizes|view|air [picture folder]
 * view: triangles counted twice over: the game's own counter, and every draw call WebGL really gets (hooked before the page starts). */
const { chromium } = require('playwright'), fs = require('fs'); const [what, dir = '/tmp'] = process.argv.slice(2), base = 'http://localhost:5199/?webgl&debug';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  if (what === 'sizes') {
    const rows = []; for (const [w, h, d, l] of [[640, 360, 1, ['', '&nodrs', '&res=0.5', '&nodrs&res=0.5', '&res=2', '&bench', '&native']], [1440, 860, 2, ['&quality=balanced', '&quality=balanced&nodrs', '&quality=balanced&nodrs&res=0.5', '&quality=high']], [3840, 2160, 1, ['&quality=high', '&quality=ultra']]]) for (const q of l) rows.push([w, h, d, q]);
    const one = async ([w, h, d, q]) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d }), p = await c.newPage(); let r = 'no answer';
      try { await p.goto(base + q, { waitUntil: 'commit' }); await p.waitForFunction(() => window.scene, null, { timeout: 90000, polling: 50 }); r = await p.evaluate(() => { const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]; return `${c.width} x ${c.height}, preset ${window.__quality?.name}`; }); } catch (e) { r = e.message.slice(0, 80); }
      console.log(`window ${w} x ${h}, screen x${d}, ${q || '(nothing)'}: canvas ${r}`); await c.close(); };
    while (rows.length) await Promise.all(rows.splice(0, 3).map(one));
    return b.close();
  }
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const err = []; p.on('pageerror', (e) => err.push(e.message));
  await p.addInitScript(() => { const T = window.__gl = { d: 0, t: 0 }, G = WebGL2RenderingContext.prototype, add = (m, n, k) => { T.d++; if (m === 4) T.t += n / 3 * k; };
    for (const [k, f] of [['drawElements', (a) => add(a[0], a[1], 1)], ['drawArrays', (a) => add(a[0], a[2], 1)], ['drawElementsInstanced', (a) => add(a[0], a[1], a[4])], ['drawArraysInstanced', (a) => add(a[0], a[2], a[3])]]) { const o = G[k]; G[k] = function (...a) { f(a); return o.apply(this, a); }; }
    const X = G.getExtension; G.getExtension = function (n) { const e = X.call(this, n); if (n === 'WEBGL_multi_draw' && e && !e.__c) { e.__c = 1; const me = e.multiDrawElementsWEBGL, ma = e.multiDrawArraysWEBGL; e.multiDrawElementsWEBGL = function (m, c, o, ...r) { const n = r.at(-1); T.d++; if (m === 4) for (let i = 0; i < n; i++) T.t += c[o + i] / 3; return me.call(e, m, c, o, ...r); }; e.multiDrawArraysWEBGL = function (m, s, o, c, q, n) { T.d++; if (m === 4) for (let i = 0; i < n; i++) T.t += c[q + i] / 3; return ma.call(e, m, s, o, c, q, n); }; } return e; }; });
  const T0 = Date.now(); await p.goto(base + (what === 'air' ? '&quality=medium&time=15&fullmap&pass' + (process.argv[4] ? '&haze' : '') : '&quality=medium&time=13'), { waitUntil: 'commit' });
  await p.waitForFunction(() => window._world?.primed && window.photo && window.grade && window.stats && window._crowd && !window._world.queue.length && !document.querySelector('#boot:not(.out)'), null, { timeout: 200000, polling: 1000 }).catch(() => console.log('  not all ready'));
  console.log('ready after s', (Date.now() - T0) / 1000 | 0);
  await p.evaluate(() => { window.start(); window.__wanted(0); const g = window.grade, r = g.render, L = window.__look = {}; window.__frames = [];
    g.render = function (...a) { if (L.pos) { const c = window.__camera; c.position.set(...L.pos); c.lookAt(...L.at); c.updateMatrixWorld(); } const G = window.__gl; G.d = G.t = 0; const i = window.renderer.info.render, o = r.apply(g, a), row = { d: G.d, t: G.t, info: i.triangles, infoD: i.drawCalls }; queueMicrotask(() => { const s = window.stats.snapshot; row.game = s.tris + s.bundledTris; row.b = s.bundledTris; window.__frames.push(row); }); return o; };
    const u = window.photo.update; window.photo.update = function (...a) { if (!L.pos) return u.apply(this, a); }; });
  const go = async (pos, at, frames) => { await p.evaluate(([pos, at]) => { window.photo.enter(); Object.assign(window.__look, { pos, at }); window.__frames.length = 0; }, [pos, at]); await p.waitForFunction((n) => window.__frames.length >= n, frames, { timeout: 120000, polling: 100 }); return p.evaluate(() => window.__frames.at(-1)); };
  if (what === 'view') {
    await p.evaluate(() => window.__warp(2356, 1286, -Math.PI / 2)); await wait(1500);
    await p.waitForFunction(() => !window._world.queue.length && !window._world.building && !(window._catalogue?.pendingLoads > 0), null, { timeout: 90000, polling: 500 }).catch(() => console.log('  still building'));
    const m = (x) => (x / 1e6).toFixed(2), say = (k, r) => console.log(`${k}: WebGL really got ${r.d} draws, ${m(r.t)} M | three's counter ${r.infoD}, ${m(r.info)} M | the game's counter ${m(r.game)} M (of it added for bundles ${m(r.b)})`);
    for (let k = 0; k < 8; k += process.argv[4] ? 8 : 1) { const a = k * Math.PI / 4; say(`(2359, 1295) 1.7 m, towards ${k * 45} deg from +x to +z`, await go([2359, 1.7, 1295], [2359 + Math.cos(a) * 50, 1.7, 1295 + Math.sin(a) * 50], 12)); }
    const heavy = [[2359, 1.7, 1295], [2394, 1.7, 1330]]; for (let i = 0; i < 3; i++) { await wait(3000); say('again, 45 deg', await go(...heavy, 12)); }
    await p.evaluate(() => { const w = window; for (const c of [...w.traffic.cars, ...w.traffic.police]) c.live = false; w.traffic.update = () => {}; w._crowd.update = () => {}; for (const q of w._crowd.people) q.live = false; });
    say('45 deg, traffic and street people frozen', await go(...heavy, 12)); await p.screenshot({ path: dir + '/view.png' });
  } else {
    await p.evaluate(() => { window.__warp(3300, 2960, 0); window.__time(15); }); await wait(4000);
    const pics = { harbour: [[3300, 7, 2985], [2750, 70, 1500]], mountain: [[2262, 81, -103], [2150, 60, 300]] };
    for (const [k, v] of Object.entries(pics)) { await go(...v, 14); await p.screenshot({ path: `${dir}/${k}.png` }); }
    console.log(JSON.stringify(await p.evaluate(() => { let n = 0, f = []; window.scene.traverse((o) => { if (o.material && !Array.isArray(o.material)) { n++; if (o.material.fog === false && o.isMesh && o.geometry?.attributes?.color && f.length < 6) f.push(o.name || o.material.type); } }); return { fog: window.scene.fog, fogNode: window.scene.fogNode ?? null, materials: n, coloured_and_fog_off: f }; })));
  }
  if (err.length) console.log('page errors', [...new Set(err)].slice(0, 3)); await b.close();
})();
