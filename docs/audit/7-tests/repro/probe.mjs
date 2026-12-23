// Counts and one picture on a virtual clock: node probe.mjs <tag> <photo preset>. Run twice, then tools/framediff.mjs on the two pictures. Needs the built game at http://localhost:4173 (vite preview) and playwright (PLAYWRIGHT=module path). OUT=folder for pictures.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
import fs from 'node:fs';
const [tag, preset, secs='150'] = process.argv.slice(2), t0=Date.now(), say=(...a)=>console.log(tag, ((Date.now()-t0)/1000).toFixed(0)+'s', ...a);
const b = await chromium.launch({ channel:'chromium', headless:true, args:['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--enable-gpu'], env:{...process.env,EGL_PLATFORM:'surfaceless',GALLIUM_DRIVER:'llvmpipe',LIBGL_ALWAYS_SOFTWARE:'1'} });
const page = await b.newPage({ viewport:{width:640,height:360} });
let bytes=0, n=0; page.on('response', async r=>{ n++; try { bytes += +(r.headers()['content-length']||0); } catch {} });
const errs=[]; page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>m.type()==='error'&&errs.push(m.text().slice(0,160)));
await page.addInitScript(()=>{ let s=12345; Math.random=()=>{ s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),1|s); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; });
await page.addInitScript(() => {
  const realNow = performance.now.bind(performance), realRaf = window.requestAnimationFrame.bind(window);
  const realST = window.setTimeout.bind(window), realCT = window.clearTimeout.bind(window);
  const realSI = window.setInterval.bind(window), realCI = window.clearInterval.bind(window);
  let virtual = false, vt = 0, drift = 0, nextId = 1e9;
  const rafQ = [], timers = new Map();
  performance.now = function () { if (!virtual) return realNow(); drift = Math.min(drift + 0.0002, 12); return vt + drift; };
  window.requestAnimationFrame = function (cb) { if (!virtual) return realRaf(cb); rafQ.push(cb); return rafQ.length; };
  window.setTimeout = function (cb, ms = 0, ...a) { if (!virtual || typeof cb !== 'function') return realST(cb, ms, ...a); const id = nextId++; timers.set(id, { due: vt + Math.max(0, +ms || 0), cb, a }); return id; };
  window.clearTimeout = function (id) { if (!timers.delete(id)) realCT(id); };
  window.setInterval = function (cb, ms = 0, ...a) { if (!virtual || typeof cb !== 'function') return realSI(cb, ms, ...a); const id = nextId++, every = Math.max(1, +ms || 1); timers.set(id, { due: vt + every, cb, a, every }); return id; };
  window.clearInterval = function (id) { if (!timers.delete(id)) realCI(id); };
  window.MediaRecorder = undefined;          // the tour's own canvas recorder: frames come from here instead
  window.__goVirtual = () => { vt = realNow(); drift = 0; virtual = true; };
  window.__step = (ms) => {
    vt += ms; drift = 0;
    for (const [id, t] of [...timers]) if (t.due <= vt) { if (t.every) t.due += t.every; else timers.delete(id); try { t.cb(...t.a); } catch (e) { console.error('timer: ' + e.message); } }
    const cbs = rafQ.splice(0);
    for (const cb of cbs) { try { cb(vt); } catch (e) { console.error('raf: ' + e.message); } }
    return cbs.length;
  };
});
await page.goto('http://localhost:4173/?quality=low&webgl&nowarm&debug&nodrs&res=1', { waitUntil:'load', timeout:300000 });
await page.waitForFunction(()=>!document.getElementById('boot') && (window._world?.chunks?.size??0)>=9, null, {timeout:400000, polling:1000}).catch(()=>say('never ready'));
say('ready; MB so far', (bytes/1e6).toFixed(1), 'requests', n);
await page.evaluate(p=>{ window.__rain?.(false); window.__time?.(15.5); window.__goVirtual(); window.photo.goto(p); }, preset);
const N=+(process.env.N||24);
for (let i=0;i<N;i++) { await page.evaluate(ms=>window.__step(ms), 1000/30); if (i%8===7) say('step', i+1); }
const snap=()=>page.evaluate(()=>{ const r=window.renderer.info; return { draws:r.render.drawCalls, tris:r.render.triangles, geos:r.memory.geometries, tex:r.memory.textures, chunks:window._world.chunks.size, line:window.photo.line?.() }; });
say(JSON.stringify(await snap()));
fs.writeFileSync((process.env.OUT||'.')+'/shot-'+tag+'.png', await page.screenshot({ type:'png', timeout:120000 }));
say('MB', (bytes/1e6).toFixed(1), 'req', n, 'errors', errs.length, errs[0]||'');
await b.close();
