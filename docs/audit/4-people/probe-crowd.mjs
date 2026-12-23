// The real Crowd in the real city under node: half-turns, slides, and what a fright at your feet does. ~35 s. node docs/audit/4-people/probe-crowd.mjs
import { buildCity } from '../../../tools/sim/city.mjs';
import { StreetPeople, fleetClips } from '../../../src/game/streetPeople.js';
import { HumanMotion } from '../../../src/game/humanMotion.js';
import { Habits } from '../../../src/game/habits.js';
import { Speaker } from '../../../src/game/speech.js';
const c=await buildCity();
const { Crowd, inWall }=await import('../../../src/game/crowd.js');
const { people, soles, live, down, slideOf }=await import('./probe-feet.mjs');
const { lib }=await import('../../../tools/sense/motion.mjs');
const {world,district,THREE}=c, N=110, dt=1/60;
function bodies(n){const s=Object.create(StreetPeople.prototype);Object.assign(s,{count:n,ready:true,lib,clips:lib.clips,ids:Int16Array.from({length:n},(_,i)=>i),input:{speed:0,dir:0,turn:0,posture:'normal'},
 motion:Array.from({length:n},(_,i)=>{const P=people[(i*7+(i/12|0))%12];return new HumanMotion(lib,i+1,{hip:P.hipHeight,style:P.sex==='f'?'woman':'man'})}),habits:Array.from({length:n},(_,i)=>new Habits({name:'marcus'},i+1)),speech:Array.from({length:n},(_,i)=>new Speaker(i+1)),calm:new Uint8Array(n),chats:new Uint8Array(n),env:{},reach:new Float32Array(n).fill(1),
 fleet:{variants:[],live:new Uint8Array(n),poses:[],setPose(...a){this.live[a[0]]=2;this.poses[a[0]]=a;},setMouth(){},setHook(){},setHands(){},setLook(){},hide(i){this.live[i]=1;},flush(){}}});return s;}
const SPOTS={spawn:[2300,1500],tokyo:[2354,1408],kingsway:[2484,1720]};
const say=console.log;
for(const [name,[x,z]] of Object.entries(SPOTS)){
 const crowd=new Crowd(new THREE.Scene(),district,N),B=bodies(N);crowd.solids=(a,b)=>world.nearbyBuildings(a,b);crowd.things=world.things;crowd.wear(B);
 const you={x,z,speed:0,yaw:0,onFoot:true};let T=0;const tick=()=>{T+=dt;crowd.signalTime=T;crowd.update(you,dt);};
 for(let f=0;f<20*60;f++)tick();
 // ---- calm: 60 s
 const st={},cm={ahead:[],side:[],turned:[],cross:[],pair:[]};let time={},flips=0,person=0,standing=0;const last=[];
 for(let f=0;f<60*60;f++){const was=crowd.people.map(p=>({x:p.x,z:p.z,yaw:p.yaw,live:p.live,cross:p.cross}));tick();
  crowd.people.forEach((p,i)=>{if(!p.live||!was[i].live||p.down||p.scene||Math.hypot(p.x-x,p.z-z)>60)return;person+=dt;const m=B.motion[i];
   const dy=Math.abs(Math.atan2(Math.sin(p.yaw-was[i].yaw),Math.cos(p.yaw-was[i].yaw)));if(dy>1.2){flips++;last[i]=T;}
   if(m.speed<.15){standing+=dt;st[i]=null;return;}
   const kind=T-(last[i]??-9)<.6?'turned':p.cross?'cross':p.side?'side':'ahead';time[kind]=(time[kind]??0)+dt;
   const pose=B.fleet.poses[i],P=people[(i*7+(i/12|0))%12],S=soles(P,...live(m)),a=pose[4],C=Math.cos(a),s=Math.sin(a);
   S.forEach((e,k)=>{for(const v of[e.heel,e.ball]){const X=v[0],Z=v[2];v[0]=X*C+Z*s+p.x;v[2]=Z*C-X*s+p.z;}const key=i*2+k;st.t??={};const o=st.t[key];if(down(m,k)&&(!o||o.kind===kind)){(st.t[key]??={kind,l:[]}).l.push(e);}else if(o){if(o.l.length>4)cm[o.kind].push(slideOf(o.l)*100);st.t[key]=null;}});});}
 const med=(a,f=.5)=>a.length?a.sort((p,q)=>p-q)[Math.floor(a.length*f)].toFixed(1):'-';
 say(`== ${name}: within 60 m, ${(person/60).toFixed(0)} people on average, standing ${(100*standing/person).toFixed(0)}%, half-turns per person-minute ${(flips/person*60).toFixed(2)}`);
 say('  time share',Object.fromEntries(Object.entries(time).map(([k,v])=>[k,(100*v/person).toFixed(1)+'%'])));
 for(const k in cm)if(cm[k].length)say('  slide cm/step',k,'steps',cm[k].length,'median',med(cm[k]),'p90',med(cm[k],.9));
 // ---- a shot
 const live0=crowd.people.map((p)=>p.live&&Math.hypot(p.x-x,p.z-z)<40);const n0=live0.filter(Boolean).length;crowd.panic(x,z,40);
 const inside=new Set(),gone=new Set(),spin={},frames=crowd.people.map(()=>0);const ids=crowd.people.map(p=>p.hx+','+p.hz);
 for(let f=0;f<60*30;f++){const was=crowd.people.map(p=>[p.x,p.z,p.yaw,p.live]);tick();crowd.people.forEach((p,i)=>{if(!live0[i]||gone.has(i))return;
   if(!p.live||ids[i]!==p.hx+','+p.hz&&!p.crossed){gone.add(i);return;}
   const w=crowd.solids(p.x,p.z);if(inWall(w,p.x,p.z,-.3))inside.add(i);
   const dy=Math.abs(Math.atan2(Math.sin(p.yaw-was[i][2]),Math.cos(p.yaw-was[i][2])));if(T&&!(p.panic>0)&&dy>3&&p.x===was[i][0]&&p.z===was[i][1])frames[i]++;});}
 say(`  after a fright at your feet: ${n0} ran; ${inside.size} got inside a building; ${gone.size} vanished within 30 s; ${frames.filter(f=>f>60).length} spun on the spot over 1 s; longest ${(Math.max(...frames)/60).toFixed(0)} s of 30`);
}
process.exit(0);
