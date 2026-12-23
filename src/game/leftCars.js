import * as THREE from 'three';
import * as TSL from 'three/tsl';
import { KENNEY_CARS, freeKit, middleOf } from '../world/vendorCars.js';
import { streetBuilding, streetMaterials, paced } from '../vehicle/bodies.js';
import { drawn } from '../vehicle/bodySpecs.js';
import { PLATE_TEXTS } from '../vehicle/streetArt.js';
import { liveryTexture } from '../vehicle/livery.js';

/**
 * The cars you got out of for good (2026-12-23; Arun: "car changes as soon as i
 * sit inside, original cars outside"). Take another car and the one you came in
 * stays where it stands: the very same body, taken off the hero whole
 * (vendorCars.wearKit), with its paint, its dents, its plate and its flat tyres.
 * It is a solid thing in the street, and F beside it is your car again.
 *
 * Two at most: the third one left takes the oldest away. Close to, it is the
 * body itself; from NEAR on the street version of the same shape (two draws),
 * from FAR one mesh, past GONE nothing.
 */
export const KEEP = 2, NEAR = 30, FAR = 92, GONE = 330;
const SLACK = 4;

/** 0 the body itself, 1 the street's own, 2 one mesh, 3 nothing; `was` holds it at a line. Pure. */
export function levelAt(d, was = 0) {
  const past = (r, k) => d > r - (was >= k ? SLACK : 0);
  return past(GONE, 3) ? 3 : past(FAR, 2) ? 2 : past(NEAR, 1) ? 1 : 0;
}

export class LeftCars {
  constructor({ scene, assets, hero }) { Object.assign(this, { scene, assets, hero }); this.list = []; this.world = null; this.off = null; }

  /** Lamps of a car nobody is in: the hero's three lamp materials, unlit. */
  #lamps() {
    if (this.off) return this.off;
    const u = this.hero.userData, dark = (m, e) => { const c = m.clone(); c.emissiveIntensity = e; return c; };
    return this.off = new Map([[u.headMat, dark(u.headMat, 0)], [u.tailMat, dark(u.tailMat, 0.3)], [u.reverseMat, dark(u.reverseMat, 0)]].filter(([a]) => a));
  }
  #relamp(kit, on) {
    const map = on ? new Map([...this.#lamps()].map(([a, b]) => [b, a])) : this.#lamps();
    kit.group.traverse((o) => { if (o.isMesh && map.has(o.material)) o.material = map.get(o.material); });
  }

  /**
   * Stand a body in the street. `worn` is what wearKit() gave back, `at` where the
   * hero stood: { x, y, z, yaw, heave, roll, pitch }, `wear` damage.pack().
   */
  add({ worn: { file, kit }, at, wear }) {
    while (this.list.length >= KEEP) this.#drop(this.list[0]);
    const group = new THREE.Group(), body = new THREE.Group();
    group.position.set(at.x, at.y, at.z); group.rotation.y = at.yaw;
    body.position.y = at.heave ?? 0; body.rotation.set(at.roll ?? 0, 0, at.pitch ?? 0);
    body.add(kit.group); group.add(body); if (kit.driveRig) group.add(kit.driveRig.root);
    this.#relamp(kit, false);
    for (const d of Object.values(kit.doors ?? {})) d.target = 0;
    const s = drawn[file], L = s?.length ?? 4.6, wide = s?.half ?? 0.9, m = middleOf(file), c = Math.cos(at.yaw), q = Math.sin(at.yaw);
    const car = { file, kit, wear, x: at.x, y: at.y, z: at.z, yaw: at.yaw, group, body, street: null, level: 0, L, wide,
      solid: { x: at.x + c * m, z: at.z - q * m, yaw: at.yaw, offsets: [-L * 0.31, 0, L * 0.31], radius: Math.max(0.92, wide * 1.02), reach: L / 2 + 0.6, tag: 'parked', left: true } };
    this.list.push(car); this.scene.add(group); this.#solids();
    this.#streetOf(car);
    return car;
  }

  /** Its body back for the hero (vendorCars.wearKit), and the car gone from the street. */
  take(car) {
    this.#relamp(car.kit, true);
    for (const o of [car.kit.group, car.kit.driveRig?.root]) if (o) { o.visible = true; o.removeFromParent(); }
    this.#away(car);
    return { file: car.file, kit: car.kit, wear: car.wear };
  }

  /** The nearest one within `reach` of a point, measured to its middle. */
  near(x, z, reach, y = null) {
    let best = null, d = reach;
    for (const c of this.list) { const q = Math.hypot(c.solid.x - x, c.solid.z - z); if (q < d && (y === null || Math.abs(c.y - y) < 1.6)) { best = c; d = q; } }
    return best && { car: best, d };
  }

  /** One of a kind that is yours: fitted again somewhere else, it is not in the street any more. */
  forget(file) { for (const c of this.list.filter((q) => q.file === file)) this.#drop(c); }

  /** Once a frame, with where the lens is. */
  update(dt, x, z) {
    for (const c of this.list) {
      for (const d of Object.values(c.kit.doors ?? {})) d.pivot.rotation.y += (d.target - d.pivot.rotation.y) * Math.min(1, dt * d.speed);
      const at = levelAt(Math.hypot(c.x - x, c.z - z), c.level), street = c.street;
      if (at > 0 && at < 3 && !street) { c.group.visible = c.kit.group.visible = true; c.level = 0; this.#thin(c, at === 2); continue; }        // not made yet, or a body the street has no version of
      if (at === c.level) continue;
      c.level = at; c.group.visible = at < 3;
      c.kit.group.visible = at === 0; if (c.kit.driveRig) c.kit.driveRig.root.visible = at === 0;
      if (street) { street.near.visible = at === 1; street.far.visible = at === 2; }
    }
  }

  /** Far off, without its small parts: for a body the street has no version of. */
  #thin(car, on) {
    if (!!car.away === on) return;
    if (!on) { for (const o of car.away) o.visible = true; car.away = null; return; }
    car.away = [];
    car.kit.group.traverse((o) => { if (!o.isMesh || !o.visible) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < 0.6) { o.visible = false; car.away.push(o); } });
  }

  /** The street's version of the same body, in this car's paint and with its plate. */
  async #streetOf(car) {
    const style = Object.keys(KENNEY_CARS).find((k) => KENNEY_CARS[k] === car.file), S = this.assets.geo?.stunt?.[style];
    let mid, far, paint, trim, farMat, livery = null, liveryMat = null;
    if (S?.street || drawn[car.file]) {
      const k = S?.street ?? await paced(streetBuilding(car.file), 4), mats = streetMaterials(TSL);
      mid = k.mid; far = k.far; paint = mats.paint; trim = mats.seen; farMat = this.assets.mat?.parkedFar; livery = k.mid.livery;
      if (livery) liveryMat = new THREE.MeshStandardMaterial({ map: liveryTexture(), transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    } else if (S?.london) { mid = { paint: S.body, detail: S.detail }; far = S.lodBody; paint = this.assets.mat.parked; trim = S.detailMat; farMat = S.detailMat; } else return;
    if (!this.list.includes(car)) return;                                                                           // taken again while it was being made
    const near = new THREE.Group(), own = paint.clone(), hex = car.wear?.paint ?? car.kit.finish?.color.getHex(); if (hex !== undefined) own.color.setHex(hex);
    const S0 = car.kit.finish; if (S?.london && S0) { own.metalness = S0.metalness; own.roughness = S0.roughness; }
    const put = (g, m, to, cast = false) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; to.add(o); return o; };
    put(mid.paint, own, near, true); const detail = put(mid.detail, trim, near);
    detail.userData = { hire: 0, route: 0, roll: 0, plate: Math.max(0, PLATE_TEXTS.indexOf(car.kit.plate?.text)) };
    if (livery && liveryMat) put(livery, liveryMat, near);
    const lone = S?.london ? farMat : (farMat ?? own).clone(), mats = [own, liveryMat]; if (!S?.london) { lone.color.copy(own.color); mats.push(lone); }
    const farMesh = put(far, lone, car.group); farMesh.userData = detail.userData;
    near.position.x = farMesh.position.x = middleOf(car.file); near.visible = farMesh.visible = false;
    car.group.add(near); car.street = { near, far: farMesh, mats: mats.filter(Boolean) };                                    // the geometry is the street's: shared, not ours to free
  }

  #solids() { if (this.world) this.world.leftSolids = this.list.map((c) => c.solid); }
  /** The world whose streets they stand in. */
  join(world) { if (this.world !== world) { this.world = world; this.#solids(); } }
  #away(car) { this.#thin(car, false); this.list.splice(this.list.indexOf(car), 1); car.group.removeFromParent(); for (const m of car.street?.mats ?? []) m.dispose(); this.#solids(); }
  #drop(car) { this.#away(car); this.#relamp(car.kit, true); freeKit(this.hero, car); }
}
