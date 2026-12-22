import { BufferGeometry, Float32BufferAttribute } from 'three';
import { pieceHas } from './playArea.js';

// Distances are measured from the original road start, even for segments
// shared by two cells. Reserve the middle of the footpath for pedestrians.
export function sidewalkSites(s, district, boxes, visit) {
  if (s.cls==='freeway' || s.cls==='ramp') return;
  const dx=s.bx-s.ax, dz=s.bz-s.az, len=Math.hypot(dx,dz);
  if (len<35) return;
  const ux=dx/len, uz=dz/len;
  const gap=s.cls==='arterial' ? 18 : 22;
  for (const side of [-1,1]) {
    const nx=-uz*side, nz=ux*side;
    for (let t=16+(side>0?6:0),i=0;t<len-14;t+=gap,i++) {
      if (!pieceHas(s.pieces,t)) continue;
      const bench=(i+(side>0?1:0))%3===1;
      const offset=s.half+(bench?3.35:1.45);
      const x=s.ax+ux*t+nx*offset, z=s.az+uz*t+nz*offset;
      if (district.tarmacDepth(x,z)<1.15 || district.inWater?.(x,z) || district.landmarkKeepOut?.(x,z) || district.laneAt?.(x,z,1.5)) continue;
      const y=district.elevationAt(x,z);
      if (Math.abs(y)>.1 || Math.abs(district.elevationAt(x+ux,z+uz)-y)>.05) continue;
      const clearance=bench?1.1:1.35;
      if (boxes.some(b=>{
        const bx=x-b.x,bz=z-b.z;
        if (Math.abs(bx)+Math.abs(bz)>2*(b.hw+b.hd+clearance)) return false;
        const c=Math.cos(b.angle),s=Math.sin(b.angle);
        return Math.abs(bx*c+bz*s)<b.hw+clearance && Math.abs(bz*c-bx*s)<b.hd+clearance;
      })) continue;
      visit(x,y,z,Math.atan2(-nx,-nz),bench,t,side);
    }
  }
}

// Cast iron tree pit with four concentric bands and radial bars. Horizontal
// surfaces only, shared by all species and instanced once per city block.
export function treeGrille() {
  const positions=[], uv=[];
  function arc(a,b,r,R,h) {
    for (const [theta,d] of [[a,r],[b,r],[b,R],[a,r],[b,R],[a,R]]) {
      const x=d*Math.cos(theta),z=d*Math.sin(theta);
      positions.push(x,h,z);
      uv.push(.5+x*.7,.5+z*.7);
    }
  }
  for (let j=0;j<32;j++) {
    const a=j*Math.PI/16,b=(j+1)*Math.PI/16;
    for (const r of [.245,.37,.49,.59]) arc(a,b,r,r+.032,.014);
    arc(a,a+.046,.25,.6,.016);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  return geo;
}
