// The seven drawn street cars: what stands in the street against what you get when you take it. Built in node, no picture.
// Wheel radius, wheel places, underside, length, height, area of each material. node docs/audit/4-people/probe-swap.mjs
import * as THREE from 'three';
const nothing = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : nothing()), apply: () => nothing(), set: () => true });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => nothing() }) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { buildCar, buildMaterials } = await import('../../../src/vehicle/model.js'), { buildHeroKit, wearKit, middleOf } = await import('../../../src/world/vendorCars.js'), { streetKit } = await import('../../../src/vehicle/bodies.js');
const box = (fn) => { const b = new THREE.Box3(); fn((v) => b.expandByPoint(v)); return b; }, f = (n) => (n * 1000).toFixed(0).padStart(6);
for (const id of ['h-saloon', 'h-hatch', 'h-estate', 'h-suv', 'h-van', 'h-taxi', 'h-police']) {
  const mats = buildMaterials(), hero = buildCar(mats, 0xffffff); new THREE.Scene().add(hero);
  const kit = await buildHeroKit({ carMats: mats, geo: { stunt: {} }, mat: {} }, hero, id); wearKit({ carMats: mats }, hero, id, kit); hero.updateMatrixWorld(true);
  const v = new THREE.Vector3(), all = box((add) => hero.traverseVisible((o) => { if (o.isMesh) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) add(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); } }));
  const wheels = []; hero.traverseVisible((o) => { if (/^Wheel_/.test(o.name)) { const b = new THREE.Box3().setFromObject(o); wheels.push([(b.min.x + b.max.x) / 2, (b.max.y - b.min.y) / 2, (b.min.z + b.max.z) / 2]); } });
  const s = streetKit(id), near = s.near, sb = box((add) => { for (const g of [near.paint, near.detail, near.head, near.tail].filter(Boolean)) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) add(v.fromBufferAttribute(p, i)); } }), mid = middleOf(id);
  console.log(id.padEnd(9), 'mm, yours minus street | length', f((all.max.x - all.min.x) - (sb.max.x - sb.min.x)), 'height', f(all.max.y - sb.max.y), 'lowest', f(all.min.y - sb.min.y), 'width', f((all.max.z - all.min.z) - (sb.max.z - sb.min.z)), 'front end', f(all.max.x - mid - sb.max.x), '| wheels yours', wheels.length, 'radius', f(wheels[0]?.[1] ?? 0), 'street', f(s.spec.wheelR));
  if (id === 'h-saloon') { const m = new Set(); hero.userData.skin.traverseVisible((o) => o.isMesh && m.add(`${o.material.type} ${o.material.color.getHexString()} rough ${o.material.roughness ?? '-'} metal ${o.material.metalness ?? '-'}`)); console.log('  materials yours:', [...m].join(' | ')); }
}
