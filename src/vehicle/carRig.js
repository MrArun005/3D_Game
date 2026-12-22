import * as T from 'three';
import { WHEEL_R } from './config.js';

/* The light car files (tools/lighten-cars.mjs) name their moving parts:
     Wheel_FL..RR    tyre, rim and disc, origin on the hub: spins and steers
     Caliper_FL..RR  stays upright, steers with the hub
     Door_FL..RR     skin, glass, trim card and mirror, origin on the hinge
   L is the driver's side (z < 0 with the nose at +X), as in vehicle/model.js.
   Everything else is the body and may be merged. Both functions run before
   that merge (vendorCars.mergeByMaterial) and take their nodes out of it. */
const HUBS = ['FL', 'FR', 'RL', 'RR'];

export function rigWheels(group) {
  group.updateMatrixWorld(true);
  const found = HUBS.map((h) => group.getObjectByName('Wheel_' + h));
  if (found.some((n) => !n)) return null;
  const root = new T.Group();
  const wheels = found.map((wheel, i) => {
    const steer = new T.Group(), spin = new T.Group();
    wheel.getWorldPosition(steer.position);
    const s = wheel.getWorldScale(new T.Vector3());
    const seat = (node, into) => { if (node) { node.position.set(0, 0, 0); node.scale.copy(s); node.rotation.set(0, 0, 0); into.add(node); } };
    const caliper = group.getObjectByName('Caliper_' + HUBS[i]);
    seat(wheel, spin); seat(caliper, steer);
    steer.add(spin); root.add(steer);
    return { steer, spin, radius: steer.position.y };
  });
  return { root, wheels, update(car, dt, groundY) {
    for (let i = 0; i < 4; i++) {
      const { steer, spin, radius } = wheels[i];
      if (i < 2) steer.rotation.y = car.steer;
      const flat = 1 - 0.30 * (car.flat?.[i] || 0);
      steer.position.y = radius * flat + ((car.wheelGround?.[i] ?? groundY) - groundY);
      steer.scale.y = flat;
      spin.rotation.z -= car.wheelW[i] * WHEEL_R / radius * dt;
    }
  } };
}

/** Lift the doors out of `group` onto hinges under `wrap`. Same contract as model.js's loft doors. */
export function rigDoors(wrap, group) {
  const doors = {};
  for (const h of HUBS) {
    const pivot = group.getObjectByName('Door_' + h);
    if (!pivot) continue;
    wrap.attach(pivot);
    // the door runs back (-X) from its hinge: the driver's (z < 0) swings out on a negative turn
    doors['door' + h] = { pivot, target: 0, open: (h[1] === 'L' ? -1 : 1) * 1.08, speed: 5.5 };
  }
  return Object.keys(doors).length ? doors : null;
}

/** The inside of a door cut from a loft: the same panel turned to face in and set 5 cm behind the paint. `s` is its side (+1 at z > 0). */
export function doorLining(outer, s) {
  const inner = outer.clone(), a = inner.attributes.position.array, n = inner.attributes.normal.array;
  for (let i = 0; i < a.length; i += 3) { a[i] = 0.03 + a[i] * 0.955; a[i + 1] = 0.03 + a[i + 1] * 0.965; a[i + 2] -= s * 0.05; n[i] *= -1; n[i + 1] *= -1; n[i + 2] *= -1; }
  for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { [a[i + 3 + k], a[i + 6 + k]] = [a[i + 6 + k], a[i + 3 + k]]; [n[i + 3 + k], n[i + 6 + k]] = [n[i + 6 + k], n[i + 3 + k]]; }
  return inner;
}
