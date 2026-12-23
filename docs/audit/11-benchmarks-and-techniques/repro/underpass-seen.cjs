/* 6-28 in the real game: the car put on the street under the expressway, full bay, public edition. Start the server as in cross-12-13.cjs.  node underpass-seen.cjs <picture folder> */
const { chromium } = require('playwright'), dir = process.argv[2] || '/tmp';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }), err = []; p.on('pageerror', (e) => err.push(e.message));
  await p.goto('http://localhost:5199/?webgl&debug&quality=low&time=13&nocrowd', { waitUntil: 'commit' });
  await p.waitForFunction(() => window._world?.primed && window.car && window.grade && !document.querySelector('#boot:not(.out)'), null, { timeout: 200000, polling: 500 });
  console.log('map:', await p.evaluate(() => (window._world.district.play ? 'compact' : 'full bay') + ', address ' + location.search)); await p.evaluate(() => { window.start(); window.__wanted(0); });
  for (const [n, x, z] of [['beside the road, under the deck', 3004, 388], ['on the street that crosses under it', 2893, 2518], ['open street, for comparison', 2358, 1562]]) {
    await p.evaluate(([x, z]) => window.__warp(x, z, 0), [x, z]); await p.waitForFunction(() => !window._world.queue.length && !window._world.building, null, { timeout: 60000, polling: 300 }).catch(() => {});
    const r = await p.evaluate(async ([x, z]) => { const c = window.car, D = window._world.district, out = []; let H = null; window.scene.traverse((o) => { if (o.userData?.wheels && o.userData?.body) { const d = Math.hypot(o.position.x - c.x, o.position.z - c.z); if (d < 3 && !H) H = o; } });
      c.x = c.prevX = x; c.z = c.prevZ = z; c.vx = c.vz = c.vy = c.speed = 0; c.y = c.prevY = D.elevationAt(x, z, 0) + 0.62; const n0 = performance.now();
      for (let i = 0; i < 6; i++) await new Promise((r) => { const g = window.grade, k = g.render; g.render = function (...a) { g.render = k; const o = k.apply(this, a); r(); return o; }; });
      const V = window.camera.position.constructor, w = H?.userData.wheels?.map((q) => +((q.obj ?? q.mesh ?? q.group ?? q.hub ?? q).getWorldPosition?.(new V()).y ?? NaN).toFixed(2)), bp = H?.userData.body.getWorldPosition(new V()).y;
      return { physicsCarY: +c.y.toFixed(2), streetHere: D.elevationAt(x, z, 0), topDeck: D.elevationAt(x, z), carDrawnAtY: +H?.position.y.toFixed(2), bodyWorldY: +bp?.toFixed(2), wheelsWorldY: w, cameraY: +window.camera.position.y.toFixed(1), pos: [c.x.toFixed(0), c.z.toFixed(0)] }; }, [x, z]);
    console.log(n, JSON.stringify(r)); await p.screenshot({ path: `${dir}/under-${x}.png` });
  }
  if (err.length) console.log('page errors', [...new Set(err)].slice(0, 3)); await b.close();
})();
