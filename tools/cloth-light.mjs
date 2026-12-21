// The original rigs duplicate vertices along every polygon. Average normals
// only across shallow folds, preserving garment boundaries and sharp edges.
// Bake near-field occlusion into a scalar so changing outfits stays cheap.
import {Vector3} from 'three';

export function finishRig(primitive) {
  const positions=primitive.getAttribute('POSITION'), normals=primitive.getAttribute('NORMAL');
  const zones=primitive.getAttribute('_STYLE'), indices=primitive.getIndices().getArray();
  const n=positions.getCount(), groups=new Map();
  const points=[],dirs=[];
  for(let i=0;i<n;i++){
    const p=positions.getElement(i,[]);
    const key=[zones.getScalar(i),...p.map(v=>Math.round(v*1e7))].join(',');
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(i);
    points.push(new Vector3(...p));
    dirs.push(new Vector3(...normals.getElement(i,[])));
  }
  for(const group of groups.values()) for(const i of group){
    const avg=new Vector3();
    for(const j of group) if(dirs[i].dot(dirs[j])>.36) avg.add(dirs[j]);
    normals.setElement(i,avg.normalize().toArray());
  }
  const faces=[];
  for(let k=0;k<indices.length;k+=3){
    const a=points[indices[k]],b=points[indices[k+1]],c=points[indices[k+2]];
    const normal=b.clone().sub(a).cross(c.clone().sub(a));
    const area=normal.length()*.5;
    if(area>0) faces.push({p:a.clone().add(b).add(c).multiplyScalar(1/3),normal:normal.normalize(),area});
  }
  // Each face acts as a small occluding disc. Ignore distant limbs, which
  // move relative to the torso as soon as the first animation plays.
  const light=new Float32Array(n), delta=new Vector3();
  for(const group of groups.values()){
    const i=group[0], p=points[i], normal=new Vector3(...normals.getElement(i,[]));
    let shade=0;
    for(const f of faces){
      delta.subVectors(f.p,p);
      const d2=delta.lengthSq();
      if(d2>1.6e-5 || d2<1e-10) continue;
      const u=delta.dot(normal), v=-delta.dot(f.normal);
      if(u<=0 || v<=0) continue;
      shade+=u*v/d2*(1-Math.sqrt(d2/1.6e-5))*f.area/(Math.PI*d2+f.area);
    }
    for(const j of group) light[j]=Math.max(.46,1-.8*shade);
  }
  return light;
}
