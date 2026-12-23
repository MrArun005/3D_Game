// Heap, geometries and textures over warps: SEC=300 node mem.mjs <tag> x. Needs the built game at http://localhost:4173 (vite preview) and playwright (PLAYWRIGHT=module path). OUT=folder for pictures.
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
const cdp=await page.context().newCDPSession(page); await cdp.send('HeapProfiler.enable');
const A=[2350,1348],B=[2700,1770],C=[2352,1408]; const goal=Date.now()+(+process.env.SEC||420)*1000;
const read=async(k)=>{ await cdp.send('HeapProfiler.collectGarbage'); const h=(await cdp.send('Runtime.getHeapUsage')).usedSize; const r=await page.evaluate(()=>{const m=window.renderer.info.memory;return {geos:m.geometries,tex:m.textures,chunks:window._world.chunks.size,x:Math.round(window.car.x),z:Math.round(window.car.z)}}); say(k,'heapMB',(h/1e6).toFixed(0),JSON.stringify(r)); };
const go=async(p,k)=>{ await page.evaluate(([x,z])=>window.__warp(x,z,0),p); let last=-1,same=0; for(let i=0;i<40&&same<3;i++){ await page.waitForTimeout(2000); const c=await page.evaluate(()=>window.renderer.info.memory.geometries); same=c===last?same+1:0; last=c; } await read(k); };
await read('start'); let r=0; while(Date.now()<goal){ r++; await go(B,'round '+r+' B'); await go(A,'round '+r+' A'); }
say('MB', (bytes/1e6).toFixed(1), 'req', n, 'errors', errs.length, errs[0]||'');
await b.close();
