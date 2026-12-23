// Junctions a walker can cross at, crossings made, people stuck. ~70 s. node docs/audit/4-people/probe-cross.mjs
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

// 1. can anybody ever stand within 7 m of a junction's middle, off the road?
let can=0,all=0,near7=[];const probe=new Crowd(new THREE.Scene(),district,1);
for(const j of probe.junctions.values()){all++;let ok=false;for(let r=0;r<7&&!ok;r+=.5)for(let a=0;a<6.28&&!ok;a+=.2)if(district.roadDepth(j.x+Math.cos(a)*r,j.y+Math.sin(a)*r)>=.5)ok=true;if(ok){can++;near7.push([j.x|0,j.y|0]);}}
console.log('junctions',all,'with any pavement within 7 m of the middle',can,near7.slice(0,6).join(' | '));
// 2. crossings started and people spinning, at six places, 3 minutes
const pl=[...probe.junctions.values()].filter((_,i,a)=>i%Math.floor(a.length/7)===0).slice(0,6).map(j=>[j.x,j.y]);
let crossed=0,pm=0,stuck={},spinT=0,yawSwing=[];
for(const [x,z] of [[2300,1500],[2354,1408],...pl]){const crowd=new Crowd(new THREE.Scene(),district,N),B=bodies(N);crowd.solids=(a,b)=>world.nearbyBuildings(a,b);crowd.things=world.things;crowd.wear(B);const you={x,z,speed:0,yaw:0,onFoot:true};let T=0,sp=0;const seen=new Set();const run=new Uint16Array(N);
 for(let f=0;f<60*90;f++){const was=crowd.people.map(p=>[p.x,p.z,p.yaw,p.cross,B.yaw?.[crowd.people.indexOf(p)]]);T+=dt;crowd.signalTime=T;crowd.update(you,dt);crowd.people.forEach((p,i)=>{if(!p.live)return;pm+=dt/60;if(p.cross&&!was[i][3])crossed++;const dy=Math.abs(Math.atan2(Math.sin(p.yaw-was[i][2]),Math.cos(p.yaw-was[i][2])));if(dy>3&&p.x===was[i][0]&&p.z===was[i][1]){run[i]++;if(run[i]>60){spinT+=dt/60;if(!seen.has(i)){seen.add(i);const w=crowd.solids(p.x,p.z),h=Math.hypot(p.x-p.hx,p.z-p.hz);const k=inWall(w,p.x,p.z)?'in the wall margin':h>25.9?'past the leash':district.roadDepth(p.x,p.z)<.5?'on/at tarmac':'boxed in';stuck[k]=(stuck[k]??0)+1;}if(run[i]===120)yawSwing.push(Math.abs(B.yaw[i]-was[i][4]));}}else run[i]=0;});}
 console.log([x|0,z|0],'spinners',seen.size);}
console.log('person-minutes',pm.toFixed(0),'crossings',crossed,'minutes spent spinning',spinT.toFixed(1),stuck,'drawn turn a frame, rad',yawSwing.slice(0,6).map(v=>v.toFixed(2)));
process.exit(0);
