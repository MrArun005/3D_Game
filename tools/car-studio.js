// The page of car-studio.mjs: the game's own sky, tone and car code, one car at a time.
import * as THREE from 'three';
import * as TSL from 'three/tsl';
import { createSky } from '/src/core/sky.js';
import { buildCar, buildMaterials } from '/src/vehicle/model.js';
import { loadHeroSkin } from '/src/world/vendorCars.js';
import { streetKit, streetMaterials } from '/src/vehicle/bodies.js';
import { drawn } from '/src/vehicle/bodySpecs.js';
import { seatView, seatEye } from '/src/vehicle/cabin.js';
import { loadTreeModels } from '/src/world/treeModels.js';
import { LEAF_OF } from '/src/world/foliage.js';
import * as look from '/src/vehicle/carLook.js';

const canvas = document.createElement('canvas'); document.body.append(canvas);
const R = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: true, preserveDrawingBuffer: true }); await R.init();
R.setPixelRatio(1); R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.15; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 2000);
const { setEnvNight, dome } = createSky(scene, R, true), streets = look.createCarStreet(R); dome.scale.setScalar(0.1);
const sun = new THREE.DirectionalLight(0xfff0dc, 3), hemi = new THREE.HemisphereLight(0xcfe0f4, 0x5a5650, 0.8), lamps = [[-7, 5], [7, -5], [-14, -5], [14, 5]].map(([x, z]) => { const l = new THREE.PointLight(0xffb060, 0, 26, 1.6); l.position.set(x, 6.4, z); scene.add(l); return l; });
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 80 }); scene.add(sun, sun.target, hemi);
const road = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x4b4e53, roughness: 0.75 })); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; scene.add(road);
const carMats = buildMaterials(), paint = look.streetPaint?.() ?? carMats.stunt;
const own = async (id) => { const hero = buildCar(carMats, 0xffffff); await loadHeroSkin({ carMats }, hero, id); return hero; };
const PAINT = { 'h-saloon': 0x6f7479, 'h-hatch': 0x1f3f66, 'h-estate': 0x7c8a8a, 'h-suv': 0x1b1e23, 'h-van': 0xd2d4d3, drayman: 0x5e1f22 };
const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xfff2d0 }), tailMat = new THREE.MeshStandardMaterial({ color: 0x7a0f10, emissive: 0xff2a1a, emissiveIntensity: 0.5 });
const fleet = (id, level) => {
  const k = streetKit(id), M = streetMaterials(TSL), g = new THREE.Group(), add = (geo, m, order = 0) => { if (!geo) return; const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.renderOrder = order; g.add(o); return o; };
  if (level === 'far') { const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.42, color: PAINT[id] ?? drawn[id].color }); add(k.far, m); return g; }
  const l = level === 'mid' ? k.mid : k.near, m = M.paint.clone(); m.color.setHex(PAINT[id] ?? drawn[id].color);
  add(l.paint, m); add(l.detail, level === 'mid' ? M.shut : M.seen); if (level !== 'mid') add(k.drivers[0], M.seen, -1); if (l.livery) add(l.livery, new THREE.MeshStandardMaterial({ color: 0xffffff })); add(l.tail, tailMat); g.lamp = add(l.head, lampMat); return g;
};
const V = { tree: [[-13, 1.8, 15], [0, 5, 0]], front: [[4.9, 1.35, 3.6], [0.25, 0.55, 0]], side: [[0.1, 1.0, 6.6], [0, 0.62, 0]], rear: [[-4.9, 1.5, -3.6], [-0.2, 0.6, 0]], glass: [[2.3, 1.45, 2.7], [-0.1, 0.9, 0]], nose: [[4.2, 0.95, 0.9], [1.7, 0.55, 0]], tail: [[-4.2, 1.0, 0.9], [-1.7, 0.6, 0]], wheel: [[2.3, 0.55, 2.3], [1.35, 0.4, 0.6]], top: [[2.5, 4.6, 2.6], [0, 0.4, 0]], chase: [[-6.4, 2.3, 0], [0, 0.9, 0]] };
let woods = null; const tree = async (sp) => {   // 'plane:tree'
  woods ??= (async () => { const a = { geo: { species: {} } }; await loadTreeModels(a); return a.geo.species; })();
  const m = (await woods)[sp], g = new THREE.Group(), one = new THREE.Matrix4();
  for (const [geo, mat, c] of [[m.trunk, m.wood, 0x7c7560], [m.canopy, m.leaves, LEAF_OF[sp]?.[0] ?? 0x5e7d38]]) { const o = new THREE.InstancedMesh(geo, mat, 1); o.setMatrixAt(0, one); o.setColorAt(0, new THREE.Color(c)); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); }
  return g;
};
let on = null, key = '';
window.shot = async ({ id, hour, view, w, h }) => {
  if (key !== id) { on?.removeFromParent(); const [name, level] = id.split(':'); on = level === 'tree' ? await tree(name) : level ? fleet(name, level) : await own(name); scene.add(on); key = id; }
  const night = hour >= 19.3 || hour < 5.5, dusk = !night && hour >= 18, dark = night || dusk, u = on.userData;
  setEnvNight(night); streets.at(hour); scene.environmentIntensity = night ? 0.32 : dusk ? 0.8 : 1.05; dome.material.color.setRGB(...(night ? [0.02, 0.025, 0.05] : dusk ? [0.35, 0.3, 0.42] : [1, 1, 1]));
  sun.intensity = night ? 0.15 : dusk ? 0.8 : 3.4; sun.color.setHex(dusk ? 0xffa870 : 0xfff0dc); hemi.intensity = night ? 0.1 : dusk ? 0.33 : 0.8; const d = dusk ? [24, 6, 14] : [14, 26, 16]; sun.position.set(...d);
  for (const l of lamps) l.intensity = dark ? 70 : 0;
  if (u.headMat) { u.headMat.emissiveIntensity = dark ? 4.8 : 0; u.headMat.emissive.setHex(dark ? 0xeef6ff : 0); u.tailMat.emissiveIntensity = 0.5; } lampMat.emissiveIntensity = dark ? 2.6 : 0; if (on.lamp) on.lamp.visible = dark;
  if (u.body) seatView(on, view === 'seat', { steer: 0, rpm: 2500, fwdSpeed: 12 });
  R.setSize(w, h, false); cam.aspect = w / h; cam.fov = view === 'seat' ? 62 : 30;
  if (view === 'seat') { const e = seatEye(on); cam.position.set(e.x, e.y, e.z); cam.lookAt(e.x + 5, e.y - 0.25, e.z * 0.7); } else { cam.position.set(...V[view][0]); cam.lookAt(...V[view][1]); }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(); R.render(scene, cam); R.render(scene, cam);
  let tris = 0, draws = 0; on.traverseVisible((o) => { if (o.isMesh) { draws++; tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } });
  return { url: canvas.toDataURL('image/jpeg', 0.9), tris, draws };
};
window.ready = true;
