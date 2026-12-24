/* How far does a crash tear the skin open? Points that share a place before the crash
   should share one after it. Counted on geometry, no picture and no graphics card.
   Run in a checkout with node_modules: node docs/audit/10-visual-evidence/measure-bonnet.mjs */
import * as THREE from 'three';
const nothing = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : nothing()), apply: () => nothing(), set: () => true });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => nothing() }) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { buildCar, buildMaterials } = await import('../../../src/vehicle/model.js');
const { Garage } = await import('../../../src/game/garage.js');
const { Damage } = await import('../../../src/game/damage.js');
let clock = 0; performance.now = () => clock;           // crumple() renews its normals by this clock
for (const id of ['riva-6', 'h-saloon', 'h-suv']) {
  const carMats = buildMaterials(), hero = buildCar(carMats, 0xffffff), scene = new THREE.Scene(); scene.add(hero);
  const assets = { carMats, geo: { stunt: {} }, mat: { parked: new THREE.MeshPhysicalMaterial(), parkedFar: new THREE.MeshStandardMaterial({ vertexColors: true }) } };
  const damage = new Damage(new THREE.Scene()), car = { x: 0, z: 0, yaw: 0, flat: [0, 0, 0, 0] };
  const garage = new Garage({ cash: 0, persist() {} }, assets, hero, damage, { flash() {} }, car); Object.assign(garage, { assets, hero, damage, car });
  garage.takeOver({ file: id, kit: await garage.build(id), paint: 0x336699 });
  hero.updateMatrixWorld(true);
  const hull = damage.parts.hull, p = hull.geometry.attributes.position, before = p.array.slice(), groups = new Map();
  for (let i = 0; i < p.count; i++) { const k = [0, 1, 2].map((j) => Math.round(before[i * 3 + j] * 1e4)).join(); (groups.get(k) ?? groups.set(k, []).get(k)).push(i); }
  const box = new THREE.Box3().setFromObject(hull), gap = () => { let worst = 0, open = 0; for (const g of groups.values()) { let w = 0; for (const i of g) w = Math.max(w, Math.hypot(...[0, 1, 2].map((j) => p.array[i * 3 + j] - p.array[g[0] * 3 + j]))); if (w > 0.002) open++; worst = Math.max(worst, w); } return { worst, open }; };
  const line = [];
  for (let n = 1; n <= 6; n++) {
    clock += 500; damage.t += 1; damage.hit(12, { x: box.max.x - 0.1, z: ((n % 3) - 1) * 0.3 });
    if ([1, 2, 4, 6].includes(n)) { const g = gap(); line.push(`${n} hit${n > 1 ? 's' : ''}: widest gap ${(g.worst * 1000).toFixed(0)} mm, ${g.open} points open`); }
  }
  console.log(`${id} (${p.count} points, dents ${damage.dentCount}) ${line.join('; ')}`);
}
