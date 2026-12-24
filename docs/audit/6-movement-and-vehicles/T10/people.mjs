import path from 'node:path';const T=path.resolve(process.argv[2])+'/';const { buildCity }=await import(T+'tools/sim/city.mjs');
const c=await buildCity({full:true,hosted:true,near:(x,z)=>x>1500&&x<2500&&z>1900&&z<3000}),D=c.district,S=D.liftSystem,{ Crowd }=await import(T+'src/game/crowd.js');
const L=Math.hypot(S.b[0]-S.a[0],S.b[1]-S.a[1]),ux=(S.b[0]-S.a[0])/L,uz=(S.b[1]-S.a[1])/L,tO=(x,z)=>[(x-S.a[0])*ux+(z-S.a[1])*uz,-(x-S.a[0])*uz+(z-S.a[1])*ux];
let crowd;try{crowd=new Crowd(new c.THREE.Scene(),D,110);}catch(e){console.log('ctor',e.message);process.exit(1);}
if('solids'in crowd||true)crowd.solids=(x,z)=>c.world.nearbyBuildings(x,z);
const at=(t,o)=>({x:S.a[0]+ux*t-uz*o,z:S.a[1]+uz*t+ux*o});
for(const [n,q] of [['on the bridge',at(190,9)],['its south end',at(-20,9)],['its north end',at(400,9)],['DOCK ROAD',at(95,0)]]){const car={...q,vx:0,vz:0,yaw:0,onFoot:false,speed:0};let wet=0,all=0,beside=new Map();for(const p of crowd.people)p.live=false;
for(let f=0;f<3600;f++){crowd.update(car,1/30,()=>{});for(const p of crowd.people){if(!p.live)continue;all++;if(D.inOpenWater(p.x,p.z)&&!D.onCarriageway(p.x,p.z,3)){wet++;const[t,o]=tO(p.x,p.z);if(!beside.has(p))beside.set(p,`t ${t.toFixed(0)} o ${o.toFixed(0)} y ${c.groundHeightAt(p.x,p.z).toFixed(1)}`);}}}
console.log(n,'share of the time over open water, more than 3 m from any carriageway:',(100*wet/all).toFixed(1)+'%',beside.size,'people:',[...beside.values()].slice(0,10).join(' | '));}
process.exit(0);
