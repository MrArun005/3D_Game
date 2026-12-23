import '../../../../tools/sim/city.mjs'; globalThis.saved={}; globalThis.localStorage={getItem:k=>saved[k]??null,setItem:(k,v)=>{saved[k]=String(v)}};
import { readFileSync } from 'node:fs';
const R=new URL('../../../../src/',import.meta.url).href;
const { StoryManager } = await import(R+'game/storyMissions.js');
const { campaign } = await import(R+'game/campaign.js');
const { firstTrain, firstPlaces } = await import(R+'game/firstTrain.js');
const { District } = await import(R+'world/district.js');
const { Robbery } = await import(R+'game/robbery.js');
const { Stores } = await import(R+'world/stores.js');
const { Mission } = await import(R+'game/mission.js');
const { Jobs } = await import(R+'game/jobs.js').then(m=>({Jobs:m.Jobs??Object.values(m).find(v=>v.prototype?.toggle)}));
const { useDistrict } = await import(R+'world/metrics.js');
const PA = await import(R+'world/playArea.js'); const RP=await import(R+'game/reputation.js'); const DS=await import(R+'game/dispatch.js');
const THREE=await import(new URL('../../../../node_modules/three/build/three.webgpu.js',import.meta.url).href);
const D=JSON.parse(readFileSync(new URL('../../../../public/halstead-bay.district.json',import.meta.url)));
const d=new District(D,{play:PA.COMPACT_POLY}); useDistrict(d);
console.log('safehouses in compact:',RP.SAFENETWORK.map(h=>`${h.name} ${d.play.contains(h.x,h.z)}`).join('; '));
{ const s=new StoryManager(null,{wanted:0},{flash(){}},{addCash(){}}); s.robbery={restock(){}}; s.useFirst(firstTrain(firstPlaces(d))); s.useCampaign(campaign({base:null,rail:firstPlaces(d)})); s.useArea(d.play,d.graph.nodes); s.done=new Set(['crew_1','crew_2','crew_3','crew_4']);
 for(const m of s.all) s.done.add(m.id); s.done.delete('camp_9a');s.done.delete('camp_9b'); let bad=0;
 for(const m of s.all){ s.active=null; if(!s.startMission(m.id,{x:0,z:0})){console.log('not startable',m.id);continue} s.active.steps.forEach((t,i)=>{if(t.target&&!d.play.contains(t.target.x,t.target.z)){bad++;console.log('outside after remap',m.id,i,t.text)}}); }
 console.log('steps outside after remap',bad); }
// crew_1 with the real till
{ const scene=new THREE.Scene(); const world={district:d,extraSolids:[],nearbyBuildings:()=>[],nearbyParked:()=>[]}; const stores=new Stores(scene,d,world); const flashes=[];
 const s=new StoryManager(null,{wanted:0},{flash:t=>flashes.push(t),showVictoryBanner(){}},{addCash(){}}); const rob=new Robbery(stores,{flash:t=>flashes.push(t),sound(){},shatter(){},alarm(){},wanted:()=>0,cash(){},take:(b,n)=>s.onTake(b,n)}); s.robbery=rob;
 const st=stores.list.find(q=>q.block===311); const {toWorld}=await import(R+'world/stores.js'); const inside=toWorld(st,0,0); const out=toWorld(st,0,30);
 st.hold.till=0; st.hold.state='fled'; st.hold.since=0; // robbed just before
 const go=(p,sec)=>{for(let t=0;t<sec;t+=0.1){rob.update(0.1,{x:p[0],z:p[1],yaw:0,onFoot:true,armed:false}); s.update({x:p[0],z:p[1],speed:0},0.1);}};
 s.startMission('crew_1',{x:0,z:0}); console.log('crew_1 begins, step',s.stepIdx,'till',st.hold.till); go(out,1); go(inside,1); console.log('walked in: step',s.stepIdx,s.active.steps[s.stepIdx].text,'till',st.hold.till,'touched',st.hold.touched); go(inside,120); console.log('2 min inside: step',s.stepIdx,'till',st.hold.till); go(out,100); console.log('100 s outside: till',st.hold.till); go(out,220); console.log('320 s outside: till',st.hold.till); }
// job + story
{ const m=new Mission({add(){}},d); const hud={flash(){},setJob(){}}; const j=new Jobs(m,{wanted:0},hud,d); const s=new StoryManager(m,{wanted:0},{flash(){}},{addCash(){}}); s.robbery={restock(){}};
 const car={x:2355,z:1408,vx:0,vz:0,fwdSpeed:0}; for(let k=0;k<300&&j.job?.kind!=='courier';k++){if(j.job)j.toggle(car); j.toggle(car);} console.log('job',j.job?.kind,'limit',j.job?.limit.toFixed(0));
 s.startMission('race_1',car); console.log('story from the phone during a job: job still',!!j.job,'marker story',m.isStory); for(let t=0;t<400&&j.job;t++){m.update(car,1); j.update(car,1); s.update(car,1,{});} console.log('after the job runs out: story active',!!s.active,'marker visible',m.marker.visible,'mission.active',m.active); }
{ const w={district:d}; const svc=Object.create(DS.DispatchService.prototype); const src=readFileSync(new URL('../../../../src/game/dispatch.js',import.meta.url),'utf8'); let on=0,n=0; for(const nd of d.graph.nodes.filter((_,i)=>i%5===0)){ for(let r=24,done=0;r<=80&&!done;r+=14)for(const o of [0,.4,-.4,.8,-.8]){const tx=nd.x+Math.cos(o)*r,tz=nd.y-Math.sin(o)*r; if(d.tarmacDepth(tx,tz)>1.8){n++; done=1; break}} } console.log('street drop: nodes tried',n,'- chosen point is always >1.8 m OFF the tarmac by the test used'); }
// the other order: a story job is on, then G is pressed. Dropped with a second G, or left to run out; then you find the place yourself
for(const how of ['dropped','ran out']){ const m=new Mission({add(){}},d),j=new Jobs(m,{wanted:0},{flash(){},setJob(){}},d),s=new StoryManager(m,{wanted:0},{flash(){}},{addCash(){}}); s.robbery={restock(){}};
 const car={x:2355,z:1408,vx:0,vz:0,speed:0,fwdSpeed:0}; s.startMission('tokyo_1',car); const a=[m.isStory,m.marker.visible]; do{ if(j.job)j.toggle(car); if(j.job===null&&m.isStory===false)s.startMission('tokyo_1',car); j.toggle(car);}while(j.job?.kind!=='courier'); const b=m.isStory;
 if(how==='dropped')j.toggle(car); else for(let t=0;t<900&&j.job;t++){m.update(car,1);j.update(car,1);s.update(car,1,{});} for(let t=0;t<120;t++){m.update(car,1);j.update(car,1);s.update(car,1,{});}
 const c=[!!s.active,s.stepIdx,m.marker.visible]; const t=s.active?.steps[s.stepIdx]?.target; if(t){car.x=t.x;car.z=t.z;for(let k=0;k<20;k++){s.update(car,.1,{});}} console.log(`story then G, G ${how}: story marker before ${a}, with the job on ${b}; two minutes later story active/step/marker ${c}; at the place itself: step ${s.stepIdx} marker ${m.marker.visible}`); }
