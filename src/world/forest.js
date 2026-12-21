import * as T from 'three';
import { useCityAttributes } from '../core/cityInstances.js';
import { BARK } from './foliage.js';

// A streamed block can extend hundreds of metres behind the camera. Draw
// visible trees together across blocks, retaining offscreen shadow casters.
export class Forest {
  constructor(scene, species, shared) {
    this.scene=scene;
    this.species=species;
    this.shared=shared;
    this.cells=new Map();
    this.batches=new Map();
  }
  add(key,sp,matrix,leaf) {
    const model=this.species[sp];
    if (!model?.leaves) return false;
    if (!model.bounds) {
      for(const geo of [model.trunk,model.canopy]) if (!geo.boundingSphere) geo.computeBoundingSphere();
      model.bounds=model.trunk.boundingSphere.clone().union(model.canopy.boundingSphere);
    }
    const trees=this.cells.get(key) ?? [];
    if (!trees.length) this.cells.set(key,trees);
    trees.push({sp,matrix,leaf:new T.Color(leaf),bounds:model.bounds.clone().applyMatrix4(matrix)});
    return true;
  }
  update(frustum,standing) {
    for(const b of this.batches.values()) b.n=0;
    const [ix,iz]=standing.split(',').map(Number);
    for(const [key,trees] of this.cells) {
      // The original shadow policy is the player's block only.
      if(key==='highland' && iz>2)continue;
      const cast=key===standing;
      for(const tree of trees) {
        if(key==='highland' && Math.hypot(tree.bounds.center.x-(ix+.5)*256,tree.bounds.center.z-(iz+.5)*256)>630)continue;
        if(!cast && frustum && !frustum.intersectsSphere(tree.bounds)) continue;
        const id=cast?tree.sp+'-near':tree.sp;
        let b=this.batches.get(id);
        if(!b) {
          b={sp:tree.sp,cast,n:0,list:[],meshes:[],capacity:0};
          this.batches.set(id,b);
        }
        if (b.list[b.n]!==tree) b.dirty=true;
        b.list[b.n++]=tree;
      }
    }
    for(const b of this.batches.values()) {
      b.list.length=b.n;
      if (b.n>b.capacity) this.allocate(b);
      for (const m of b.meshes) {
        m.visible=b.n>0;
        if (!m.visible) continue;
        if (m.isInstancedMesh) m.count=b.n;
        else m.geometry.instanceCount=b.n;
        if (!b.dirty) continue;
        for(let i=0;i<b.n;i++){
          const tree=b.list[i];
          m.setMatrixAt(i,tree.matrix);
          m.setColorAt(i,m.castBark || tree.leaf);
        }
        m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
      }
      b.dirty=false;
    }
  }
  allocate(b) {
    for (const mesh of b.meshes) {
      this.scene.remove(mesh);
      if (mesh.isInstancedMesh) mesh.dispose();
      else mesh.geometry.dispose();
    }
    b.capacity=Math.max(256,2**Math.ceil(Math.log2(b.n)));
    const model=this.species[b.sp];
    b.meshes=[model.trunk,model.canopy].map((geo,index)=>{
      const mesh=new T.InstancedMesh(geo,index?model.leaves:model.wood,b.capacity);
      mesh.name='forest-'+b.sp+(index?'-leaves':'-wood');
      mesh.castShadow=b.cast;
      mesh.receiveShadow=true;
      mesh.frustumCulled=false;
      if (!index) mesh.castBark=new T.Color(BARK[b.sp]??BARK.plane);
      mesh.setColorAt(0,b.list[0].leaf);
      if (this.shared) useCityAttributes(mesh);
      this.scene.add(mesh);
      return mesh;
    });
    b.dirty=true;
  }
}
