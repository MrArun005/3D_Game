/**
 * Play the game without eyes: a scripted scene run with the REAL game code
 * under node, printed as numbers. No browser, no GPU. docs/SENSES.md says how
 * to read it.
 *
 *   node tools/sense/play.mjs drive                 a lap of the city through traffic, on the keyboard
 *   node tools/sense/play.mjs drift                 handbrake turns down a street
 *   node tools/sense/play.mjs chase                 three stars: run, then give up
 *   node tools/sense/play.mjs walk                  along the pavement, into a shop and out, a run and a jump
 *   node tools/sense/play.mjs all --tell            every scene, only the paragraph, the card and the findings
 *   --seed=2  --seconds=40  --pad (a stick, not keys)  --stars=5  --cars=36 (default 14 = Low and Balanced; Medium 26, High 36)  --easy (the default game's police)
 *   --look=12.5,30 (the picture at those seconds; else one mid-run and one at the worst moment)
 *   --line=0.5 (seconds a line)  --out=run.json (every sample)
 *   --pose=x,y,z,ax,ay,az,fov                       one picture from a camera of your own, aimed at ax,ay,az
 *
 * What is real: every building's and prop's collision (tools/sim/city.mjs),
 * stepVehicle, ChaseCamera, OnFoot and its camera, Traffic with its police
 * (tools/sim/police.mjs), breakables, the soft wall. What is copied here from
 * main.js's frame (`Stage.drive`): the pedals' lag, the keyboard ramp's place
 * in the step, hit-stop, the interpolation the camera reads. What is left out:
 * damage and fire, the crowd, missions, signals' lamps, everything drawn.
 */
import { writeFileSync } from 'node:fs';
import { buildCity } from '../sim/city.mjs';
import { Chase } from '../sim/police.mjs';
import { Driver, Walker, Robot, solidsAt, depthIn } from '../robot.mjs';
import { an, detect, say, tell, quiet } from './events.mjs';
import { Eye, carBox, heroBoxes, solidBox, rayBox, picture, shares, inWords, KEY } from './view.mjs';
import { bench, card, showCard } from './feel.mjs';

const src = (p) => import(new URL('../../src/' + p, import.meta.url));
const THREE = await import('three');
const { ChaseCamera } = await src('game/camera.js');
const { driveSteer } = await src('game/input.js');
const { stepVehicle } = await src('vehicle/dynamics.js');
const { makeSolver } = await src('game/onfoot.js');
const { firstBuildingHit } = await src('game/shooting.js');
const { buildRoute, Autopilot, useGraphForRoutes } = await src('game/autopilot.js');
const { holdInside } = await src('world/playArea.js');
const { useDistrict, roadDepth, groundHeightAt } = await src('world/metrics.js');
const { mulberry32 } = await src('core/rng.js');
const S = await src('world/stores.js');

const STEP = 1 / 120, FRAME = 1 / 60, DEG = 180 / Math.PI, G = 9.81;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const START = { x: 2354, z: 1408, yaw: -Math.PI / 2 };                // Little Tokyo, where the game starts (main.js spawnX, spawnZ)
/** Infinite flat tarmac with nothing on it, for the bench. */
export const field = () => ({ THREE, district: { roadDepth: () => -50, elevationAt: () => 0, blockTypeAt: () => null, inWater: () => false, wall: null }, world: { nearbyBuildings: () => [], nearbyParked: (x, z, o = []) => o }, debris: { update() {} }, groundHeightAt: () => 0, rail: null });

/* ------------------------------------------------------- the stage: one frame */
export class Stage {
  constructor(city, { seed = 1, cars = 14, stars = 0, hard = true, at = START, foot = false } = {}) {
    city.groundHeightAt ??= groundHeightAt; useDistrict(city.district); useGraphForRoutes(city.district); Math.random = mulberry32(seed);
    this.city = city; this.t = 0; this.samples = []; this.left = 0; this.stop = 0; this.stopAt = -9; this.foot = foot; this.arrested = 0;
    const cam = this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.5, 14000), d = this.driver = new Driver(city), car = this.car = d.car;
    this.lens = null; d.put(at.x, at.z, at.yaw); car.y = city.groundHeightAt(at.x, at.z) + 0.62;
    if (cars || stars) {
      city.world.camera = cam; this.sim = new Chase(city, { hard, x: at.x, z: at.z, cars }); this.traffic = this.sim.traffic; this.traffic.rand = mulberry32(4241 + seed);
      if (city.debris) this.debris = city.debris;
    }
    this.bodies = (x, z) => { const o = city.world.nearbyParked(x, z, []); this.traffic?.bodies(o); return o; };
    car.obstacles = this.bodies;
    const lens = this.lens = new ChaseCamera(cam); lens.buildings = car.buildings; lens.groundAt = (x, z, y) => Math.max(city.district.elevationAt(x, z, y) ?? 0, city.groundHeightAt(x, z, y));
    for (let i = 0; i < 240; i++) stepVehicle(car, STEP);                   // the springs find their sag
    if (foot) this.#onFoot(at); else lens.snap(car);
    if (stars) this.sim.crime(stars);
  }
  /** Put the car somewhere and the camera behind it: a cut. */
  put(x, z, yaw) { const { car } = this; this.driver.put(x, z, yaw); this.left = 0; for (const k of ['renderX', 'renderZ', 'renderYaw', 'renderRoll', 'renderHeave']) delete car[k]; for (let i = 0; i < 240; i++) stepVehicle(car, STEP); this.lens.snap(car); }
  #onFoot(at) {
    const w = this.walker = new Walker(this.city), city = this.city, me = w.me; w.put(at.x, at.z, at.yaw); w.camera = this.camera; w.solid = makeSolver((x, z) => city.world.nearbyBuildings(x, z), this.bodies); this.car.x += 400; me.camSnap = true;
    w.clear = (x, y, z, dx, dy, dz, r) => { const s = me.indoors, t = firstBuildingHit(x, y - (me.y || 0), z, dx, dy, dz, city.world.nearbyBuildings(x, z), r); return s && dy > 0 ? Math.min(t, (s.y + 3.3 - y) / dy) : t; };       // main.js's own
  }
  /** Traffic, police and their clock, round whoever the player is. */
  #others(dt) {
    if (!this.sim) return; const { sim, car } = this, me = this.walker?.me;
    sim.me.onFoot = !!me; sim.me.yaw = me?.yaw ?? car.yaw; sim.me.fwdSpeed = me ? me.speed : car.fwdSpeed; sim.me.gear = car.gear;
    sim.run(dt, (c) => { c.me.x = me?.x ?? car.x; c.me.z = me?.z ?? car.z; c.me.y = me?.y ?? car.y; }, dt);
  }
  /** main.js's frame for a car. `c`: { throttle, brake, steer, handbrake } as keys, or `stick` for an analogue steer. */
  drive(c, raw = FRAME) {
    const { car, city, traffic } = this; let dt = Math.min(raw, 8 * STEP);
    if (this.stop > 0) { this.stop = Math.max(0, this.stop - raw); dt *= this.stop > 0.2 ? 0.25 : 0.25 + (1 - this.stop / 0.2) * 0.75; }
    const rev = car.gear === 0; car.wantsForward = c.throttle > 0.18; car.wantsReverse = c.brake > 0.18;
    car.throttle += ((rev ? c.brake : c.throttle) - car.throttle) * Math.min(1, dt * (c.stick ? 16 : 11)); car.brake += ((rev ? c.throttle : c.brake) - car.brake) * Math.min(1, dt * (c.stick ? 20 : 15)); car.hand += ((c.handbrake || 0) - car.hand) * Math.min(1, dt * 18);
    if (c.stick) car.steerTarget = c.steer;
    city.debris?.update(car, dt, traffic?.cars, traffic?.police);
    const v0x = car.vx, v0z = car.vz; this.left += dt;
    for (let n = 0; this.left >= STEP - 1e-9 && n < 8; n++) { if (!c.stick) car.steerTarget = driveSteer(car.steerTarget, c.steer, car.speed, STEP); stepVehicle(car, STEP); if (city.district.wall && holdInside(car, city.district.wall, 2.6, STEP)) this.walled = true; this.left -= STEP; }
    const k = Math.min(1, Math.max(0, this.left / STEP)), mix = (a, b) => a + (b - a) * k;
    car.renderX = mix(car.prevX ?? car.x, car.x); car.renderZ = mix(car.prevZ ?? car.z, car.z); car.renderYaw = (car.prevYaw ?? car.yaw) + wrap(car.yaw - (car.prevYaw ?? car.yaw)) * k; car.renderRoll = mix(car.prevRoll ?? car.roll, car.roll); car.renderHeave = mix(car.prevHeave ?? car.heave, car.heave);
    this.#others(dt);
    this.lens.update(car, dt);
    let hit = null;
    if (car.hitTag) { hit = { traffic: 'a car in traffic', police: 'a police car', parked: 'a parked car', prop: 'a post or tree' }[car.hitTag] ?? car.hitTag; traffic?.reportCrime(car.hitTag, car.hitForce || 0, { crash: true }); }
    else if (car.hitAt) hit = this.#what(car.hitAt); else if (car.impact > 1.2) hit = this.samples.at(-1)?.hit ?? null;
    if (car.impact > 8 && car.hitAt && this.t - this.stopAt > 0.9) { this.stopAt = this.t; this.stop = Math.max(this.stop, 0.2 + Math.min(0.12, (car.impact - 8) * 0.01)); }
    this.t += raw; const q = this.sample(raw, { c, hit, impact: car.impact, ax: (car.vx - v0x) / dt / G, az: (car.vz - v0z) / dt / G });
    car.hitTag = null; car.hitForce = 0; car.hitRef = null; car.hitAt = null; car.impact *= Math.exp(-dt * 8); return q;
  }
  #what(at) {
    let best = null; for (const b of this.bodies(at.x, at.z)) { const d = Math.hypot(b.x - at.x, b.z - at.z) - b.reach; if (d < 0.6 && (!best || d < best.d)) best = { d, tag: b.tag }; }
    if (best) return { traffic: 'a car in traffic', police: 'a police car', parked: 'a parked car', prop: 'a post or tree' }[best.tag] ?? best.tag;
    const w = solidsAt(this.city, at.x, at.z, 1)[0]; return w ? an(w.what.replace(/ \(deck.*/, '')) : 'something';
  }
  /** One frame on foot, inside whatever loop called Walker.step (it has already moved you). */
  after(c, raw) { this.#others(raw); this.t += raw; return this.sample(raw, { c, hit: null, impact: 0, ax: 0, az: 0 }); }

  /* --------------------------------------------------------- the numbers */
  sample(dt, { c, hit, impact, ax, az }) {
    const { car, city, camera: cam, traffic } = this, me = this.walker?.me, last = this.samples.at(-1), p = me ?? car, cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), vx = p.vx, vz = p.vz, v = Math.hypot(vx, vz);
    const ease = (k, x) => (last ? last[k] + (x - last[k]) * Math.min(1, dt * 12) : x);                     // g as felt: a 0.08 s follower
    const q = { t: this.t, x: p.x, y: p.y, z: p.z, yaw: p.yaw, v: v * 3.6, ax: ease('ax', ax * cy - az * sy), ay: ease('ay', -(ax * sy + az * cy)), beta: v > 1.5 && !me ? Math.atan2(vx * sy + vz * cy, vx * cy - vz * sy) * DEG : 0,
      turn: last ? wrap(p.yaw - last.yaw) / dt * DEG : 0, thr: c.throttle || 0, brk: c.brake || 0, steer: c.steer || 0, hand: c.handbrake || 0, gear: car.gear, air: me ? !me.isGrounded && !me.swimming : !!car.airborne, impact, hit, foot: !!me, move: !!me && Math.hypot(c.throttle || 0, c.brake || 0, c.steer || 0) > 0.3,
      kerb: -roadDepth(p.x, p.z), wet: me ? !!me.swimming : !!city.district.inWater(p.x, p.z), indoors: me?.indoors?.name ?? null };
    if (Math.abs(q.beta) > 90 && car.gear === 0) q.beta = 0;                                                 // reversing is not a slide
    /* the walls: from the hull's edge, or your shoulder */
    const near = city.world.nearbyBuildings(p.x, p.z), pts = me ? [[p.x, p.z]] : [[2.25, 0], [2.05, 0.8], [2.05, -0.8], [0, 0.9], [0, -0.9], [-2.15, 0], [-2, 0.8], [-2, -0.8]].map(([a, b]) => [p.x + cy * a + sy * b, p.z - sy * a + cy * b]);
    q.wall = 99; for (const b of near) { if (Math.abs(b.x - p.x) > b.hw + b.hd + 30 || Math.abs(b.z - p.z) > b.hw + b.hd + 30 || (b.baseY !== undefined && p.y + 1.7 < b.baseY)) continue; const ca = Math.cos(b.angle), sa = Math.sin(b.angle); for (const [x, z] of pts) { const lx = Math.abs((x - b.x) * ca + (z - b.z) * sa) - b.hw, lz = Math.abs(-(x - b.x) * sa + (z - b.z) * ca) - b.hd; q.wall = Math.min(q.wall, Math.max(0, Math.hypot(Math.max(0, lx), Math.max(0, lz)))); } }
    /* the nearest thing with an engine running */
    q.near = null; q.cop = Infinity; q.cops = 0; q.arrests = this.sim?.arrests ?? 0; q.wanted = traffic?.wanted ?? 0;
    if (traffic) {
      for (const o of [...traffic.cars, ...traffic.police]) { if (!o.live) continue; const dx = o.x - p.x, dz = o.z - p.z, D = Math.hypot(dx, dz), isCop = traffic.police.includes(o); if (isCop && (q.wanted > 0)) { q.cop = Math.min(q.cop, D); if (o.deployed && !o.down) { q.cops++; q.cop = Math.min(q.cop, Math.hypot(o.coverX - p.x, o.coverZ - p.z)); } }
        if (D > 60 || (q.near && D > q.near.D + 5)) continue; let gap = 99; for (const a of me ? [0] : [-1.6, 0, 1.6]) for (const b of o.offsets) gap = Math.min(gap, Math.hypot(p.x + cy * a - o.x - Math.cos(o.yaw) * b, p.z - sy * a - o.z + Math.sin(o.yaw) * b) - o.radius - (me ? 0.42 : 0.95));
        if (!q.near || gap < q.near.gap) { o.sid ??= this.ids = (this.ids ?? 0) + 1; q.near = { id: o.sid, D, gap, along: dx * cy - dz * sy, lat: -sy * dx - cy * dz }; } }
    }
    /* the camera */
    cam.updateMatrixWorld(); const o = cam.position, dir = cam.getWorldDirection(new THREE.Vector3()); q.cam = [o.x, o.y, o.z]; q.camYaw = Math.atan2(-dir.z, dir.x); q.camPitch = Math.asin(dir.y) * DEG; q.fov = cam.fov;
    q.camD = Math.hypot(o.x - (me ? p.x : car.renderX ?? p.x), o.z - (me ? p.z : car.renderZ ?? p.z)); q.swing = wrap(Math.atan2(-(p.z - o.z), p.x - o.x) - p.yaw) * DEG;
    q.view = last ? wrap(q.camYaw - last.camYaw) / dt * DEG : 0; q.jerk = last && this.samples.length > 1 ? Math.hypot(q.view - last.view, (q.camPitch - last.camPitch) / dt - (last.pit ?? 0)) * dt : 0; q.pit = last ? (q.camPitch - last.camPitch) / dt : 0;
    q.lensIn = null; for (const b of near) if ((b.baseY !== undefined ? o.y > b.baseY && o.y < b.baseY + (b.height ?? 1) : o.y < (b.height ?? 10)) && !b.rail && depthIn(b, o.x, o.z) > 0) { q.lensIn = solidsAt(city, o.x, o.z, 0)[0]?.what.replace(/ \(deck.*/, '') ?? 'building'; break; }
    /* the four corners of the near plane: 0.5 m off, on foot and behind the car (main.js `nearest`) */
    q.clip = null; { const near5 = 0.5, h = Math.tan(cam.fov / 2 / DEG) * near5, w = h * cam.aspect, e = cam.matrixWorld.elements; for (const [a, b] of [[-w, -h], [w, -h], [-w, h], [w, h]]) { const x = o.x + e[0] * a + e[4] * b - e[8] * near5, y = o.y + e[1] * a + e[5] * b - e[9] * near5, z = o.z + e[2] * a + e[6] * b - e[10] * near5, hit = near.find((k) => !k.rail && (k.baseY !== undefined ? y > k.baseY && y < k.baseY + (k.height ?? 1) : y < (k.height ?? 10)) && depthIn(k, x, z) > 0); if (hit) { q.clip = solidsAt(city, x, z, 0)[0]?.what.replace(/ \(deck.*/, '') ?? 'wall'; break; } } }
    const feet = me ? p.y : p.y - 0.62, body = me ? [[0, 1.6, 0], [0, 1.1, 0], [0, 0.4, 0]] : [[0, 1.2, 0], [-2, 0.7, 0.7], [-2, 0.7, -0.7], [0, 0.6, 0.85], [0, 0.6, -0.85]]; let hid = 0; q.by = null;
    for (const [a, h, b] of body) { const x = p.x + cy * a + sy * b - o.x, y = feet + h - o.y, z = p.z - sy * a + cy * b - o.z, L = Math.hypot(x, y, z); for (const w of near) if (Math.hypot(w.x - p.x, w.z - p.z) < w.hw + w.hd + 12 && rayBox(o.x, o.y, o.z, x / L, y / L, z / L, solidBox(w), L) < L) { hid++; q.by ??= solidsAt(city, w.x, w.z, 0)[0]?.what.replace(/ \(deck.*/, '') ?? 'wall'; break; } } q.hidden = hid / body.length;
    /* your size in the frame: the box round you, as shares of its width and height; `low` is where its bottom edge is, 1 = the frame's */
    let l = 9, r = -9, u = -9, d = 9; cam.updateMatrixWorld(); const v3 = new THREE.Vector3(), hx = me ? 0.25 : 2.3, hz = me ? 0.3 : 0.93, H = me ? 1.8 : 1.35;
    for (const a of [-hx, hx]) for (const b of [-hz, hz]) for (const h of [0, H]) { v3.set(p.x + cy * a + sy * b, feet + h, p.z - sy * a + cy * b).project(cam); l = Math.min(l, v3.x); r = Math.max(r, v3.x); d = Math.min(d, v3.y); u = Math.max(u, v3.y); }
    q.wide = (r - l) / 2; q.tall = (u - d) / 2; q.low = (1 - d) / 2;
    this.samples.push(q); return q;
  }
  /** Everything that moves, as boxes for the eye. */
  moving() {
    const o = [], { car, traffic } = this, me = this.walker?.me; if (me) o.push({ ...carBox(me.x, me.z, me.yaw, me.y - 0.12, 0.5, 0.6, 1.9, 'me') }); else o.push(...heroBoxes(car.renderX ?? car.x, car.renderZ ?? car.z, car.renderYaw ?? car.yaw, car.y - 0.62));
    for (const c of traffic?.cars ?? []) if (c.live) o.push(carBox(c.x, c.z, c.yaw, c.mesh.position.y, c.spec.L, c.spec.wMax * 2, c.spec.long ? 4.4 : 1.5, 'car'));
    for (const c of traffic?.police ?? []) if (c.live) o.push(carBox(c.x, c.z, c.yaw, c.mesh.position.y, 4.7, 1.9, 1.6, 'police'));
    return o;
  }
}

/* ------------------------------------------------------------ the player's hands */
/** The film autopilot says where to steer; this presses W A S D for it, and looks out for cars. */
class Hands {
  constructor(stage, { cruise = 22, pad = false, careful = true, route = null } = {}) { Object.assign(this, { stage, pad, careful }); const c = stage.car; this.pilot = new Autopilot(route ?? buildRoute(null, c.x, c.z), { cruise }); this.cruise = cruise; this.off = 0; this.wait = 0; this.back = 0; this.ghost = { throttle: 0, brake: 0 }; }
  read(dt = FRAME) {
    const { car } = this.stage, g = this.ghost, sy = Math.sin(car.yaw), cy = Math.cos(car.yaw);
    if (this.pilot.done || this.pilot.index > this.pilot.route.length - 12) this.pilot = new Autopilot(buildRoute(null, car.x + cy * 30, car.z - sy * 30), { cruise: this.cruise });
    /* the slowest thing ahead in the way, and the speed it allows */
    let ahead = Infinity; const see = 8 + car.speed * 1.9;
    for (const o of this.stage.bodies(car.x, car.z)) { if (o.tag === 'prop') continue; const dx = o.x - car.x, dz = o.z - car.z, al = dx * cy - dz * sy; if (al < 1 || al > see) continue; const k = (al / Math.max(12, see)) ** 2 * see * Math.tan(car.steer || 0) * 0.5, la = dx * sy + dz * cy + k, co = Math.cos(o.yaw - car.yaw), v = (o.car?.speed || 0) * co; if (Math.abs(la) < (o.tag === 'parked' ? 1.8 : 2.1)) ahead = Math.min(ahead, Math.max(0, v) + Math.sqrt(Math.max(0, al - 7) * 2 * 5)); }
    this.off += ((this.go > 0 ? 3.4 : 0) - this.off) * Math.min(1, dt * 1.5); if (this.go > 0) this.go -= dt;
    Object.assign(g, { x: car.x + sy * this.off, z: car.z + cy * this.off, yaw: car.yaw, vx: car.vx, vz: car.vz, speed: car.speed, fwdSpeed: car.fwdSpeed, assist: car.assist, profile: car.profile, steer: car.steer });
    this.pilot.stuck = 0; this.pilot.update(g, dt); const room = this.careful || this.go > 0 ? ahead : Infinity;
    let thr = g.throttle > 0.3 ? 1 : 0, brk = g.brake > 0.25 ? 1 : 0; if (car.speed > room + 1.5) { thr = 0; brk = 1; } else if (car.speed > room - 0.5) thr = 0;
    if (car.speed < 1 && this.back <= 0) { this.wait += dt; if (this.wait > (thr ? 1.2 : 5)) { this.wait = 0; if (thr) this.back = 1.6; else this.go = 5; } } else if (car.speed > 3) this.wait = 0;
    const want = g.steerTarget; if (this.back > 0) { this.back -= dt; this.go = 3; return { throttle: 0, brake: 1, steer: want > 0 ? -1 : 1, handbrake: 0, stick: this.pad }; }
    /* a thumb: hold the key until there is enough lock on, let go, press again */
    const cur = car.steerTarget; const key = this.pad ? want : Math.abs(want) < 0.08 ? 0 : Math.sign(cur) !== Math.sign(want) || Math.abs(cur) < Math.abs(want) ? Math.sign(want) : 0;
    return { throttle: this.pad ? Math.min(thr, Math.max(0.3 * thr, g.throttle)) : thr, brake: brk, steer: key, handbrake: 0, stick: this.pad };
  }
}

/* ------------------------------------------------------------------ scenes */
/** A way round the city that takes corners: the film route (buildRoute) goes straight on for ever. On the right-hand lane, points 8 m apart. */
export function lap(city, seed, x, z) {
  const { nodes, edges } = city.district.graph, by = new Map(nodes.map((q) => [q.id, q])), adj = new Map(nodes.map((q) => [q.id, []])), r = mulberry32(seed * 77); for (const e of edges) { adj.get(e.a)?.push(e); adj.get(e.b)?.push(e); }
  let at = nodes.filter((q) => adj.get(q.id).length > 1).reduce((a, b) => (Math.hypot(b.x - x, b.y - z) < Math.hypot(a.x - x, a.y - z) ? b : a)), was = null, hx = 0, hz = 0; const mid = [[at.x, at.y]];
  for (let k = 0; k < 40; k++) {
    const ways = adj.get(at.id).filter((e) => e !== was).map((e) => { const p = e.a === at.id ? e.points : [...e.points].reverse(), to = by.get(e.a === at.id ? e.b : e.a), L = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) || 1; return { e, p, to, on: ((p[1][0] - p[0][0]) * hx + (p[1][1] - p[0][1]) * hz) / L }; }).filter((q) => q.to && adj.get(q.to.id).length > 1 && q.on > -0.6);
    if (!ways.length) break; ways.sort((a, b) => b.on - a.on); const w = ways[r() < 0.55 ? 0 : Math.floor(r() * ways.length)];                  // straight on, or wherever
    for (let i = 1; i < w.p.length; i++) { const [ax, az] = w.p[i - 1], [bx, bz] = w.p[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 8)); for (let q = 1; q <= n; q++) mid.push([ax + ((bx - ax) * q) / n, az + ((bz - az) * q) / n]); }
    const [a, b] = [w.p.at(-2), w.p.at(-1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; hx = (b[0] - a[0]) / L; hz = (b[1] - a[1]) / L; was = w.e; at = w.to;
  }
  return mid.map((p, i) => { const a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / L) * 1.9, p[1] + ((b[0] - a[0]) / L) * 1.9]; });
}
/** Seed 1 starts where the game does; the others somewhere else in the city. Either way on the road, facing along the route. */
function setOff(city, o) {
  const seed = o.seed ?? 1; let p = START; if (seed !== 1) { const r = mulberry32(seed * 131), N = city.district.graph.nodes, q = N[Math.floor(r() * N.length)]; p = { x: q.x, z: q.y }; }
  const route = lap(city, seed, p.x, p.z), [a, b] = [route[2], route[3]]; return { route, at: { x: a[0], z: a[1], yaw: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) } };
}
const secs = (o, d) => o.seconds ?? d;
export const SCENES = {
  drive: { about: 'a lap of the city, up to 80 km/h, corners and traffic, on the keyboard', run(city, o) {
    const { at, route } = setOff(city, o), s = new Stage(city, { at, ...o, stars: 0 }), h = new Hands(s, { ...o, route }); while (s.t < secs(o, 60)) s.drive(h.read()); return s; } },
  drift: { about: 'an empty street: three handbrake turns, one power slide, one full stop', run(city, o) {
    /* The street: the longest straight one. Each turn starts afresh on it, as a player lines up again. */
    const E = city.district.graph.edges, len = (e) => Math.hypot(e.points.at(-1)[0] - e.points[0][0], e.points.at(-1)[1] - e.points[0][1]), e = o.edge ? E[o.edge] : E.reduce((a, b) => (b.points.length === 2 && len(b) > len(a) ? b : a), E.find((q) => q.points.length === 2)), [a, b] = [e.points[0], e.points.at(-1)], yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    const s = new Stage(city, { ...o, cars: 0, stars: 0, at: { x: a[0] + Math.cos(yaw) * 22, z: a[1] - Math.sin(yaw) * 22, yaw } });
    const W = { throttle: 1 }, S0 = { brake: 1 }, plan = [];
    const until = (kmh) => ({ keys: (c) => ({ throttle: 1, steer: hold(c) }), till: (c) => c.speed * 3.6 >= kmh }), hold = (c) => { const e = wrap(yaw - c.yaw); return Math.abs(e) > 0.03 ? Math.sign(e) : 0; };
    for (const [v, side, tap] of [[55, 1, 0.5], [70, -1, 0.7], [85, 1, 0.9]]) plan.push(until(v), { keys: () => ({ ...W, steer: side, handbrake: 1 }), secs: tap }, { keys: () => ({ ...W, steer: side }), secs: 0.4 }, { keys: (c) => ({ ...W, steer: hold(c) }), secs: 1.6 }, { keys: (c) => (c.gear === 0 ? {} : S0), till: (c) => c.speed < 0.6, secs: 5 }, { put: true });
    plan.push(until(90), { keys: () => S0, till: (c) => c.speed < 0.6, secs: 6 }, { keys: () => ({ ...W, steer: 1 }), secs: 4 }, { keys: () => S0, till: (c) => c.speed < 0.6, secs: 4 });
    for (const p of plan) { if (p.put) { s.cuts = [...(s.cuts ?? []), s.t]; s.put(a[0] + Math.cos(yaw) * 22, a[1] - Math.sin(yaw) * 22, yaw); continue; } const end = s.t + (p.secs ?? 12); while (s.t < end && !p.till?.(s.car)) s.drive({ throttle: 0, brake: 0, steer: 0, handbrake: 0, ...p.keys(s.car) }); }
    return s; } },
  chase: { about: 'the police after you: drive for it, then stop and wait for them', run(city, o) {
    const { at, route } = setOff(city, o), s = new Stage(city, { at, ...o, stars: o.stars ?? (o.hard === false ? 2 : 3) }), h = new Hands(s, { ...o, route, cruise: 34 }), run = secs(o, 60) * 0.65; s.gaveUp = run;
    while (s.t < secs(o, 60) && !s.sim.arrests && !(s.t > 5 && s.traffic.wanted === 0)) s.drive(s.t < run ? h.read() : { throttle: 0, brake: s.car.gear === 0 || s.car.speed < 0.3 ? 0 : 1, steer: 0, handbrake: s.car.speed < 1 ? 1 : 0 });
    for (let i = 0; i < 30; i++) s.drive({ throttle: 0, brake: 0, steer: 0, handbrake: 1 }); return s; } },
  walk: { about: 'on foot: up the pavement, into a shop, to the till, out, a run and two jumps', run(city, o) {
    const shop = city.stores.list[(o.seed ?? 1) % city.stores.list.length], at = (lx, lz) => S.toWorld(shop, lx, lz), [x, z] = at(16, S.HD + 3.2), [dx, dz] = at(0, S.HD + 3.2);
    const s = new Stage(city, { ...o, stars: 0, foot: true, at: { x, z, yaw: Math.atan2(-(dz - z), dx - x) } }), w = s.walker, me = w.me, step = w.step.bind(w); let quiet = false;
    /* Robot.go finds the way; here its steps are walked with a camera that turns no faster than a hand turns it. */
    w.step = (c, want) => { if (quiet || s.t >= secs(o, 60)) return step(c, want); const d = wrap(want - me.camYaw); me.look(-Math.max(-3.2 * w.dt, Math.min(3.2 * w.dt, d)) / 0.0032, 0); const e = wrap(want - me.camYaw), k = { throttle: Math.max(0, Math.cos(e)), brake: Math.max(0, -Math.cos(e)), steer: Math.sin(e), hold: c.hold, handbrake: c.handbrake || s.jump > 0 }; if (s.jump > 0) s.jump--;
      me.indoors = city.stores.at(me.x, me.z) ?? null; const bad = step(k, me.camYaw); if (bad) (s.faults ??= []).push({ t: s.t, bad, x: me.x, z: me.z }); s.after(k, w.dt); return bad; };
    const bot = Object.assign(Object.create(Robot.prototype), { city, walker: w, rand: mulberry32(o.seed ?? 1), grid: new Map(), places: [], frames: 0 }), way = w.way.bind(w); w.way = (...a) => { quiet = true; const r = way(...a); quiet = false; return r; };
    const go = (lx, lz, q) => s.t < secs(o, 60) && bot.go(...at(lx, lz), { limit: 14, ...q });
    go(0, S.HD + 2.2, { run: false }); go(0, S.HD - 1.2, { run: false }); go(S.TILL.x + 1, S.TILL.z, { run: false, reach: 0.5 }); go(0, S.HD - 1, { run: false }); go(0, S.HD + 3.2, { run: false });
    go(-18, S.HD + 3.2, { run: true }); s.jump = 4; go(-34, S.HD + 3.2, { run: true, limit: 8 }); go(-34, S.HD + 12, { run: true, limit: 8 }); s.jump = 4; go(10, S.HD + 12, { run: true, limit: 12 });
    bot.places.length && (s.faults = [...(s.faults ?? []), ...bot.places.map((p) => ({ t: s.t, bad: p.kind, x: p.x, z: p.z }))]); return s; } },
};

/* ---------------------------------------------------------------- printing */
const n = (v, w, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : '-').padStart(w);
export const HEAD = '    t   km/h  acc g  lat g  slip°  yaw°/s keys  kerb  wall   car  | cam m  swing°  view°/s  you%  hid% | stars  cop m  out  events';
export function line(s, q, events) {
  const keys = (q.thr > 0.3 ? 'W' : q.brk > 0.3 ? 'S' : '.') + (q.steer > 0.3 ? 'A' : q.steer < -0.3 ? 'D' : '.') + (q.hand > 0.3 ? '_' : '.');
  return `${n(q.t, 5, 1)} ${n(q.v, 6)} ${n(q.ax, 6, 2)} ${n(q.ay, 6, 2)} ${n(q.beta, 6)} ${n(q.turn, 7)}  ${keys} ${n(q.kerb, 5, 1)} ${n(q.wall > 30 ? NaN : q.wall, 5, 1)} ${n(q.near?.gap, 5, 1)}  | ${n(q.camD, 5, 1)} ${n(q.swing, 7)} ${n(q.view, 8)} ${n(q.wide * 100, 5)} ${n(q.hidden * 100, 5)} | ${n(q.wanted, 5, 1)} ${n(q.cop, 6)} ${n(q.cops, 4)}  ${events.map((e) => e.kind === 'crash' ? `${e.how.toUpperCase()} ${e.what}` : e.kind === 'wanted' ? `wanted ${e.stars}` : e.kind).join('; ')}`;
}
/** Play a scene and work everything out: { stage, samples, events, meta, looks, stats }. */
export function play(name, city, o = {}) {
  city.groundHeightAt ??= groundHeightAt; const eye = city.eye ??= new Eye(city, { name: (b) => (solidsAt(city, b.x, b.z, 0)[0]?.what ?? 'building').replace(/ \(deck.*/, '') }), frames = [];
  /* The eye looks once a second while it runs, for that is when the cars are where they are. */
  const stage = Stage.prototype, was = stage.sample; let next = 0.5; stage.sample = function (...a) { const q = was.apply(this, a); if (o.eye !== false && (q.t >= next - 1e-6 || o.look?.some((t) => Math.abs(t - q.t) < FRAME / 2))) { if (q.t >= next - 1e-6) next += 1; frames.push({ t: q.t, ...eye.look(this.camera, this.moving()) }); } return q; };
  const talk = console.info; console.info = () => {};                    // breakables say what broke
  let s; try { s = SCENES[name].run(city, o); } finally { stage.sample = was; console.info = talk; }
  /* A cut (the drift scene lines up again) is not motion: the events are found in each piece. */
  const cuts = [...(s.cuts ?? []), Infinity], samples = s.samples; let from = 0; const events = cuts.flatMap((c) => { const a = samples.slice(from).filter((q) => q.t <= c + 1e-6); from += a.length; return detect(a); }); events.foot = s.foot;
  let metres = 0, top = 0; for (let i = 1; i < samples.length; i++) { const d = Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z); if (d < 3) metres += d; top = Math.max(top, samples[i].v); }
  return { stage: s, samples, events, frames, faults: s.faults ?? [], meta: { scene: name, seconds: s.t, metres, top }, quiet: quiet(events, s.t) };
}
/** The frame most worth showing: at the worst thing that happened, else where a building fills most of the view. */
export const worst = (r) => { const bad = r.events.find((e) => ['lens in wall', 'hidden', 'wall cut open'].includes(e.kind)) ?? r.events.find((e) => e.kind === 'crash' && e.impact > 2.4) ?? r.events.find((e) => e.kind === 'arrested'); return bad && r.frames.reduce((a, b) => (Math.abs(b.t - bad.t) < Math.abs(a.t - bad.t) ? b : a)); };
export function show(r, o = {}) {
  const out = [], every = o.line ?? 0.5; out.push(`\n== ${r.meta.scene}: ${SCENES[r.meta.scene].about} ==`);
  if (!o.tell) { out.push(HEAD); let k = 0; const left = [...r.events]; for (let t = every; t <= r.meta.seconds + 1e-6; t += every) { while (k < r.samples.length - 1 && r.samples[k].t < t - 1e-6) k++; const mine = []; while (left.length && left[0].t <= t) mine.push(left.shift()); out.push(line(r, r.samples[k], mine)); }
    out.push('\nEVENTS'); for (const e of r.events) out.push(`${n(e.t, 6, 1)} s  ${say(e)}${e.kind === 'stuck' || e.kind === 'hidden' || e.kind === 'lens in wall' || e.kind === 'wall cut open' ? `  at ${e.x}, ${e.z}` : ''}`); }
  out.push(`\nTELL  ${tell(r.events, r.meta)}`); for (const f of r.faults) out.push(`FAULT at ${f.t.toFixed(1)} s: ${f.bad} (${f.x.toFixed(1)}, ${f.z.toFixed(1)})`);
  if (r.frames.length) {
    const mean = {}; for (const f of r.frames) for (const [k, v] of Object.entries(f.share)) mean[k] = (mean[k] ?? 0) + v / r.frames.length; out.push(`\nSEEN  on average: ${shares({ share: mean })}`);
    const pick = new Set(o.look ? o.look.map((t) => r.frames.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a))) : o.tell ? [] : [r.frames[r.frames.length >> 1], worst(r)].filter(Boolean));
    for (const f of [...pick].sort((a, b) => a.t - b.t)) { const q = r.samples.reduce((a, b) => (Math.abs(b.t - f.t) < Math.abs(a.t - f.t) ? b : a)); out.push(`\nVIEW at ${f.t.toFixed(1)} s: ${shares(f)}\n${picture(f)}\n${inWords(f)}\n(lens ${q.cam.map((v) => v.toFixed(2)).join(', ')}; heading ${(q.camYaw * DEG).toFixed(1)}°, pitch ${q.camPitch.toFixed(1)}°, ${q.fov.toFixed(1)}° lens)`); }
    if (pick.size) out.push(KEY);
  }
  return out.join('\n');
}

if (process.argv[1]?.endsWith('sense/play.mjs')) {
  const arg = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v = true] = a.slice(2).split('='); return [k, v]; })), names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const which = !names.length || names.includes('all') ? Object.keys(SCENES) : names; for (const k of which) if (!SCENES[k]) { console.error(`no scene '${k}': ${Object.keys(SCENES).join(', ')}, all`); process.exit(1); }
  const o = { seed: +(arg.seed ?? 1), pad: !!arg.pad, hard: !arg.easy, tell: !!arg.tell }; if (arg.seconds) o.seconds = +arg.seconds; if (arg.stars) o.stars = +arg.stars; if (arg.cars) o.cars = +arg.cars; if (arg.look) o.look = String(arg.look).split(',').map(Number); if (arg.line) o.line = +arg.line;
  const t0 = Date.now(), clock = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
  if (arg.pose) { const [x, y, z, ax, ay, az, fov = 48] = String(arg.pose).split(',').map(Number), city = await buildCity(), cam = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 14000); useDistrict(city.district); cam.position.set(x, y, z); cam.lookAt(ax, ay, az); const f = new Eye(city).look(cam); console.log(`${shares(f)}\n${picture(f)}\n${inWords(f)}\n${KEY}`); process.exit(0); }
  const flat = bench(Stage, field()), all = [];
  for (const k of which) { const city = await buildCity(), r = play(k, city, o); all.push(r); console.log(show(r, o)); console.log(`\nFEEL\n${showCard(card(r, flat))}\n(${clock()}, seed ${o.seed})`); }                       // a new city each: a scene knocks its lamp posts down
  if (arg.out) writeFileSync(arg.out, JSON.stringify(all.map((r) => ({ ...r.meta, events: r.events, samples: r.samples }))));
  process.exit(0);
}
