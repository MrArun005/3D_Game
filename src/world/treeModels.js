// Offline branching meshes have separate wood and cutout foliage primitives.
// Use the original kit for palms and as a fallback for missing assets.
import { forestMaterials } from './forestMaterials.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const BASE = '/models/vegetation/';
/* file stem -> the species key props.js/districtWorld already use. Anything not
   listed keeps its procedural build, so the set can grow one tree at a time. */
export const TREE_FILES = {
  plane: 'tree_plane', pine: 'tree_pine', palm: 'tree_palm', sakura: 'tree_sakura',
  ginkgo: 'tree_ginkgo', willow: 'tree_willow', red_maple: 'tree_red_maple',
  autumn_oak: 'tree_autumn_oak', cypress: 'tree_cypress', magnolia: 'tree_magnolia',
};

/**
 * Overwrite `assets.geo.species[k]` with the authored model wherever one
 * exists. Awaited at boot (main.js) rather than landing later, because trees
 * are on every street -- a late swap would leave half the city procedural.
 * A species whose file is missing or malformed keeps its procedural geometry.
 */
export async function loadTreeModels(assets) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const one = (stem) => new Promise((res) => {
    loader.load(`${BASE}${stem}.glb`, (g) => res(g), undefined, () => res(null));
  });
  const done = [];
  const forest = await forestMaterials();
  await Promise.all(Object.entries({...TREE_FILES,poplar:null}).map(async ([key, stem]) => {
    const kit = forest[key];
    const detailed = kit && await one('forest/'+key);
    const gltf = detailed || (stem && await one(stem));   // the poplar has its forest/ model only
    if (!gltf) return;
    const built = split(gltf);
    if (!built) return;
    const prev = assets.geo.species?.[key];
    if (!assets.geo.species) return;
    if (detailed) { Object.assign(built,kit); roundCrown(built.canopy); }
    assets.geo.species[key] = { ...prev, ...built, authored: true };
    done.push(key);
  }));
  if (done.length) console.info(`trees: ${done.length}/${Object.keys(TREE_FILES).length+1} authored (${done.sort().join(', ')})`);
  return done;
}

/**
 * Turn the leaves' normals most of the way out from the middle of the crown.
 * Every card had its own, so a crown was a heap of flat cards, each one tone;
 * now it is lit as one round mass with a bright side and a dark one.
 */
export function roundCrown(geo, k = 0.78) {
  geo.computeBoundingBox();
  const P = geo.attributes.position, c = geo.boundingBox.getCenter(new THREE.Vector3()), h = geo.boundingBox.getSize(new THREE.Vector3());
  c.y -= h.y * 0.16;                                              // from a little below: the top catches the sky
  const N = new Float32Array(P.count * 3), v = new THREE.Vector3(), n = new THREE.Vector3(), O = geo.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).sub(c); v.y *= h.x / Math.max(h.y, 0.1); v.normalize();
    n.fromBufferAttribute(O, i).normalize(); if (n.dot(v) < 0) n.negate();
    n.multiplyScalar(1 - k).addScaledVector(v, k).normalize().toArray(N, i * 3);
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return geo;
}

/** A loaded glTF -> { trunk, canopy, leaf } by material name. */
function split(gltf) {
  const bark = [], foliage = [];
  let leaf = null;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const src = o.geometry;
    /* mergeGeometries needs one attribute set across its inputs, and the
       instanced path wants nothing but these three. */
    const g = new THREE.BufferGeometry();
    g.setIndex(src.index ? src.index.clone() : null);
    g.setAttribute('position', src.attributes.position.clone());
    g.setAttribute('normal', src.attributes.normal
      ? src.attributes.normal.clone()
      : new THREE.BufferAttribute(new Float32Array(src.attributes.position.count * 3), 3));
    g.setAttribute('uv', src.attributes.uv
      ? src.attributes.uv.clone()
      : new THREE.BufferAttribute(new Float32Array(src.attributes.position.count * 2), 2));
    g.applyMatrix4(o.matrixWorld);
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const name = (m?.name || '').toLowerCase();
    if (/bark|trunk|wood/.test(name)) bark.push(g);
    else { foliage.push(g); if (!leaf && m?.color) leaf = m.color.getHex(); }
  });
  if (!bark.length && !foliage.length) return null;
  const trunk = bark.length ? mergeGeometries(bark, false) : null;
  const canopy = foliage.length ? mergeGeometries(foliage, false) : null;
  for (const g of [...bark, ...foliage]) g.dispose();
  if (!trunk || !canopy) return null;
  return { trunk, canopy, leaf: leaf ?? 0x3d5a32 };
}
