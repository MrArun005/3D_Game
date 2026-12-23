// The driver of a car you take, and somebody knocked onto the road. ~20 s. node docs/audit/4-people/probe-eject.mjs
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

const spin=(crowd,you,p,B,secs)=>{let T=0,f0=0,walked=0,rev=0;for(let f=0;f<60*secs;f++){const w=[p.x,p.z,p.yaw];T+=dt;crowd.signalTime=T;crowd.update(you,dt);const d=Math.abs(Math.atan2(Math.sin(p.yaw-w[2]),Math.cos(p.yaw-w[2])));if(p.x===w[0]&&p.z===w[1]&&d>3)f0++;walked+=Math.hypot(p.x-w[0],p.z-w[1]);}return `spun ${(f0/60).toFixed(1)} s of ${secs}, walked ${walked.toFixed(1)} m, live ${p.live}`;};
for(const [x,z] of [[2300,1500],[2354,1408],[2196,1300]]){
 const e=district.nearestRoad?.(x,z);let rx=x,rz=z,b=9;for(let a=-30;a<30;a+=1)for(let c2=-30;c2<30;c2++){const d=district.roadDepth(x+a,z+c2);if(d<-2.8&&d>-4&&Math.hypot(a,c2)<b+30&&d<b){b=d;rx=x+a;rz=z+c2;}}
 const mk=()=>{const crowd=new Crowd(new THREE.Scene(),district,80),B=bodies(80);crowd.solids=(a,b)=>world.nearbyBuildings(a,b);crowd.things=world.things;crowd.wear(B);const you={x:rx+3,z:rz,speed:0,yaw:0,onFoot:false};for(let f=0;f<300;f++)crowd.update(you,dt);return[crowd,you,B];};
 {const [crowd,you,B]=mk();const live=crowd.people.filter(p=>p.live).length,was=crowd.people.map(p=>[p.live,p.x,p.z]);crowd.eject(rx,rz,0);const k=crowd.people.findIndex((p,i)=>Math.hypot(p.x-was[i][1],p.z-was[i][2])>3||!was[i][0]&&p.live);console.log('eject: live before',live,'of 80; body taken is slot',k,was[k][0]?'(a live pedestrian, '+Math.hypot(was[k][1]-rx,was[k][2]-rz).toFixed(0)+' m away)':'(free)','road depth',district.roadDepth(crowd.people[k].x,crowd.people[k].z).toFixed(1),spin(crowd,you,crowd.people[k],B,20));}
 {const [crowd,you,B]=mk();const p=crowd.people.find(q=>q.live&&!q.mate&&q.speed>.5);p.x=rx;p.z=rz;p.down=4.7;p.vx=p.vz=0;p.walls=[];console.log('knocked onto the road, gets up:',spin(crowd,you,p,B,25));}
}process.exit(0);