import { readFileSync } from 'node:fs';
import { buildCity } from '../../../../tools/sim/city.mjs';
const { district:D, world, stores } = await buildCity();
const { Crowd, inWall } = await import('../../../../src/game/crowd.js');
const { MotionLibrary, HumanMotion, motionInput } = await import('../../../../src/game/humanMotion.js');
const M=new URL('../../../../public/models/humans/',import.meta.url).pathname, b=readFileSync(M+'motion.bin');
const lib=new MotionLibrary(JSON.parse(readFileSync(M+'motion.json')), b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
const THREE=await import('three');
class Bodies{ constructor(n){this.m=[];for(let i=0;i<n;i++)this.m.push(new HumanMotion(lib,i+1,{style:['man','woman','old'][i%3]}));this.I=motionInput();this.reach=new Float32Array(n).fill(1)}
 arrive(i,p){const m=this.m[i];m.reset(p.speed);p.fell=false;if(p.speed>0.15&&p.speed<2)p.speed=p.mate?.met?p.mate.speed:m.pace}
 pace(i,p,w,dt){const m=this.m[i];if(p.fell){p.fell=false;m.play('getup_back',{fade:.2,rate:1.7})}this.I.speed=m.busy?0:w;this.I.posture=p.panic>0?'panic':'normal';this.I.dir=0;m.update(dt,this.I);return m.speed}
 fall(i,p,dt){if(!p.fell){p.fell=true;this.m[i].play('fall_back',{fade:.08,rate:1.35,hold:true})}this.I.speed=0;this.I.posture='normal';this.m[i].update(dt,this.I)}
 write(){} hide(){} flush(){} }
const solids=(x,z)=>{const w=world.nearbyBuildings(x,z)??[],s=stores?.at(x,z,8);return s?[...w,s.whole]:w};
const mk=(n)=>{const c=new Crowd(new THREE.Scene(),D,n);c.solids=solids;c.bodies=new Bodies(n);c.fleet.write=()=>{};c.fleet.flush=()=>{};c.fleet.hide=()=>{};return c};
const DT=1/60;let t=0;
/* per person: a flip is a half turn in one frame; stuck = at least 30 flips in the last second */
const watch=(c,you,sec,each)=>{const S=c.people.map(p=>({y:p.yaw,f:[],stuck:0,run:0,max:0}));for(let k=0;k<sec*60;k++){t+=DT;c.signalTime=t;const was=c.people.map(p=>[p.live,p.x,p.z]);c.update(you,DT);c.people.forEach((p,i)=>{const s=S[i],d=Math.abs(Math.atan2(Math.sin(p.yaw-s.y),Math.cos(p.yaw-s.y)));if(d>3&&!p.down)s.f.push(k);s.y=p.yaw;while(s.f.length&&s.f[0]<k-60)s.f.shift();if(s.f.length>30){s.stuck+=DT;s.run+=DT;s.max=Math.max(s.max,s.run)}else s.run=0;each?.(p,i,k,was[i])})}return S};

/* You stand on the pavement in the middle of a block, people settle for 20 s, you fire once (24 m, main.js:1330). */
let r=5;const rnd=()=>(r=(r*9301+49297)%233280)/233280;
let ran=0,shook=0,gone=0,in0=0,deep=[],why={road:0,wall:0,leash:0},longest=0,n=0,calmN=0,mates=0;
const E=D.graph.edges.filter(e=>{const P=e.points,a=P[(P.length>>1)-1],q=P[P.length>>1];return Math.hypot(a[0]-q[0],a[1]-q[1])>50});
while(n<24){const e=E[Math.floor(rnd()*E.length)],P=e.points,i=P.length>>1,a=P[i-1],q=P[i],L=Math.hypot(q[0]-a[0],q[1]-a[1]),ux=(q[0]-a[0])/L,uz=(q[1]-a[1])/L,o=e.width/2+2,x=(a[0]+q[0])/2-uz*o,z=(a[1]+q[1])/2+ux*o;if(D.roadDepth(x,z)<.5||inWall(solids(x,z),x,z))continue;n++;
 const c=mk(110),you={x,z,speed:0,fwdSpeed:0,yaw:0,onFoot:true};const C=watch(c,you,20);C.forEach((s,i)=>{if(s.max>10){calmN++;const p=c.people[i];if(p.mate&&!p.talks)mates++}});
 const calm=new Set(c.people.filter((p,i)=>C[i].max>1)),set=new Set(c.people.filter(p=>p.live&&!p.down&&!calm.has(p)&&Math.hypot(p.x-x,p.z-z)<=24)),lost=new Set(),ins=new Set();c.panic(x,z,24);
 const T=watch(c,you,30,(p,i,k,w)=>{if(!set.has(p)||lost.has(p))return;if(w[0]&&(!p.live||Math.hypot(p.x-w[1],p.z-w[2])>3)){lost.add(p);let d=-9;for(const B of solids(w[1],w[2])){const co=Math.cos(B.angle),s=Math.sin(B.angle),dx=w[1]-B.x,dz=w[2]-B.z;d=Math.max(d,Math.min(B.hw-Math.abs(dx*co+dz*s),B.hd-Math.abs(dz*co-dx*s)))}deep.push(d);return}if(inWall(p.walls,p.x,p.z,0))ins.add(p)});
 ran+=set.size;gone+=lost.size;in0+=ins.size;c.people.forEach((p,i)=>{if(set.has(p)&&!lost.has(p)&&T[i].max>1){shook++;longest=Math.max(longest,T[i].max);if(D.roadDepth(p.x,p.z)<.5)why.road++;else if(inWall(p.walls,p.x,p.z))why.wall++;else if(Math.hypot(p.x-p.hx,p.z-p.hz)>25)why.leash++}});
}
console.log(`one shot at ${n} mid-block points: ${ran} people ran; ${shook} then shook over 1 s (longest ${longest.toFixed(0)} s; standing at the end on road ${why.road}, in a wall's margin ${why.wall}, past the leash ${why.leash}); ${in0} seen inside a wall; ${gone} taken away, depth behind the wall when it happened: ${deep.map(d=>d.toFixed(1)).sort((a,b)=>a-b).join(' ')}`);
console.log(`calm: ${calmN} people shook over 10 s of the first 20, of them placed as somebody's companion ${mates}`);
/* the driver put out, and you with a gun in your hand (9 m fright) */
{const c=mk(110),e=E[3],P=e.points,i=P.length>>1,a=P[i-1],q=P[i],L=Math.hypot(q[0]-a[0],q[1]-a[1]),ux=(q[0]-a[0])/L,uz=(q[1]-a[1])/L,x=(a[0]+q[0])/2-uz*e.width/4,z=(a[1]+q[1])/2+ux*e.width/4,you={x:x+2,z,speed:0,yaw:0,onFoot:true};watch(c,you,8);c.eject(x,z,Math.atan2(-uz,ux));const p=c.people.find(p=>p.speed===2.6),x0=p.x,z0=p.z,id=c.people.indexOf(p);const A=watch(c,you,2);c.panic(you.x,you.z,9);const B=watch(c,you,25);console.log(`driver put out: shook ${A[id].stuck.toFixed(1)} of 2 s; after a gun was raised moved ${Math.hypot(p.x-x0,p.z-z0).toFixed(0)} m, then shook ${B[id].stuck.toFixed(1)} of 25 s`)}
process.exit(0);
