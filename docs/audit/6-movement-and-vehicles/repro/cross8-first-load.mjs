// First load of the Pages edition, counted on the SERVER side (every request the browser really makes), gzip for text as GitHub Pages does.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [,, dist, query='', kind='desktop', port='4801', after='60', out='o.json'] = process.argv; const base='/nightfall-drive/';
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'}, Z=new Set(['.html','.js','.css','.json','.svg','.webmanifest','.wasm','.txt']);
const log=[]; let t0=Date.now();
http.createServer((q,r)=>{ const u=decodeURIComponent(new URL(q.url,'http://x').pathname); let f=u.startsWith(base)?path.join(dist,u.slice(base.length)||'index.html'):null; const ok=f&&fs.existsSync(f)&&fs.statSync(f).isFile();
  if(!ok){log.push({u,miss:1,t:Date.now()-t0});r.writeHead(404);return r.end();} let b=fs.readFileSync(f); const raw=b.length,e=path.extname(f),h={'content-type':T[e]??'application/octet-stream'}; if(Z.has(e)){b=zlib.gzipSync(b);h['content-encoding']='gzip';} log.push({u:u.slice(base.length)||'index.html',raw,wire:b.length,t:Date.now()-t0}); r.writeHead(200,h); r.end(b); }).listen(+port);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const c=await b.newContext(kind==='phone'?{viewport:{width:844,height:390},deviceScaleFactor:3,isMobile:true,hasTouch:true}:{viewport:{width:1440,height:860}});
const p=await c.newPage(); const err=[]; p.on('pageerror',e=>err.push(String(e).slice(0,150)));
t0=Date.now(); await p.goto(`http://localhost:${port}${base}${query}`,{waitUntil:'commit'});
let gone=null; while(Date.now()-t0<560000){ await new Promise(r=>setTimeout(r,1500)); gone=await p.evaluate(()=>{const e=document.querySelector('#boot');return !e||e.classList.contains('out')}).catch(()=>null); if(gone)break; }
const mark=Date.now()-t0, n0=log.length; await new Promise(r=>setTimeout(r,+after*1000));
const info=await p.evaluate(()=>({gpu:!!navigator.gpu,q:window.__quality??null,ls:{...localStorage}})).catch(()=>null);
const sum=(L)=>({req:L.length,wireMB:+(L.reduce((s,x)=>s+(x.wire||0),0)/1e6).toFixed(2),rawMB:+(L.reduce((s,x)=>s+(x.raw||0),0)/1e6).toFixed(2)});
console.log(JSON.stringify({query,kind,cardGone:!!gone,sec:mark/1000|0,atCard:sum(log.slice(0,n0)),later:sum(log),info,err:err.slice(0,3)})); fs.writeFileSync(out,JSON.stringify({n0,log})); await b.close(); process.exit(0);
