import * as THREE from 'three';
import { attribute, mat4, positionLocal, normalLocal, transformNormal, varyingProperty } from 'three/tsl';

// Three r185 keys an InstancedMesh node graph by object UUID because its
// uniforms point into that object's instance buffers. For streamed geometry
// use named vertex attributes instead. The graph can then be reused by every
// block with the same layout. Shadow overrides run setupPosition too.
const tint = varyingProperty('vec3', 'vInstanceColor');
let installed = false;
export function installCityInstances() {
  if (installed) return true;
  const proto = THREE.NodeMaterial?.prototype;
  const original = proto?.setupPosition;
  if (!original || THREE.REVISION !== '185') return false;
  proto.setupPosition = function(builder) {
    if (builder.geometry.attributes.cityBasis0) {
      const m = mat4(attribute('cityBasis0','vec4'), attribute('cityBasis1','vec4'),
        attribute('cityBasis2','vec4'), attribute('cityBasis3','vec4')).toVar();
      positionLocal.assign(m.mul(positionLocal).xyz);
      if (builder.hasGeometryAttribute('normal')) normalLocal.assign(transformNormal(normalLocal,m));
      if (builder.geometry.attributes.cityTint) tint.assign(attribute('cityTint','vec3'));
    }
    return original.call(this,builder);
  };
  installed = true;
  return true;
}

export function useCityAttributes(mesh) {
  if (!mesh.isInstancedMesh || !mesh.count || mesh.morphTexture || !installed) return;
  const source = mesh.geometry;
  const g = new THREE.InstancedBufferGeometry();
  // Dedicated attribute wrappers share the CPU arrays. Releasing a cell must
  // never destroy another recorded bundle's GPU vertex or index buffers.
  const wrap = a => new THREE.BufferAttribute(a.array,a.itemSize,a.normalized);
  if (source.userData.owned) {
    g.attributes = {...source.attributes};   // its own list: written into a shared one, the last block's matrices were everybody's (black screen on WebGPU, 2026-12-22)
    g.index = source.index;
  } else {
    if (Object.values(source.attributes).some(a=>a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute)) return;
    for (const [name,a] of Object.entries(source.attributes)) g.setAttribute(name,wrap(a));
    if (source.index) g.setIndex(wrap(source.index));
  }
  g.groups = source.groups;
  g.drawRange = source.drawRange;
  g.boundingSphere = source.boundingSphere;
  g.boundingBox = source.boundingBox;
  g.userData = {...source.userData,owned:true};
  g.instanceCount = mesh.count;
  const matrices = new THREE.InstancedInterleavedBuffer(mesh.instanceMatrix.array,16);
  for (let i=0;i<4;i++) g.setAttribute('cityBasis'+i,new THREE.InterleavedBufferAttribute(matrices,4,i*4));
  if (mesh.instanceColor) g.setAttribute('cityTint',mesh.instanceColor);
  mesh.geometry = g;
  mesh.instanceMatrix = matrices;
  mesh.isInstancedMesh = false;
  mesh.count = 1; // RenderObject takes the real count from the geometry.
}
