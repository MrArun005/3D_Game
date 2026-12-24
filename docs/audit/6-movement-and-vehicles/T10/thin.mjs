/* Every wall of the whole bay by thickness, and how far a car's side must be shoved into it to come out on the other side: node thin.mjs <branch> */
import path from 'node:path';const T=path.resolve(process.argv[2])+'/';const { buildCity }=await import(T+'tools/sim/city.mjs'),{ resolveBoxes }=await import(T+'src/vehicle/collision.js');
const c=await buildCity({full:true,hosted:true});const m=new Map();for(const l of c.world.solidsByChunk.values())for(const b of l){if(Math.max(b.hw,b.hd)<1||(b.height??99)>2.5)continue;const k=`${b.landmark?'lift bridge':'other'} half thickness ${Math.min(b.hw,b.hd).toFixed(2)}`;m.set(k,(m.get(k)??0)+1);}
console.log([...m].sort((a,b)=>b[1]-a[1]).slice(0,10).map(q=>q.join(': ')).join('\n'));
for(const hd of [0.12,0.16,0.2,0.25,0.3,0.34,0.5]){let first=null;for(let d=-1.6;d<1.2;d+=0.01){const car={x:0,z:d,y:0.62,yaw:0,vx:0,vz:0,yawRate:0,fwdSpeed:0,speed:0};resolveBoxes(car,[{x:0,z:0,hw:4,hd,angle:0,height:1,baseY:0}]);if(car.z>0.3){first=d;break;}}console.log(`wall half thickness ${hd}: a car alongside goes through once its centre is ${first===null?'never':(-first).toFixed(2)+' m'} from the wall's middle`);}
process.exit(0);
