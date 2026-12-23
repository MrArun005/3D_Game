import { Chase, street } from '../../../../tools/sim/police.mjs';
import { District } from '../../../../src/world/district.js';
import { readFileSync } from 'node:fs';
const PA=await import(new URL('../../../../src/world/playArea.js',import.meta.url).href);
const [,,where='pave',cars=18,cure]=process.argv;
const city=street(); const D=new District(JSON.parse(readFileSync(new URL('../../../../public/halstead-bay.district.json',import.meta.url))),{play:PA.COMPACT_POLY});
city.district=D; city.world.district=D; (await import(new URL('../../../../src/world/metrics.js',import.meta.url).href)).useDistrict(D);
const P={spawn:[2355,1408],west:[2210,1350],regent:[2400,1750],north:[2350,1150],pave:[2341,1400]}[where];
let [x,z]=P; if(where!=='spawn'){ let b=null; for(let a=0;a<6.28;a+=0.1)for(let r=0;r<80;r+=1){const X=P[0]+Math.cos(a)*r,Z=P[1]+Math.sin(a)*r,t=D.tarmacDepth(X,Z); if(t>2&&(!b||r<b.r))b={r,X,Z}} x=b.X;z=b.Z; }
const c=new Chase(city,{x,z,cars:+cars}); const T=c.traffic; const orig=T.update.bind(T); let clock=0; T.update=(me,dt)=>{clock+=dt; return orig(me,dt,clock)};
const still=new Map(); let line=[],worst=0, firstLong=null;
for(let m=1;m<=15;m++){ c.run(60,(q,dt)=>{ for(const v of T.cars){if(!v.live){still.set(v,0);continue} if(cure&&(still.get(v)||0)>30&&Math.hypot(v.x-x,v.z-z)>60){v.live=false;v.mesh.visible=false;still.set(v,0);continue} if(Math.abs(v.speed)<0.2){const s=(still.get(v)||0)+dt;still.set(v,s);worst=Math.max(worst,s); if(s>60&&!firstLong)firstLong={t:q.t,cars:T.cars.filter(o=>o.live&&Math.hypot(o.x-v.x,o.z-v.z)<30).map(o=>`${o.x.toFixed(1)},${o.z.toFixed(1)} yaw ${o.yaw.toFixed(2)} v ${o.speed.toFixed(1)} still ${(still.get(o)||0).toFixed(0)} L ${o.spec.L} gate ${o.gates[0]?(o.gates[0].s-o.s).toFixed(1):'-'} lane ${o.lane} edge ${o.edge}`)}}else still.set(v,0)}}); line.push([...still.values()].filter(s=>s>45).length); }
console.log(`compact=${!!D.play} ${where} (${x.toFixed(0)},${z.toFixed(0)}) depth ${D.tarmacDepth(x,z).toFixed(1)} cars ${cars}${cure?' WITH a 30 s respawn past 60 m':''}: standing >45 s by minute ${line.join(' ')} | longest ${worst.toFixed(0)} s`);
if(firstLong)console.log('  first >60s at t=',firstLong.t.toFixed(0),'\n   '+firstLong.cars.join('\n   '));
