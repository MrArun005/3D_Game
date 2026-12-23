import * as THREE from 'three';
import { TrafficDoor, doorBox, seatOf } from '../vehicle/trafficDoor.js';
import { KENNEY_CARS, middleOf } from '../world/vendorCars.js';
import { BODY_TYPES } from '../vehicle/config.js';
import { plateOf } from '../vehicle/bodies.js';
import { PLATES, PLATE_TEXTS } from '../vehicle/streetArt.js';
import { drawn } from '../vehicle/bodySpecs.js';

/**
 * Getting into a car the way a person does (2026-12-23; Arun: "car changes as
 * soon as i sit inside ... i want real experince"): walk round to the driver's
 * door, open it, have the driver out if there is one, sit down, pull it shut,
 * start the engine. Four of them: a car in the traffic, a parked one, your own,
 * and one you left standing (leftCars.js).
 *
 * A script is a generator that `onFoot.update` steps with dt (`onFoot.script`),
 * so it stops when the game stops, and arrest or death ends it (`finally`).
 * The street's car stays in the picture all the while. Yours is built from the
 * moment you press F, and takes its place in ONE frame with the door open: the
 * same shape, paint, finish, plate, place and heading.
 */
const WALK = 2.9, SWING = 0.4, PULL = 0.55, SIT = 0.75, CLEAR = 0.55;
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Car space (nose +X, driver -Z) to the world and back, for a car at { x, z, yaw }. */
export const toWorld = (c, x, z) => [c.x + x * Math.cos(c.yaw) + z * Math.sin(c.yaw), c.z - x * Math.sin(c.yaw) + z * Math.cos(c.yaw)];
export const toCar = (c, x, z) => { const dx = x - c.x, dz = z - c.z, k = Math.cos(c.yaw), s = Math.sin(c.yaw); return [dx * k - dz * s, dx * s + dz * k]; };

/** Where you stand to open the door on side `s` (-1 the driver's), and the seat, in car space. Pure. */
export function doorPlan(spec, s = -1) {
  const b = doorBox(spec), seat = seatOf(spec);
  return { stand: [b.x0 + 0.08, s * (spec.wMax + 0.64)], seat: [seat.x - 0.05, s * spec.wMax * 0.42], glass: [(b.x0 + b.x1) / 2, s * (spec.wMax - 0.05)], half: spec.wMax, long: spec.L / 2 };
}

/** Does the line a-b cross the box |x| < l, |z| < w? */
function crosses(a, b, l, w) {
  let t0 = 0, t1 = 1;
  for (const [p, d, q] of [[a[0], b[0] - a[0], l], [a[1], b[1] - a[1], w]]) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(p) >= q) return false; continue; }
    const u = (-q - p) / d, v = (q - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  }
  return t1 - t0 > 1e-6;
}
/**
 * The way from `from` to `to` round a car, in car space: corners included, the
 * shorter way first unless something stands in it. null when both are shut. Pure.
 */
export function wayRound(from, to, { long, half }, blocked = () => false) {
  const l = long + CLEAR, w = half + CLEAR, inL = l - 0.03, inW = w - 0.03, side = Math.sign(to[1]) || -1;
  const free = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3); for (let i = 1; i <= n; i++) if (blocked(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
  let best = null;
  const offer = (pts) => {
    const list = [from, ...pts]; let d = 0;
    for (let i = 1; i < list.length; i++) d += Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1]);
    if (best && best.d <= d) return;
    for (let i = 1; i < list.length; i++) if (!free(list[i - 1], list[i])) return;
    best = { d, pts };
  };
  if (Math.abs(from[0]) < l && Math.abs(from[1]) < w) {             // pressed against it: straight out first
    const out = l - Math.abs(from[0]) < w - Math.abs(from[1]) ? [Math.sign(from[0] || 1) * l, from[1]] : [from[0], Math.sign(from[1] || side) * w];
    const rest = wayRound(out, to, { long, half }, blocked); return rest && [out, ...rest];
  }
  if (!crosses(from, to, inL, inW)) offer([to]);
  else for (const e of [1, -1]) {
    const near = [e * l, side * w], far = [e * l, -side * w];
    if (!crosses(from, near, inL, inW)) offer([near, to]); else offer([far, near, to]);
  }
  return best && best.pts;
}

/** The measures of the car on the hero, or of any body that is worn: from its own door hinge where it has one. */
export function specOf(file, kit = null) {
  const s = drawn[file];
  const base = { ...BODY_TYPES.sedan, ...(s ? { L: s.length, wMax: s.half, roofY: s.roof } : { wMax: 0.94, L: 4.64 }) };
  const hinge = kit?.doors?.doorFL?.pivot;
  if (!hinge) return base;
  const p = new THREE.Vector3(); let o = hinge; p.copy(o.position); for (o = o.parent; o; o = o.parent) { o.updateMatrix(); p.applyMatrix4(o.matrix); if (o === kit.group) break; }
  base.door = { x0: p.x - 1.06, x1: p.x, z1: -base.wMax * 0.5, y0: 0.3, y1: base.roofY - 0.09 };
  return base;
}

export class TakeCar {
  /**
   * `game`: { onFoot, car, hero, garage, damage, audio, rage(), world, solid(x, z, r) -> [x, z],
   *   lock(ms), dead(), place(x, z, yaw), flash(line) }
   */
  constructor(game) { this.g = game; this.dark = null; }

  get busy() { return !!this.g.onFoot.script; }

  /** Run one. Nothing else may be going on. */
  #start(script) { this.g.onFoot.door = null; this.g.onFoot.script = script; script.next(0); return true; }

  /** A car in the traffic. `out(first)` is called when its driver is pulled out (or when you reach for an empty one). */
  traffic(v, { out }) { return this.#start(this.#street(v, out)); }
  parked(bay, spec, { broke }) { return this.#start(this.#bay(bay, spec, broke)); }
  own() { return this.#start(this.#mine()); }
  left(car) { return this.#start(this.#old(car)); }

  /* ---------------------------------------------------------------- the moves */
  /** Walk to a point beside the car; `at()` is where the car is now. Gives up after a while and stands there. */
  *#walk(at, plan) {
    const me = this.g.onFoot, away = [];
    const blocked = (x, z) => { const [wx, wz] = toWorld(at(), x, z), [qx, qz] = this.g.solid(wx, wz, 0.3, null, me.y); return Math.hypot(qx - wx, qz - wz) > 0.12; };
    let way = wayRound(toCar(at(), me.x, me.z), plan.stand, plan, blocked);
    if (!way) return false;
    let dt = 0, still = 0; away.push(...way);
    for (let t = 0; away.length && t < 6; t += dt) {
      const [wx, wz] = toWorld(at(), ...away[0]), dx = wx - me.x, dz = wz - me.z, d = Math.hypot(dx, dz), last = away.length === 1;
      if (d < (last ? 0.07 : 0.22)) { away.shift(); continue; }
      const v = Math.min(WALK, last ? 0.5 + d * 4 : WALK, d / Math.max(dt, 1 / 120)), want = Math.atan2(-dz, dx);
      me.push = { vx: dx / d * v, vz: dz / d * v, yaw: me.yaw + wrap(want - me.yaw) * Math.min(1, dt * 12) };
      const x = me.x, z = me.z;
      dt = yield* this.#beat();
      still = Math.hypot(me.x - x, me.z - z) < 0.002 ? still + dt : 0;
      if (still > 0.5) break;                                       // somebody in the way that no plan knew of
    }
    return true;
  }
  /** One frame of the game: hands off the controls, and out if you are dead. */
  *#beat() { this.g.lock(300); const dt = yield; if (this.g.dead()) throw STOP; return dt || 0; }
  /** Stand still for `s` seconds, turned to `yaw()`; `each(0..1)` on the way. */
  *#stand(s, yaw, each) {
    const me = this.g.onFoot;
    for (let t = 0; t < s;) { me.vx = me.vz = 0; if (yaw) me.yaw += wrap(yaw() - me.yaw) * 0.2; t += yield* this.#beat(); each?.(Math.min(1, t / s)); }
  }
  /** Which side to get in by: the driver's, or across from the other one when that is shut in. null: neither. */
  #side(at, spec) {
    for (const s of [-1, 1]) {
      const plan = doorPlan(spec, s), [x, z] = toWorld(at, ...plan.stand), [qx, qz] = this.g.solid(x, z, 0.3, null, this.g.onFoot.y);
      if (Math.hypot(qx - x, qz - z) < 0.12) return { s, plan };
    }
    return { s: -1, plan: doorPlan(spec, -1), shut: true };
  }
  /** Down into the seat, the door to, the engine. The rest of it happens with you inside, so on the clock. */
  *#sit(at, plan, door) {
    const g = this.g, me = g.onFoot, [x, z] = toWorld(at(), ...plan.seat);
    me.door = { x, z, yaw: at().yaw, entering: true, time: 0, dur: SIT, seat: true, wait: true };        // wait: the door and the key below come first, or enter() ends this script before them
    for (let t = 0; t < SIT - 0.02;) { me.vx = me.vz = 0; t += yield* this.#beat(); }
    g.lock(1500);
    if (door) {
      clearTimeout(door.timer);
      setTimeout(() => { door.target = 0; }, 150);
      setTimeout(() => { g.audio.doorShut?.(); }, 480);
    }
    g.audio.ignition?.(0.62);
    me.door.wait = false; me.door.time = SIT;                                             // onfoot.js: over to the car, this frame
  }
  /** The same for every one of them: run the body of a script, and let go whatever happens. */
  *#hold(body, letGo) { try { yield* body; } catch (e) { if (e !== STOP) throw e; } finally { letGo?.(); } }

  /** Wait for the car that is being built, at the open door. */
  *#ready(job) { for (let t = 0; !job.done && t < 14;) t += yield* this.#beat(); return job.kit; }
  #build(file) { const job = { done: false, kit: null, used: false, dropped: false }; this.g.garage.build(file).then((k) => { job.kit = k; job.done = true; if (job.dropped) this.g.garage.scrap(file, k); }); return job; }
  #unused(job, file) { if (job.used) return; if (job.done) this.g.garage.scrap(file, job.kit); else job.dropped = true; }

  /** Your new car where the street's was: a street car is centred on its length, yours on its axles. */
  #swap(file, at, look) {
    const g = this.g, m = middleOf(file), [x, z] = toWorld(at, -m, 0);
    g.garage.left?.join(g.world);
    g.garage.takeOver({ file, ...look });
    g.place(x, z, at.yaw);
  }
  #doorOf(s) { return this.g.hero.userData.doors?.[s < 0 ? 'doorFL' : 'doorFR'] ?? null; }
  #inward(at, s) { return () => at().yaw + (s < 0 ? -Math.PI / 2 : Math.PI / 2); }

  /* ---------------------------------------------------------------- the four */
  *#street(v, out) {
    const g = this.g, file = KENNEY_CARS[v.style], job = this.#build(file), at = () => v, rage = g.rage?.();
    let door = null, mine = false, done = false;
    const dark = this.dark ??= new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.9, metalness: 0 });
    const body = function* () {
      const empty = !!v.empty; if (!empty) rage?.taken(v);          // a driver half way out goes back to being a driver
      v.held = true;
      for (let t = 0; v.speed > 0.6 && t < 2.5;) t += yield* this.#beat();                                 // they brake for you
      const { s, plan, shut } = this.#side(v, v.spec);
      if (!shut) yield* this.#walk(at, plan);
      const there = rage?.sceneOf?.(v)?.door ?? rage?.left?.find((q) => q.v === v)?.door;
      door = there ?? null;
      if (!door && s < 0 && v.kit?.body && v.kit?.glass && v.detail) { door = new TrafficDoor(v, dark); mine = true; g.audio.doorOpen?.(); }
      const from = door?.open ?? 0, face = this.#inward(at, s);
      yield* this.#stand(from > 0.9 ? 0.12 : SWING, face, (t) => door?.set(from + (1 - from) * smooth(t)));
      out(empty);
      if (!empty) { if (v.occupant) v.occupant.visible = false; g.onFoot.character?.act?.('punch', 0.7); yield* this.#stand(PULL, face); }
      const kit = yield* this.#ready(job);
      if (!kit) { g.flash('IT WILL NOT START'); return; }
      // one frame: theirs out, yours in, the door as far open as it was
      const look = { kit, paint: v.mesh.material.color.getHex(), finish: { r: v.mesh.material.roughness, m: v.mesh.material.metalness }, plate: v.street && v.detail ? PLATE_TEXTS[plateOf(v.detail)] : null };
      const pose = { x: v.x, z: v.z, yaw: v.yaw };
      if (mine) { door.shut(); mine = false; } door = null;
      if (empty) rage?.taken(v);
      v.live = false; v.mesh.visible = false; v.held = false; if (v.occupant) v.occupant.visible = true; done = true;
      job.used = true; this.#swap(file, pose, look);
      const d = this.#doorOf(s); if (d) { d.target = d.open; d.pivot.rotation.y = s < 0 && there !== null ? d.open : 0; }
      yield* this.#stand(0.12, () => pose.yaw + (s < 0 ? -Math.PI / 2 : Math.PI / 2));
      yield* this.#sit(() => pose, plan, d);
    };
    yield* this.#hold(body.call(this), () => {
      this.#unused(job, file); if (mine) door.shut();
      if (!done) { v.held = false; if (v.occupant && !v.empty) v.occupant.visible = true; }
    });
  }

  *#bay(bay, spec, broke) {
    const g = this.g, file = KENNEY_CARS[bay.body], job = this.#build(file), at = () => bay;
    const body = function* () {
      const { s, plan, shut } = this.#side(bay, spec), face = this.#inward(at, s);
      if (!shut) yield* this.#walk(at, plan);
      yield* this.#stand(0.12, face);
      const kit = yield* this.#ready(job);
      if (!kit) { g.flash('THE LOCK HOLDS'); return; }
      g.onFoot.character?.act?.('punch', 0.9);
      yield* this.#stand(0.45, face);
      const S = g.garage.assets?.geo?.stunt?.[bay.body], mat = S?.finish, colour = g.world.takeParked(bay);
      job.used = true; this.#swap(file, bay, { kit, paint: colour, finish: mat && { r: mat.roughness, m: mat.metalness }, plate: S?.street ? PLATE_TEXTS[(bay.index * 7) % PLATES] : null });
      const d = this.#doorOf(s), [gx, gz] = toWorld(bay, ...plan.glass);
      this.#smash(d);
      broke(gx, gz);
      yield* this.#stand(0.35, face);                               // an arm through it, to the handle
      if (d) { d.target = d.open; g.audio.doorOpen?.(); }
      yield* this.#stand(SWING, face);
      yield* this.#sit(at, plan, d);
    };
    yield* this.#hold(body.call(this), () => this.#unused(job, file));
  }
  /** The pane you broke stays broken until the car is repaired (damage.js). */
  #smash(d) {
    const p = this.g.damage?.parts; if (!d || !p) return;
    d.pivot.traverse((o) => { if (o.isMesh && o.material.transparent && o.visible) { o.visible = false; (p.smashed ??= []).push(o); } });
  }

  *#mine() {
    const g = this.g, h = g.hero, at = () => g.car, kit = h.userData.worn?.kit, spec = specOf(g.garage?.fitted, kit?.group ? kit : null);
    const body = function* () {
      const { s, plan, shut } = this.#side(g.car, spec), d = this.#doorOf(s);
      if (!shut) yield* this.#walk(at, plan);
      if (d) { clearTimeout(d.timer); d.target = d.open; g.audio.doorOpen?.(); }
      yield* this.#stand(SWING, this.#inward(at, s));
      yield* this.#sit(at, plan, d);
    };
    yield* this.#hold(body.call(this), () => { for (const d of Object.values(h.userData.doors ?? {})) if (g.onFoot.active && !g.onFoot.door) d.target = 0; });
  }

  *#old(car) {
    const g = this.g, at = () => car, spec = specOf(car.file, car.kit); let taken = false;
    const body = function* () {
      const { s, plan, shut } = this.#side(car, spec), d = car.kit.doors?.[s < 0 ? 'doorFL' : 'doorFR'] ?? null;
      if (!shut) yield* this.#walk(at, plan);
      if (d) { d.target = d.open; g.audio.doorOpen?.(); }
      yield* this.#stand(SWING, this.#inward(at, s));
      const pose = { x: car.x, z: car.z, yaw: car.yaw }, back = g.garage.left.take(car); taken = true;
      g.garage.takeOver({ file: back.file, kit: back.kit, wear: back.wear ?? { value: 0 } }); g.place(pose.x, pose.z, pose.yaw);
      if (d) d.target = d.open;                                     // the same door on the same hinge, still open
      yield* this.#sit(() => pose, plan, d);
    };
    yield* this.#hold(body.call(this), () => { if (!taken) for (const d of Object.values(car.kit.doors ?? {})) d.target = 0; });
  }
}
const STOP = Symbol('stop');
