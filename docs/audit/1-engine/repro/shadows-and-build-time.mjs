import { bootWorld, THREE } from '../../../../tools/inspect-world.mjs';
const {InstanceBatch}=await import('../../../../src/world/catalogue.js');
const T=Date.now();const W=await bootWorld({full:false});const w=W.world;InstanceBatch.prototype.emit=async()=>null;w.forest.add=()=>{};w.forest.update=()=>{};console.log('boot',(Date.now()-T)/1000|0,'chunks',W.chunks);
w.radius=1;w.primed=false;w.update(2354,1408,0,0);w.primed=true;w.update(2354,1408,0,0);
let my=0,ring=0,box=0;const tri=g=>(g.index?g.index.count:g.attributes.position.count)/3;
for(const [k,g] of w.chunks)for(const o of g.children){if(o.name==='tokyo'){if(o.castShadow)(k==='9,5')?my+=tri(o.geometry):ring+=tri(o.geometry)}
 if(o.name==='tokyoShadow')box+=tri(o.geometry)}
console.log(JSON.stringify({inPropGroups:[...w.propGroups.values()].some(g=>g.children.some(o=>o.name==='tokyo')),my,ring,box,shadowLayers:[...w.chunks.values()].flatMap(g=>g.children.filter(o=>o.name==='tokyoShadow').map(o=>o.layers.mask))}));
// frame cost of building, own drive: straight along +x at 40 m/s from a fresh ring
w.primed=true;const fr=[];let x=2354;const {performance:p}=globalThis;for(let i=0;i<1500;i++){x+=(Math.floor(i/500)%2?-1:1)*40/60;const t=p.now();w.update(x,1408,(Math.floor(i/500)%2?-40:40),0);fr.push(p.now()-t)}
const b=fr.filter(v=>v>0.5);console.log(JSON.stringify({frames:fr.length,building:b.length,over4:b.filter(v=>v>4).length,over8:b.filter(v=>v>8).length,worst:+Math.max(...fr).toFixed(1)}));process.exit();
