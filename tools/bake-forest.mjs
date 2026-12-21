// Generate branching crown meshes offline. Each leaf quad grows from a
// specific twig, with the stem at the bottom centre of the alpha texture.
import { Document, NodeIO } from '@gltf-transform/core';
import { Vector3 as V } from 'three';
import { mulberry32 } from '../src/core/rng.js';
import { mkdir } from 'node:fs/promises';

const folder='public/models/vegetation/forest';
await mkdir(folder,{recursive:true});
const io=new NodeIO();
const up=new V(0,1,0);
const polar=(a,r,y)=>new V(r*Math.cos(a),y,r*Math.sin(a));
const part=()=>({p:[],n:[],uv:[],ix:[]});
const plus=(a,b)=>a.clone().add(b);
function basis(dir) {
  const u=new V().crossVectors(dir,Math.abs(dir.y)>.93?new V(0,0,1):up).normalize();
  return [u,new V().crossVectors(dir,u)];
}
function wood(data,path,radii,sides) {
  let start=data.p.length/3,height=0,right;
  for(let j=0;j<path.length;j++){
    const p=path[j];
    const dir=path[Math.min(j+1,path.length-1)].clone().sub(path[Math.max(0,j-1)]).normalize();
    if(!right) right=basis(dir)[0];
    right.addScaledVector(dir,-right.dot(dir)).normalize();
    const front=new V().crossVectors(dir,right);
    if(j) height+=p.distanceTo(path[j-1]);
    for(let i=0;i<=sides;i++){
      const a=i*2*Math.PI/sides;
      const n=right.clone().multiplyScalar(Math.cos(a)).addScaledVector(front,Math.sin(a));
      data.p.push(...p.clone().addScaledVector(n,radii[j]).toArray());
      data.n.push(...n.toArray());data.uv.push(i/sides,height*.62);
      if(i<sides && j){
        const b=start+j*(sides+1)+i,a=b-sides-1;
        data.ix.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
}
function spray(data,p,dir,roll,size) {
  const [u,v]=basis(dir);
  const across=u.multiplyScalar(Math.cos(roll)).addScaledVector(v,Math.sin(roll)).multiplyScalar(size*.5);
  const tip=p.clone().addScaledVector(dir,size);
  const n=new V().crossVectors(across,dir).normalize();
  const i=data.p.length/3;
  for(const q of [p,tip])for(const sign of [-1,1]){
    data.p.push(...q.clone().addScaledVector(across,sign).toArray());
    data.n.push(...n.toArray());data.uv.push(sign<0?0:1,q===p?1:0);
  }
  data.ix.push(i,i+1,i+2,i+2,i+1,i+3);
}

async function bake(name,seed,height,width,base,count,lean){
  const rand=mulberry32(seed), signed=()=>rand()*2-1;
  const pine=name==='pine'||name==='cypress';
  const bark=part(),leaves=part();
  const trunk=[],radii=[];
  const sway=signed()*.27;
  for(let j=0;j<=12;j++){
    const t=j/12;
    trunk.push(new V(sway*t+.09*Math.sin(t*10),t*height,.13*Math.sin(t*6)));
    radii.push(height*(.025*(1-t)**.78+.002)*(j===0?1.48:1));
  }
  wood(bark,trunk,radii,10);
  for(let j=0;j<count;j++){
    const t=(j+rand()*.6)/count, f=base+(1-base)*t;
    const s=Math.floor(f*12);
    const start=trunk[s].clone().lerp(trunk[s+1],f*12-s);
    const angle=j*2.39996+signed()*.29;
    const len=width*(pine?1-t:Math.pow(1-t,.43))*(.78+.32*rand());
    const rise=pine?.08+rand()*.16:Math.min((height-start.y)*.86,len*(.4+lean+.3*rand()));
    const mid=plus(start,polar(angle+.17*signed(),len*.45,rise*.32));
    const tip=plus(start,polar(angle,len,rise));
    const rad=(pine?.04:.094)*(1-t*.82);
    wood(bark,[start,mid,tip],[rad,rad*.6,.009],pine?4:6);
    const forks=pine?5:8;
    for(let k=0;k<forks;k++){
      const b=(k+rand()*.7)/forks;
      const p=b<.5?start.clone().lerp(mid,b*2):mid.clone().lerp(tip,b*2-1);
      const yaw=angle+(k%2?1:-1)*(.37+rand()*.94);
      const span=(.38+rand()*.68)*(pine?.53:.98)*(1-.54*t);
      const q=plus(p,polar(yaw,span,pine?-.05:.18+.58*rand()));
      wood(bark,[p,q],[rad*.39,.005],3);
      const num=pine?5:9;
      for(let h=0;h<num;h++){
        const stem=p.clone().lerp(q,(h+rand())/num);
        const az=yaw+h*2.4;
        const elevation=name==='willow'?-.85+signed()*.4:pine?-.08+signed()*.35:.38+signed()*.95;
        const growth=polar(az,.4+rand()*.64,elevation).normalize();
        const size=(pine?.92:1.12)*(.73+rand()*.48)*(1-.28*t);
        spray(leaves,stem,growth,rand()*Math.PI,size);
      }
    }
  }
  const doc=new Document(), buffer=doc.createBuffer(), mesh=doc.createMesh(name);
  const attr=(type,arr)=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(arr);
  for(const [label,data] of [['bark',bark],['foliage',leaves]]){
    const mat=doc.createMaterial(label).setMetallicFactor(0).setDoubleSided(label==='foliage');
    const prim=doc.createPrimitive().setMaterial(mat)
      .setIndices(attr('SCALAR',new Uint16Array(data.ix)))
      .setAttribute('POSITION',attr('VEC3',new Float32Array(data.p)))
      .setAttribute('NORMAL',attr('VEC3',new Float32Array(data.n)))
      .setAttribute('TEXCOORD_0',attr('VEC2',new Float32Array(data.uv)));
    mesh.addPrimitive(prim);
  }
  doc.createScene().addChild(doc.createNode(name).setMesh(mesh));
  await io.write(folder+'/'+name+'.glb',doc);
  console.log(name,(bark.ix.length+leaves.ix.length)/3,'triangles',leaves.ix.length/6,'sprays');
}
for (const spec of [
  ['plane',135,8.5,3.35,.30,15,.06],['ginkgo',691,8.1,2.45,.32,17,.38],
  ['sakura',812,6.3,3.15,.35,13,-.09],['red_maple',490,6.8,2.74,.33,14,.07],
  ['magnolia',634,7.1,2.72,.31,15,.14],['autumn_oak',735,9.3,3.84,.28,17,.01],
  ['pine',178,10,2.28,.23,35,0],['cypress',81,8.6,1.38,.22,29,0],
  ['willow',119,8.2,3.3,.34,17,-.14],['poplar',513,10,2.15,.29,17,.58]
]) await bake(...spec);
