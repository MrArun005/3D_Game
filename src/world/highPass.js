import {plantTrail} from './trail.js';
import { passSurface } from './passSurface.js';
import { addRange } from './khumbu.js';
import * as T from 'three';
import { loadTexture } from '../core/pbrTexture.js';

// A two-lane road from the existing north exit. All distances are metres.
// Geometry, suspension, checkpoint markers and roadside barriers share one spline.
export const road=[];
const grid=new Map(), width=6;
let length=0;
function point(x,z) {
  const p=road.at(-1);
  if(p)length+=Math.hypot(x-p.x,z-p.z);
  const y=.043*Math.max(0,length-48);
  road.push({x,z,y,d:length});
}
function line(x,z){
  const p=road.at(-1), n=Math.ceil(Math.hypot(x-p.x,z-p.z)/3);
  for(let i=1;i<=n;i++)point(p.x+(x-p.x)*i/n,p.z+(z-p.z)*i/n);
}
// Offset the two centres by 17 m each side. Each lap moves both
// straights 68 m inward and joins the next bend tangentially.
point(1785,-18);
export const bends=[];
for(let j=0;j<8;j++){
  const s=j%2?-1:1,r=290-j*34,x=2092-s*17,z=s>0?-516:-302;
  line(x-s*r,z);
  bends.push(road.length-1);
  for(let i=1;i<=48;i++){
    const a=Math.PI*i/48;
    point(x-s*r*Math.cos(a),z-s*r*Math.sin(a));
  }
}
line(2057,-393);
export const summit=road.at(-1);
for(let i=0;i<road.length;i++){
  const p=road[i],a=road[i-1]||p,b=road[i+1]||p;
  p.y=Math.min(p.y,.043*(length-133));
  p.yaw=Math.atan2(a.z-b.z,b.x-a.x);
  if(i===0)continue;
  for(let x=Math.floor((p.x-64)/32);x<=Math.floor((p.x+64)/32);x++)
    for(let z=Math.floor((p.z-64)/32);z<=Math.floor((p.z+64)/32);z++){
      const key=x*1024+z;
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(i);
    }
}
let px,pz,hit;
export function passAt(x,z){
  if(z>-18||z< -852||x<1700||x>2450)return null;
  if(Math.abs(x-2086)<46&&Math.abs(z+393)<26)return {depth:-1,y:summit.y,i:road.length-1};
  if(x===px&&z===pz)return hit;
  px=x;pz=z;hit=null;
  let best=Infinity;
  for(const i of grid.get(Math.floor(x/32)*1024+Math.floor(z/32))||[]){
    const a=road[i-1],b=road[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.min(1,Math.max(0,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
    const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
    if(d>=best)continue;
    best=d;hit={y:a.y+(b.y-a.y)*t,depth:Math.sqrt(d)-width,i};
  }

  return hit;
}
const rand=i=>Math.abs(Math.sin(i*789.787)*43758.5453)%1;
const clamp=x=>Math.min(1,Math.max(0,x));
// Solve the ground between road shelves once. Anchor the tarmac and
// diffuse height into the banks so there is no seam at the nearest-road
// boundary. Use the same sampled surface for planting and rendering.
const cols=251, rows=227;
let heights;
function makeHeights(){
  heights=new Float32Array(cols*rows);
  const loose=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const n=i+j*cols,x=1480+4*i,z=-16-4*j,h=passAt(x,z);
    const r=Math.hypot(x-2092,Math.max(0,-516-z,z+302));
    heights[n]=h && h.depth<24 ? h.y : summit.y*clamp(1-r/320);
    if(i&&j&&i<cols-1&&j<rows-1&&(!h||h.depth>4))loose.push(n);
  }
  for(let k=0;k<84;k++)for(let i=0;i<loose.length;i++){
    const n=loose[i];
    heights[n]=(heights[n-1]+heights[n+1]+heights[n-cols]+heights[n+cols])*.25;
  }
  for(const n of loose){
    const x=1480+n%cols*4,z=-16-Math.floor(n/cols)*4;
    const h=passAt(x,z);
    const rough=clamp(((h?.depth??32)-5)/23);
    const ledge=Math.sin(.054*x+.034*z+Math.sin(.071*z)*.9);
    const spur=Math.max(0,Math.cos(x*.026-z*.039)+.44*ledge);
    heights[n]+=rough*rough*(ledge*6+spur*21+Math.cos(x*.27-z*.13)*2.3+rand(n)*3.1);
  }
}
export function hillside(x,z){
  if(!heights)makeHeights();
  const u=(x-1480)/4,v=(-16-z)/4;
  if(u<0||u>cols-1||v<0||v>rows-1)return 0;
  const i=Math.min(cols-2,Math.floor(u)),j=Math.min(rows-2,Math.floor(v)),n=i+j*cols;
  // Match the rendered triangle, including the diagonal on steep banks.
  const a=u-i,b=v-j;
  return a+b<=1
    ? heights[n]*(1-a-b)+heights[n+1]*a+heights[n+cols]*b
    : heights[n+cols+1]*(a+b-1)+heights[n+1]*(1-b)+heights[n+cols]*(1-a);
}
export function buildPass(scene,forest){
  const root=new T.Group(),detail=new T.Group(),solids=[];
  root.name='Himalaya · Kesar Pass';scene.add(root);root.add(detail);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide});
  const color=new T.Color();
  let pos=[],col=[],idx=[];
  function v(x,y,z,c){pos.push(x,y,z);color.setHex(c);col.push(color.r,color.g,color.b)}
  function face(i,n){idx.push(i,i+1,i+n,i+n,i+1,i+n+1)}
  function flush(texture,scale){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(col,3));
    g.setIndex(idx);g.computeVertexNormals();
    let material=mat;
    if(texture && typeof document!=='undefined'){
      const map=loadTexture('/textures/'+texture+'_albedo.png');
      map.colorSpace=T.SRGBColorSpace;
      map.wrapS=map.wrapT=T.RepeatWrapping;
      map.anisotropy=4;
      const uv=[];
      for(let i=0;i<pos.length;i+=3)uv.push(pos[i]/scale,pos[i+2]/scale);
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      material=mat.clone();material.map=map;
    }
    const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;detail.add(mesh);
    pos=[];col=[];idx=[];
  }
  if(typeof document!=='undefined')addRange(root).catch(e=>console.warn('Kesar skyline',e));
  for(let j=0;j<=226;j++)for(let i=0;i<=250;i++){
    const x=1480+i*4,z=-16-j*4,h=hillside(x,z);
    const slope=Math.hypot(hillside(x+2,z)-hillside(x-2,z),hillside(x,z+2)-hillside(x,z-2))/4;
    const meadow=Math.sin(x*.046+z*.031)+Math.sin(z*.082-x*.011);
    v(x,h-.32,z,slope>1.35?0x92877d:meadow>.5?0xf8efa7:meadow<-.8?0x859651:0xc6d584);
    if(j<226&&i<250)face(j*251+i,251);
  }
  flush('grass',5);
  const trail=plantTrail(detail,road,hillside,passAt);
  const objs=[],m=new T.Matrix4(),quat=new T.Quaternion(),vec=new T.Vector3();
  function box(x,y,z,w,h,d,c,yaw=0,pitch=0,roll=0){
    quat.setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    objs.push([m.compose(vec.set(x,y,z),quat,new T.Vector3(w,h,d)).clone(),c]);
  }
  passSurface(detail,road,box);
  for(let i=0;i<road.length-1;i++){
    const p=road[i],b=road[i+1];
    if(p.d>length-25)break;
    for(const s of [-1,1]){
      const x=p.x+6.44*s*Math.sin(p.yaw),z=p.z+6.44*s*Math.cos(p.yaw);
      const dx=b.x+6.44*s*Math.sin(b.yaw)-x,dz=b.z+6.44*s*Math.cos(b.yaw)-z;
      const angle=Math.atan2(-dz,dx),l=Math.hypot(dx,dz);
      for(let j=0;j<l;j+=4){
        const f=j/l;
        box(x+dx*f,p.y+.38+(b.y-p.y)*f,z+dz*f,.13,.84,.14,0x525960,angle);
      }
      box(x+dx/2,(p.y+b.y)/2+.62,z+dz/2,l+.1,.25,.09,0x737c84,angle,0,Math.atan2(b.y-p.y,l));
      for(const dh of [-.086,.086])box(x+dx/2,(p.y+b.y)/2+.62+dh,z+dz/2,l+.1,.052,.15,0xb9c2c6,angle,0,Math.atan2(b.y-p.y,l));
      solids.push({x:x+dx/2,z:z+dz/2,hw:l/2,hd:.11,angle:-angle,height:1});
    }
    if(i%6===0&&bends.some(k=>i>=k&&i<k+48)){
      const side=-1;
      const x=p.x+side*6.6*Math.sin(p.yaw),z=p.z+side*6.6*Math.cos(p.yaw);
      box(x,p.y+1.17,z,.1,1.52,.1,0x434746);
      box(x,p.y+1.74,z,1,.79,.09,0xffbd16,p.yaw);
      for(const s of [-1,1])box(x,p.y+1.74+s*.14,z,.49,.14,.12,0x151b21,p.yaw,0,s*.68);
    }
  }
  const y=summit.y;
  // Paired timber signposts at the trailhead and plaza.
  for (const [x,base,z,text] of [[1789,0,-78,'KESAR '+(length/1000).toFixed(1)+' km'],[2064,y,-402,'KESAR   '+Math.round(y)+' m']]) {
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=162;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#133c38';ctx.fillRect(0,0,768,162);
    ctx.strokeStyle='#f8eacb';ctx.lineWidth=6;ctx.strokeRect(8,8,752,146);
    ctx.fillStyle=ctx.strokeStyle;ctx.font='bold 71px sans-serif';ctx.textAlign='center';ctx.fillText(text,384,106);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const sign=new T.Mesh(new T.PlaneGeometry(5.1,1.08),new T.MeshStandardMaterial({map}));
    sign.position.set(x+(base?0:5.5),base+2.32,z);detail.add(sign);
    for(const dx of [-1.85,1.85])box(sign.position.x+dx,base+1.36,z-.1,.12,3,.13,0x503829);
  }
  box(2086,y-.14,-401.5,92,.3,35,0x74736b);
  box(2057,y-.15,-375,14,.3,19,0x696b68);
  for(let i=0;i<5;i++){
    const x=2050+18*i,z=-411;
    box(x,y+3,z,13,6,10,i%2?0xe5c490:0xb46948);
    solids.push({x,z,hw:6.5,hd:5,angle:0,height:8});
    for(const s of [-1,1])box(x,y+7,z+s*2.89,15,.39,6.93,0x633b31,0,s*.43);
    for(const level of [1.9,4.5])for(let n=-2;n<=2;n++)box(x+n*2.48,y+level,z+5.02,1.57,1.39,.09,level<3&&!n?0x523523:0xffcc76);
    box(x,y+3.17,z+5.5,13,.2,1.6,0x613f29);
    for(let n=-6;n<=6;n++)box(x+n,y+3.68,z+6.26,.08,1,.08,0x513223);
    box(x,y+4.17,z+6.26,13,.1,.1,0x513223);
  }
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.72}),objs.length);
  objs.forEach(([matrix,c],i)=>{blocks.setMatrixAt(i,matrix);blocks.setColorAt(i,color.setHex(c))});detail.add(blocks);
  for(let i=1;i<=1080;i++){
    const x=1590+rand(i)*800,z=-60-rand(i+3000)*800,h=passAt(x,z);
    if((h&&h.depth<5)||(Math.abs(x-2086)<56&&Math.abs(z+393)<30))continue;
    const k=.92+rand(i+5000)*1.37;
    forest.add('highland','pine',new T.Matrix4().makeRotationY(i*2.1).scale(vec.set(k,k,k)).setPosition(x,hillside(x,z)-.6,z),i%2?0x487544:0x31664d);
  }
  // Low-cost evergreen silhouettes on distant slopes, visible from the bends.
  const trees=[];
  for(let i=0;i<3900;i++) {
    const x=1500+rand(i+17001)*980,z=-100-rand(i+21001)*773;
    const hit=passAt(x,z);
    if(hit && hit.depth<14 || (Math.abs(x-2086)<58 && Math.abs(z+393)<40))continue;
    const k=.52+rand(i+18001)*1.2;
    trees.push([x,hillside(x,z)-1.6,z,k,i]);
  }
  // Crossed evergreen cutouts share a single texture and draw call.
  const canopy=document.createElement('canvas');
  canopy.width=256;canopy.height=512;
  const ctx=canopy.getContext('2d');
  ctx.fillStyle='#896d58';ctx.fillRect(124,88,8,424);
  for(let i=0;i<390;i++){
    const t=i/390,side=i%2?1:-1;
    const y=419-411*t,span=(.25+.75*rand(i+48))*111*(1-t)**.68;
    const shade=125+Math.round(106*rand(i+24));
    ctx.strokeStyle='rgb('+shade+','+shade+','+shade+')';
    ctx.lineWidth=2+3*(1-t);
    ctx.beginPath();
    for(let j=0;j<=24;j++){
      const f=j/24,x=128+side*f*span,dy=y+f*span*.41;
      ctx.moveTo(x,dy);ctx.lineTo(x+side*(1+rand(i*31+j)*15)*(1-f*.68),dy+rand(i*79+j)*22-12);
    }
    ctx.moveTo(128,y);ctx.lineTo(128+side*span,y+span*.41);ctx.stroke();
  }
  const map=new T.CanvasTexture(canopy);map.colorSpace=T.SRGBColorSpace;
  const tree=new T.BufferGeometry();
  tree.setAttribute('position',new T.Float32BufferAttribute([-4,0,0,4,0,0,4,16,0,-4,16,0,0,0,-4,0,0,4,0,16,4,0,16,-4],3));
  tree.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1],2));
  tree.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);tree.computeVertexNormals();
  const grove=new T.InstancedMesh(tree,new T.MeshBasicMaterial({map,alphaTest:.34,side:T.DoubleSide}),trees.length);
  trees.forEach(([x,y,z,k,i],j)=>{
    grove.setMatrixAt(j,m.makeRotationY(i).scale(vec.set(k,k,k)).setPosition(x,y,z));
    grove.setColorAt(j,color.setHex([0x1e4335,0x385837,0x264735,0x2f593c][i%4]));
  });
  detail.add(grove);
  // Index guardrails once instead of filtering thousands of posts on
  // every collision query. Each cell includes a 30 metre margin.
  const cells=new Map();
  for(const b of solids){
    for(let i=Math.floor((b.x-30)/32);i<=Math.floor((b.x+30)/32);i++)
      for(let j=Math.floor((b.z-30)/32);j<=Math.floor((b.z+30)/32);j++){
        const key=i*1024+j;
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(b);
      }
  }
  const nearby=(x,z)=>cells.get(Math.floor(x/32)*1024+Math.floor(z/32))??[];
  /** Near the pass the whole relief; from the city the thinned one. */
  const near=(on)=>{detail.visible=on;const r=root.userData.range;if(r){r.near.visible=on;r.far.visible=!on}};
  return {detail,near,nearby,road,bends,summit,trail};
}
