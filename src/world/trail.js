import * as T from 'three';

// One atlas and one crossed mesh for the near-ground vegetation. The lower
// edge is buried in the bank to avoid floating roots on sloping ground.
function plants(bush,random){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<(bush?68:360);i++){
    const side=random()*2-1;
    const x=128+side*(bush?108:82),y=235-(1-side*side*.6)*(65+random()*150);
    const base=128+side*(bush?38:57);
    const grad=ctx.createLinearGradient(0,250,0,y);
    grad.addColorStop(0,bush?'#33261b':'#46442b');grad.addColorStop(1,'#fff6bc');
    ctx.strokeStyle=grad;ctx.lineWidth=1+random()*3;
    ctx.beginPath();ctx.moveTo(base,256);ctx.quadraticCurveTo(base,182,x,y);ctx.stroke();
    if(!bush)continue;
    for(let j=0;j<74;j++){
      const angle=random()*Math.PI*2,r=random()*21;
      const shade=Math.round(96+random()*115+(j/74)*36);
      ctx.fillStyle='rgb('+shade+','+Math.min(255,shade+8)+','+Math.round(shade*.81)+')';
      ctx.beginPath();ctx.ellipse(x+r*Math.sin(angle),y+r*Math.cos(angle)+random()*35,2.7,6,angle,0,Math.PI*2);ctx.fill();
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const g=new T.BufferGeometry(),p=[],uv=[],idx=[];
  for(let i=0;i<3;i++){
    const x=Math.cos(i*Math.PI/3),z=Math.sin(i*Math.PI/3),n=4*i;
    p.push(-x,-.49,-z,x,-.49,z,x+.16,1.04,z+.13,-x+.16,1.04,-z+.13);
    uv.push(0,0,1,0,1,1,0,1);idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  return [g,new T.MeshBasicMaterial({map,alphaTest:.32,side:T.DoubleSide})];
}

function granite(random){
  const g=new T.IcosahedronGeometry(1,1);
  const p=g.attributes.position,uv=g.attributes.uv;
  // Warp identical vertices together and project mineral strata along Y.
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const k=.97+.13*Math.sin(12*x+4*z)*Math.cos(y*13);
    p.setXYZ(i,x*k+y*.18,Math.min(y*k,.68)+z*.16,z*k);
    uv.setXY(i,x*.4+z*.27,y*.8);
  }
  g.computeVertexNormals();
  const data=new Uint8Array(256*256*4);
  for(let i=0;i<data.length;i+=4){
    const x=i/4%256,y=Math.floor(i/1024);
    const vein=Math.sin(x*.098+y*.123+1.9*Math.cos(y*.22+x*.135)+Math.sin(x*.33-y*.14));
    const patch=Math.sin(x*.18+y*.19+Math.sin(y*.25))*.5+Math.cos(y*.26-x*.09)*.5;
    const v=Math.min(255,156+84*random()+21*vein+30*patch-(vein<-.94?34:0));
    data.set([v,v,v,255],i);
  }
  const map=new T.DataTexture(data,256,256);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  return [g,new T.MeshStandardMaterial({map,roughness:.98})];
}

export function plantTrail(parent,road,height,nearest){
  let seed=2547;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const types=[plants(false,random),plants(true,random),granite(random)];
  const colors=[[0x91a64c,0xbab863,0x74883c],[0x59903e,0x80ac49,0x518340],[0x898781,0x716c64,0x55585a]];
  const cells=new Map();
  function place(type,x,z,r,h,turn,tilt=0){
    const slope=Math.hypot(height(x+.5,z)-height(x-.5,z),height(x,z+.5)-height(x,z-.5));
    if(type<2 && slope>1.05)return;
    if(type===2 && slope>1.3 && r<2)return;
    const key=Math.floor(x/112)*1024+Math.floor(z/112);
    if(!cells.has(key))cells.set(key,[[],[],[]]);
    cells.get(key)[type].push([x,height(x,z)-.32-Math.min(.48,slope*.36)*Math.min(r,h),z,r,h,turn,tilt,colors[type][Math.floor(random()*3)]]);
  }
  // Sample by path distance. Bend stations can be over 18 m apart.
  for(let i=1;i<road.length;i++){
    const a=road[i-1],b=road[i];
    if(b.d>road.at(-1).d-34)break;
    for(let d=Math.ceil(a.d);d<b.d;d++)for(const side of [-1,1]){
      const t=(d-a.d)/(b.d-a.d),yaw=a.yaw+t*Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
      const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
      function edge(type,dist,r,h){
        const X=x+side*dist*Math.sin(yaw),Z=z+side*dist*Math.cos(yaw);
        if(X>2037&&X<2135&&Z< -365&&Z> -422)return;
        place(type,X,Z,r,h,type===2?yaw+random()*.5:random()*6,random()*.24);
      }
      edge(0,7.42+random()*.85,.88+random()*.54,.32+random()*.4);
      if(d%2===0)edge(0,8.4+random()*.7,1.2,.76);
      if(random()<.36)edge(1,9.7+random()*5,.8+random()*1.6,1+random()*2);
      if(random()<.19)edge(2,8.3+random()*2,.32+random()*.81,.3+random());
      if(d%8===0&&side===1&&random()<.78)edge(2,15+random()*4,4+random()*3,7+random()*9);
    }
  }
  for(let i=0;i<1900;i++){
    const x=1570+random()*860,z=-70-random()*801;
    const r=1.5+random()*7;
    if((nearest(x,z)?.depth??100)<r+6||height(x,z)<5)continue;
    place(2,x,z,r,r*(1.25+random()),random()*6,random()*.58);
  }
  // Alpine meadow around the lodge. Keep the access lane clear.
  for(let i=0;i<420;i++){
    const x=2068+random()*62,z=-370-random()*13;
    place(i%8===0?1:0,x,z,.55+random(),.48+random()*.9,random()*6);
  }
  const m=new T.Object3D(),color=new T.Color(),near=[];
  for(const groups of cells.values())groups.forEach((list,k)=>{
    if(!list.length)return;
    const mesh=new T.InstancedMesh(...types[k],list.length);
    list.forEach(([x,y,z,r,h,yaw,tilt,c],i)=>{
      m.position.set(x,y,z);m.rotation.set(tilt,yaw,0,'YXZ');
      m.scale.set(r,h,k===2?r*.75:r);m.updateMatrix();
      mesh.setMatrixAt(i,m.matrix);mesh.setColorAt(i,color.setHex(c));
    });
    mesh.computeBoundingSphere();mesh.receiveShadow=true;
    if(k!==2)near.push([mesh,mesh.boundingSphere.center,k===0?205:320]);
    parent.add(mesh);
  });
  return (x,z)=>{for(const [mesh,c,r] of near)mesh.visible=(x-c.x)**2+(z-c.z)**2<r*r};
}
