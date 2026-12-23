const R = new URL('../../../../', import.meta.url).pathname;
const { bootWorld, THREE } = await import((R+'tools/inspect-world.mjs'));
const { InstanceBatch } = await import((R+'src/world/catalogue.js')); const { Forest } = await import((R+'src/world/forest.js'));
const o=await bootWorld({full:true,landmarks:false}); const w=o.world,D=o.district,C=256; InstanceBatch.prototype.emit=async()=>null; Forest.prototype.add=()=>{}; Forest.prototype.update=()=>{};
const own=new Map(); for(const [k,ids] of w.segByChunk) for(const i of ids) own.set(i,k.split(',').map(Number));
const cam=new THREE.PerspectiveCamera(58,1440/860,0.1,9000); w.camera=cam; w.radius=2;
const pts=[]; D.segments.forEach((s,i)=>{ if(s.cls==='freeway'||s.cls==='ramp')return; const L=Math.hypot(s.bx-s.ax,s.bz-s.az); for(let t=70;t<L-70;t+=60)pts.push([i,s,L,t]); });
// geometry only: replicate update()'s test with the real frustum, no chunk building
const f=new THREE.Frustum(),pv=new THREE.Matrix4(),b=new THREE.Box3(); let looks=0,hid=0,held=0;
for(const [i,s,L,t] of pts){ const ux=(s.bx-s.ax)/L,uz=(s.bz-s.az)/L,x=s.ax+ux*t,z=s.az+uz*t; const [a,q]=own.get(i),d=Math.max(Math.abs(a-Math.floor(x/C)),Math.abs(q-Math.floor(z/C)));
 for(const sg of[1,-1]){ looks++; if(d!==2)continue; cam.position.set(x,2.6,z); cam.lookAt(x+ux*sg*50,1.5,z+uz*sg*50); cam.updateMatrixWorld(); f.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),cam.coordinateSystem); b.min.set(a*C,-6,q*C);b.max.set((a+1)*C,140,(q+1)*C); if(!f.intersectsBox(b))hid++; } }
console.log('radius 2: views along a road',looks,'where the road you look down is hidden',hid,(100*hid/looks).toFixed(1)+'%');
// and once for real
for(const [i,s,L,t] of pts){ const ux=(s.bx-s.ax)/L,uz=(s.bz-s.az)/L,x=s.ax+ux*t,z=s.az+uz*t; const [a,q]=own.get(i),d=Math.max(Math.abs(a-Math.floor(x/C)),Math.abs(q-Math.floor(z/C))); if(d!==2)continue;
 const sg=(a*C+128-x)*ux+(q*C+128-z)*uz>0?-1:1; cam.position.set(x,2.6,z); cam.lookAt(x+ux*sg*50,1.5,z+uz*sg*50); w.primed=false; w.update(x,z,0,0); const g=w.chunks.get(a+','+q); console.log('real chunk',a+','+q,'visible',g?.visible,'its bounds hold you',g?.userData.chunkBounds.containsPoint(cam.position),'at',x|0,z|0); break; }
process.exit(0);
