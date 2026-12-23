const http=require('http'),fs=require('fs');const {chromium}=require('playwright');
const R=process.cwd();let v='A';
const srv=http.createServer((q,r)=>{const p=new URL(q.url,'http://x').pathname;
 const send=(t,b)=>{r.writeHead(200,{'content-type':t,'cache-control':'no-cache'});r.end(b)};
 if(p==='/')return send('text/html','<!doctype html><title>'+v+'</title>');
 if(p==='/sw.js')return send('text/javascript',fs.readFileSync(R+'/public/sw.js'));
 if(p==='/assetCache.js')return send('text/javascript',fs.readFileSync(R+'/src/core/assetCache.js'));
 if(p==='/offline.json')return send('application/json',JSON.stringify({version:v,files:[]}));
 if(p==='/halstead-bay.district.json')return send('application/json',JSON.stringify({build:v}));
 r.writeHead(404);r.end();}).listen(4599,async()=>{
 const b=await chromium.launch(),c=await b.newContext(),g=await c.newPage();
 const load=async n=>{await g.goto('http://localhost:4599/');
  const o=await g.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;
   const m=await import('/assetCache.js');const d=await m.fetchCached('/halstead-bay.district.json');
   return {page:document.title,district:d.build,caches:await caches.keys()}});console.log(n,JSON.stringify(o));await g.waitForTimeout(500);};
 await load('build A, 1st');await load('build A, 2nd');v='B';
 for(let i=1;i<=4;i++)await load('build B, load '+i);
 await b.close();srv.close();});
