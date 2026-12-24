import path from 'node:path';
const T=path.resolve(process.argv[2])+'/';const { buildCity }=await import(T+'tools/sim/city.mjs'),{ Walker }=await import(T+'tools/robot.mjs');
const city=await buildCity({full:true,hosted:true,near:(x,z)=>x>1500&&x<2500&&z>1900&&z<3000}),D=city.district,S=D.liftSystem;
const L=Math.hypot(S.b[0]-S.a[0],S.b[1]-S.a[1]),ux=(S.b[0]-S.a[0])/L,uz=(S.b[1]-S.a[1])/L,half=S.width/2,along=Math.atan2(-uz,ux);
const at=(t,o)=>[S.a[0]+ux*t-uz*o,S.a[1]+uz*t+ux*o],tOf=(x,z)=>(x-S.a[0])*ux+(z-S.a[1])*uz,oOf=(x,z)=>-(x-S.a[0])*uz+(z-S.a[1])*ux,r=(v)=>+v.toFixed(1);
let open='';for(let t=-10;t<L+10;t+=5){for(const s of[-1,1]){const[x,z]=at(t,s*(half+6));open+=D.inOpenWater(x,z)?'~':'.';}open+=' ';}console.log('water beside it, every 5 m (E W):',open);
for(const t of [130,160,190,220,250,280])for(const s of[-1,1]){const w=new Walker(city),q=w.me;const[x,z]=at(t,s*(half+10));if(!D.inWater(x,z))continue;w.put(x,z,along);q.y=-3.06;q.swimming=true;q.isGrounded=false;const log=[];let st='';
for(let f=0;f<60*30;f++){const b=w.step({throttle:1,hold:true},along+s*Math.PI/2);const now=q.climb?'climb':q.swimming?'swim':q.isGrounded?'stand':'air';if(now!==st||b){log.push(`${(f/60).toFixed(1)}s ${now} t${r(tOf(q.x,q.z))} o${r(oOf(q.x,q.z))} y${r(q.y)}${b?' '+b:''}`);st=now;}if(log.length>9)break;}
log.push(`end o${r(oOf(q.x,q.z))} y${r(q.y)} deck ${r(S.deckAt(tOf(q.x,q.z)))}`);console.log(t,s,log.join(' > '));}
process.exit(0)
