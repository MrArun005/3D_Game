// where the sea is not water and there is no road or deck to stand on either: node ghost.mjs <tree>
import path from 'node:path';const T=path.resolve(process.argv[2])+'/';const { buildCity }=await import(T+'tools/sim/city.mjs');
const c=await buildCity({full:true,hosted:true,near:()=>false}),D=c.district;const by=new Map();let n=0;
for(let x=0;x<4200;x+=2)for(let z=0;z<3000;z+=2){if(!D.inOpenWater(x,z)||D.inWater(x,z)||D.onCarriageway(x,z,0.3))continue;const y=D.elevationAt(x,z,-3);if(y>0.4)continue;n++;const k=`${Math.round(x/100)*100},${Math.round(z/100)*100}`;by.set(k,(by.get(k)??0)+1);}
console.log(n*4,'m2 of air you can stand on; by 100 m:',[...by].sort((a,b)=>b[1]-a[1]).slice(0,30).map(([k,v])=>`${k}: ${v*4}`).join(' | '));process.exit(0);
