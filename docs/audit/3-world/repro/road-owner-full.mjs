const R = new URL('../../../../', import.meta.url).pathname;
const { bootWorld, THREE } = await import((R+'tools/inspect-world.mjs'));
const { InstanceBatch } = await import((R+'src/world/catalogue.js')); const { Forest } = await import((R+'src/world/forest.js'));
const o=await bootWorld({full:true,landmarks:false}); const w=o.world,D=o.district,C=256;
InstanceBatch.prototype.emit=async()=>null; Forest.prototype.add=()=>{};
const own=new Map(); for(const [k,ids] of w.segByChunk) for(const i of ids) own.set(i,k.split(',').map(Number));
let tot=0,m1=0,m2=0; D.segments.forEach((s,i)=>{ if(s.cls==='freeway'||s.cls==='ramp')return; const L=Math.hypot(s.bx-s.ax,s.bz-s.az); for(let t=10;t<L;t+=20){const x=s.ax+(s.bx-s.ax)*t/L,z=s.az+(s.bz-s.az)*t/L; tot++; const [a,b]=own.get(i),d=Math.max(Math.abs(a-Math.floor(x/C)),Math.abs(b-Math.floor(z/C))); if(d>1)m1++; if(d>2)m2++; } });
console.log('FULL map road points',tot,'owner outside radius 1',m1,(100*m1/tot).toFixed(0)+'%','radius 2',m2,(100*m2/tot).toFixed(0)+'%');
// stand-ins hidden while no chunk stands there: drive a straight line at 45 m/s, radius 1, 60 updates/s
w.radius=1; w.primed=false; const X0=1000,Z=1408; w.lastCull=undefined; w.update(X0,Z,45,0);
let worst=0,frames=0,holes=0; const keyOf=(i)=>{const [x,z]=w.farAt[i];return Math.floor(x/C)+','+Math.floor(z/C)};
for(let f=0;f<1500;f++){ const x=X0+f*0.75; w.update(x,Z,45,0); let n=0; for(const i of w.farHidden) if(!w.chunks.has(keyOf(i))) n++; frames++; if(n)holes++; worst=Math.max(worst,n); }
console.log('45 m/s for 25 s: frames',frames,'with hidden stand-ins over an unbuilt cell',holes,'most at once',worst);
process.exit(0);
