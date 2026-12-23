const R = new URL('../../../../', import.meta.url).pathname;
const { bootWorld, THREE } = await import((R+'tools/inspect-world.mjs'));
const { InstanceBatch } = await import((R+'src/world/catalogue.js')); const { Forest } = await import((R+'src/world/forest.js'));
const o=await bootWorld({full:true,landmarks:false}); const w=o.world,D=o.district,C=256;
InstanceBatch.prototype.emit=async()=>null; Forest.prototype.add=()=>{};
const own=new Map(); for(const [k,ids] of w.segByChunk) for(const i of ids) own.set(i,k.split(',').map(Number));
let tot=0,m1=0,m2=0; D.segments.forEach((s,i)=>{ if(s.cls==='freeway'||s.cls==='ramp')return; const L=Math.hypot(s.bx-s.ax,s.bz-s.az); for(let t=10;t<L;t+=20){const x=s.ax+(s.bx-s.ax)*t/L,z=s.az+(s.bz-s.az)*t/L; tot++; const [a,b]=own.get(i),d=Math.max(Math.abs(a-Math.floor(x/C)),Math.abs(b-Math.floor(z/C))); if(d>1)m1++; if(d>2)m2++; } });
console.log('FULL map road points',tot,'owner outside radius 1',m1,(100*m1/tot).toFixed(0)+'%','radius 2',m2,(100*m2/tot).toFixed(0)+'%');

w.radius=1; w.primed=false; const Z=1408; const keyOf=(i)=>{const [x,z]=w.farAt[i];return Math.floor(x/C)+','+Math.floor(z/C)};
const blk=new Map(); for(const [k,l] of w.blkByChunk) for(const b of l) blk.set(b,k);
const owner=(i)=>{const [x,z]=w.farAt[i]; let best=null,bd=1e9; for(const [b,k] of blk){const d=Math.hypot(b.x-x,b.y-z); if(d<bd&&Math.abs(b.x-x)<b.w/2+40&&Math.abs(b.y-z)<b.h/2+40){bd=d;best=k}} return best??keyOf(i)};
const O=w.farAt.map((_,i)=>owner(i));
for(const v of [15,30,45]){ w.lastCull=undefined; w.primed=false; w.update(1000,Z,v,0); let still=0; for(const i of w.farHidden) if(!w.chunks.has(O[i]))still++;
 let holes=0,worst=0,near=1e9,n0=0; const N=Math.round(700/v*60); for(let f=0;f<N;f++){ const x=1000+f*v/60; w.update(x,Z,v,0); let n=0; for(const i of w.farHidden) if(!w.chunks.has(O[i])){n++; const d=Math.hypot(w.farAt[i][0]-x,w.farAt[i][1]-Z); if(d<near)near=d;} if(n>still)holes++; worst=Math.max(worst,n); }
 console.log(v,'m/s frames',N,'at rest',still,'frames with more',holes,'most',worst,'nearest m',near.toFixed(0)); }
process.exit(0);
