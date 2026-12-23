const R = new URL('../../../../', import.meta.url).pathname;
const { bootWorld, THREE } = await import((R+'tools/inspect-world.mjs'));
const { InstanceBatch } = await import((R+'src/world/catalogue.js'));
const { COMPACT_POLY } = await import((R+'src/world/playArea.js'));
const { Forest } = await import((R+'src/world/forest.js'));
const o=await bootWorld({landmarks:false}); const w=o.world,D=o.district,C=256;
let props=0; InstanceBatch.prototype.add=function(n,m){ if(n){const e=m.isMatrix4?m.elements:m; list.push([e[12],e[14]])}}; InstanceBatch.prototype.emit=async()=>null; Forest.prototype.add=()=>{};
let list=[];
const inside=(x,z,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[e,f]=p[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}return c};
const own=new Map(); for(const [k,ids] of w.segByChunk) for(const i of ids) (own.get(i)??own.set(i,[]).get(i)).push([k,w.segPieces.get(k+'|'+i)]);
let tot=0; const miss={1:0,2:0}, pts=[]; const names={};
D.segments.forEach((s,i)=>{ const L=Math.hypot(s.bx-s.ax,s.bz-s.az); for(let t=10;t<L;t+=20){const x=s.ax+(s.bx-s.ax)*t/L,z=s.az+(s.bz-s.az)*t/L; if(!inside(x,z,COMPACT_POLY))continue; tot++;
  const ks=(own.get(i)??[]).filter(([k,p])=>!p||p.some(([a,b])=>t>=a&&t<b)).map(([k])=>k.split(',').map(Number));
  const d=Math.min(...ks.map(([a,b])=>Math.max(Math.abs(a-Math.floor(x/C)),Math.abs(b-Math.floor(z/C)))));
  for(const r of [1,2]) if(d>r){miss[r]++; if(r===1)pts.push([x,z,i,Math.round(L),d]);} } });
console.log('road points in the city, every 20 m:',tot,'owner outside ring radius 1:',miss[1],'radius 2:',miss[2]);
const segs=new Set(pts.map(p=>p[2])); console.log('segments',segs.size,[...segs].slice(0,12).map(i=>[i,D.segments[i].cls,D.segments[i].name,Math.round(D.segments[i].half*2)].join('/')));
const near=(a,x,z)=>a.filter(([p,q])=>Math.hypot(p-x,q-z)<60).length;
for(const p of [pts[3],pts[pts.length>>1],pts[pts.length-5]]){ const [x,z]=p; const res={};
 for(const r of [1,3]){ w.radius=r; for(const k of [...w.chunks.keys()]) {} w.primed=false; w._lastScanIx=undefined; list=[];
   // rebuild all from scratch
   w.update(-99999,-99999,0,0); w.primed=false; list=[]; w.update(x,z,0,0);
   const heads=[...w.headsByChunk.values()].flat().map(h=>Array.isArray(h)?[h[0],h[2]]:[h.x,h.z]); const cars=[...w.parkedByChunk.values()].flat().map(c=>[c.x,c.z]);
   res[r]={chunks:w.chunks.size,props:near(list,x,z),lamps:near(heads,x,z),parked:near(cars,x,z)}; }
 console.log('at',p.map(v=>Math.round(v)).join(),JSON.stringify(res)); }
process.exit(0);
