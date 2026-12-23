// Joint jumps in one frame, diagonal travel, cost of one person. node docs/audit/4-people/probe-poses.mjs
import { people, soles, live, down, slideOf } from './probe-feet.mjs';
import { lib, clips } from '../../../tools/sense/motion.mjs';
import { HumanMotion, motionInput } from '../../../src/game/humanMotion.js';
import { NJ, NB, samplePose, writePalette, PARENTS } from '../../../src/world/humanSkeleton.js';
import { fleetClips } from '../../../src/game/streetPeople.js';
const src='../../../src/game/';
const { umbrellaArm } = {...await import(src+'streetPeople.js'),...await import('../../../src/world/humans.js')};
const P=people.find(p=>p.name==='marcus')??people[0],pal=new Float32Array(NB*12);
function J(A,ta,B,tb,mix,hook){const q=new Float32Array(NJ*4),h=new Float32Array(3),o=new Float32Array(NJ*3);for(let i=3;i<q.length;i+=4)q[i]=1;samplePose(A,ta,B,tb,mix,q,h);for(let k=0;k<3;k++)h[k]*=P.hipHeight;hook?.(q,h);writePalette(q,P.offsets,P.rest,h[0],h[1],h[2],pal,0,o);return o;}
const jump=(a,b)=>{let m=0,k=0;for(let i=0;i<NJ;i++){const d=Math.hypot(a[i*3]-b[i*3],a[i*3+1]-b[i*3+1],a[i*3+2]-b[i*3+2]);if(d>m){m=d;k=i;}}return (m*100).toFixed(1)+' cm (joint '+k+')';};
// biggest one-frame move of any joint through state changes on HumanMotion
for(const [n,seq] of [['walk->stop->run',t=>({speed:t<3?1.3:t<5?0:4.5})],['idle->talk->panic',t=>({speed:t>5?3:0,posture:t<2?'normal':t<4?'talk':'panic'})],['fall+getup',t=>({speed:0,ev:Math.abs(t-2)<.008?'fall_back':Math.abs(t-5)<.008?'getup_back':0})]]){
 const m=new HumanMotion(lib,3,{hip:P.hipHeight}),I=motionInput();let prev=null,w=0,W='';for(let t=0;t<9;t+=1/60){const o=seq(t);I.speed=m.busy?0:o.speed;I.posture=o.posture??'normal';if(o.ev)m.play(o.ev,o.ev==='fall_back'?{fade:.08,rate:1.35,hold:true}:{fade:.2,rate:1.7});m.update(1/60,I);const j=J(...live(m));if(prev){for(let i=0;i<NJ;i++){const d=Math.hypot(j[i*3]-prev[i*3],j[i*3+1]-prev[i*3+1],j[i*3+2]-prev[i*3+2]);if(d>w){w=d;W=t.toFixed(2)+'s joint '+i;}}}prev=j;}
 console.log('street',n,'biggest one-frame move',(w*100).toFixed(1),'cm at',W);}
const C=(n)=>clips[n];
console.log('umbrella opens in one frame', jump(J(C('walk'),.5,C('walk'),.5,0),J(C('walk'),.5,C('walk'),.5,0,umbrellaArm)));
console.log('rail: walk -> fall_back cut', jump(J(C('walk'),.5,C('walk'),.5,0),J(C('fall_back'),0,C('fall_back'),0,0)));
console.log('rail: walk -> idle cut', jump(J(C('walk'),.5,C('walk'),.5,0),J(C('idle'),0,C('idle'),0,0)));
// diagonal travel: dir as hero/officers/scenes pass it
for(const d of [30,45,60,90,135,180]){const m=new HumanMotion(lib,3,{hip:P.hipHeight,idles:false}),I=motionInput();I.speed=1.2;I.dir=d*Math.PI/180;let x=0,z=0;const st=[null,null],out=[],dt=1/120;for(let t=0;t<10;t+=dt){m.update(dt,I);x+=Math.cos(I.dir)*m.speed*dt;z-=Math.sin(I.dir)*m.speed*dt;if(t<3)continue;soles(P,...live(m)).forEach((e,s)=>{for(const v of[e.heel,e.ball]){v[0]+=x;v[2]+=z;}if(down(m,s))(st[s]||=[]).push(e);else if(st[s]){if(st[s].length>6)out.push(slideOf(st[s]));st[s]=null;}});}
 out.sort((a,b)=>a-b);console.log('travel',d,'deg off facing, slide cm/step',(out[out.length>>1]*100).toFixed(1),'hipYaw wanted',m.hipYaw.toFixed(2));}
// cost of one person's skinning on this CPU (not a player's)
{const o=new Float32Array(NB*12),q=new Float32Array(NJ*4),h=new Float32Array(3);const go=(n)=>{const t=performance.now();for(let i=0;i<n;i++){samplePose(C('walk'),i%30/40,C('jog'),i%20/40,.4,q,h);writePalette(q,P.offsets,P.rest,0,1,0,o,0,null);}return(performance.now()-t)/n*1000;};go(2e4);console.log('us per person: sample+palette',go(1e5).toFixed(2));
 const m=new HumanMotion(lib,3),I=motionInput();I.speed=1.3;let t=performance.now();for(let i=0;i<1e5;i++)m.update(1/60,I);console.log('us per person: HumanMotion.update',((performance.now()-t)/1e2).toFixed(2));}
