// Drawn height of your car in the built public edition: node <this file> DIST TAG PORT OUTDIR [part 1, 2 or 3; 1 and 2 if left out]. Slow: about 10 minutes a part; part 3 runs in a tiny window, because getting in takes minutes at one picture a second.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const {chromium}=createRequire('/opt/node22/lib/node_modules/')('playwright'),[,,dist,tag,port,out,part]=process.argv,T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg'};
http.createServer((q,r)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname),f=path.join(dist,u==='/'?'index.html':u);if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]??'application/octet-stream'});fs.createReadStream(f).pipe(r);}).listen(+port);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await(await b.newContext({viewport:part==='3'?{width:240,height:150}:{width:960,height:600}})).newPage();let errs=0;p.on('pageerror',e=>{if(errs++<5)console.log('ERR',String(e).slice(0,200));});
const W=(s)=>new Promise(r=>setTimeout(r,s*1000)),shot=(n)=>p.screenshot({path:`${out}/${tag}-${n}.png`,timeout:240000}).catch(()=>console.log('no shot',n));
await p.goto(`http://localhost:${port}/?webgl&quality=low&debug&nofirst&noacts&norage&time=12`,{waitUntil:'commit'});for(let i=0;i<300;i++){await W(1.5);if(await p.evaluate(()=>!document.querySelector('#boot')&&!!window._world&&!!window.__warp).catch(()=>0))break;}
await p.keyboard.press('KeyW');await W(3);
const say=async(n)=>{const o=await p.evaluate(()=>{const c=__car(),h=__hero(),u=h.userData;h.updateMatrixWorld(true);const y=(o)=>o.matrixWorld.elements[13],w=(c.wheelGround??[]),m=w.reduce((a,b)=>a+b,0)/4;return{at:[c.x|0,c.z|0],fall:c.vy,physics:c.y-.62,ground:h.position.y,body:y(u.body),wheels:m,foot:u.driver?u.driver.layers.mask!==1:null,lens:(typeof __camera==="function"?__camera():__camera).position.y,over:_world.district.elevationAt(c.x,c.z)}});for(const k in o)if(typeof o[k]==='number')o[k]=+o[k].toFixed(2);console.log(tag,n.padEnd(22),Math.abs(o.body-o.physics)<.05+Math.abs(o.fall)/110?'ok   ':'WRONG',JSON.stringify(o));return o;};
const go=(x,z,yaw,y)=>p.evaluate(([x,z,yaw,y])=>{__warp(x,z,yaw);if(y!==undefined)__car().y=y;__wanted(0);__hurt?.(-1e3);},[x,z,yaw,y]),stand=(n)=>go(...n).then(()=>W(5));
await go(2341,1400,0);await W(4);await say('start');
if(part!=='2'&&part!=='3'){
await stand([2893,2518,0.6,0.62]);await say('under deck A');await shot('deckA');await p.keyboard.press('KeyV');await W(3);await say('A, from the seat');await shot('seat');await p.keyboard.press('KeyV');await W(2);
await p.keyboard.press('KeyF');await W(5);await say('A, you on foot');await p.keyboard.press('KeyF');await W(5);await say('A, back in');
await stand([3004,388,0,0.62]);await say('under deck B');
const G='_showroom.garage';console.log(tag,'swap',await p.evaluate(async()=>{const g=_showroom.garage,f=g.fitted==='h-saloon'?'h-hatch':'h-saloon',k=await g.build(f);if(!k)return 'no kit';g.takeOver({file:f,kit:k,paint:0x3366aa});const c=__car();c.x+=5;c.prevX=c.x;const l=g.left.list.at(-1);l.group.updateMatrixWorld(true);return{left:l.file,y:+l.y.toFixed(2),body:+l.body.matrixWorld.elements[13].toFixed(2)}}));await W(3);await say('B, the other car');await shot('leftB');
await stand([2341,1400,0]);await W(3);await stand([3010,388,0,0.62]);console.log(tag,'left car after you were 1.2 km away',await p.evaluate(()=>{const l=_showroom.garage.left.list.at(-1);if(!l)return null;l.group.updateMatrixWorld(true);return{y:+l.y.toFixed(2),body:+l.body.matrixWorld.elements[13].toFixed(2),level:l.level}}));
}
const foot=()=>p.evaluate(()=>{const d=__hero().userData.driver;return d?d.layers.mask!==1:null}),press=async(want,n)=>{await p.keyboard.press('KeyF');for(let i=0;i<200&&await foot()!==want;i++)await W(1);await W(2);console.log(tag,want?'out:':'in:',await foot()===want);return say(n);};
if(part==='3'){
for(const [n,q] of [['pavement',[2344,1400,0]],['under deck A',[2893,2518,.6,.62]],['expressway',[3088,761,-1.397,7.7]]]){await stand(q);await say(n);await press(true,n+', out');await press(false,n+', in');}
const spans=await p.evaluate(()=>{const D=_world.district,o=[];for(const s of D.segments){const x=(s.ax+s.bx)/2,z=(s.az+s.bz)/2,h=D.elevationAt(x,z);if(h>1&&s.cls!=='freeway')o.push([x,z,Math.atan2(-(s.bz-s.az),s.bx-s.ax),h+.65])}return o.filter((_,i)=>i%Math.ceil(o.length/6)===0)});for(const q of spans){await stand(q);await say('bridge or ramp');}
console.log(tag,'pictures in 5 s',await p.evaluate(()=>new Promise(r=>{let n=0;const f=()=>{n++;requestAnimationFrame(f)};f();setTimeout(()=>r(n),5000)})));
await stand([2341,1400,0]);await p.evaluate(()=>{_dispatch.requestTank({x:2341,z:1400,yaw:0},0)});for(let i=0;i<30&&await p.evaluate(()=>_activeVehicle?.type)!=='tank';i++){await p.keyboard.press('KeyF');await W(3);}console.log(tag,'in a',await p.evaluate(()=>_activeVehicle?.type));await p.keyboard.press('KeyF');await W(6);await say('out of it');
await p.evaluate(()=>{const c=__car();window.__d0=c.impact;__warp(2341,1400,0);c.vx=24;c.yaw=.9;c.vz=-24*Math.sin(.9);c.vx=24*Math.cos(.9);window.__top=0;setInterval(()=>{__top=Math.max(__top,c.impact||0)},4)});for(let i=0;i<5;i++){await W(1.5);await say('crash '+i);}console.log(tag,'hardest hit',await p.evaluate(()=>+__top.toFixed(1)));
}
if(part!=='1'&&part!=='3'){
await stand([3088,761,-1.397,7.7]);await say('on the expressway');await p.keyboard.press('KeyF');await W(5);await say('there, on foot');await p.keyboard.press('KeyF');await W(5);await say('there, back in');
for(const [n,c] of [['lift bridge','lift'],['Broadway bridge','broadway'],['raceway','track'],['garage','garage'],['base','base']]){await p.evaluate((c)=>__cmd('/tp '+c),c);await W(5);await say(n);}
// a pavement, then into a wall from there
const q=await p.evaluate(()=>{const D=_world.district;for(let r=0;r<60;r++)for(let a=0;a<6.28;a+=.2){const x=2341+Math.cos(a)*r,z=1400+Math.sin(a)*r,t=D.tarmacDepth(x,z);if(t>1.9&&t<2.6)return[x,z]}});await stand([q[0],q[1],0]);await say('pavement');await shot('pavement');
await p.evaluate(()=>{const c=__car();c.vx=22;c.vz=0;c.yaw=0});for(let i=0;i<6;i++){await W(1);await say('crash '+i);}
await p.evaluate(()=>{const c=__car();window._dispatch.requestTank({x:c.x,z:c.z,yaw:0},0)});await W(12);await p.keyboard.press('KeyF');await W(5);await say('tank called, F');console.log(tag,'now in',await p.evaluate(()=>window._activeVehicle?.type));await p.keyboard.press('KeyF');await W(5);await say('F again');
await stand([2341,1400,0]);await p.keyboard.press('KeyR');await W(4);await say('R, put back');}
console.log(tag,'page errors',errs);await b.close();process.exit(0);
