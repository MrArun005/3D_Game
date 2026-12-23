import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const {chromium}=createRequire('/opt/node22/lib/node_modules/')('playwright');const [,,dist,tag,port,spots]=process.argv,P=JSON.parse(spots),out=path.dirname(new URL(import.meta.url).pathname);
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg'};
http.createServer((q,r)=>{const f=path.join(dist,decodeURIComponent(new URL(q.url,'http://x').pathname)==='/'?'index.html':decodeURIComponent(new URL(q.url,'http://x').pathname));if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]??'application/octet-stream'});fs.createReadStream(f).pipe(r);}).listen(+port);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await(await b.newContext({viewport:{width:960,height:600},deviceScaleFactor:1})).newPage();p.on('pageerror',e=>console.log('ERR',String(e).slice(0,200)));
const W=(s)=>new Promise(r=>setTimeout(r,s*1000));
await p.goto(`http://localhost:${port}/?webgl&quality=low&debug&nofirst&noacts&time=12`,{waitUntil:'commit'});
for(let i=0;i<300;i++){await W(1.5);if(await p.evaluate(()=>!document.querySelector('#boot')&&!!window._world&&!!window.__warp).catch(()=>0))break;}
await p.keyboard.press('KeyW');await W(3);
const num=()=>p.evaluate(()=>{const c=__car(),h=__hero(),u=h.userData;h.updateMatrixWorld(true);const y=(o)=>+o.matrixWorld.elements[13].toFixed(3);return{physics:+(c.y).toFixed(3),group:+h.position.y.toFixed(3),body:y(u.body),wheels:u.wheels.map(w=>y(w.steer)),rig:u.driveRig?.wheels?.length??0,wheelGround:c.wheelGround?.map(v=>+v.toFixed(3)),driver:u.driver?y(u.driver):null,x:+c.x.toFixed(1),z:+c.z.toFixed(1)}});

const cam=(pos,look)=>p.evaluate((v)=>{if(!photo.on)photo.enter();const c=photo.camera;c.position.set(...v.pos);photo.yaw=Math.atan2(v.look[0]-v.pos[0],v.look[2]-v.pos[2]);photo.pitch=Math.asin((v.look[1]-v.pos[1])/Math.hypot(...v.look.map((q,i)=>q-v.pos[i])));c.lookAt(...v.look);c.updateMatrixWorld();},{pos,look});
const shot=(n)=>p.screenshot({path:`${out}/${n}.png`,timeout:240000});
// pedestrians: stand by a road that passes under the deck and let the crowd come by itself
await p.evaluate(()=>{__warp(3150,1253.8,0.08);__car().y=0.62;__time(12);});
let hit=null;for(let i=0;i<60&&!hit;i++){await W(2);hit=await p.evaluate(()=>{const d=_world.district,L=_crowd.people.filter(q=>q.live);const u=L.filter(q=>d.elevationAt(q.x,q.z)-d.elevationAt(q.x,q.z,0)>1&&!d.inWater(q.x,q.z));window.__n=[L.length,u.length];return u.length?{x:u[0].x,z:u[0].z,i:_crowd.people.indexOf(u[0]),top:d.elevationAt(u[0].x,u[0].z),n:__n}:null});}
console.log('pedestrian',JSON.stringify(hit),JSON.stringify(await p.evaluate(()=>__n)));
if(hit){await p.evaluate((h)=>{const q=_crowd.people[h.i];window.__hold=setInterval(()=>{q.x=h.x;q.z=h.z;q.vx=q.vz=0;},5);},hit);
 console.log('fleet',await p.evaluate((h)=>{const b=_crowd.bodies;const o={};for(const k of Object.keys(b??{})){const v=b[k];if(v&&v.length&&typeof v!=='string')o[k]=v.length;}const f=b?.fleet;return JSON.stringify({b:!!b,keys:Object.keys(b??{}).slice(0,40),f:Object.keys(f??{}).slice(0,60)});},hit));
 const near=[hit.x-5,1.7,hit.z+3];await cam(near,[hit.x,1,hit.z]);await W(5);await shot('ped-street');await cam([hit.x-5,hit.top+1.7,hit.z+3],[hit.x,hit.top+1,hit.z]);await W(5);await shot('ped-deck');await p.evaluate(()=>{clearInterval(__hold);photo.exit();});}
// an officer: you stand under the deck with two stars
await p.evaluate(()=>{__warp(2893,2518,0.6);__car().y=0.62;__time(12);});await W(5);
let of=null;for(let i=0;i<90&&!of;i++){await p.evaluate((i)=>{__wanted(2.5);const c=__car();c.x=2893;c.z=2518;c.vx=c.vz=0;c.y=Math.min(c.y,.7);const q=__traffic().police.find(u=>u.live&&!u.deployed);if(i>12&&q&&Math.hypot(q.x-2893,q.z-2518)>25){q.x=2903;q.z=2524;q.speed=0;q.mesh.position.y=0;}},i);await W(2);
 of=await p.evaluate(()=>{const c=__traffic().police.find(u=>u.live&&u.deployed);return c?{x:c.officer.position.x,y:c.officer.position.y,z:c.officer.position.z,car:[c.x,c.mesh.position.y,c.z],state:c.state}:null});if(i%15===0)console.log('police',JSON.stringify(await p.evaluate(()=>__police().slice(0,3))).slice(0,300));}
console.log('officer',JSON.stringify(of));
if(of){await cam([of.x+7,1.7,of.z+7],[of.x,1,of.z]);await W(3);await shot('officer-street');const o2=await p.evaluate(()=>{const c=__traffic().police.find(u=>u.live&&u.deployed);return c?.officer.position.toArray()});console.log('officer later',o2);if(o2){await cam([o2[0]+5,o2[1]+1.7,o2[2]+5],[o2[0],o2[1]+1,o2[2]]);await W(4);await shot('officer-deck');}}
await b.close();process.exit(0);
