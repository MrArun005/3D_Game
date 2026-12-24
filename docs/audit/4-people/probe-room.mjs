// Two copies of the built game in one online room, on this machine only: node <this file> DIST PORT OUTDIR. The relay is played by this script; nothing goes out.
// Prints how high the other player's car is drawn above the road it stands on. Takes about 6 minutes (software renderer).
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const {chromium}=createRequire('/opt/node22/lib/node_modules/')('playwright'),[,,dist,port,out]=process.argv,T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg'};
http.createServer((q,r)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname),f=path.join(dist,u==='/'?'index.html':u);if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]??'application/octet-stream'});fs.createReadStream(f).pipe(r);}).listen(+port);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=WebRtcHideLocalIpsWithMdns']});
const W=(s)=>new Promise(r=>setTimeout(r,s*1000)),subs=[],told={};
const fits=(f,e)=>(!f.kinds||f.kinds.includes(e.kind))&&Object.entries(f).every(([k,v])=>k[0]!=='#'||e.tags.some(t=>t[0]===k.slice(1)&&v.includes(t[1])));
async function open(name){
  const p=await(await b.newContext({viewport:{width:200,height:125}})).newPage();p.on('pageerror',e=>console.log(name,'error',e.message.slice(0,120)));
  await p.addInitScript(()=>{const q=requestAnimationFrame.bind(window),L=[];window.__hold=false;window.requestAnimationFrame=f=>window.__hold?L.push(f):q(f);window.__go=()=>{__hold=false;for(const f of L.splice(0))q(f)};   // drawing can be stopped: at one picture a second the two never finish shaking hands
    const R=RTCPeerConnection;window.RTCPeerConnection=class extends R{constructor(c){super({...c,iceServers:[]})}};});   // no address servers: stay on this machine
  await p.routeWebSocket(/^wss:/,ws=>{ws.onMessage(m=>{const [k,a,...f]=JSON.parse(m);told[name+k]=(told[name+k]??0)+1;
    if(k==='REQ'){subs.push({ws,a,f});ws.send(JSON.stringify(['EOSE',a]));}
    if(k==='CLOSE'){const i=subs.findIndex(s=>s.ws===ws&&s.a===a);if(i>=0)subs.splice(i,1);}
    if(k==='EVENT'){ws.send(JSON.stringify(['OK',a.id,true,'']));for(const s of subs)if(s.f.some(f=>fits(f,a)))try{s.ws.send(JSON.stringify(['EVENT',s.a,a]))}catch{}}});});
  await p.goto(`http://localhost:${port}/?room=check62&webgl&quality=low&debug&nofirst&noacts&nopost&nostations&norail&nostores&nocrowd&norage&time=12`,{waitUntil:'commit'});
  for(let i=0;i<300;i++){await W(1.5);if(await p.evaluate(()=>!document.querySelector('#boot')&&!!window.__warp))break;}
  await p.keyboard.press('KeyW');await W(3);await p.evaluate(()=>{__hold=true});console.log(name,'in the city');return p;
}
const A=await open('A'),B=await open('B');
for(let i=0;i<40&&!await A.evaluate(()=>/joined the city/.test(document.body.textContent));i++)await W(2);
console.log('A was told that the other one joined:',await A.evaluate(()=>/joined the city/.test(document.body.textContent)));
console.log('relay messages',JSON.stringify(told));for(const p of [A,B])await p.evaluate(()=>__go());
const peer=()=>A.evaluate(()=>{let m=null;__hero().parent.traverse(o=>{if(o.isMesh&&o.children.some(c=>c.isSprite&&c.position.y===2.3))m=o});if(!m)return null;m.geometry.computeBoundingBox();const bb=m.geometry.boundingBox,D=_world.district,p=m.position;return{x:+p.x.toFixed(1),z:+p.z.toFixed(1),origin:+p.y.toFixed(2),lowestPaint:+(p.y+bb.min.y).toFixed(2),lowestPaintInTraffic:+bb.min.y.toFixed(2),road:+D.elevationAt(p.x,p.z).toFixed(2)}});
for(const [n,a,q] of [['street',[2341,1386.5,0,.62],[2348,1385,.5,.62]],['expressway',[3088,761,-1.397,7.62],[3089.2,768,-.9,7.62]]]){
  for(const [p,c] of [[A,a],[B,q]])await p.evaluate(([x,z,w,y])=>{__warp(x,z,w);__car().y=y},c);
  let o=null;for(let i=0;i<60;i++){await W(2);o=await peer();if(o&&Math.hypot(o.x-q[0],o.z-q[1])<4)break;}
  await W(8);console.log(n,'the other car as A draws it',JSON.stringify(await peer()),'its own physics',await B.evaluate(()=>+__car().y.toFixed(2)));
  await A.setViewportSize({width:960,height:600});await W(12);
  await A.screenshot({path:`${out}/room-${n}.png`,timeout:240000}).catch(()=>console.log('no shot'));await A.setViewportSize({width:200,height:125});
}
await b.close();process.exit(0);
