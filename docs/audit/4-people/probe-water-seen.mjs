// The same question in the built public edition, seen: node <this file> DIST webgl OUTDIR [first place] [end]. Easy, as players start. A car is driven along the roads at each water prints counts and takes pictures. The frame around it (steady clock, few pictures drawn) is session 6's T10/game.mjs.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const a=process.argv.slice(2).filter(s=>!s.startsWith('--')),opt=Object.fromEntries(process.argv.filter(s=>s.startsWith('--')).map(s=>s.slice(2).split('='))),DIR=path.resolve(a[0]),GPU=a[1]==='webgpu',OUT=a[2],DO=[];fs.mkdirSync(OUT,{recursive:true});
const { chromium }=createRequire('/opt/node22/lib/node_modules/')('playwright'),type={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm'};
const srv=http.createServer((q,s)=>{let f=path.join(DIR,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';if(!f.startsWith(DIR)||!fs.existsSync(f)){s.statusCode=404;return s.end();}s.setHeader('content-type',type[path.extname(f)]??'application/octet-stream');fs.createReadStream(f).pipe(s);});await new Promise(r=>srv.listen(0,r));
const b=await chromium.launch({channel:'chromium',env:GPU?process.env:{...process.env,EGL_PLATFORM:'surfaceless',GALLIUM_DRIVER:'llvmpipe',LIBGL_ALWAYS_SOFTWARE:'1'},args:['--ignore-gpu-blocklist',...(GPU?['--enable-unsafe-webgpu','--enable-features=Vulkan,WebGPU','--use-webgpu-adapter=swiftshader','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--use-gl=angle','--use-angle=gl-egl'])]});
const pics=true,p=await b.newPage({viewport:pics?{width:800,height:450}:{width:320,height:180}});p.setDefaultTimeout(1500000);const T0=Date.now(),say=(...x)=>console.log(((Date.now()-T0)/1000).toFixed(0)+'s',...x),log=new Map();
p.on('console',m=>m.type()==='error'&&log.set(m.text().slice(0,160),(log.get(m.text().slice(0,160))??0)+1));p.on('pageerror',e=>log.set('PAGE '+e.message,(log.get('PAGE '+e.message)??0)+1));
await p.addInitScript(()=>{let now=0;const real=performance.now.bind(performance),t0=real();window.__step=0;      // the game's clock: one sixtieth of a second a frame, however long the drawing takes
  const q=[];window.requestAnimationFrame=(f)=>setTimeout(()=>{f(performance.now());},0);window.cancelAnimationFrame=clearTimeout;
  performance.now=()=>window.__virtual?window.__virtual.base+window.__virtual.n*1000/60:real();
  const G=window.G={d:0,t:0},tri=(m,n)=>m===4?n/3:m===5||m===6?n-2:0,W=WebGL2RenderingContext.prototype;
  for(const[f,n,k]of[['drawArrays',2],['drawElements',1],['drawArraysInstanced',2,3],['drawElementsInstanced',1,4]]){const o=W[f];W[f]=function(...a){G.d++;G.t+=tri(a[0],a[n])*(k?a[k]:1);return o.apply(this,a);};}
  const ge=W.getExtension;W.getExtension=function(n){const e=ge.call(this,n);if(/multi_draw/i.test(n)&&e&&!e.__c){e.__c=1;for(const[f,c,k]of[['multiDrawArraysWEBGL',3],['multiDrawElementsWEBGL',1],['multiDrawArraysInstancedWEBGL',3,5],['multiDrawElementsInstancedWEBGL',1,6]]){const o=e[f];if(!o)continue;e[f]=function(...a){G.d++;const n=a.at(-1);for(let i=0;i<n;i++)G.t+=tri(a[0],a[c][a[c+1]+i])*(k?a[k][a[k+1]+i]:1);return o.apply(this,a);};}}return e;};});
await p.addInitScript((small)=>{let r;Object.defineProperty(window,'renderer',{configurable:true,get:()=>r,set(v){r=v;const s=v.setPixelRatio;v.setPixelRatio=function(){return s.call(this,1);};v.setPixelRatio(1);window.drawn=1;const d=v.render;v.render=function(...a){if((window.ticks??0)%drawn)return;return d.apply(this,a);};}});},!pics);
await p.goto(`http://localhost:${srv.address().port}/?debug&nofirst&noscenes${DO.includes('counts')?'':'&norail'}&quality=${opt.quality??'low'}${GPU?'':'&webgl'}`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window._world?.chunks?.size>=9&&window.renderer&&!document.querySelector('#boot'),null,{timeout:1500000});
await p.evaluate(r=>{window.REAL=r;},DO.includes('counts'));await p.evaluate(()=>{const w=_world,up=w.update;window.ticks=0;window.each=null;const base=performance.now();window.__virtual=REAL?null:{base,n:0};w.update=function(...a){ticks++;if(__virtual)__virtual.n++;const r=up.apply(this,a);each?.();return r;};window.start?.();__rain(false);
  const S=_world.district.liftSystem,L=Math.hypot(S.b[0]-S.a[0],S.b[1]-S.a[1]),ux=(S.b[0]-S.a[0])/L,uz=(S.b[1]-S.a[1])/L;window.B={S,L,half:S.width/2,along:Math.atan2(-uz,ux),at:(t,o)=>[S.a[0]+ux*t-uz*o,S.a[1]+uz*t+ux*o],t:(x,z)=>(x-S.a[0])*ux+(z-S.a[1])*uz,o:(x,z)=>-(x-S.a[0])*uz+(z-S.a[1])*ux,on:(x,z)=>{const t=B.t(x,z);return t>0&&t<L&&Math.abs(B.o(x,z))<S.width/2;}};
  window.solids=()=>{let n=0;for(const l of _world.solidsByChunk.values())for(const b of l)if(b.landmark&&b.baseY!==undefined)n++;return n;};window.settled=()=>!(_world.building||_world.queue.length);});
/* The clock only moves in _world.update; if a build waits on time it still gets frames, so nothing hangs. */

const E=(f,x)=>p.evaluate(f,x);
await E(()=>{const s=document.createElement('style');s.textContent='body>*:not(#gl):not(canvas){visibility:hidden!important}';document.head.append(s);
 const D=_world.district,G=D.graph,N=new Map(G.nodes.map(n=>[n.id,n])),adj=new Map();for(const e of G.edges)for(const[a,b]of[[e.a,e.b],[e.b,e.a]])(adj.get(a)??adj.set(a,[]).get(a)).push(b);
 let s1=1;const rnd=()=>(s1=(s1*16807)%2147483647)/2147483647;
 window.wet=(x,z,pad=1.5)=>D.inOpenWater(x,z)&&!D.onCarriageway(x,z,pad)&&D.elevationAt(x,z)<0.6;
 window.drive=(x,z,r)=>{let a=G.nodes.filter(n=>(adj.get(n.id)?.length??0)>1).sort((p,q)=>Math.hypot(p.x-x,p.y-z)-Math.hypot(q.x-x,q.y-z))[0],b,k,len,prev=null;const next=()=>{const l=adj.get(a.id).filter(i=>i!==prev),m=l.filter(i=>{const n=N.get(i);return Math.hypot(n.x-x,n.y-z)<r}),q=m.length?m:l.length?l:adj.get(a.id);prev=a.id;b=N.get(q[rnd()*q.length|0]);k=0;len=Math.hypot(b.x-a.x,b.y-a.y)||1};next();
  return()=>{const c=__car();k+=16/60/len;if(k>=1){a=b;next();}const ux=(b.x-a.x)/len,uz=(b.y-a.y)/len;c.x=a.x+(b.x-a.x)*k-uz*3;c.z=a.y+(b.y-a.y)*k+ux*3;c.vx=ux*16;c.vz=uz*16;c.yaw=Math.atan2(-uz,ux);c.y=D.elevationAt(c.x,c.z)+0.62;};};});
const shot=async(n,q)=>{await E(()=>{drawn=1});
 await E(()=>new Promise(r=>{const t=ticks+3;const h=each;each=()=>{if(ticks>t){each=h;r();}};}));await p.screenshot({path:`${OUT}/${n}-player.png`,timeout:240000});
 await E(q=>{if(!photo.on)photo.enter();const c=photo.camera??__camera,m=__car(),L=Math.hypot(m.x-q[0],m.z-q[2])||1,ux=(m.x-q[0])/L,uz=(m.z-q[2])/L;c.position.set(q[0]+ux*11-uz*5,q[1]+3.4,q[2]+uz*11+ux*5);c.lookAt(q[0],q[1]+0.4,q[2]);c.updateMatrixWorld();const d=c.getWorldDirection(c.position.clone());photo.yaw=Math.atan2(d.x,d.z);photo.pitch=Math.asin(d.y);},q);
 await E(()=>new Promise(r=>{const t=ticks+3;const h=each;each=()=>{if(ticks>t){each=h;r();}};}));await p.screenshot({path:`${OUT}/${n}.png`,timeout:240000});await E(()=>{photo.exit();drawn=40;});};
for(const [name,x,z,r,stars] of [['harbour',3300,3000,900,3],['bay',2897,2823,190,3],['river',1604,1077,260,3],['harbour',3300,3000,900,2],['lift',1900,2460,260,3]].slice(+(process.argv[5]??0),+(process.argv[6]??9))){
 await E(([x,z,r])=>{drawn=400;__traffic().standDown?.();window.go=drive(x,z,r);go();const c=__car();__warp(c.x,c.z,c.yaw);each=()=>{go()};},[x,z,r]);
 await E(()=>new Promise(r=>{let k=0;const f=()=>(!(_world.building||_world.queue.length)&&k++>8?r():setTimeout(f,20));f();}));
 const pics2=[];await E(()=>{window.R={t:0,cop:0,person:0,people:0};window.got={};});
 for(;;){
 const o=await E(stars=>new Promise(ok=>{const T=__traffic(),me=__car();
  each=()=>{go();T.wanted=stars;R.t++;const near=(q,d)=>Math.hypot(q.x-me.x,q.z-me.z)<d;const C=T.police.filter(q=>q.live&&near(q,120)&&wet(q.x,q.z)),P=_crowd.people.filter(q=>q.live&&near(q,120)&&wet(q.x,q.z,0.6));
   if(C.length)R.cop++;if(P.length)R.person++;R.people+=P.length;
   for(const [what,l] of [['cop',C],['person',P]]){const q=got[what]?null:l.find(q=>near(q,50)&&!near(q,8));if(q&&R.t>300){got[what]=1;each=()=>{me.vx=me.vz=0;};ok({what,at:[q.x,what==='cop'?q.mesh.position.y:0.15,q.z]});return;}}
   if(R.t>7200){each=null;ok(null);}};}),stars);
 if(!o)break;pics2.push(o.what+' at '+o.at.map(v=>v.toFixed(1)));await shot(name+stars+'-'+o.what,o.at);await E(()=>{drawn=400});}
 say(name,stars+'*',await E(()=>`cruiser on water ${(100*R.cop/R.t).toFixed(1)}% of ${(R.t/60).toFixed(0)} s, people ${(100*R.person/R.t).toFixed(1)}%, mean ${(R.people/R.t).toFixed(2)}`),pics2.join(' | '));
}
say('errors',JSON.stringify([...log].slice(0,4)));await b.close();srv.close();process.exit(0);
