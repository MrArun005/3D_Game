import './hook.mjs';
import { readFileSync } from 'node:fs';
const R=new URL('../../../../src/',import.meta.url).href;
const { StoryManager, STORY_MISSIONS } = await import(R+'game/storyMissions.js');
const { campaign } = await import(R+'game/campaign.js');
const { firstTrain, firstPlaces } = await import(R+'game/firstTrain.js');
const { nextStory } = await import(R+'game/nextStory.js');
const { District } = await import(R+'world/district.js');
const { Robbery, Holdup } = await import(R+'game/robbery.js');
const { Mission } = await import(R+'game/mission.js');
const PA = await import(R+'world/playArea.js');
const D=JSON.parse(readFileSync(new URL('../../../../public/halstead-bay.district.json',import.meta.url)));
const d=new District(D);
console.log('district.play?',!!d.play, Object.keys(PA).join(','));
const area = PA.makePlayArea([PA.COMPACT_POLY]);
const mk=()=>{const bank=[];const s=new StoryManager(null,{wanted:0,coldFor:0},{flash(){} ,showVictoryBanner(){}},{addCash:n=>bank.push(n)});s.robbery={restock(){} };s.useFirst(firstTrain(firstPlaces(d)));s.useCampaign(campaign({base:null,rail:firstPlaces(d)}));return{s,bank}};
// play whole order through nextStory; log order
{ const {s,bank}=mk(); const order=[]; let n;
 while((n=nextStory(s))&&order.length<60){order.push(n.id); if(n.guided){s.done.add(n.id);continue}
  if(!s.startMission(n.id,{x:0,z:0})){order.push('REFUSED');break}
  let k=0; while(s.active&&k++<4000){const st=s.active.steps[s.stepIdx]; s.traffic.wanted=0; s.robbery.inside=!!st.enter; s.robbery.store={block:st.enter}; if(st.rob)s.onTake(st.rob,st.take); if(st.needDowned)for(let i=0;i<9;i++)s.onOfficerDown(st.target.x,st.target.z);
   s.update({x:st.target.x,z:st.target.z,speed:0},0.5,{onFoot:!!st.onFoot||!!st.enter,free:true,at:st.ride??null,damage:0,wanted:0,x:st.target.x,z:st.target.z});}
  if(s.active){order.push('STUCK '+n.id+':'+s.stepIdx+' '+JSON.stringify(s.active.steps[s.stepIdx]).slice(0,200));break}}
 console.log('ORDER',order.join(' > ')); console.log('paid',bank.join(' '),'sum',bank.reduce((a,b)=>a+b,0));
 const left=s.all.filter(m=>!s.done.has(m.id)).map(m=>m.id+(s.playable(m)?'':'(closed)')); console.log('left',left);
 const b0=bank.length; for(const id of ['heist_3','camp_11','race_1','camp_9b']) console.log('replay',id,s.startMission(id,{x:0,z:0}));
}
// reload mid mission
{ for(const k in saved) delete saved[k]; const {s}=mk(); s.startMission('crew_1',{}); s.stepIdx=2; const t=mk(); console.log('after reload active:',t.s.active, 'hb.story',saved['hb.story']); s.fail(true); console.log('after arrest active:',s.active); }
// mission.start after fare
{ const sc={add(){}}; const m=new Mission(sc,d); m.route([{x:1,z:1}],'FARE',false,{requireStop:true}); m.start({}); const p=m.points[0]; m.update({x:p.x,z:p.y,vx:20,vz:0,fwdSpeed:20},0.01); console.log('checkpoint run after a fare: index after driving through at 20 m/s =',m.index); 
 m.route([{x:1,z:1}],'STORY',true); m.start({}); const q=m.points[0]; m.update({x:q.x,z:q.y,vx:0,vz:0},0.01); console.log('run started during a story: isStory',m.isStory,'index',m.index); }
// targets inside play
if(area){const {s}=mk(); for(const m of s.all){m.steps.forEach((st,i)=>{if(st.target&&!area.contains(st.target.x,st.target.z))console.log('raw outside',m.id,i)})}}
