// Trial only: can a script play a story job in the built game? node mission-try.mjs <port> <job id> <text on the phone card>
const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const [port, id, limit='900'] = process.argv.slice(2), t0=Date.now(), sec=()=>((Date.now()-t0)/1000).toFixed(0), say=(...a)=>console.log(sec()+'s', ...a);
const b = await chromium.launch({ channel:'chromium', headless:true, args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport:{width:480,height:270} }); const errs=[]; page.on('pageerror',e=>errs.push(e.message));
await page.addInitScript(()=>{ let s=12345; Math.random=()=>{ s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),1|s); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; };
  if(!localStorage.getItem('hb.first')) localStorage.setItem('hb.first', JSON.stringify({off:true}));
  const G=WebGL2RenderingContext.prototype; for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']) G[k]=function(){}; });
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

await page.goto('http://127.0.0.1:'+port+'/?quality=low&webgl&nowarm&debug&nodrs&res=1&noscenes', { waitUntil:'load', timeout:300000 });
await page.waitForFunction(()=>!document.getElementById('boot') && (window._world?.chunks?.size??0)>=9, null, {timeout:400000, polling:1000}); say('ready');
await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
await page.evaluate(()=>window.__goVirtual());
const step=(n)=>page.evaluate(async(n)=>{ for(let i=0;i<n;i++){ window.__step(33.34); await 0; } },n);
const look=()=>page.evaluate(()=>({ story:localStorage.getItem('hb.story'), cash:window.hud.garage.jobs.cash, line:window._mission?.label, t:(window._mission?.route_??window._mission?.points??window._mission?.course)?.[0]??null, x:window.car.x|0, z:window.car.z|0, stars:window.__traffic().wanted.toFixed(1), v:Math.round(window.car.speed*3.6||0) }));
const w0=Date.now(); await step(60); say('60 game frames (2 s of game) took', ((Date.now()-w0)/1000).toFixed(1),'s');
export { page, step, look, say, sec, errs, b, id, limit };
import { writeFileSync } from 'node:fs';
await page.keyboard.press('Enter'); await step(10); await page.keyboard.press('m'); await step(5);
const pick=async()=>page.evaluate((id)=>{ const T={heist_1:/HEIST I:|HEIST I\b/, crew_1:/FIRST TILL/, tokyo_1:/TOKYO|NEON/, standoff_1:/STAND/, bounty_1:/HITMAN/}[id]; const btns=[...document.querySelectorAll('.start-mission-btn')]; const c=btns.find(b=>T.test(b.closest('div').parentElement.textContent)&&/START/.test(b.textContent)); c?.click(); return [btns.length,!!c, btns.map(b=>b.closest('div').parentElement.firstElementChild.textContent).join(' / ').slice(0,300)]; },id);
say('phone', await pick()); await step(10); say(await look());
let last='', stuck=0;
while(+sec()<+limit){
  const s=await look(); if(s.line!==last){ last=s.line; stuck=0; say('step', JSON.stringify(s)); }
  if((s.story||'').includes(id)){ say('PASSED', JSON.stringify(s)); break; }
  if(s.t && Math.hypot(s.t.x-s.x,s.t.z-s.z)>45){ const a=await page.evaluate(([t])=>{ const d=window.district; let best=null,bd=1e9; for(const n of d.graph.nodes){ const q=Math.hypot(n.x-t.x,n.y-t.z); if(q>25&&q<bd){bd=q;best=n;} } window.__warp(best.x,best.y,Math.atan2(-(t.z-best.y),t.x-best.x)); return [best.x|0,best.y|0,bd|0]; },[s.t]); say('put down at',a); await step(5); }
  const d=(q)=>q.t?Math.hypot(q.t.x-q.x,q.t.z-q.z):99, inside=(q)=>d(q)<20;
  if(!inside(s)){ await page.keyboard.down('w'); for(let i=0;i<14;i++){ await step(6); if(inside(await look())) break; } await page.keyboard.up('w'); }
  await page.keyboard.down(' '); await step(45); await page.keyboard.up(' '); await step(15);
  if(++stuck%8===0) say('still', JSON.stringify(await look()));
}
say('end', JSON.stringify(await look()), 'errors', errs.length, errs[0]||''); await b.close();
