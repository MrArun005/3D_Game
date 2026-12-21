import * as T from 'three';
import { WHEEL_R } from './config.js';

// The 350 ships with separate parts, but batching by material used to weld
// all four wheels together. Extract them in metre space before that merge.
export function rigCamaro(group) {
  const parts = [], hubs = [];
  group.traverse(mesh => {
    if (!mesh.isMesh) return;
    const name = mesh.material?.name;
    if (!['tire','rimMat','RimB','rotor','misc'].includes(name)) return;
    const box = new T.Box3().setFromObject(mesh,true);
    const center = box.getCenter(new T.Vector3());
    const index = (center.x > 0 ? 0 : 2) + (center.z > 0 ? 1 : 0);
    if (name === 'tire') hubs[index] = center;
    parts.push({mesh,index,name});
  });
  if (![0,1,2,3].every(i => hubs[i])) return null;
  const root = new T.Group();
  const wheels = hubs.map(center => {
    const steer = new T.Group(), spin = new T.Group();
    steer.position.copy(center);
    steer.add(spin);
    root.add(steer);
    return {steer,spin,radius:center.y};
  });
  const materials = new Map();
  for (const {mesh,index,name} of parts) {
    const {steer,spin} = wheels[index];
    root.updateMatrixWorld(true);
    // Bake the original transformation including mirrored right-hand rims.
    // Keep the matrix intact to preserve winding on negative scales.
    mesh.matrix.copy(mesh.matrixWorld);
    mesh.matrix.setPosition(new T.Vector3().setFromMatrixPosition(mesh.matrixWorld).sub(hubs[index]));
    mesh.matrixAutoUpdate = false;
    (name === 'misc' ? steer : spin).add(mesh);
    if (!materials.has(name)) {
      const mat = mesh.material.clone();
      if (name === 'tire') { mat.roughness = .86; mat.metalness = 0; }
      if (name === 'rimMat') { mat.color.setHex(0x9199a5); mat.roughness = .23; mat.metalness = .88; }
      if (name === 'misc') mat.color.setHex(0xff4129);
      materials.set(name,mat);
    }
    mesh.material = materials.get(name);
  }
  return {root,wheels,update(car,dt,groundY) {
    for (let i=0;i<4;i++) {
      const {steer,spin,radius} = wheels[i];
      if (i<2) steer.rotation.y = car.steer;
      const flat = 1-.30*(car.flat?.[i] || 0);
      steer.position.y = radius*flat + ((car.wheelGround?.[i] ?? groundY)-groundY);
      steer.scale.y = flat;
      spin.rotation.z -= car.wheelW[i]*WHEEL_R/radius*dt;
    }
  }};
}
