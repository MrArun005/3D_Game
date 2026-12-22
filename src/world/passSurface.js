import * as T from 'three';
import { loadTexture } from '../core/pbrTexture.js';

// Distance-based strip tessellation and drainage/stud spacing adapted from
// Leonxlnx/Strada src/road.js and road-detail.js (MIT, /licenses/Strada.txt).
// Keep every physics knot, including the joins between bends and straights.
export function survey(road) {
  const rows=[];
  for(let i=1;i<road.length;i++){
    const a=road[i-1], b=road[i], len=b.d-a.d;
    const turn=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
    for(let d=a.d;d<b.d;d=Math.floor(d)+1){
      const t=(d-a.d)/len, yaw=a.yaw+turn*t;
      rows.push({d,x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z),yaw});
    }
  }
  rows.push(road.at(-1));
  return rows;
}
export function passSurface(root,road,box) {
  const rows=survey(road);
  // Wheel paths are slightly polished, with a darker seam at the centre.
  const lanes=[[-7,.58],[-6.04,.8],[-6,.54],[-5.55,.76],[-4.4,.87],[-3.8,.69],[-3.1,.91],[-2.2,.71],[-1.6,.89],[-.2,.97],[0,.77]];
  lanes.push(...lanes.slice(0,-1).reverse().map(([s,c])=>[-s,c]));
  const p=[],uv=[],col=[],idx=[];
  function row(q,s,h,c){
    p.push(q.x+s*Math.sin(q.yaw),q.y+h,q.z+s*Math.cos(q.yaw));
    uv.push(s/6,q.d/6);
    col.push(...c);
  }
  function join(a,b,n){idx.push(a,a+n,b,b,a+n,b+n)}
  // The pavement is continuous, so only the paint needs metre subdivisions.
  for(let j=0;j<road.length;j++){
    const q=road[j],n=lanes.length;
    for(let i=0;i<n;i++){
      const [s,v]=lanes[i],k=j*n+i;
      const c=v*(.94+.035*Math.sin(.47*q.d)+.025*Math.sin(1.91*q.d+s));
      row(q,s,.018,Math.abs(s)>6?[c,c*.84,c*.62]:[c*.82,c*.85,c*.89]);
      if(j&&i)join(k-n-1,k-n,n);
    }
  }
  function finish(material){
    const g=new T.BufferGeometry();
    for(const [name,a,n] of [['position',p,3],['uv',uv,2],['color',col,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(a,n));
    g.setIndex(idx);g.computeVertexNormals();
    const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;root.add(mesh);
    p.length=uv.length=col.length=idx.length=0;
  }
  const map=loadTexture('/textures/asphalt_albedo.png');
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;
  finish(new T.MeshStandardMaterial({map,roughness:.82,vertexColors:true,side:T.DoubleSide}));
  for(const s of [0,-5.36,5.36]){
    for(let i=0;i<rows.length;i++){
      const q=rows[i],k=p.length/3,c=.66+.16*Math.cos(1.7*q.d);
      for(const l of [-.078,.078])row(q,s+l,.032,[c,c*.97,c*.88]);
      if(i&&(s||rows[i-1].d%10<4))join(k-2,k-1,2);
    }
  }
  finish(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}));
  for(const q of rows){
    if(!Number.isInteger(q.d)||q.d>road.at(-1).d-35)continue;
    const at=(s,h,w,t,l,c)=>box(q.x+s*Math.sin(q.yaw),q.y+h,q.z+s*Math.cos(q.yaw),l,t,w,c,q.yaw);
    const drain=(q.d-22)%46===0;
    if(drain){
      at(5.74,.033,.37,.02,.65,0x202329);
      for(let k=-2;k<=2;k++)at(5.74+k*.068,.048,.026,.018,.59,0x697071);
    }
    if(!drain&&(q.d-10)%16===0)for(const side of [-1,1]){
      at(side*5.58,.046,.12,.055,.17,0xe7e1c6);
      at(side*6.43,.84,.11,.26,.105,0x272c31);
      at(side*6.43,.87,.085,.093,.125,side>0?0xff5622:0xffdf98);
    }
  }
}
