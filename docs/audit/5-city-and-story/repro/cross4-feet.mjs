import { readFileSync } from 'node:fs';
import { MotionLibrary, HumanMotion, HumanPose, motionInput } from '../../../../src/game/humanMotion.js';
const M=new URL('../../../../public/models/humans/',import.meta.url).pathname, b=readFileSync(M+'motion.bin');
const lib=new MotionLibrary(JSON.parse(readFileSync(M+'motion.json')), b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
function walk(v,deg,posture,warp,world){const m=new HumanMotion(lib,3,{idles:false}),hp=new HumanPose(lib),I=motionInput(),d=deg*Math.PI/180;I.speed=v;I.dir=d;I.posture=posture;let x=0,z=0;const st=[null,null],out=[],dt=1/120;
 for(let t=0;t<14;t+=dt){m.update(dt,I);if(!warp)m.hipYaw=0;hp.evaluate(m,{dt,breathe:false});const[vx,vz]=world?world(m.speed):[Math.cos(d)*m.speed,-Math.sin(d)*m.speed];x+=vx*dt;z+=vz*dt;if(t<4)continue;
  for(const s of[0,1]){let down=true,any=false;for(const[c,tm,w]of[[lib.clips[m.clipA],m.timeA,1-m.mix],[lib.clips[m.clipB],m.timeB,m.mix]]){if(c.group!=='gait'||w<.02)continue;any=true;const f=tm*30;if(!c.plant[s].some(([a,e])=>f>=a&&f<=e-1))down=false}
   if(down&&any)(st[s]??=[]).push([hp.feet[s*3]+x,hp.feet[s*3+2]+z]);else if(st[s]){const q=st[s];if(q.length>6)out.push(Math.hypot(q.at(-1)[0]-q[0][0],q.at(-1)[1]-q[0][1]));st[s]=null}}}
 out.sort((a,b)=>a-b);return (out[out.length>>1]*100).toFixed(1)}
for(const p of['normal','guard'])for(const v of[1.2,2.4])console.log(p,v,'m/s, ankle slide cm a step (as drawn | with hip turn):',[0,30,45,60,90,135,180].map(d=>`${d}: ${walk(v,d,p,false)}|${walk(v,d,p,true)}`).join('  '));
console.log('stepping aside at 1.3:',walk(1.3,0,'normal',false,(s)=>[s*.45,.9]),'cm');
for(const p of['normal','guard','crouch','talk','panic'])for(const T of[0,2]){const m=new HumanMotion(lib,3,{idles:false}),I=motionInput();I.posture=p;I.turn=T;const s=new Set();for(let k=0;k<240;k++){m.update(1/60,I);if(k<120)continue;s.add(lib.clips[m.clipA].name);s.add(lib.clips[m.clipB].name)}console.log('standing 2 s on:',p,'turn',T,'clips',[...s].join(','))}
