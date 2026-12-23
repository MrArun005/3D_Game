import './hook.mjs';
const R=new URL('../../../../src/',import.meta.url).href;
const { RaceCircuit } = await import(R+'game/raceCircuit.js');
const { getSampledTrack } = await import(R+'world/raceTrack.js');
let ms=1e6; performance.now=()=>ms; globalThis.setTimeout=()=>0;
const path=getSampledTrack(2);
let L=0; const cum=[0]; for(let i=1;i<=path.length;i++){L+=Math.hypot(path[i%path.length].x-path[i-1].x,path[i%path.length].z-path[i-1].z);cum.push(L)}
for (const v of [30,37,45,60,80]) {
  let paid=null; const rc=new RaceCircuit({add(){}},{flash(){}},{makeCar:()=>({})},{}, {fitted:'x',equipRaceCar(){},addCash:n=>paid=n});
  const car={}; rc.startCircuitRace(car);
  // start index nearest pole
  let i0=0,bd=1e9; path.forEach((p,i)=>{const d=Math.hypot(p.x-car.x,p.z-car.z); if(d<bd){bd=d;i0=i}});
  let s=cum[i0],places=new Set(),t=0; const dt=1/60, places10=[];
  while(rc.state!=='finished'&&t<900){t+=dt;ms+=dt*1000; if(rc.state==='racing'){s+=v*dt; let q=s%L,i=cum.findIndex(c=>c>q)-1; if(i<0)i=0; const a=path[i%path.length],b=path[(i+1)%path.length],k=(q-cum[i])/(cum[i+1]-cum[i]||1); car.x=a.x+(b.x-a.x)*k; car.z=a.z+(b.z-a.z)*k;} rc.update(dt,car); places.add(rc.playerPlace); }
  const rl=rc.rivals.map(r=>`${r.lap}:${r.clearedCount}`);
  console.log(`player ${v} m/s lap ${(L/v).toFixed(0)}s: state ${rc.state} race ${rc.totalRaceTime.toFixed(0)}s place ${rc.playerPlace} paid ${paid} | rivals lap:cleared ${rl.join(' ')} | player cleared ${rc.playerClearedCount} of ${rc.checkpoints.length}/lap, rival marks ${rc.circuitWaypoints.length}/lap, tracklen ${L.toFixed(0)}`);
}
