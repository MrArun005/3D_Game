/** node load.mjs <dist> '?webgl' out.json [seconds after the card] [1440x860] [touch]
 * What a first visit downloads. Serves a built edition from an empty cache, counts every answer (bytes as they are, and gzipped where a host would),
 * and notes when the loading card goes (`mark`, null if it never did). Build first, as .github/workflows/pages.yml does.
 * Software renderer: the bytes carry over to a player's machine, the times do not. */
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import {gzipSync} from 'node:zlib';
const [dist, q, out, after='90', vp='1440x860', touch] = process.argv.slice(2); const log=[]; const T0=Date.now(); let mark=null, first=null;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((rq,rs)=>{const p=decodeURIComponent(new URL(rq.url,'http://x').pathname);const f=path.join(dist,p==='/'?'index.html':p);const e=path.extname(f);
 if(!fs.existsSync(f)){log.push({p,miss:1,t:Date.now()-T0});rs.writeHead(404);return rs.end();}
 const b=fs.readFileSync(f);const text=/^\.(html|js|css|json|webmanifest|wasm|txt|mtl|obj)$/.test(e);log.push({p,raw:b.length,wire:text?gzipSync(b,{level:6}).length:b.length,t:Date.now()-T0});rs.writeHead(200,{'content-type':types[e]??'application/octet-stream','cache-control':'max-age=3600'});rs.end(b);});
await new Promise(r=>srv.listen(0,r));const url=`http://localhost:${srv.address().port}/${q}`;
const b=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const [w,h]=vp.split('x').map(Number);const pg=await(await b.newContext({viewport:{width:w,height:h},serviceWorkers:'block',hasTouch:!!touch,isMobile:!!touch,...(touch?{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36'}:{})})).newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message.slice(0,200)));pg.on('console',m=>{if(m.type()==='error')errs.push('c:'+m.text().slice(0,200))});
await pg.goto(url,{waitUntil:'commit',timeout:120000});
const save=()=>fs.writeFileSync(out,JSON.stringify({q,mark,log,errs:[...new Set(errs)]}));
for(;;){await new Promise(r=>setTimeout(r,3000));const s=await Promise.race([pg.evaluate(()=>{const e=document.getElementById('boot');return e&&!e.classList.contains('gone')?e.innerText.replace(/\s+/g,' ').slice(-80):'GONE'}).catch(e=>'ERR'+e.message),new Promise(r=>setTimeout(()=>r('busy'),8000))]);
 save();if(s==='GONE'&&!mark){mark=Date.now()-T0;console.log('boot gone',mark);} if(mark&&Date.now()-T0>mark+after*1000)break;if(Date.now()-T0>1500000){console.log('timeout',s);break;} if(process.env.V)console.log(((Date.now()-T0)/1000|0),s,log.length)}
save();await Promise.race([b.close(),new Promise(r=>setTimeout(r,5000))]);process.exit(0);
