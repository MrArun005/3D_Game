import { bootWorld, readPlan, THREE } from '../../../../tools/inspect-world.mjs';
const { District } = await import('../../../../src/world/district.js');
const { COMPACT_POLY } = await import('../../../../src/world/playArea.js');
const C=256,fl=v=>Math.floor(v/C);
const d=new District(readPlan(),{});
let n=0,o1=0,o2=0,v=0,hid=0,maxL=0;const cam=new THREE.PerspectiveCamera(58,1.67,0.3,6000),f=new THREE.Frustum(),m=new THREE.Matrix4(),box=new THREE.Box3();
for(const s of d.segments){const L=Math.hypot(s.bx-s.ax,s.bz-s.az);maxL=Math.max(maxL,L);const mx=fl((s.ax+s.bx)/2),mz=fl((s.az+s.bz)/2),ux=(s.bx-s.ax)/L,uz=(s.bz-s.az)/L;
 for(let t=10;t<L;t+=20){const x=s.ax+ux*t,z=s.az+uz*t;if(x<0||z<0||x>d.bounds.w||z>d.bounds.h)continue;n++;const r=Math.max(Math.abs(fl(x)-mx),Math.abs(fl(z)-mz));if(r>1)o1++;if(r>2)o2++;
  for(const q of [1,-1]){v++;if(r!==2)continue; // need at least 30 m of this road ahead
   if((q>0?L-t:t)<30)continue;
   cam.position.set(x-6*ux*q,2.4,z-6*uz*q);cam.lookAt(x+30*ux*q,1,z+30*uz*q);cam.updateMatrixWorld();f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   box.min.set(mx*C,-6,mz*C);box.max.set((mx+1)*C,140,(mz+1)*C);if(!f.intersectsBox(box))hid++;}}}
console.log(JSON.stringify({segs:d.segments.length,longest:maxL|0,points:n,out3x3:[o1,(100*o1/n).toFixed(1)+'%'],out5x5:[o2,(100*o2/n).toFixed(1)+'%'],views:v,ownRoadHidden:[hid,(100*hid/v).toFixed(1)+'%']}));
let eN=0,e1=0,e2=0,eh=0,ev=0,mE=0;for(const e of d.fullGraph?.edges??d.graph.edges){const P=e.points;let L=0;const seg=[];for(let i=1;i<P.length;i++){const l=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);seg.push([P[i-1],P[i],l]);L+=l}mE=Math.max(mE,L);
 // same midpoint rule as the world: half way along
 const mid=globalThis.midOf?midOf(e):P[P.length>>1];const mx=fl(mid[0]),mz=fl(mid[1]);
 for(const [a,b,l] of seg){const ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;for(let t=10;t<l;t+=20){eN++;const x=a[0]+ux*t,z=a[1]+uz*t,r=Math.max(Math.abs(fl(x)-mx),Math.abs(fl(z)-mz));if(r>1)e1++;if(r>2)e2++;
  for(const q of[1,-1]){ev++;if(r!==2||(q>0?l-t:t)<30)continue;cam.position.set(x-6*ux*q,2.4,z-6*uz*q);cam.lookAt(x+30*ux*q,1,z+30*uz*q);cam.updateMatrixWorld();f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));box.min.set(mx*C,-6,mz*C);box.max.set((mx+1)*C,140,(mz+1)*C);if(!f.intersectsBox(box))eh++;}}}}
console.log(JSON.stringify({EDGES:(d.fullGraph??d.graph).edges.length,longest:mE|0,points:eN,out3x3:(100*e1/eN).toFixed(1)+'%',out5x5:(100*e2/eN).toFixed(1)+'%',hidden:(100*eh/ev).toFixed(1)+'%'}));process.exit();
