/* 5-P01, part 1: how often would the 30 s respawn take a car the player can see?
   node respawn-in-view.mjs PLACE CARS RULE [turn]
   RULE  blind: respawn whatever the view (what traffic-jam.mjs "cure" does)
         seen:  not while the car is in the picture with no building in the way
         cone:  not while traffic.js inView() says yes (260 m, no walls asked)
   The player stands on a pavement, outside every wall; the lens 6 m behind, nearer if a wall is in the way. Fixed view: 8 headings, counted side by side for "blind".
   turn: the player looks right round once a minute. Trees, parked cars and people are not counted as cover. */
import { inWall } from '../../../../src/game/crowd.js';
import { buildCity } from '../../../../tools/sim/city.mjs';
import { readFileSync } from 'node:fs';
const built=await buildCity();
const { Chase, street }=await import('../../../../tools/sim/police.mjs');
const { firstBuildingHit }=await import('../../../../src/game/shooting.js');
const { inView }=await import('../../../../src/game/traffic.js');
const { District }=await import('../../../../src/world/district.js');
const PA=await import('../../../../src/world/playArea.js'), { useDistrict }=await import('../../../../src/world/metrics.js');
const [,,where='pave',cars=36,rule='blind',turn]=process.argv;
const city=street(), D=new District(JSON.parse(readFileSync(new URL('../../../../public/halstead-bay.district.json',import.meta.url))),{play:PA.COMPACT_POLY}); city.district=D; city.world.district=D; useDistrict(D);
const P={spawn:[2355,1408],west:[2210,1350],regent:[2400,1750],north:[2350,1150],pave:[2341,1400]}[where]; let b=null;
for(let a=0;a<6.28;a+=.1)for(let r=0;r<80;r++){const X=P[0]+Math.cos(a)*r,Z=P[1]+Math.sin(a)*r;if(D.tarmacDepth(X,Z)>1&&(!b||r<b.r)&&!inWall(built.world.nearbyBuildings(X,Z),X,Z,.6))b={r,X,Z}} const x=b.X,z=b.Z;
const all=[],have=new Set(); for(let X=x-400;X<=x+400;X+=40)for(let Z=z-400;Z<=z+400;Z+=40)for(const w of built.world.nearbyBuildings(X,Z)??[]){const k=`${w.x.toFixed(1)},${w.z.toFixed(1)},${w.hw.toFixed(1)}`;if(!have.has(k)){have.add(k);all.push(w)}}
const HALF=0.778;    // half the width of the picture: 58 degrees high (main.js) at 16:9 is 89 wide
const eye=(h)=>{const dx=-Math.cos(h),dz=Math.sin(h),t=Math.min(6,firstBuildingHit(x,2.6,z,dx,0,dz,all,6)-.3);return{x:x+dx*t,z:z+dz*t,h}};      // pulled in before a wall, as the game does
const clear=(e,v)=>{for(const[o,y]of[[0,1.3],[1.8,.9],[-1.8,.9]]){const tx=v.x+Math.cos(v.yaw)*o,tz=v.z-Math.sin(v.yaw)*o,dx=tx-e.x,dy=y-2.6,dz=tz-e.z,L=Math.hypot(dx,dy,dz);if(!(firstBuildingHit(e.x,2.6,e.z,dx/L,dy/L,dz/L,all,L)<L-.5))return true}return false};
const framed=(e,v)=>Math.abs(Math.atan2(Math.sin(Math.atan2(-(v.z-e.z),v.x-e.x)-e.h),Math.cos(Math.atan2(-(v.z-e.z),v.x-e.x)-e.h)))<HALF;
const seen=(h,v)=>{const e=eye(h);return framed(e,v)&&clear(e,v)};
const c=new Chase(city,{x,z,cars:+cars}),T=c.traffic,orig=T.update.bind(T);let clock=0;T.update=(me,dt)=>{clock+=dt;return orig(me,dt,clock)};
const still=new Map(),H=[...Array(8)].map((_,i)=>i*Math.PI/4),vis=H.map(()=>0),dist=[];let n=0,any=0,worst=0,now=0;const line=[];
for(let m=1;m<=15;m++){c.run(60,(q,dt)=>{now+=dt;const h=turn?now/60*2*Math.PI:0;for(const v of T.cars){if(!v.live){still.set(v,0);continue}
  if(Math.abs(v.speed)>=.2){still.set(v,0);continue} const s=(still.get(v)||0)+dt;still.set(v,s);worst=Math.max(worst,s);if(s<30)continue;const d=Math.hypot(v.x-x,v.z-z);if(d<=60)continue;
  if(rule==='seen'&&seen(h,v))continue; if(rule==='cone'){const e=eye(h);if(inView(v.x,v.z,{x:e.x,z:e.z,fx:Math.cos(h),fz:-Math.sin(h),dx:Math.cos(h),dz:-Math.sin(h)},260))continue}
  n++;const hits=H.map(k=>seen(k,v));hits.forEach((y,i)=>vis[i]+=y);if(hits.some(Boolean)){any++;dist.push(d)} v.live=false;v.mesh.visible=false;still.set(v,0)}});line.push([...still.values()].filter(s=>s>45).length)}
dist.sort((a,b)=>a-b);
console.log(`${where} (${x.toFixed(0)},${z.toFixed(0)}; ${all.length} boxes) ${cars} cars, ${rule}${turn?', looking round':''}: ${n} respawns in 15 min; `+(rule==='blind'?`no building between lens and car: ${any} (${(100*any/Math.max(1,n)).toFixed(0)}%), middle distance ${(dist[dist.length>>1]??0).toFixed(0)} m; in the picture for a fixed view, by heading ${vis.join(' ')} (mean ${(vis.reduce((a,q)=>a+q,0)/8).toFixed(1)}, one every ${(15*60/Math.max(.01,vis.reduce((a,q)=>a+q,0)/8)).toFixed(0)} s); `:'')+`standing >45 s by minute ${line.join(' ')}; longest ${worst.toFixed(0)} s`);
process.exit(0);
