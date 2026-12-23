// Preview page for the bicycles and the people on them (tools/bicycle/preview.mjs drives it headless).
import * as THREE from 'three';
import { HumanFleet } from '/src/world/humans.js';
import { MotionLibrary } from '/src/game/humanMotion.js';
import { fleetClips } from '/src/game/streetPeople.js';
import { BikeFleet, setBikeNight } from '/src/world/bikeModel.js';
import { BIKES } from '/src/vehicle/bikeSpecs.js';
import { RideBody } from '/src/game/rideBody.js';
import { BikeRamps } from '/src/world/bikeRamps.js';
import { stance } from '/src/vehicle/bicycle.js';

const canvas = document.createElement('canvas'); document.body.append(canvas);
const R = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: true }); await R.init();
R.setPixelRatio(1); R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xb9c2cc); const cam = new THREE.PerspectiveCamera(20, 1, 0.05, 400);
const sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.01; sun.shadow.camera.layers.enable(4); scene.add(sun, sun.target); scene.add(new THREE.HemisphereLight(0xd3e0f0, 0x6a625a, 0.9));
{ const env = new THREE.Scene(), sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })), p = sky.geometry.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; c.set(y > 0 ? 0x7fa6d4 : 0x5a5248).lerp(new THREE.Color(0xf0ebe0), 1 - Math.min(1, Math.abs(y) * 2)); col.set([c.r, c.g, c.b], i * 3); }
  sky.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); env.add(sky); scene.environment = new THREE.PMREMGenerator(R).fromScene(env, 0.02).texture; scene.environmentIntensity = 0.75; }
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x8f959b, roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const bikes = new BikeFleet(scene), fleet = new HumanFleet(scene, 40, { shadows: true, nearCap: 99, farShadows: true }); await fleet.load(R, {});
const real = Object.fromEntries(fleetClips(await MotionLibrary.load()).map((c) => [c.name, fleet.addClip({ ...c, name: 'real_' + c.name })]));
let kick = null;
window.names = fleet.variants.map((v) => v.name); window.BIKES = BIKES; window.stats = bikes.stats;

/** shot({ w, h, bikes: [{ kind, x, z, yaw, lean, steer, crank, wheel, stand, color, v (rider), ride: {...} }], cam, at, fov, lod, night }) -> PNG */
window.shot = async (o) => {
  R.setSize(o.w, o.h, false); cam.aspect = o.w / o.h; cam.fov = o.fov ?? 20; cam.updateProjectionMatrix(); cam.position.set(...o.cam); cam.lookAt(...o.at); cam.updateMatrixWorld();
  for (let i = 0; i < fleet.capacity; i++) fleet.release(i); fleet.opts.nearR = 1e9; fleet.opts.nearCap = 99; bikes.begin(); setBikeNight(o.night ?? 0);
  for (const s of o.bikes) {
    const b = { x: 0, y: 0, z: 0, yaw: 0, lean: 0, pitch: 0, steer: 0, wheel: 0, crank: 0, stand: 0, ...s, color: new THREE.Color(s.color ?? 0x2f5d8a) };
    /* `stunt`: what bicycle.js would say (tilt, flip, twist, whip), drawn as the game draws it */
    if (s.stunt) Object.assign(b, stance({ rock: 0, gf: b.y, gr: b.y, tilt: 0, flip: 0, twist: 0, whip: 0, ...b, ...s.stunt, spec: BIKES[b.kind] }));
    if (s.v !== undefined) {
      const id = fleet.spawn(s.v, s.seed ?? 0), who = fleet.variants[s.v], body = new RideBody(who, fleet.sizeOf(id), s.kind); b.seat = body.seat; Object.assign(body, s.ride ?? {}); body.bike = b;
      fleet.setPose(id, b.x, b.y, b.z, b.yaw, real[s.clip ?? 'idle'], s.t ?? 0.8); fleet.setHook(id, (q, h) => body.apply(q, h));
    }
    bikes.put(b);
  }
  kick?.dispose(); kick = o.ramps ? new BikeRamps(scene, () => 0, o.ramps) : null;
  const eye = o.lod === undefined ? null : { position: new THREE.Vector3(o.at[0], o.at[1], o.at[2] + [0, 15, 60][o.lod]) };
  for (let i = 0; i < 9; i++) bikes.draw(eye);              // one model a frame is made
  fleet.flush(cam.position);
  const c = new THREE.Vector3(...o.at), r = o.r ?? 3, l = o.sun ?? [0.6, 0.8, 0.45]; sun.position.set(c.x + l[0] * 30, c.y + l[1] * 30, c.z + l[2] * 30); sun.target.position.copy(c); sun.target.updateMatrixWorld(); sun.intensity = o.night ? 0.3 : 3.4;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 80 }); sun.shadow.camera.updateProjectionMatrix();
  R.render(scene, cam); R.render(scene, cam); return { url: canvas.toDataURL('image/png'), stats: { ...bikes.stats } };
};
window.ready = true;
