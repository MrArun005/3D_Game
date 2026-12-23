/* 5-09 and 5-31: when a G job has taken the story's marker, what is still shown? Marker (Mission) and route (navigation.js),
   fed exactly as main.js:4106-4121 feeds it: the story's target first, whoever owns the marker. */
import '../../../../tools/sim/city.mjs'; const saved={}; let clock=1e6; performance.now=()=>clock;      // navigation.js counts real time
 globalThis.localStorage={getItem:k=>saved[k]??null,setItem:(k,v)=>{saved[k]=String(v)}};
import { readFileSync } from 'node:fs';
const g=(p)=>import('../../../../src/'+p);
const { StoryManager }=await g('game/storyMissions.js'),{ Mission }=await g('game/mission.js'),{ Jobs }=await g('game/jobs.js'),N=await g('game/navigation.js'),{ District }=await g('world/district.js'),PA=await g('world/playArea.js'),{ useDistrict }=await g('world/metrics.js'),{ missionLine }=await g('ui/hud.js').catch(()=>({}));
const d=new District(JSON.parse(readFileSync(new URL('../../../../public/halstead-bay.district.json',import.meta.url))),{play:PA.COMPACT_POLY}); useDistrict(d);
const Nav=Object.values(N).find(v=>v.prototype?.update&&v.prototype?.setWaypoint), xz=(p)=>p&&({x:p.x,z:p.z??p.y});
for(const how of ['dropped','ran out']) for(const id of ['tokyo_1','race_1']){
 const m=new Mission({add(){}},d), nav=new Nav(d), hud={flash(){},setJob(){}}, j=new Jobs(m,{wanted:0},hud,d,null,nav), s=new StoryManager(m,{wanted:0},hud,{addCash(){}},null,nav); s.robbery={restock(){}};
 const car={x:2355,z:1408,vx:0,vz:0,speed:0,fwdSpeed:0,yaw:0};
 const step=()=>{clock+=1000;const T=s.active?.steps[s.stepIdx]?.target,J=j.job; nav.update(car,T?xz(T):J?xz(J.pickedUp?J.b:J.a):m.active?xz(m.points[m.index]):null)};
 const say=(w)=>{step();const T=xz(s.active?.steps[s.stepIdx]?.target),e=nav.routePoints?.at(-1),J=j.job&&xz(j.job.a),q=e&&xz(Array.isArray(e)?{x:e[0],z:e[1]}:e),far=(a,b)=>a&&b?Math.hypot(a.x-b.x,a.z-b.z).toFixed(0)+' m':'-';
  console.log(`  ${w}: marker ${m.marker.visible?(m.isStory?'story':'job'):'none'}, HUD line ${missionLine?JSON.stringify(missionLine(m)):'?'}, route ${nav.routePoints?.length??0} points, ends ${far(q,T)} from the story's place${J?', '+far(q,J)+' from the job\'s':''}`)};
 console.log(id,how); s.startMission(id,car); say('story on'); do{if(j.job)j.toggle(car); j.toggle(car);}while(j.job?.kind!=='courier'); say('G job on');
 if(how==='dropped')j.toggle(car); else for(let t=0;t<900&&j.job;t++){m.update(car,1);j.update(car,1);s.update(car,1,{});step();} for(let t=0;t<30;t++){m.update(car,1);j.update(car,1);s.update(car,1,{});step();} say('job over, 30 s later');}
process.exit(0);
