// every solid of the whole bay, and the size of what a chunk draws: node walls.mjs <tree> <out.json> [compact]
import { writeFileSync } from 'node:fs'; import path from 'node:path';
const T=path.resolve(process.argv[2]); const { buildCity }=await import(T+'/tools/sim/city.mjs');
const draw={}; const c=await buildCity({full:process.argv[4]!=='compact',hosted:true,onChunk:(k,g)=>{let v=0,h=0;g.traverse(o=>{const a=o.geometry?.attributes?.position;if(a&&o.name!==undefined){v+=a.count*(o.count??1);}});draw[k]=v;}});
const out=[],seen=new Set();for(const [k,l] of c.world.solidsByChunk)for(const b of l){if(seen.has(b))continue;seen.add(b);const r=(v)=>v===undefined?null:+(+v).toFixed(2);out.push([r(b.x),r(b.z),r(b.hw),r(b.hd),r(b.angle),r(b.height),r(b.baseY),r(b.top),b.landmark?1:0]);}
const L=c.district.liftSystem;writeFileSync(process.argv[3],JSON.stringify({solids:out.map(s=>JSON.stringify(s)).sort(),draw,lift:{a:L.a,b:L.b,width:L.width,deckY:L.deckY,junctionY:L.junctionY,gaps:L.gaps}}));console.log(T,out.length,'solids');process.exit(0);
