// Preview page for HumanFleet (tools/humans/preview.mjs drives it headless).
import { SwimBody } from '/src/game/swim.js';
import * as THREE from 'three';
import { HumanFleet } from '/src/world/humans.js';
import { CAST, wear } from '/src/world/looks.js';
import { DEMO, EXTREME } from '/tools/humans/demo-clips.mjs';
import { Habits } from '/src/game/habits.js';
import { MotionLibrary } from '/src/game/humanMotion.js';
import { fleetClips } from '/src/game/streetPeople.js';

const canvas = document.createElement('canvas'); document.body.append(canvas);
const R = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: true }); await R.init();
R.setPixelRatio(1); R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.05;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xb9c2cc);
const cam = new THREE.PerspectiveCamera(20, 1, .05, 400);
const sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0003; sun.shadow.normalBias = .01; sun.shadow.camera.layers.enable(4); scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xd3e0f0, 0x6a625a, .9));
{ const env = new THREE.Scene(), sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
  const p = sky.geometry.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; c.set(y > 0 ? 0x7fa6d4 : 0x5a5248).lerp(new THREE.Color(0xf0ebe0), 1 - Math.min(1, Math.abs(y) * 2)); col.set([c.r, c.g, c.b], i * 3); }
  sky.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); env.add(sky);
  scene.environment = new THREE.PMREMGenerator(R).fromScene(env, .02).texture; scene.environmentIntensity = .75; }
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x8f959b, roughness: .95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const Q = new URLSearchParams(location.search);
const fleet = new HumanFleet(scene, 160, { shadows: true, nearCap: 99, farShadows: true });
await fleet.load(R, Q.has('png') ? { color: '/@fs' + Q.get('png') + '/atlas_color.png', data: '/@fs' + Q.get('png') + '/atlas_data.png' } : {});
for (const c of [...DEMO, ...EXTREME]) fleet.addClip(c);
const real = Object.fromEntries(fleetClips(await MotionLibrary.load()).map(c => [c.name, fleet.addClip({ ...c, name: 'real_' + c.name })]));      // the game's own clips, by 'real_' name
window.fleet = fleet; window.names = fleet.variants.map(v => v.name);

/** shot({ w, h, who: [{ v, seed, x, z, yaw, clip, t, lod, curl, look }], cam: [x,y,z], at: [x,y,z], fov, ortho }) -> PNG data URL */
window.shot = async (o) => {
  if (o.rows) {        // one row at a time, so nobody stands in front of anybody
    const C = document.createElement('canvas'), H = o.h / o.rows.length; C.width = o.w; C.height = o.h; const g = C.getContext('2d'); let last;
    for (const [i, who] of o.rows.entries()) { last = await window.shot({ ...o, rows: undefined, h: H, who }); const im = new Image(); im.src = last.url; await im.decode(); g.drawImage(im, 0, i * H); }
    return { ...last, url: C.toDataURL('image/png') };
  }
  R.setSize(o.w, o.h, false); cam.aspect = o.w / o.h; cam.fov = o.fov ?? 20; cam.updateProjectionMatrix();
  cam.position.set(...o.cam); cam.lookAt(...o.at); cam.updateMatrixWorld();
  for (let i = 0; i < fleet.capacity; i++) fleet.release(i);
  const lod = o.lod; fleet.opts.nearR = lod === undefined ? o.nearR ?? 11 : lod === 0 ? 1e9 : 0; fleet.opts.midR = lod === undefined ? 34 : lod === 1 ? 1e9 : 0; if (lod === undefined) fleet.opts.nearCap = 8; else fleet.opts.nearCap = 99;
  for (const p of o.who) {
    const L = typeof p.wear === 'string' ? CAST[p.wear] : p.wear, v = p.v ?? names.indexOf(L.body), id = fleet.spawn(v, p.seed ?? 0); if (L) fleet.dress(id, v, p.seed ?? 0, wear(L)); else if (p.over) fleet.dress(id, v, 0, p.over);
    if (p.curl !== undefined) fleet.setHands(id, p.curl); if (p.look) fleet.setLook(id, p.look, p.nod ?? 0);
    const eye = o.eye === undefined ? 0 : fleet.at[v].eye[1] + o.eye;      // sheets of heads: `y` is where the eyes go
    fleet.setPose(id, p.x ?? 0, (p.y ?? 0) - eye, p.z ?? 0, p.yaw ?? 0, real[p.clip?.replace('real_', '')] && p.clip.startsWith('real_') ? real[p.clip.slice(5)] : p.clip ?? 'idle', p.t ?? 0, p.clipB, p.tB, p.mix);
    if (p.swim) { const W = Object.assign(new SwimBody(), { on: 1, go: 1, surface: .46 }, p.swim); fleet.setHook(id, (q, h) => W.apply(q, h, fleet.variants[v].offsets)); }   // game/swim.js; the water is .46 over `y`
    if (p.mouth) fleet.setMouth(id, ...p.mouth);
    if (p.habit) { const H = new Habits(fleet.variants[p.v], p.hs ?? 3); H.lefty = false; H.start(p.habit); H.t = p.u * H.T; fleet.setHook(id, (q, h) => H.apply(q, h)); }   // game/habits.js, `u` of the way through
  }
  water.visible = o.water !== undefined; water.position.y = o.water ?? 0;
  const t0 = performance.now(); fleet.flush(cam.position); const ms = performance.now() - t0;
  const c = new THREE.Vector3(...o.at), r = o.r ?? 3, l = o.sun ?? [.6, .8, .45];
  sun.position.set(c.x + l[0] * 30, c.y + l[1] * 30, c.z + l[2] * 30); sun.target.position.copy(c); sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 80 }); sun.shadow.camera.updateProjectionMatrix();
  R.render(scene, cam); R.render(scene, cam);
  return { url: canvas.toDataURL('image/png'), stats: { ...fleet.stats }, ms };
};
if (Q.has('noshadow')) sun.castShadow = false;
const water = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a6f88, transparent: true, opacity: .45, depthWrite: false, side: THREE.DoubleSide })); scene.add(water);
window.at = fleet.at; window.ranges = fleet.drawn.map((l) => l.range);
window.ready = true;
