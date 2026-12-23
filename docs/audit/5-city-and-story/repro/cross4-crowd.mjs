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
const deg=new Map();for(const e of D.graph.edges)for(const k of[e.a,e.b])deg.set(k,(deg.get(k)||0)+1);
const J=D.graph.nodes.filter(n=>(deg.get(n.id)||0)>=3);
let near=0,near12=0;for(const n of J){let a=0,c=0;for(let x=-12;x<=12;x+=.5)for(let z=-12;z<=12;z+=.5){const r=Math.hypot(x,z);if(r<12&&D.roadDepth(n.x+x,n.y+z)>=.5){c++;if(r<7)a++}}near+=a>0;near12+=c>0}
console.log('junctions',J.length,'with pavement inside 7 m',near,'inside 12 m',near12);
const DT=1/60;let t=0;
/* per person: a flip is a half turn in one frame; stuck = at least 30 flips in the last second */
const watch=(c,you,sec,each)=>{const S=c.people.map(p=>({y:p.yaw,f:[],stuck:0,run:0,max:0}));for(let k=0;k<sec*60;k++){t+=DT;c.signalTime=t;const was=c.people.map(p=>[p.live,p.x,p.z]);c.update(you,DT);c.people.forEach((p,i)=>{const s=S[i],d=Math.abs(Math.atan2(Math.sin(p.yaw-s.y),Math.cos(p.yaw-s.y)));if(d>3&&!p.down)s.f.push(k);s.y=p.yaw;while(s.f.length&&s.f[0]<k-60)s.f.shift();if(s.f.length>30){s.stuck+=DT;s.run+=DT;s.max=Math.max(s.max,s.run)}else s.run=0;each?.(p,i,k,was[i])})}return S};
const far=J.filter(n=>D.roadDepth(n.x,n.y)<0);
const places=[['pave by spawn',2341,1400],['west',2235,1361],['north',2347,1164],...[7,60,111,170,205].map(i=>['junction '+J[i].id,J[i].x,J[i].y])];
let cross=0,pm=0,stuckP=0,stuckT=0;
for(const [name,x,z] of places){
 const c=mk(110),you={x,z,speed:0,fwdSpeed:0,yaw:0,onFoot:true};watch(c,you,4);
 let cr=0;const was=new Set();const S=watch(c,you,90,(p)=>{if(p.live)pm+=DT/60;if(p.cross&&!was.has(p)){was.add(p);cr++}if(!p.cross)was.delete(p)});cross+=cr;
 const st=S.map((s,i)=>[i,s.max,s.stuck]).filter(q=>q[1]>1);stuckP+=st.length;stuckT+=st.reduce((a,q)=>a+q[2],0);
 const free=c.people.filter(p=>!p.live).length;
 console.log(`${name} (${x|0},${z|0}) calm 90 s: live ${110-free}, crossings ${cr}, shaking >1 s ${st.length} ${st.map(q=>{const p=c.people[q[0]];return `#${q[0]} ${q[1].toFixed(0)}s margin ${inWall(p.walls,p.x,p.z,.35)}`}).join('; ')}`);
 // the shot: main.js panics 24 m round you
 const set=new Set(c.people.filter(p=>p.live&&!p.down&&Math.hypot(p.x-x,p.z-z)<=24));c.panic(x,z,24);const S0=[...set].map(p=>[p,p.x,p.z]);let gone=[],inside=new Set();const lost=new Set();
 const T=watch(c,you,30,(p,i,k,w)=>{if(!set.has(p)||lost.has(p))return;if(w[0]&&(!p.live||Math.hypot(p.x-w[1],p.z-w[2])>3)){lost.add(p);let depth=-9;for(const B of solids(w[1],w[2])){const co=Math.cos(B.angle),s=Math.sin(B.angle),dx=w[1]-B.x,dz=w[2]-B.z;depth=Math.max(depth,Math.min(B.hw-Math.abs(dx*co+dz*s),B.hd-Math.abs(dz*co-dx*s)))}gone.push([k/60,depth,Math.hypot(w[1]-x,w[2]-z)]);return}if(inWall(p.walls,p.x,p.z,0))inside.add(p)});
 const sh=c.people.map((p,i)=>[p,T[i].max]).filter(q=>set.has(q[0])&&!lost.has(q[0])&&q[1]>1);
 console.log(`   shot: ${set.size} run, ${inside.size} seen inside a wall, ${gone.length} taken away (${gone.map(g=>g[0].toFixed(1)+'s '+g[1].toFixed(1)+'m deep '+g[2].toFixed(0)+'m off').join(', ')}), shaking >1 s ${sh.length}, longest ${Math.max(0,...sh.map(q=>q[1])).toFixed(0)}s`);
}
console.log('TOTAL person-minutes',pm.toFixed(0),'crossings',cross,'shaking in calm',stuckP,'people',(stuckT/60).toFixed(1),'min');
// carjack: a point in each lane of 40 random edges
let r=0;const rnd=()=>(r=(r*9301+49297)%233280)/233280;const res=[];
for(const n of [110,320])for(let k=0;k<(n==110?12:3);k++){const e=D.graph.edges[Math.floor(rnd()*D.graph.edges.length)],P=e.points,i=P.length>>1,a=P[i-1],q=P[i],L=Math.hypot(q[0]-a[0],q[1]-a[1])||1,ux=(q[0]-a[0])/L,uz=(q[1]-a[1])/L,o=e.width/4,x=(a[0]+q[0])/2-uz*o,z=(a[1]+q[1])/2+ux*o,yaw=Math.atan2(-uz,ux);
 const c=mk(n),you={x,z,speed:0,fwdSpeed:0,yaw:0,onFoot:true};watch(c,you,8);const free=c.people.filter(p=>!p.live).length,b4=c.people.map(p=>[p.x,p.z]);c.eject(x,z,yaw);const id=c.people.findIndex(p=>p.speed===2.6),p=c.people[id],x0=p.x,z0=p.z;const S=watch(c,you,20);
 res.push(`n${n} w${e.width} depth ${D.roadDepth(x0,z0).toFixed(1)}: free ${free} slot ${id} from ${Math.hypot(b4[id][0]-x,b4[id][1]-z).toFixed(0)}m, shook ${S[id].stuck.toFixed(1)}s moved ${Math.hypot(p.x-x0,p.z-z0).toFixed(1)}m`)}
console.log(res.join('\n'));
process.exit(0);
