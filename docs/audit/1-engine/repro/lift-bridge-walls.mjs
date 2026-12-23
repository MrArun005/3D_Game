import { bootWorld, THREE } from '../../../../tools/inspect-world.mjs';
const T=Date.now();const W=await bootWorld({full:true,landmarks:!process.argv.includes("--hosted")});const w=W.world;console.log('boot',(Date.now()-T)/1000|0,'chunks',W.chunks);
const hosted=process.argv.includes('--hosted');const {OBB}={};
const sys=W.district.liftSystem;console.log('hosted',hosted,'landmarks',!!W.landmarks,'sys',JSON.stringify({a:sys?.a,b:sys?.b,w:sys?.width}));
const all=new Set([...W.solids,...(w.extraSolids??[])]);const L=Math.hypot(sys.b[0]-sys.a[0],sys.b[1]-sys.a[1]),ux=(sys.b[0]-sys.a[0])/L,uz=(sys.b[1]-sys.a[1])/L;
const inB=(b,x,z)=>{const c=Math.cos(b.angle||0),s=Math.sin(b.angle||0),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c+dz*s)<=b.hw+.3&&Math.abs(-dx*s+dz*c)<=b.hd+.3||Math.abs(dx*c-dz*s)<=b.hw+.3&&Math.abs(dx*s+dz*c)<=b.hd+.3};
let n=0,open=0,wet=0;for(let t=0;t<=L;t+=8)for(const q of[1,-1]){n++;let hit=false;for(let o=sys.width/2-6;o<=sys.width/2+6;o+=.4){const x=sys.a[0]+ux*t-uz*q*o,z=sys.a[1]+uz*t+ux*q*o;for(const b of all)if(b.hw&&inB(b,x,z)){hit=true;break}if(hit)break}
 if(!hit){open++;const o=sys.width/2+8;if(W.district.inWater(sys.a[0]+ux*t-uz*q*o,sys.a[1]+uz*t+ux*q*o))wet++}}
console.log(JSON.stringify({edgeSamples:n,noWall:open,waterBeyond:wet}));process.exit();
