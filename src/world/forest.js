import * as T from 'three';
import { useCityAttributes } from '../core/cityInstances.js';
import { forgetDraws } from '../core/drawRecords.js';
import { SHADOW_ONLY_LAYER } from '../core/renderer.js';
import { BARK } from './foliage.js';

/** Metres from the lens at which a tree goes down a level: full, then half its sprays, then a quarter. */
export const TREE_STEPS = [45, 110];
const SWAP = 1.06;                         // a tree on the line keeps the level it has

/** Every n-th leaf spray, grown about its stem so that the crown stays as full. The geometry itself when it is not made of sprays. */
export function thinLeaves(geo, n) {
  const P = geo.attributes.position, index = geo.index;
  if (!index || P.count % 4 || index.count !== (P.count / 4) * 6 || P.count < 400) return geo;
  const src = P.count / 4, keep = []; for (let j = 0; j < src; j += n) keep.push(j);
  const grow = Math.sqrt(n) * 0.95, g = new T.BufferGeometry(), v = new T.Vector3(), base = new T.Vector3(), ix = [];
  const out = {}; for (const k of ['position', 'normal', 'uv']) out[k] = new Float32Array(keep.length * 4 * geo.attributes[k].itemSize);
  const first = Array.from({ length: 6 }, (_, i) => index.getX(i));
  keep.forEach((j, q) => {
    const a = j * 4; base.set(0, 0, 0); for (const i of [a, a + 1]) base.add(v.fromBufferAttribute(P, i)); base.multiplyScalar(0.5);
    for (let i = 0; i < 4; i++) {
      v.fromBufferAttribute(P, a + i).sub(base).multiplyScalar(grow).add(base).toArray(out.position, (q * 4 + i) * 3);
      v.fromBufferAttribute(geo.attributes.normal, a + i).toArray(out.normal, (q * 4 + i) * 3);
      out.uv[(q * 4 + i) * 2] = geo.attributes.uv.getX(a + i); out.uv[(q * 4 + i) * 2 + 1] = geo.attributes.uv.getY(a + i);
    }
    for (const i of first) ix.push(q * 4 + i);
  });
  for (const k in out) g.setAttribute(k, new T.BufferAttribute(out[k], geo.attributes[k].itemSize));
  g.setIndex(ix); g.boundingSphere = geo.boundingSphere?.clone() ?? null;
  return g;
}

/** The trunk and boughs without the twigs (tubes of `least` triangles or fewer), and only every n-th bough. */
export function thinWood(geo, n = 1, least = 6) {
  const index = geo.index; if (!index || index.count < 900) return geo;
  const up = Int32Array.from({ length: geo.attributes.position.count }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < index.count; i += 3) { const a = root(index.getX(i)); for (let k = 1; k < 3; k++) up[root(index.getX(i + k))] = a; }
  const tubes = new Map(); for (let i = 0; i < index.count; i += 3) { const r = root(index.getX(i)); if (!tubes.has(r)) tubes.set(r, []); tubes.get(r).push(index.getX(i), index.getX(i + 1), index.getX(i + 2)); }
  const all = [...tubes.values()], most = Math.max(...all.map((t) => t.length)), ix = []; let bough = 0;
  for (const t of all) if (t.length === most || (t.length > least * 3 && bough++ % n === 0)) ix.push(...t);
  const g = new T.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
  g.setIndex(ix); g.boundingSphere = geo.boundingSphere?.clone() ?? null;
  return g;
}

// A streamed block can extend hundreds of metres behind the camera. Draw
// visible trees together across blocks. What the block you stand in casts is
// a mesh of its own (SHADOW_ONLY_LAYER): the picture never pays for a tree
// that is only there for its shadow, and the shadow map gets half the sprays.
export class Forest {
  constructor(scene, species, shared) {
    this.scene=scene;
    this.species=species;
    this.shared=shared;
    this.cells=new Map();
    this.batches=new Map();
  }
  /** `reach`: metres from the lens past which the tree is not drawn. */
  add(key,sp,matrix,leaf,reach=0) {
    const model=this.species[sp];
    if (!model?.leaves) return false;
    if (!model.bounds) {
      for(const geo of [model.trunk,model.canopy]) if (!geo.boundingSphere) geo.computeBoundingSphere();
      model.bounds=model.trunk.boundingSphere.clone().union(model.canopy.boundingSphere);
    }
    const trees=this.cells.get(key) ?? [];
    if (!trees.length) this.cells.set(key,trees);
    trees.push({sp,matrix,leaf:new T.Color(leaf),bounds:model.bounds.clone().applyMatrix4(matrix),lod:0,reach});
    return true;
  }
  /** `eye`: where the lens is. Without it every tree is drawn in full. */
  update(frustum,standing,eye=null) {
    for(const b of this.batches.values()) b.n=0;
    const [ix,iz]=standing.split(',').map(Number);
    for(const [key,trees] of this.cells) {
      if(key==='highland' && iz>2)continue;
      // The original shadow policy is the player's block only.
      const cast=key===standing;
      for(const tree of trees) {
        const c=tree.bounds.center;
        if(key==='highland' && Math.hypot(c.x-(ix+.5)*256,c.z-(iz+.5)*256)>630)continue;
        if(cast) this.#put(tree,3);
        const d=eye?Math.hypot(c.x-eye.x,c.y-eye.y,c.z-eye.z):0;
        if(tree.reach && d>tree.reach) continue;
        if(frustum && !frustum.intersectsSphere(tree.bounds)) continue;
        if(eye) {
          tree.lod=d<TREE_STEPS[0]*(tree.lod===0?SWAP:1)?0:d<TREE_STEPS[1]*(tree.lod<=1?SWAP:1)?1:2;
        } else tree.lod=0;
        this.#put(tree,tree.lod);
      }
    }
    for(const b of this.batches.values()) {
      if (b.list.length!==b.n) b.list.length=b.n;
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
  /** level 0..2 as drawn, 3 the shadow's own */
  #put(tree,level) {
    const of=this.names??={}, id=(of[tree.sp]??=[0,1,2,'cast'].map(l=>tree.sp+'-'+l))[level];
    let b=this.batches.get(id);
    if(!b) {
      b={sp:tree.sp,cast:level===3,level,n:0,list:[],meshes:[],capacity:0};
      this.batches.set(id,b);
    }
    if (b.list[b.n]!==tree) b.dirty=true;
    b.list[b.n++]=tree;
  }
  #level(sp,level) {
    const model=this.species[sp], L=model.levels??=[];
    return L[level]??=level===0?[model.trunk,model.canopy]:level===2?[thinWood(model.trunk,2),thinLeaves(model.canopy,4)]:[thinWood(model.trunk),thinLeaves(model.canopy,2)];
  }
  allocate(b) {
    for (const mesh of b.meshes) {
      this.scene.remove(mesh);
      forgetDraws(mesh);
      if (mesh.isInstancedMesh) mesh.dispose();
      else mesh.geometry.dispose();
    }
    b.capacity=Math.max(64,2**Math.ceil(Math.log2(b.n)));
    const model=this.species[b.sp];
    b.meshes=this.#level(b.sp,b.level===3?1:b.level).map((geo,index)=>{
      const mesh=new T.InstancedMesh(geo,index?model.leaves:model.wood,b.capacity);
      mesh.name='forest-'+b.sp+(index?'-leaves':'-wood');
      mesh.castShadow=b.cast;
      if (b.cast) mesh.layers.set(SHADOW_ONLY_LAYER);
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
