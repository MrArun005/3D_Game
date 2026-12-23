/* A small street of boxes with lamps, a sun and the game's own post stack: enough to see every option compile and agree on
   both backends in seconds. Not for judging looks. /lab.html?webgl&hour=22&air=froxel&msaa */
import * as THREE from 'three';
import { createGrade } from '../core/grade.js';
import { createSky } from '../core/sky.js';
import { lightAt, lightFrom } from '../game/daylight.js';
import { installAir } from './hooks.js';
import { updateEnv } from './env.js';
const p = new URLSearchParams(location.search), canvas = document.getElementById('gl'), hour = +(p.get('hour') ?? 12);
const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: p.has('webgl') }); await renderer.init();
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.05; renderer.info.autoReset = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setSize(+(p.get('w') ?? 640), +(p.get('h') ?? 360), false);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.5, 14000); camera.position.set(0, 2, 0); camera.lookAt(0, 6, 100); camera.updateMatrixWorld();
const { dome } = createSky(scene, renderer, true), L = lightAt(hour), at = lightFrom(hour, new THREE.Vector3());
const sun = new THREE.DirectionalLight(new THREE.Color(...L.sun), L.sunI), hemi = new THREE.HemisphereLight(new THREE.Color(...L.sky), new THREE.Color(...L.ground), L.fillI); sun.position.copy(at);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 700 }); scene.add(sun, sun.target, hemi); scene.environmentIntensity = L.env;
const S = dome.userData.sky; for (const k of ['tint', 'zen', 'mid', 'hor', 'glow']) S[k].value.setRGB(...L[k]); S.paint.value = L.paint; S.sun.value.set(at.x, 0, at.z).normalize(); dome.material.color.setRGB(1, 1, 1);
const box = new THREE.BoxGeometry(1, 1, 1), stone = new THREE.MeshStandardNodeMaterial({ color: 0x9a948a, roughness: 0.9 }), lit = new THREE.MeshStandardNodeMaterial({ color: 0x222222, emissive: 0xff2fa8, emissiveIntensity: 2.4 }), lamps = [];
const put = (m, x, y, z, a, b, c) => { const o = new THREE.Mesh(box, m); o.position.set(x, y, z); o.scale.set(a, b, c); o.castShadow = o.receiveShadow = true; scene.add(o); };
put(stone, 0, -0.5, 1000, 4000, 1, 6000);
for (let z = 20; z < 1500; z += 40) for (const s of [-1, 1]) { const h = 14 + (z * 7 * s % 11 + 11) % 11 * 2; put(stone, s * 22, h / 2, z, 18, h, 30); put(lit, s * 12.6, 6, z - 8, 0.4, 5, 1.4); if (z < 260) { lamps.push({ x: s * 8, y: 7, z, colour: 0xffba75 }, { x: s * 12, y: 6, z: z - 8, colour: 0xff2fa8, neon: true }); } }
for (let x = -4000; x <= 4000; x += 500) put(new THREE.MeshStandardNodeMaterial({ color: 0x3d4a42 }), x, 200, 3800, 480, 500 + (x * 13 % 400), 400);
const airLights = () => ({ sun, hemi, dome, hour, wet: +(p.get('wet') ?? 0), heads: [lamps], time: 1, raster: p.has('airraster') });
const grade = createGrade(renderer, scene, camera, { airLights, ao: false, bloom: true, msaa: p.has('msaa'), aa: false, blur: false });
grade.grain.uniforms.uAmount.value = 0; const hooks = installAir({ name: 'none', grade, renderer, camera, airLights, updateEnv });
hooks.held = true; for (let i = 0; i < 3; i++) window.__airDraw(); window.__airDraw(); if (p.get('air')) { grade.setAir(p.get('air')); window.__airDraw(); }
window.__grade = grade; window.__lab = { camera, sun, scene }; window.__ready = renderer.backend.isWebGLBackend ? 'WebGL' : 'WebGPU';
/** The picture through a render target of our own: a headless WebGPU canvas has no swap chain to read back. */
window.__labPic = async (name) => {
  grade.setAir(name); const w = canvas.width, h = canvas.height, rt = new THREE.RenderTarget(w, h, { type: THREE.UnsignedByteType }); window.__airDraw(); renderer.info.reset();
  const g = grade.air; if (g) { g.update(airLights(), w, h); g.draw(); }
  renderer._nodes.nodeFrame.update(); renderer.setRenderTarget(rt); grade.post.render(); const info = { draws: renderer.info.render.drawCalls, passes: renderer.info.render.frameCalls, dispatches: renderer.info.compute.frameCalls }; renderer.setRenderTarget(null);
  const px = await renderer.readRenderTargetPixelsAsync(rt, 0, 0, w, h); rt.dispose(); const c = document.createElement('canvas'); c.width = w; c.height = h; const im = new ImageData(w, h), row = px.length / h; for (let y = 0; y < h; y++) im.data.set(px.subarray((renderer.backend.isWebGLBackend ? h - 1 - y : y) * row, (renderer.backend.isWebGLBackend ? h - 1 - y : y) * row + w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; c.getContext('2d').putImageData(im, 0, 0);
  return { info, png: c.toDataURL('image/png') };
};
