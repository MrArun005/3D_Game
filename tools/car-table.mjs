/* The built cars side by side, in numbers (no browser):
     node tools/car-table.mjs
   Size, wheels against the body, ground clearance, triangles and draws as worn
   (body, doors, wheels), then the drive on open tarmac with the game's assists. */
import * as T from 'three';
import { buildCar, buildMaterials } from '../src/vehicle/model.js';
import { sedans } from '../src/vehicle/sedans.js';
import { street } from '../src/vehicle/bodySpecs.js';
import { loadHeroSkin } from '../src/world/vendorCars.js';
import { HANDLING, getVehicleProfile } from '../src/vehicle/config.js';
import { CAR, openField, launch, brake100, steadyLock, handbrake, powerLock, settled, H } from './sim/handling.mjs';
import { stepVehicle } from '../src/vehicle/dynamics.js';

const tris = (g) => (g.index?.count ?? g.attributes.position.count) / 3;

/** The car as the game wears it: { hero, size, wheels, clearance, tris, draws }. */
export async function measureBody(id) {
  const carMats = buildMaterials(), hero = buildCar(carMats, 0xffffff), u = hero.userData;
  await loadHeroSkin({ carMats }, hero, id);
  hero.updateMatrixWorld(true);
  const v = new T.Vector3(), body = new T.Box3(), all = new T.Box3();
  let n = 0, draws = 0, clearance = Infinity;
  hero.traverseVisible((o) => {
    if (!o.isMesh) return;
    n += tris(o.geometry); draws++;
    let skin = false; for (let p = o; p; p = p.parent) if (p === u.skin) skin = true;
    const a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); all.expandByPoint(v);
      if (!skin) continue;
      body.expandByPoint(v);
      if (Math.abs(v.z) < 0.55) clearance = Math.min(clearance, v.y);          // between the wheels
    }
  });
  const rig = u.driveRig ? u.driveRig.wheels : u.wheels;
  const wheels = rig.map((w) => {
    const b = new T.Box3().setFromObject(w.spin, true), c = w.steer.getWorldPosition(new T.Vector3());
    return { x: c.x, y: c.y, z: c.z, radius: (b.max.y - b.min.y) / 2, outer: Math.max(b.max.z, -b.min.z), bottom: b.min.y };
  });
  const s = body.getSize(new T.Vector3());
  return { hero, box: body, size: { l: s.x, w: s.z, h: all.max.y }, wheels, clearance, tris: n, draws };
}

/** The drive on open tarmac under the game's own assists. */
export function measureDrive(id) {
  CAR.assist = HANDLING.gta; CAR.profile = getVehicleProfile(id); openField();
  const l = launch(), b = brake100(), s = steadyLock(80), h = handbrake(1), p = powerLock(30);
  const c = settled(); let roll = 0, tail = 1;
  c.throttle = 1; c.wantsForward = true;
  for (let i = 0; i < 6000 && c.speed < 80 / 3.6; i++) stepVehicle(c, H);
  c.steerTarget = 1;
  for (let i = 0; i < 360; i++) { c.throttle = 0.5; stepVehicle(c, H); roll = Math.max(roll, Math.abs(c.roll)); tail = Math.min(tail, ...c.tyreLoads.map((q) => (q > 0 ? 1 : 0))); }
  return { t100: l.t100, vmax: l.vmax, stop: b.dist, latG: s.latG, slip: s.maxBetaDeg, hand: h.maxBetaDeg, recover: h.recoverS, power: p.maxBetaDeg, rollDeg: roll * 180 / Math.PI, planted: tail === 1 };
}

if (process.argv[1]?.endsWith('car-table.mjs')) {
  const f = (x, d = 2) => (x == null ? 'n/a' : x.toFixed(d)), rows = [];
  for (const id of process.argv[2]?.split(',') ?? [...Object.keys(sedans), ...Object.keys(street)]) {
    const m = await measureBody(id), d = measureDrive(id), [a, , r] = m.wheels;
    rows.push({ car: id, L: f(m.size.l), W: f(m.size.w), H: f(m.size.h), base: f(a.x - r.x), track: f(Math.abs(a.z) * 2), tyre: f(a.radius, 3), 'front/rear hang': `${f(m.box.max.x - a.x)}/${f(r.x - m.box.min.x)}`,
      'tyre in body': f(Math.min(-m.box.min.z, m.box.max.z) - Math.max(...m.wheels.map((w) => w.outer)), 3), clear: f(m.clearance, 3), tris: m.tris, draws: m.draws });
    rows.push(d); rows.at(-1).car = id;
  }
  console.table(rows.filter((r) => 'L' in r));
  console.table(rows.filter((r) => 't100' in r).map((r) => ({ car: r.car, '0-100 s': f(r.t100), 'top km/h': f(r.vmax, 0), '100-0 m': f(r.stop, 1), 'lat g @80': f(r.latG), 'roll deg': f(r.rollDeg), 'handbrake deg': f(r.hand, 0), 'back < 8 deg s': f(r.recover), 'power slide deg': f(r.power, 1), planted: r.planted })));
}
