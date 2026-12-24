/* Whole races, game physics and rivals, with the island's real solids: node racenode.mjs <branch> */
import path from 'node:path';const T=path.resolve(process.argv[2])+'/';const { buildCity }=await import(T+'tools/sim/city.mjs');const c=await buildCity({full:true,hosted:true,near:(x,z)=>x>3300&&z>2200});
const { drive }=await import(T+'tools/sim/raceway.mjs');const posts=[...new Set([...c.world.solidsByChunk.values()].flat())].filter(b=>b.hw===.2&&b.hd===.2&&b.baseY===1.2);console.log(T.split('/').at(-2),'posts',posts.length);
let close=99,through=0;
for(const id of ['kestrel-r','riva-6','muscle'])for(const lat of [9,13,17,20,24,28]){let hits=0,was=false,edge=-99,lost=0;const r=drive(id,lat,{each:(rc,car)=>{car.buildings=(x,z)=>posts.filter(b=>Math.hypot(b.x-x,b.z-z)<12);let n=99;for(const b of posts)n=Math.min(n,Math.hypot(b.x-car.x,b.z-car.z));edge=Math.max(edge,-n);const h=car.hitForce>1||car.impact>2;if(h&&!was)hits++;was=h;
 for(const v of rc.rivals)for(const b of posts){const d=Math.hypot(v.x-b.x,v.z-b.z);if(d<close)close=d;if(d<2.6){const C=Math.cos(v.yaw),S=Math.sin(v.yaw),X=(b.x-v.x)*C-(b.z-v.z)*S,Z=(b.x-v.x)*S+(b.z-v.z)*C;if(Math.abs(X)<2.4&&Math.abs(Z)<1.1)through++;}}}});
 console.log(id.padEnd(10),'corners',lat,'place',r.place,'time',r.time.toFixed(0),'off the track',r.off.toFixed(1),'s, hits',hits,'nearest post',(-edge).toFixed(1),'m');}
/* control: the same harness with the car pushed 8.6 m off the middle on the straight must meet a post */
if(posts.length){let hit=0,done=false;drive('kestrel-r',17,{each:(rc,car)=>{car.buildings=(x,z)=>posts.filter(b=>Math.hypot(b.x-x,b.z-z)<12);if(!done&&car.x>3600&&car.x<3700&&car.z<2470){car.z=2451.3;if(car.impact>2)hit++;if(hit)done=true;}}});console.log('control, pushed to the edge: hits a post',hit>0);}
console.log('rivals: nearest to a post',close.toFixed(1),'m, steps inside one',through);process.exit(0);
