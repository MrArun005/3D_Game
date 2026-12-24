// The other half of slice 10's measure-bonnet.mjs (same set-up, theirs): after a crash the skin moves and nothing else does.
// How far do skin points move that touched a lamp, grille, glass or door before? node docs/audit/4-people/probe-dent.mjs
import * as THREE from 'three';
const nothing = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : nothing()), apply: () => nothing(), set: () => true });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => nothing() }) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { buildCar, buildMaterials } = await import('../../../src/vehicle/model.js');
const { Garage } = await import('../../../src/game/garage.js');
const { Damage } = await import('../../../src/game/damage.js');
let clock = 0; performance.now = () => clock;           // crumple() renews its normals by this clock
for (const id of ['riva-6', 'bracken', 'drayman', 'morrow-v8', 'h-saloon', 'h-hatch', 'h-estate', 'h-suv', 'h-van', 'h-taxi', 'h-police']) {
  const carMats = buildMaterials(), hero = buildCar(carMats, 0xffffff), scene = new THREE.Scene(); scene.add(hero);
  const assets = { carMats, geo: { stunt: {} }, mat: { parked: new THREE.MeshPhysicalMaterial(), parkedFar: new THREE.MeshStandardMaterial({ vertexColors: true }) } };
  const damage = new Damage(new THREE.Scene()), car = { x: 0, z: 0, yaw: 0, flat: [0, 0, 0, 0] };
  const garage = new Garage({ cash: 0, persist() {} }, assets, hero, damage, { flash() {} }, car); Object.assign(garage, { assets, hero, damage, car });
  garage.takeOver({ file: id, kit: await garage.build(id), paint: 0x336699 });
  hero.updateMatrixWorld(true);
  const hull = damage.parts.hull, p = hull.geometry.attributes.position, before = p.array.slice(), groups = new Map();
  for (let i = 0; i < p.count; i++) { const k = [0, 1, 2].map((j) => Math.round(before[i * 3 + j] * 1e4)).join(); (groups.get(k) ?? groups.set(k, []).get(k)).push(i); }
  const at = new THREE.Vector3(), key = (v) => [v.x, v.y, v.z].map((n) => Math.round(n * 500)).join(), W = (i) => at.fromBufferAttribute(p, i).applyMatrix4(hull.matrixWorld), near = new Map();   // 2 mm cells
  hero.userData.skin.traverseVisible((o) => { if (!o.isMesh || o === hull) return; const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) near.set(key(at.fromBufferAttribute(q, i).applyMatrix4(o.matrixWorld)), o); });
  const touch = []; for (let i = 0; i < p.count; i++) if (near.has(key(W(i)))) touch.push([i, at.clone()]);
  const box = new THREE.Box3().setFromObject(hull), line = [];
  for (let n = 1; n <= 6; n++) {
    clock += 500; damage.t += 1; damage.hit(12, { x: box.max.x - 0.1, z: ((n % 3) - 1) * 0.3 });
    if ([1, 6].includes(n)) { let worst = 0, open = 0; for (const [i, was] of touch) { const d = W(i).distanceTo(was); worst = Math.max(worst, d); if (d > .01) open++; } line.push(`${n} hit(s): moved off its neighbour by up to ${(worst * 1000).toFixed(0)} mm, ${open} of ${touch.length} points by more than 10 mm`); }
  }
  console.log(id, line.join('; '));
}
