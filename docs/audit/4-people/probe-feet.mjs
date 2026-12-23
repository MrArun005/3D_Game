// cm a planted foot travels on the street per step, on the LIVE pose path (samplePose + writePalette)
import { readFileSync } from 'node:fs';
import { bodies } from '../../../tools/sense/body.mjs';
import { lib } from '../../../tools/sense/motion.mjs';
import { HumanMotion, motionInput } from '../../../src/game/humanMotion.js';
import { NJ, NB, samplePose, writePalette } from '../../../src/world/humanSkeleton.js';
import { clips } from '../../../tools/sense/motion.mjs';
export const { people } = await bodies();
const pal=new Float32Array(NB*12),q=new Float32Array(NJ*4),h=new Float32Array(3),J=new Float32Array(NJ*3);
const rot=(b,v)=>[0,1,2].map(r=>pal[b*12+r*4]*v[0]+pal[b*12+r*4+1]*v[1]+pal[b*12+r*4+2]*v[2]+pal[b*12+r*4+3]);
export function soles(P,A,ta,B,tb,mix){q.fill(0);for(let i=3;i<q.length;i+=4)q[i]=1;samplePose(A,ta,B,tb,mix,q,h);for(let k=0;k<3;k++)h[k]*=P.hipHeight;writePalette(q,P.offsets,P.rest,h[0],h[1],h[2],pal,0,J);
 return [16,20].map(b=>{const r=P.rest,at=(j)=>[r[j*3],r[j*3+1],r[j*3+2]],a=at(b),t=at(b+1);return{heel:rot(b,[a[0]-.05,0,a[2]]),ball:rot(b,[t[0],0,t[2]])}});}
export function slideOf(t){let sx=0,sz=0,w=0;for(let i=1;i<t.length;i++){const a=t[i-1],b=t[i],k=a.heel[1]+b.heel[1]<a.ball[1]+b.ball[1]?'heel':'ball';sx+=b[k][0]-a[k][0];sz+=b[k][2]-a[k][2];w=Math.max(w,Math.hypot(sx,sz));}return w;}
export const down=(m,s)=>{let d=true,any=false;for(const[c,tm,w]of[[lib.clips[m.clipA],m.timeA,1-m.mix],[lib.clips[m.clipB],m.timeB,m.mix]]){if(c.group!=='gait'||w<.02)continue;any=true;const f=tm*30;if(!c.plant[s].some(([a,e])=>f>=a&&f<=e-1))d=false;}return d&&any;};
export const live=(m)=>[clips[lib.clips[m.clipA].name],m.timeA,clips[lib.clips[m.clipB].name],m.timeB,m.mix];
export function walk(P,{speed,size=1,on=1,side=0,style}){const m=new HumanMotion(lib,3,{style:style??(P.sex==='f'?'woman':'man'),hip:P.hipHeight,idles:false}),I=motionInput(),dt=1/120;I.speed=speed;let x=0,z=0;const st=[null,null],out=[];
 for(let t=0;t<10;t+=dt){m.update(dt,I);x+=m.speed*on*dt;z+=side*dt;if(t<3)continue;const S=soles(P,...live(m));S.forEach((e,s)=>{for(const v of[e.heel,e.ball]){v[0]=v[0]*size+x;v[1]*=size;v[2]=v[2]*size+z;}if(down(m,s))(st[s]||=[]).push(e);else if(st[s]){if(st[s].length>6)out.push(slideOf(st[s]));st[s]=null;}});}
 out.sort((a,b)=>a-b);return out[out.length>>1]*100;}
if(process.argv[1].endsWith('probe-feet.mjs')){const row=(l,o)=>{const r=people.map(P=>walk(P,o)).sort((a,b)=>a-b);console.log(l.padEnd(32),'cm per step: median body',r[6].toFixed(1),'worst body',r[11].toFixed(1))};
 for(const v of[.5,.8,1.1,1.3,1.6,2.2,2.8,3.2,4.5,6])row('straight '+v+' m/s',{speed:v});
 for(const s of[.95,1.05])row('1.3 m/s, size '+s,{speed:1.3,size:s});row('stoop 1.0',{speed:1,style:'old'});
 row('sidestep: 0.45 on, 0.9 across',{speed:1.3,on:.45,side:.9});}
