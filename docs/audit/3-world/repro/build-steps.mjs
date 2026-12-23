const R = new URL('../../../../', import.meta.url).pathname;
// time each generator step of real chunk builds, and leaks across a stream loop
const { bootWorld, THREE } = await import((R+'tools/inspect-world.mjs'));
const { InstanceBatch } = await import((R+'src/world/catalogue.js'));
const { Forest } = await import((R+'src/world/forest.js'));
const o=await bootWorld({landmarks:false}); const w=o.world;
InstanceBatch.prototype.emit=async()=>null; Forest.prototype.add=()=>{};
w.radius=1; w.primed=true; const all=[];let mats=new Set(); const steps={}; Object.defineProperty(w,'worstSlice',{get:()=>({ms:4}),set:(v)=>{(steps[v.step]??=[]).push(v.ms)}});
const orig=THREE.MeshBasicMaterial; 
const path=[]; for(let x=2000;x<2800;x+=2.5)path.push([x,1420]); for(let z=1420;z<2200;z+=2.5)path.push([2790,z]); for(let x=2790;x>2000;x-=2.5)path.push([x,2200]); for(let z=2200;z>1420;z-=2.5)path.push([2010,z]);
w.onChunkBuilt=(ms)=>all.push(ms); const totals=[]; w.onChunkDone=ms=>totals.push(ms);
let lost=0,frames=0;
for(let lap=0;lap<1;lap++){ if(lap===1){all.length=0;totals.length=0;} for(const [x,z] of path){ frames++; const was=w.chunks.size; w.update(x,z,0,0); w.scene.traverse?.call; }
 const s=[...all].sort((a,b)=>b-a); console.log('lap',lap,'chunks built',totals.length,'chunk ms mean',(totals.reduce((a,b)=>a+b,0)/totals.length).toFixed(1),'max',Math.max(...totals).toFixed(1),'| frame slices',all.length,'over 4 ms',s.filter(v=>v>4).length,'over 8',s.filter(v=>v>8).length,'top',s.slice(0,6).map(v=>v.toFixed(1)).join()); }
console.log(Object.entries(steps).map(([k,v])=>[k,v.length,Math.max(...v).toFixed(1),(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1)]).sort((a,b)=>b[2]-a[2]).slice(0,16).map(r=>r.join(' ')).join('\n')); console.log('pack',!!w.pack);
for(const g of w.chunks.values()) g.traverse(m=>{if(m.material)mats.add(m.material.uuid)});
process.exit(0);
