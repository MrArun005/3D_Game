import '../../../../tools/sim/city.mjs'; const saved={}; globalThis.localStorage={getItem:k=>saved[k]??null,setItem:(k,v)=>{saved[k]=String(v)}};
import { readFileSync } from 'node:fs';
const { RaceCircuit } = await import('../../../../src/game/raceCircuit.js'); globalThis.setTimeout=()=>0;
// equal progress: player and a rival at the same place on the track, every checkpoint, lap 1
{ const rc=new RaceCircuit({add(){}},{flash(){}},{makeCar:()=>({})},{}, null); const car={}; rc.startCircuitRace(car); rc.state='racing';
  const W=rc.circuitWaypoints, C=rc.checkpoints; let worst=0; const score=[]; for(const lead of [0.1,0.25,0.5,1,1.25,1.3]){ // player ahead by `lead` laps, rival at 1 lap done
    const rp=1, pp=rp+lead; const pS=(1+Math.floor(pp))*1e5+Math.floor(pp*C.length)*1e3, rS=(1+Math.floor(rp))*1e5+Math.floor(rp*W.length)*1e3; score.push(`${lead} lap ahead: ${pS} v ${rS} -> ${pS>rS?'ahead':'BEHIND'}`);} console.log(score.join('\n')); }
const { StoryManager } = await import('../../../../src/game/storyMissions.js'); const { Mission } = await import('../../../../src/game/mission.js'); const { Jobs } = await import('../../../../src/game/jobs.js');
const { District } = await import('../../../../src/world/district.js'); const PA=await import('../../../../src/world/playArea.js'); const { useDistrict }=await import('../../../../src/world/metrics.js');
const d=new District(JSON.parse(readFileSync('public/halstead-bay.district.json')),{play:PA.COMPACT_POLY}); useDistrict(d);
for (const order of ['story then G','story then G, G dropped']) { const m=new Mission({add(){}},d), j=new Jobs(m,{wanted:0},{flash(){},setJob(){}},d), s=new StoryManager(m,{wanted:0},{flash(){}},{addCash(){}});
  const car={x:2355,z:1408,vx:0,vz:0,fwdSpeed:0}; s.startMission('tokyo_1',car)||s.startMission('race_1',car); const before=[m.active,m.isStory,m.label];
  j.toggle(car); const during=[m.active,m.isStory,m.label]; if(order.includes('dropped')) j.toggle(car); else for(let t=0;t<900&&j.job;t++){m.update(car,1);j.update(car,1);s.update(car,1);}
  console.log(order,'| before',before,'| job on',during,'| after: story',s.active?.id,'marker',m.marker.visible,'mission.active',m.active); }
