const R = new URL('../../../../', import.meta.url).pathname;
// materials created per chunk build that are never disposed
const { bootWorld, THREE } = await import((R+'tools/inspect-world.mjs'));
const { InstanceBatch } = await import((R+'src/world/catalogue.js'));
const { Forest } = await import((R+'src/world/forest.js'));
const o=await bootWorld({landmarks:false}); const w=o.world; InstanceBatch.prototype.emit=async()=>null; Forest.prototype.add=()=>{};
w.radius=0; let disposed=0; const seen=new Map();
const go=(x,z)=>{w.primed=false;w.update(x,z,0,0); for(let i=0;i<40;i++)w.retirement.tick(1e3); for(const [k,g] of w.chunks) g.traverse(m=>{for(const M of [].concat(m.material??[])) if(!seen.has(M)){seen.set(M,(m.name||m.type)+' '+M.type+' #'+M.color?.getHexString?.()); M.addEventListener('dispose',()=>disposed++);} })};
go(2354,1408);go(2700,1700); let n0=seen.size; const kinds={};
for(let i=0;i<6;i++){ const b=new Set(seen.keys()); go(2354,1408); go(2700,1700); for(const [M,d] of seen) if(!b.has(M)) kinds[d]=(kinds[d]??0)+1; }
console.log('after first pass',n0,'after 12 more chunk builds',seen.size,'disposed',disposed,kinds);
process.exit(0);
