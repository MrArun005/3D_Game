// What stays behind when city chunks are left (finding 3-16). Counts, no frame rates: works in a software renderer.
//   npx vite build --outDir /tmp/dist && python3 -m http.server 4173 --directory /tmp/dist
//   NODE_PATH=<where playwright is> node docs/audit/1-engine/repro/chunk-leak.cjs out|laps|fixed [stops] [url]
// out: always new streets. laps: the same three places again and again. fixed: laps, but the test itself disposes three's render objects of chunks that are gone (control).
// ro = three's RenderObjects made for things that stood in a chunk which is gone, and not disposed. Add GPU=webgpu for the WebGPU backend on the software adapter (slow).
const gpu = process.env.GPU === 'webgpu';
const { chromium } = require('playwright');
const mode = process.argv[2] || 'laps', stops = +(process.argv[3] || 15), base = process.argv[4] || 'http://localhost:4173/';
const line = []; for (let z = 700; z <= 2500; z += 850) for (let x = 500; x <= 3700; x += 800) line.push([x, z]);
const lap = [[2354, 1408], [1300, 1400], [2300, 2300]];
(async () => {
  const b = await chromium.launch({ channel: 'chromium', headless: true, args: [...(gpu ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu']), '--js-flags=--expose-gc'],
    env: gpu ? process.env : { ...process.env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' } });
  const p = await b.newPage({ viewport: { width: 320, height: 200 } }); p.setDefaultTimeout(300000);
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 200)));
  await p.addInitScript(() => {                    // every RenderObject three makes, by the thing it draws
    window.RO = new WeakMap(); let r;
    Object.defineProperty(window, 'renderer', { configurable: true, get: () => r, set(v) {
      r = v; const o = r._objects, make = o.createRenderObject;
      o.createRenderObject = function (...a) { const ro = make.apply(this, a), l = RO.get(a[3]) ?? RO.set(a[3], new Set()).get(a[3]); l.add(ro); const d = ro.onDispose; ro.onDispose = () => { l.delete(ro); d(); }; return ro; };
    } });
  });
  await p.goto(base + '?quality=low' + (gpu ? '' : '&webgl') + '&nowarm&debug&fullmap&nocrowd&nofirst&noacts&nobikes&norail');
  await p.waitForFunction(() => (window._world?.chunks?.size ?? 0) >= 6 && !document.querySelector('#boot'), null, { polling: 1000 });
  await p.evaluate(() => { window.T = { seen: new Map(), gone: [], goneObj: [], built: 0 }; });
  const frames = (n) => p.evaluate((n) => new Promise((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); }), n);
  for (let i = 0; i <= stops; i++) {
    const [x, z] = (mode === 'out' ? line : lap)[i % (mode === 'out' ? line.length : lap.length)];
    await p.evaluate(([x, z]) => { const c = window.__car(); c.x = x; c.z = z; c.vx = c.vz = 0; window._world.primed = false; }, [x, z]);   // primed = false: build the ring in one frame
    await frames(10); await p.evaluate(() => gc()); await frames(2);
    const o = await p.evaluate((fix) => {
      const w = window._world, T = window.T, m = window.renderer.info.memory;
      for (const [k, s] of T.seen) if (w.chunks.get(k) !== s.g.deref()) { T.gone.push(...s.mats); T.goneObj.push(...s.objs); T.seen.delete(k); }
      let ro = 0; const objs = new Set(T.goneObj.map((r) => r.deref()).filter(Boolean));
      if (fix) for (const q of objs) for (const x of [...(RO.get(q) ?? [])]) x.dispose();
      for (const q of objs) ro += RO.get(q)?.size ?? 0;
      for (const [k, g] of w.chunks) if (!T.seen.has(k)) { T.built++; const mats = [], objs = []; g.traverse((q) => { if (q.material) objs.push(new WeakRef(q)); if (q.isSprite || q.material?.type === 'MeshBasicMaterial' && q.isInstancedMesh && q.geometry && w.signalsByChunk.has(k) && !q.material.map && q.instanceColor) mats.push(new WeakRef(q.material)); }); T.seen.set(k, { g: new WeakRef(g), mats, objs }); }
      return { built: T.built, loaded: w.chunks.size, leftMats: T.gone.length, leftAlive: T.gone.filter((r) => r.deref()).length, leftObj: T.goneObj.length, objAlive: objs.size, ro, geometries: m.geometries, textures: m.textures, programs: m.programs, uniformBuffers: m.uniformBuffers, attrMB: +(m.attributesSize / 1e6).toFixed(1), texMB: +(m.texturesSize / 1e6).toFixed(1), heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6) };
    }, mode === 'fixed');
    console.log(mode, i, `${x},${z}`, JSON.stringify(o));
  }
  if (mode === 'laps') {          // finding 1-09: lose the context on purpose and see whether the game notices
    const s = () => p.evaluate(() => { const c = window.__car(); return { rendererLost: window.renderer._isDeviceLost, frame: window.renderer.info.render.frame, traffic: window.__traffic().cars.reduce((a, v) => a + (v.live ? v.x + v.z : 0), 0) | 0, reloadButton: [...document.querySelectorAll('button')].some((q) => /disconnected|Waiting for graphics/.test(q.textContent)) }; });
    console.log('before loss', JSON.stringify(await s()));
    await p.evaluate(() => window.renderer.backend.gl.getExtension('WEBGL_lose_context').loseContext());
    await frames(20); console.log('after loss', JSON.stringify(await s())); await frames(40); console.log('later', JSON.stringify(await s()));
  }
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 300)); process.exit(1); });
