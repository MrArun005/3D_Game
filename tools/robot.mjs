/**
 * The robot player: walks and drives round the city by itself, looking for
 * places where a player gets stuck, falls through or ends up inside something.
 *
 *   node tools/robot.mjs                 about a minute, seed 1
 *   node tools/robot.mjs --minutes=8     longer: goes on until all is visited or the time is up
 *   node tools/robot.mjs --seed=7 --only=drive,walk --out=/tmp/robot.json
 *   node tools/robot.mjs --replay=/tmp/robot.json     every finding again, from its saved state
 *   node tools/robot.mjs --full          the whole bay (what ?fullmap and the hosted edition play)
 *
 * No browser. tools/sim/city.mjs builds the game's own world; here OnFoot,
 * makeSolver, stepVehicle, TokyoRail, Debris and holdInside are driven with
 * the calls main.js makes (`Walker.step`, `Driver.step`; the respawn is cut out
 * of main.js itself). What it cannot see is in CLAUDE.md under "The robot".
 *
 * A finding is a place, not an event: { kind, x, z, y, yaw, what, seen, start,
 * keys }. `start` is the player's state some seconds before and `keys` what was
 * pressed since. On foot the replay is exact; a car can end up some metres off,
 * for the lamps it knocked down before are not put back.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildCity } from './sim/city.mjs';

const src = (p) => import(new URL('../src/' + p, import.meta.url));
const { OnFoot, makeSolver } = await src('game/onfoot.js');
const { createCarState, resetCar, stepVehicle } = await src('vehicle/dynamics.js');
const { HANDLING, getVehicleProfile } = await src('vehicle/config.js');
const { holdInside } = await src('world/playArea.js');
const { mulberry32 } = await src('core/rng.js');
const { LANDMARKS } = await src('game/commands.js');
const S = await src('world/stores.js');
const P = await src('world/railPlan.js');

const TAU = Math.PI * 2, R = 0.42, STEP = 1 / 120;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), toward = (ax, az, bx, bz) => Math.atan2(-(bz - az), bx - ax);
const round = (v, n = 2) => +(+v).toFixed(n);

/* ------------------------------------------------------------ what is solid */
const local = (b, x, z) => { const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = x - b.x, dz = z - b.z; return [dx * c + dz * s, -dx * s + dz * c]; };
/** Metres from (x, z) to the outside of the box: positive inside it. */
export const depthIn = (b, x, z) => { const [lx, lz] = local(b, x, z); return Math.min(b.hw - Math.abs(lx), b.hd - Math.abs(lz)); };
const nameOf = (b) => b.what ? `rail ${b.what}` : b.store ? (b.height > 4 ? 'store wall' : 'store furniture') : b.baseY !== undefined ? `bridge parapet (deck ${round(b.baseY, 1)} m)`
  : b.tokyo ? 'Tokyo building' : b.art ? 'art building' : b.kit ? 'kit building' : b.landmark ? 'landmark' : b.tag ? `${b.tag}${b.body ? ' ' + b.body : ''}` : 'building';
export function solidsAt(city, x, z, reach) {
  const o = [];
  for (const b of city.world.nearbyBuildings(x, z)) { const d = depthIn(b, x, z); if (d > -reach) o.push({ d, what: nameOf(b), size: [round(b.hw * 2, 1), round(b.hd * 2, 1)], at: [round(b.x, 1), round(b.z, 1)] }); }
  for (const q of city.world.nearbyParked(x, z, [])) for (const k of q.offsets) { const d = q.radius - Math.hypot(q.x + Math.cos(q.yaw) * k - x, q.z - Math.sin(q.yaw) * k - z); if (d > -reach) { o.push({ d, what: nameOf(q), size: [round(q.radius * 2, 1)], at: [round(q.x, 1), round(q.z, 1)] }); break; } }
  return o.sort((a, b) => b.d - a.d).slice(0, 5);
}

/* --------------------------------------------------------------- the walker */
const FOOT = ['x', 'y', 'z', 'yaw', 'camYaw', 'vx', 'vz', 'vy', 'groundY', 'isGrounded', 'jumpCooldown', 'jumpHeld', 'jumpBuffer', 'swimming', 'crouch'];
export class Walker {
  constructor(city) {
    this.city = city;
    const me = this.me = new OnFoot({ add() {} });
    me.character = { ready: false, show() {}, update() {} };             // the body: rendering only
    this.obstacles = (x, z) => city.world.nearbyParked(x, z, []);
    this.solid = makeSolver((x, z) => city.world.nearbyBuildings(x, z), this.obstacles);
    this.floor = (x, z, y) => city.rail?.floor(x, z) ?? Math.max(city.district.elevationAt(x, z, y) ?? 0, city.groundHeightAt(x, z, y));
    this.dt = 1 / 60; this.metres = 0; this.frames = 0; this.keys = []; this.start = null;
  }
  get where() { return this.city.rail?.at ?? null; }
  save() { const o = {}; for (const k of FOOT) o[k] = this.me[k]; const r = this.city.rail; if (r) o.rail = { at: r.at, car: r.car, ride: r.ride?.id ?? null, clocks: r.trains?.map((t) => t.clock) }; o.dt = this.dt; return o; }
  load(o) {
    this.me.resetMotion(); this.me.active = true; for (const k of FOOT) this.me[k] = o[k]; this.dt = o.dt ?? this.dt;
    const r = this.city.rail; if (r && o.rail) { r.at = o.rail.at; r.car = o.rail.car; r.ride = r.by?.[o.rail.ride] ?? null; r.busy = false; r.trains?.forEach((t, i) => { t.clock = o.rail.clocks[i]; }); if (r.at !== 'car') r.update(0, this.me.x, this.me.z, null, r.at = o.rail.at); r.at = o.rail.at; }
  }
  /** Stand somewhere, at rest, with nothing remembered. */
  put(x, z, yaw = 0, at = null) {
    const m = this.me, r = this.city.rail; m.resetMotion(); if (r) r.at = at;
    Object.assign(m, { x, z, yaw, camYaw: yaw, vx: 0, vz: 0, vy: 0, isGrounded: true, active: true, jumpCooldown: 0 }); m.y = m.groundY = this.floor(x, z); this.forget();
  }
  forget() { this.keys = []; this.start = this.save(); }
  /** One frame, as main.js has it: the railway, then OnFoot, then the wall. */
  step(c, camYaw = this.me.camYaw) {
    this.frames++; const { me, city, dt } = this, rail = city.rail, wall = city.district.wall;
    if (this.keys.length >= 480) { this.start = this.half; this.keys = this.keys.slice(240); }
    if (this.keys.length % 240 === 0) { this.half = this.save(); if (!this.keys.length) this.start = this.half; }
    this.keys.push([round(camYaw, 4), c.throttle ? 1 : 0, c.hold ? 1 : 0, c.handbrake ? 1 : 0]); me.camYaw = this.keys.at(-1)[0];
    const x = me.x, z = me.z, y = me.y, g = me.groundY, at = this.where;
    rail?.update(dt, me.x, me.z, me);
    const below = rail?.at ?? null;
    me.update(c, dt, this.camera ?? null, below ? (a, b, r) => rail.solid(a, b, r) : this.solid, this.floor, (a, b) => !below && !!city.district.inWater(a, b), this.clear ?? null);   // camera, clear: only tools/sense/play.mjs sets them
    if (wall && !rail?.at && holdInside(me, wall, 0.5, dt)) this.walled = true;
    const d = Math.hypot(me.x - x, me.z - z); if (d < 1.5) this.metres += d;
    return this.fault(x, y, z, g, at, d);
  }
  /** What is wrong with where you are now, or null. */
  fault(x, y, z, g, at, d) {
    const m = this.me, city = this.city;
    if (![m.x, m.y, m.z, m.vx, m.vz, m.vy].every(Number.isFinite)) return 'not a number';
    if (at !== this.where) return null;
    if (d > 2 && at !== 'car') return 'thrown';
    const wet = m.swimming || m.climb; if (m.climb && m.climb.ey - m.climb.y > 2.2) { m.climb.told ??= this.climbs = (this.climbs ?? 0) + 1; }
    if (!at && !wet && !m.vault && m.isGrounded && m.groundY - g > 0.75 && m.groundY - y > 0.75 && d < 1) return 'lifted by a step in the ground';
    if (!m.climb && !m.vault && !m.swimming && !at && m.y < this.floor(m.x, m.z, y) - 0.6) return 'below the ground';
    if (at) return null;
    if (city.district.wall && city.district.wall.probe(m.x, m.z).d > -0.4) return 'outside the play area';
    if (!m.vault && !m.climb) { for (const b of city.world.nearbyBuildings(m.x, m.z)) if (depthIn(b, m.x, m.z) > 0.05) { if ((b.baseY !== undefined && m.y + 1.7 < b.baseY) || (b.rail && m.y > b.height)) continue; return ++this.inside > 3 ? 'inside something' : null; } }
    this.inside = 0; return null;
  }
  /** Can the player get away from here at all? Pushes sixteen ways, running, and jumping. The furthest any of them came. */
  way(seconds = 1.3, ways = 16) {
    const keep = this.save(), k = [this.keys, this.start, this.half, this.metres]; let best = 0;
    for (const jump of [0, 1]) { for (let i = 0; i < ways && best < 1.5; i++) { this.load(keep); this.keys = []; const a = (i / ways) * TAU; for (let t = 0, n = 0; t < seconds; t += this.dt, n++) this.step({ throttle: 1, hold: true, handbrake: jump && n % 40 < 4 }, a); best = Math.max(best, Math.hypot(this.me.x - keep.x, this.me.z - keep.z)); } }
    this.load(keep); [this.keys, this.start, this.half, this.metres] = k; this.inside = 0; return best;
  }
}

/* --------------------------------------------------------------- the driver */
export class Driver {
  constructor(city) {
    this.city = city; const car = this.car = createCarState();
    car.profile = getVehicleProfile('muscle'); car.assist = HANDLING.gta;
    car.buildings = (x, z) => city.world.nearbyBuildings(x, z); car.obstacles = (x, z) => city.world.nearbyParked(x, z, []);
    this.metres = 0; this.frames = 0; this.keys = [];
  }
  save() { const o = {}; for (const [k, v] of Object.entries(this.car)) if (typeof v === 'number' || typeof v === 'boolean') o[k] = v; else if (Array.isArray(v)) o[k] = [...v]; return o; }
  load(o) { for (const [k, v] of Object.entries(o)) this.car[k] = Array.isArray(v) ? [...v] : v; }
  put(x, z, yaw) { const c = this.car; resetCar(c); Object.assign(c, { x, z, yaw, prevX: x, prevZ: z, prevYaw: yaw, vx: 0, vz: 0 }); c.y = this.city.groundHeightAt(x, z) + 0.62; this.keys = []; this.ground = undefined; }
  /** A frame at 60: pedals, breakables, two physics steps, the wall. `c`: { throttle, brake, steer }. */
  step(c, dt = 1 / 60) {
    this.frames++; const car = this.car, wall = this.city.district.wall;
    if (this.keys.length >= 960) { this.start = this.half; this.keys = this.keys.slice(480); }
    if (this.keys.length % 480 === 0) { this.half = this.save(); if (!this.keys.length) this.start = this.half; }
    c = { throttle: round(c.throttle), brake: round(c.brake), steer: round(c.steer, 3) }; this.keys.push([c.throttle, c.brake, c.steer]);
    const rev = car.gear === 0; car.wantsForward = c.throttle > 0.18; car.wantsReverse = c.brake > 0.18;
    car.throttle += ((rev ? c.brake : c.throttle) - car.throttle) * Math.min(1, dt * 11); car.brake += ((rev ? c.throttle : c.brake) - car.brake) * Math.min(1, dt * 15); car.hand += (0 - car.hand) * Math.min(1, dt * 18);
    car.steerTarget = c.steer; this.city.debris.update(car, dt);
    const g0 = this.ground ?? this.city.groundHeightAt(car.x, car.z, car.y - 0.6); let d = 0;
    for (let i = 0; i < 2; i++) { const x = car.x, z = car.z; stepVehicle(car, STEP); if (wall && holdInside(car, wall, 2.6, STEP)) this.walled = true; d += Math.hypot(car.x - x, car.z - z); }
    if (d < 3) this.metres += d; car.impact *= 0.9; car.hitTag = null; car.hitForce = 0; car.hitRef = null; car.hitAt = null;
    if (![car.x, car.y, car.z, car.vx, car.vz, car.yaw].every(Number.isFinite)) return 'not a number';
    const g = this.ground = this.city.groundHeightAt(car.x, car.z, car.y - 0.6);
    if (d > 3) return 'thrown';
    if (g - g0 > 0.75) return 'lifted by a step in the ground';
    if (car.y < g - 0.5) return 'below the ground';
    if (wall && wall.probe(car.x, car.z).d > -2.4) return 'outside the play area';
    for (const b of this.city.world.nearbyBuildings(car.x, car.z)) if (!(b.baseY !== undefined && car.y + 1.7 < b.baseY) && !(b.rail && car.y - 0.7 > b.height) && depthIn(b, car.x, car.z) > 0.05) return 'inside something';
    if (this.city.district.inWater(car.x, car.z)) return 'in the water';                 // the game drowns it: counted, not a fault
    return null;
  }
  /** Rock it: forward and back on every lock. The furthest any of it came. */
  way(seconds = 3) {
    const keep = this.save(), k = [this.keys, this.start, this.half, this.metres]; let best = 0;
    for (const c of [[0, 1, 0], [1, 0, 0], [0, 1, 1], [0, 1, -1], [1, 0, 1], [1, 0, -1]]) {
      if (best > 3) break; this.load(keep); this.ground = undefined;
      for (let t = 0; t < seconds; t += 1 / 60) this.step({ throttle: c[0], brake: c[1], steer: c[2] });
      best = Math.max(best, Math.hypot(this.car.x - keep.x, this.car.z - keep.z));
    }
    if (best <= 3) { this.load(keep); this.ground = undefined; for (let i = 0; i < 6; i++) for (let t = 0; t < 1.6; t += 1 / 60) this.step({ throttle: i % 2, brake: 1 - (i % 2), steer: i % 2 ? 1 : -1 }); best = Math.max(best, Math.hypot(this.car.x - keep.x, this.car.z - keep.z)); }
    this.load(keep); this.ground = undefined; [this.keys, this.start, this.half, this.metres] = k; return best;
  }
}

/* ------------------------------------------------------------- main.js's own */
/** respawnCar as it stands in main.js, with this car and this city behind it. */
export function respawner(city, car) {
  const t = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), a = t.indexOf('function respawnCar('), b = t.indexOf('\n}\n', a);
  return new Function('districtRef', 'resetCar', 'car', 'groundHeightAt', `let hero = null, spawnSnap = false; const damageModel = { repair() {} }, chase = { snap() {} };\n${t.slice(a, b + 2)}\nreturn respawnCar;`)(city.district, resetCar, car, city.groundHeightAt);
}

/* ---------------------------------------------------------------- the robot */
const BIN = 10, FRAMES = { foot: 4500, car: 3100, ask: 7700 };                     // done per second here, measured
export class Robot {
  constructor(city, { seed = 1 } = {}) {
    this.city = city; this.seed = seed; this.rand = mulberry32(seed); this.walker = new Walker(city); this.driver = new Driver(city);
    this.places = []; this.doors = []; this.spawns = []; this.voids = []; this.exits = 0; this.unreached = []; this.targets = { asked: 0, reached: 0, blocked: 0 };
    this.plan();
  }
  /** The robot's own clock: work done, in seconds of an ordinary machine, so a seed always gets equally far. */
  get work() { return this.walker.frames / FRAMES.foot + this.driver.frames / FRAMES.car + (this.asked ?? 0) / FRAMES.ask; }
  inside(x, z, m = 1) { const w = this.city.district.wall; return w ? w.probe(x, z).d < -m : x > 5 && z > 5 && x < 4195 && z < 2995; }

  /* Everything to visit: ten-metre pieces of road, of pavement, and points on open blocks. */
  plan() {
    const D = this.city.district, open = this.city.world.keptCells, built = (x, z) => !open || open.has(`${Math.floor(x / 256)},${Math.floor(z / 256)}`);
    this.road = []; this.walk = [];
    for (const e of D.graph.edges) { e.bins = []; let left = BIN / 2;
      for (let i = 1; i < e.points.length; i++) { const [ax, az] = e.points[i - 1], [bx, bz] = e.points[i], L = Math.hypot(bx - ax, bz - az); let t = left; for (; t < L; t += BIN) { const x = ax + ((bx - ax) * t) / L, z = az + ((bz - az) * t) / L, b = { x, z, hit: false }; e.bins.push(b); this.road.push(b); } left = t - L; } }
    D.segments.forEach((s) => { if (s.cls === 'freeway' || s.cls === 'ramp') return; const L = Math.hypot(s.bx - s.ax, s.bz - s.az), ux = (s.bx - s.ax) / L, uz = (s.bz - s.az) / L;
      for (let t = BIN / 2; t < L; t += BIN) for (const q of [-1, 1]) { const o = (s.half + 1.9) * q, x = s.ax + ux * t - uz * o, z = s.az + uz * t + ux * o; if (this.inside(x, z) && built(x, z) && D.tarmacDepth(x, z) > 1.2 && !D.inWater(x, z)) this.walk.push({ x, z, hit: false, kind: 'pavement' }); } });
    for (const b of D.blocks) { if (!this.inside(b.x, b.y)) continue; const c = Math.cos(b.angle), n = Math.sin(b.angle);
      for (let u = -b.w / 2 + 6; u < b.w / 2; u += 14) for (let v = -b.h / 2 + 6; v < b.h / 2; v += 14) { const x = b.x + u * c - v * n, z = b.y + u * n + v * c; if (this.inside(x, z) && !D.inWater(x, z)) this.walk.push({ x, z, hit: false, kind: 'ground' }); } }
    /* A point somebody could stand at: not in a wall. The others are not asked for. */
    const all = this.walk.length; this.walk = this.walk.filter((p) => { const [x, z] = this.walker.solid(p.x, p.z, R); return Math.hypot(x - p.x, z - p.z) < 0.02; }); this.built = all - this.walk.length;
    this.grid = new Map(); for (const p of this.walk) { const k = `${Math.floor(p.x / 16)},${Math.floor(p.z / 16)}`; (this.grid.get(k) ?? this.grid.set(k, []).get(k)).push(p); }
    this.roadGrid = new Map(); for (const p of this.road) { const k = `${Math.floor(p.x / 16)},${Math.floor(p.z / 16)}`; (this.roadGrid.get(k) ?? this.roadGrid.set(k, []).get(k)).push(p); }
  }
  near(grid, x, z, r, fn) { const a = Math.floor(x / 16), b = Math.floor(z / 16); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of grid.get(`${a + i},${b + j}`) ?? []) if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) fn(p); }

  /** Write it down once per place: the same kind of thing within 4 m is the same place. */
  note(kind, who, extra = {}) {
    const b = who === this.driver ? who.car : who.me, near = this.places.find((p) => p.kind === kind && Math.hypot(p.x - b.x, p.z - b.z) < 4);
    if (near) { near.seen++; return near; }
    const p = { kind, by: who === this.driver ? 'car' : 'foot', x: round(b.x), z: round(b.z), y: round(b.y), yaw: round(b.camYaw ?? b.yaw), where: this.walker.where, what: solidsAt(this.city, b.x, b.z, who === this.driver ? 2.8 : 0.7), seen: 1, ...extra, start: who.start, keys: [...who.keys] };
    this.places.push(p); return p;
  }

  /* ---------------------------------------------------------------- walking */
  /** Walk to (x, z) as a person would: straight at it, and round what is in the way. True when there. */
  go(x, z, { reach = 0.8, limit = null, run = true, jumps = false, till = null } = {}) {
    const w = this.walker, m = w.me, d0 = Math.hypot(x - m.x, z - m.z); limit ??= 6 + d0 / 1.6;
    let turn = 0, hold = 0, side = this.rand() < 0.5 ? 1 : -1, slow = 0, best = d0, tries = 0, px = m.x, pz = m.z, clock = 0, ax = m.x, az = m.z, still = 0;
    for (let t = 0; t < limit; t += w.dt) {
      const d = Math.hypot(x - m.x, z - m.z); if (d < reach || till?.()) return true;
      if (hold > 0) hold -= w.dt; else turn = 0;
      const bad = w.step({ throttle: 1, hold: run && d > 2, handbrake: jumps && this.rand() < 0.01 }, toward(m.x, m.z, x, z) + turn);
      this.near(this.grid, m.x, m.z, 2.6, (p) => { p.hit = true; });
      if (bad) { this.note(bad, w); if (bad === 'not a number') { w.put(x, z); return false; } }
      if ((clock += w.dt) >= 0.35) { const moved = Math.hypot(m.x - px, m.z - pz); px = m.x; pz = m.z; clock = 0;
        if (moved < 0.35 && !m.climb && !m.swimming) { slow++; tries++; if (tries % 5 === 0) side = -side; turn = side * [0.9, 1.5, 2.2, 1.2, 2.8][tries % 5]; hold = 0.5 + 0.25 * (tries % 4); } else slow = 0;
        if (Math.hypot(m.x - ax, m.z - az) > 1.2) { ax = m.x; az = m.z; still = 0; } else if (!m.swimming) still++;             // not getting anywhere, though it may be dancing about
        if (slow >= 6 || still >= 9) { still = 0; const far = w.way(); if (far < 1) { this.note('stuck', w, { far: round(far) }); return null; } slow = 0; } }
      best = Math.min(best, d);
    }
    return false;
  }
  /** The nearest pavement or ground not yet stood on. */
  next(kinds) {
    const m = this.walker.me; let best = null, bd = Infinity;
    for (const p of this.walk) { if (p.hit || p.gave || (kinds && p.kind !== kinds)) continue; const d = (p.x - m.x) ** 2 + (p.z - m.z) ** 2; if (d < bd) { bd = d; best = p; } }
    return best;
  }
  roam(until, kind = null) {
    const w = this.walker, dts = [1 / 60, 1 / 60, 1 / 30, 1 / 15];
    while (this.work < until) {
      const p = this.next(kind); if (!p) return 'all visited';
      if (Math.hypot(p.x - w.me.x, p.z - w.me.z) > 60) w.put(p.x, p.z, this.rand() * TAU);                  // a taxi: no point walking back over old ground
      w.dt = dts[Math.floor(this.rand() * dts.length)]; this.targets.asked++;
      const ok = this.go(p.x, p.z, { jumps: true });
      if (ok || p.hit) { p.hit = true; this.targets.reached++; continue; }
      if (ok === null) { p.gave = true; w.put(p.x, p.z); continue; }
      /* Not reached in time. Is the point itself a pocket, or only awkward from here? */
      p.gave = true; w.put(p.x, p.z); const far = w.way(2); if (far < 1) { this.note('closed pocket', w, { far: round(far) }); this.targets.blocked++; } else { this.unreached.push([round(p.x, 1), round(p.z, 1)]); }
    }
    return 'time';
  }

  /**
   * Every gap in the city: from each spot close to two solids or more, can you
   * reach open ground? A flood of quarter-metre steps over the game's own
   * solver. What does not get 4 m away is a VOID: nobody walks into it either,
   * so it is counted apart from the places, and `walls` sees whether anything
   * else (getting out of a car, a crash) puts you in one.
   */
  tight(until) {
    const W = this.city.world, w = this.walker, G = 0.25, free = new Map(), fine = new Set(), D = this.city.district; let looked = 0;
    const ok = (i, j) => { const k = i * 1e6 + j; let v = free.get(k); if (v === undefined) { const x = i * G, z = j * G, [a, b] = w.solid(x, z, R); this.asked = (this.asked ?? 0) + 1; v = Math.hypot(a - x, b - z) < 0.004 && this.inside(x, z, 0.5); free.set(k, v); } return v; };
    const boxes = [...new Set([...W.solidsByChunk.values()].flat())]; let n = 0;
    for (const b of boxes) {
      if (++n % 64 === 0 && this.work > until) return (this.tightSeen = { looked, closedVoids: this.voids.length, solids: n, of: boxes.length }), 'time';
      if (free.size > 1.5e6) free.clear();
      const c = Math.cos(b.angle), s = Math.sin(b.angle), near = W.nearbyBuildings(b.x, b.z).filter((q) => q !== b && Math.hypot(q.x - b.x, q.z - b.z) < Math.hypot(q.hw, q.hd) + Math.hypot(b.hw, b.hd) + 2.5);
      const L = 2 * (b.hw + b.hd + 2 * R + 0.2) * 2, put = (t) => { const p = b.hw + R + 0.15, q = b.hd + R + 0.15; t %= L; if (t < 2 * p) return [t - p, -q]; t -= 2 * p; if (t < 2 * q) return [p, t - q]; t -= 2 * q; if (t < 2 * p) return [p - t, q]; return [-p, q - (t - 2 * p)]; };
      for (let t = 0; t < L; t += 0.5) {
        const [u, v] = put(t), x = b.x + u * c - v * s, z = b.z + u * s + v * c; if (!near.some((q) => depthIn(q, x, z) > -1.4) && !W.nearbyParked(x, z, []).some((q) => q.offsets.some((k) => Math.hypot(q.x + Math.cos(q.yaw) * k - x, q.z - Math.sin(q.yaw) * k - z) < q.radius + 1.4))) continue;
        const i = Math.round(x / G), j = Math.round(z / G); if (!ok(i, j) || fine.has(i * 1e6 + j)) continue; looked++;
        const seen = new Set([i * 1e6 + j]), q = [[i, j]]; let out = false;
        for (let h = 0; h < q.length && !out; h++) { const [a, e] = q[h]; for (const [da, de] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const A = a + da, E = e + de, k = A * 1e6 + E; if (seen.has(k) || !ok(A, E)) continue; seen.add(k); q.push([A, E]); if ((A - i) ** 2 + (E - j) ** 2 > 256 || fine.has(k)) { out = true; break; } } }
        if (fine.size > 2e6) fine.clear(); for (const k of seen) fine.add(k); if (out) continue;
        if (D.inWater(x, z)) continue; if (!this.voids.some((v) => Math.hypot(v.x - x, v.z - z) < 3)) this.voids.push({ x: round(x), z: round(z), room: round(seen.size * G * G, 1), what: nameOf(b) });
      }
    }
    this.tightSeen = { looked, closedVoids: this.voids.length, solids: n, of: boxes.length }; return 'all visited';
  }
  /** Is there a wall between two points? The solid that is, or null. */
  between(ax, az, bx, bz, y) { const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(L / 0.05)); for (const b of this.city.world.nearbyBuildings(ax, az)) { if ((b.baseY !== undefined && y + 1.7 < b.baseY) || (b.rail && y > b.height)) continue; for (let i = 1; i < n; i++) if (depthIn(b, ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n) > 0.02) return b; } return null; }
  /** Every wall: parked hard against it, F; and, for the thin ones, driven at. */
  walls(until) {
    const d = this.driver, car = d.car, w = this.walker, all = [...new Set([...this.city.world.solidsByChunk.values()].flat())]; this.wallsTried = { parked: 0, rammed: 0, solids: 0, of: all.length };
    for (const b of all) {
      if (this.work > until) return 'time'; this.wallsTried.solids++; if (b.baseY > 1) continue;
      for (const [side, long] of [[0, b.hw], [1, b.hd], [2, b.hw], [3, b.hd]]) {
        if (long < 1.2) continue; const a = b.angle + (side * Math.PI) / 2, reach = side % 2 ? b.hw : b.hd, out = [Math.sin(a), -Math.cos(a)], t = (this.rand() * 2 - 1) * (long - 1), x = b.x + Math.cos(a) * t + out[0] * (reach + 1.1), z = b.z + Math.sin(a) * t + out[1] * (reach + 1.1);
        const free = (q, r, g) => this.inside(q, r, 3) && !this.city.district.inWater(q, r) && !solidsAt(this.city, q, r, g).length;
        if (free(x, z, 0.9)) for (const turn of [0, Math.PI]) { d.put(x, z, -a + turn); d.ground = undefined; for (let i = 0; i < 12; i++) d.step({ throttle: 0, brake: 0, steer: 0 }); if (Math.hypot(car.x - x, car.z - z) > 1 || solidsAt(this.city, car.x, car.z, 0.8).length) break; this.wallsTried.parked++; if (!this.getOut()) continue; const hit = this.between(car.x, car.z, ...this.outAt, car.y); if (hit) this.note('got out through a wall', w, { through: nameOf(hit), car: d.save() }); }
        if (reach > 0.6) continue; const rx = x + out[0] * 7, rz = z + out[1] * 7; if (!free(rx, rz, 2.2)) continue;
        for (const v of [15, 35, 60]) { d.put(rx, rz, toward(0, 0, -out[0], -out[1])); d.ground = undefined; car.vx = -out[0] * v; car.vz = -out[1] * v; car.fwdSpeed = car.speed = v; this.wallsTried.rammed++; for (let i = 0; i < 45; i++) { const bad = d.step({ throttle: 1, brake: 0, steer: 0 }); if (bad === 'in the water') break; if (bad) this.note(bad, d); } const h = (car.x - b.x) * out[0] + (car.z - b.z) * out[1], u = (car.x - b.x) * Math.cos(a) + (car.z - b.z) * Math.sin(a); if (Math.abs(u) < long && h < -0.2) this.note('drove through a wall', d, { through: nameOf(b) }); }
      }
    }
    return 'all visited';
  }
  /** Over and under the decks, and along what is hung on them: each parapet walked at from both sides. */
  decks(every = 1) {
    const w = this.walker; this.crossed = 0; w.dt = 1 / 60; let n = 0;
    for (const b of new Set([...this.city.world.solidsByChunk.values()].flat())) { if (b.baseY === undefined || !this.inside(b.x, b.z) || n++ % every) continue; const a = b.hw < b.hd ? b.angle : b.angle + Math.PI / 2, t = Math.min(b.hw, b.hd) + 5;
      for (const q of [-1, 1]) { const x = b.x + Math.cos(a) * t * q, z = b.z + Math.sin(a) * t * q; if (!this.inside(x, z)) continue; w.put(x, z); this.crossed++; if (this.go(2 * b.x - x, 2 * b.z - z, { limit: 5 }) === false && w.me.y + 1.7 < b.baseY && !w.me.swimming && depthIn(b, w.me.x, w.me.z) > -0.7 && this.city.world.nearbyBuildings(w.me.x, w.me.z).every((q) => depthIn(q, w.me.x, w.me.z) < -0.6 || w.me.y + 1.7 < q.baseY)) this.note('held by a parapet overhead', w); } }
  }
  /** Into the water from the shore and out again. */
  swim(count = 60) {
    const w = this.walker, D = this.city.district, wet = []; this.swims = { tried: 0, out: 0 };
    for (const p of this.walk) for (let a = 0; a < TAU; a += TAU / 8) { const x = p.x + Math.cos(a) * 22, z = p.z + Math.sin(a) * 22; if (this.inside(x, z) && D.inWater(x, z)) { wet.push([p, x, z]); break; } }
    for (let i = 0; i < Math.min(count, wet.length); i++) { const [p, x, z] = wet[Math.floor((i * wet.length) / Math.min(count, wet.length))]; w.dt = 1 / 60; w.put(p.x, p.z); this.go(x, z, { limit: 25 }); this.swims.tried++; if (!w.me.swimming) { w.put(x, z); for (let k = 0; k < 30; k++) w.step({}); } if (this.go(p.x, p.z, { limit: 60 })) this.swims.out++; else this.note('not out of the water', w); }
  }

  /* --------------------------------------------------------------- doorways */
  door(name, ok, x, z, why = '') { this.doors.push({ name, ok: !!ok, x: round(x), z: round(z), why }); if (!ok) this.note(`doorway not passed: ${name}`, this.walker); }
  stores(quick = false) {
    const w = this.walker;
    for (const s of this.city.stores.list) {
      const at = (lx, lz) => S.toWorld(s, lx, lz), inside = () => { const [a, b] = S.toLocal(s, w.me.x, w.me.z); return Math.abs(a) < S.HW && Math.abs(b) < S.HD; };
      for (const dt of [1 / 60, 1 / 15]) for (const off of quick ? [0] : [-0.7, 0, 0.7]) {
        w.dt = dt; const [x, z] = at(off * 3, S.HD + 4.5); w.put(x, z);
        const into = this.go(...at(off, S.HD - 1.2), { limit: 8, reach: 0.5, run: dt > 0.05 }) && inside(); this.door(`${s.name} in`, into, x, z); if (!into) continue;
        const till = this.go(...at(S.TILL.x + 1.0, S.TILL.z), { limit: 14, reach: 0.4 }); this.door(`${s.name} to the till`, till, ...at(S.TILL.x + 1, S.TILL.z));
        for (let i = 0; i < 10; i++) this.go(...at((this.rand() * 2 - 1) * (S.HW - 0.8), (this.rand() * 2 - 1) * (S.HD - 0.8)), { limit: 5, reach: 0.4, jumps: true });
        const out = this.go(...at(0, S.HD - 1), { limit: 25, reach: 0.4 }) && this.go(...at(0, S.HD + 3), { limit: 8 }) && !inside(); this.door(`${s.name} out`, out, ...at(0, S.HD));
      }
    }
    const g = this.city.showroom, G = (lx, lz) => g.toWorld(lx, lz); w.dt = 1 / 60;
    for (const s of [-1, 1]) { w.put(...G(s * 24, 0)); this.door(`garage on foot ${s < 0 ? 'west' : 'east'}`, this.go(...G(-s * 22, 0), { limit: 30 }), ...G(s * 17, 0)); }
    w.put(...G(0, 0)); for (let i = 0; i < 40; i++) this.go(...G((this.rand() * 2 - 1) * 16, (this.rand() * 2 - 1) * 10), { limit: 5, jumps: true });
    this.door('garage out after wandering', this.go(...G(0, 0), { limit: 20 }) && this.go(...G(22, 0), { limit: 20 }), ...G(17, 0));
    const d = this.driver; for (const s of [-1, 1]) { const [x, z] = G(s * 26, 0); d.put(x, z, -g.angle + (s > 0 ? Math.PI : 0)); let bad = null, t = 0; const [ex, ez] = G(-s * 23, 0); for (; t < 14 && Math.hypot(d.car.x - ex, d.car.z - ez) > 3; t += 1 / 60) bad = this.steer(ex, ez, 6) ?? bad; if (bad) this.note(bad, d); this.doors.push({ name: `garage by car ${s < 0 ? 'west' : 'east'}`, ok: t < 14, x: round(x), z: round(z), why: '' }); if (t >= 14) this.note('doorway not passed: garage by car', d); }
  }

  /* -------------------------------------------------------------- the railway */
  railway() {
    const r = this.city.rail, w = this.walker, m = w.me; if (!r?.frame) return; w.dt = 1 / 60;
    const F = (fr) => (u, v) => P.out(fr, u, v), el = F(r.places.el.frame), sands = F(r.places.sands.frame), ask = (name, ok, p) => { this.door(name, ok, ...p); return ok; };
    const path = (f, list, o) => list.every(([u, v]) => this.go(...f(u, v), { reach: 0.35, limit: 45, ...o }));
    const wait = (fn, max = 300) => { for (let t = 0; t < max; t += w.dt) { if (fn()) return true; const bad = w.step({}, m.camYaw); if (bad) this.note(bad, w); } return false; };
    const wander = (f, a, b, c, d, n) => { for (let i = 0; i < n; i++) { const was = r.at; this.go(...f(a + this.rand() * (b - a), c + this.rand() * (d - c)), { limit: 6, jumps: true }); if (r.at !== was) return false; if (![m.x, m.y, m.z].every(Number.isFinite)) return false; } return true; };
    // Little Tokyo, up the flight, all over the platform and down again
    w.put(...el(81, -7.1)); ask('Little Tokyo stairs up', path(el, [[76, -7.1], [64.3, -7.1], [64.3, -3.5]]) && r.at === 'el', el(77, -7));
    wander(el, P.EL.u0, P.EL.u1, -5.1, P.EL.v1 - 0.3, 40);
    w.put(...el(70, -3), 0, 'el');                                    // a train may have taken the wanderer in
    ask('Little Tokyo stairs down', path(el, [[64.3, -3.2], [64.3, -7.1], [80, -7.1]]) && !r.at, el(77, -7));
    // by train to the sands
    w.put(...el(81, -7.1)); path(el, [[76, -7.1], [64.3, -7.1], [64.3, -3]]);
    const board = (t, stop, f, way) => {                      // walk to the nearest door while it stands open; true when aboard
      if (!wait(() => t.now.at === stop && t.now.doors > 0.9 && t.now.left > 7)) return false;
      const e = r.place.edges.find((q) => q.sv === t.id && q.stop === stop), [u] = P.into(r.place.frame, m.x, m.z), d = t.doors.map((q) => t.now.s + q + e.u0).filter(way).sort((i, j) => Math.abs(i - u) - Math.abs(j - u))[0];
      return (path(f, [[d, e.v - 0.9], [d, e.v + 0.6]], { limit: 8, till: () => r.at === 'car' }), r.at === 'car');
    };
    const t = r.by.local; ask('Harbour Line door, walking on', board(t, 0, el, () => true), el(67, -1));
    if (r.at === 'car') {                                            // all along the train while it runs
      for (let i = 0; i < 16; i++) { const [x, z] = P.out(r.ride.poses[r.car], (this.rand() * 2 - 1) * 9, (this.rand() * 2 - 1) * 0.5); this.go(x, z, { limit: 2, run: false }); if (r.at !== 'car') break; }
      ask('Harbour Line door, getting off', wait(() => r.at === 'car' && t.now.at === 1 && r.offer(m)?.do === 'alight') && r.use(m) && r.at === 'sands', sands(-40, -4));
    }
    // the terminus: gates, steps, forecourt, path, sand and back
    w.put(...sands(24, 3)); ask('Halstead Sands, up the steps', path(sands, [[16, 3], [8, 3.25]]) && r.at === 'sands', sands(17, 3));
    for (let i = 0; i < P.SANDS.gates.n; i++) { const v = P.SANDS.gates.v0 + (i + 0.5) * P.SANDS.gates.pitch; ask(`gate ${i + 1} in`, path(sands, [[7.5, v], [1.5, v]], { run: false }), sands(4.5, v)); ask(`gate ${i + 1} out`, path(sands, [[1.5, v], [7.5, v]], { run: false }), sands(4.5, v)); }
    path(sands, [[1.5, 3.25], [-1.5, -6]]); ask('land platform to its end', path(sands, [[-1.5, -5], [-50, -5], [-100, -5]]), sands(-100, -5)); wander(sands, P.SANDS.u0, -3, P.SANDS.land[0], P.SANDS.land[1], 30); w.put(...sands(-60, -5), 0, 'sands');
    ask('land platform back', path(sands, [[-1.5, -5]]), sands(-1.5, -5)); ask('island platform to its end', path(sands, [[-1.5, 5], [-50, 5], [-100, 5]]), sands(-100, 5)); wander(sands, P.SANDS.u0, -3, P.SANDS.island[0], P.SANDS.island[1], 30); w.put(...sands(-60, 5), 0, 'sands');
    ask('back to the concourse', path(sands, [[-1.5, 5], [1.5, 3.25], [7.5, 3.25]]), sands(3, 3)); wander(sands, 6, 13.5, P.SANDS.v0, P.SANDS.v1, 20);
    ask('Halstead Sands, down the steps', path(sands, [[12, 3.25], [22, 3]]) && !r.at, sands(17, 3));
    for (const [u, v] of [[29, 10], [29, 40], [29, 60], [-60, 70], [60, 60], [90, 60], [-110, 80], [29, 60], [29, 20], [44, -15], [24, -15], [24, 22]]) ask(`beach side ${u}, ${v}`, this.go(...sands(u, v), { limit: 60 }), sands(u, v));
    // the metro: down each way, all over the hall, ride, and up
    for (const s of r.stations) {
      const way = F(s.way), hall = F(r.places[`hall${s.id}`].frame), here = `hall${s.id}`, q = r.by.metro;
      w.put(...way(-2.5, 0)); path(way, [[-1, 0], [3, 0], [7.9, 0]], { run: false, limit: 12, till: () => r.at === here }); if (!ask(`${s.name} metro stairs down`, r.at === here, way(0, 0))) continue;
      ask(`${s.name} hall, wall to wall`, path(hall, [[-48, 2.5], [48, 2.5], [0, 2.2]]), hall(0, 2));
      wander(hall, -P.HALL.hx, P.HALL.hx, 0.4, P.HALL.edge - 0.3, 40); w.put(...hall(0, 2.2), 0, here);
      if (ask(`${s.name} metro door, walking on`, board(q, r.place.stop, hall, (k) => Math.abs(k) < 46 && !P.COLUMNS.some((c) => Math.abs(c - k) < 1)), hall(0, P.HALL.edge))) {
        const from = q.now.at; wait(() => q.now.at !== from && q.now.at < 0); ask(`${s.name} metro, getting off at the next stop`, wait(() => r.offer(m)?.do === 'alight') && r.use(m) && r.at !== 'car' && r.at !== here, hall(0, P.HALL.edge)); }
      w.put(...hall(0, 2.2), 0, here); path(hall, [[0, 0.4], [0, -8]], { run: false, limit: 12, till: () => r.at === null }); ask(`${s.name} metro stairs up`, r.at === null && this.go(...way(-6, 0), { limit: 8 }), way(-1.6, 0));
    }
  }

  /* ----------------------------------------------------------------- driving */
  steer(tx, tz, speed) {
    const c = this.driver.car, a = wrap(toward(c.x, c.z, tx, tz) - c.yaw), v = c.fwdSpeed;
    return this.driver.step({ throttle: Math.max(0, Math.min(1, (speed - v) * 0.4)), brake: v > speed + 2 ? Math.min(1, (v - speed) * 0.25) : 0, steer: Math.max(-1, Math.min(1, a * 2.2)) });
  }
  /** An edge's driving line from `from`: a lane to the right of the centre, as respawnCar keeps it. */
  lane(e, from) {
    const p = e.a === from ? e.points : [...e.points].reverse(), off = Math.min(6.5, (e.width || 26) * 0.22), o = [];
    for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dz = p[i][1] - p[i - 1][1], L = Math.hypot(dx, dz) || 1, n = Math.max(1, Math.round(L / 6)); for (let k = 0; k < n; k++) o.push([p[i - 1][0] + (dx * k) / n - (dz / L) * off, p[i - 1][1] + (dz * k) / n + (dx / L) * off]); }
    const [ax, az] = p.at(-2), [bx, bz] = p.at(-1), L = Math.hypot(bx - ax, bz - az) || 1; o.push([bx - ((bz - az) / L) * off, bz + ((bx - ax) / L) * off]); return o;
  }
  drive(until) {
    const G = this.city.district.graph, d = this.driver, car = d.car, at = new Map(G.nodes.map((n) => [n.id, []])); for (const e of G.edges) { at.get(e.a).push(e); at.get(e.b).push(e); }
    const left = (e) => !e.gave && e.bins.some((b) => !b.hit); let node = null, plan = [];
    while (this.work < until) {
      if (!plan.length) {                                                          // the nearest edge with road left on it, through the graph
        const from = new Map([[node, null]]), q = [node]; let goal = null;
        if (node !== null) while (q.length && !goal) { const n = q.shift(); for (const e of at.get(n)) { if (left(e)) { goal = [n, e]; break; } const o = e.a === n ? e.b : e.a; if (!from.has(o) && !e.gave) { from.set(o, [n, e]); q.push(o); } } }
        if (goal && from.size < 60) { plan = [[goal[0], goal[1]]]; for (let k = from.get(goal[0]); k; k = from.get(k[0])) plan.unshift(k); }
        else { const e = G.edges.find(left); if (!e) return 'all visited'; node = e.a; const l = this.lane(e, node), i = Math.min(1, l.length - 2); d.put(l[i][0], l[i][1], toward(...l[i], ...l[i + 1])); plan = [[node, e]]; }
      }
      const [n, e] = plan.shift(), line = this.lane(e, n); node = e.a === n ? e.b : e.a;
      if (!this.follow(line, plan[0] ? this.lane(plan[0][1], node)[0] : null)) { e.gave = true; plan = []; node = null; }
      if (this.rand() < 0.5) this.getOut();
    }
    return 'time';
  }
  /** Off the road: across blocks, through yards and parks, flat out, at whatever is there. */
  careless(until) {
    const d = this.driver, car = d.car, dry = this.walk.filter((p) => { const g = [p.x, p.z]; return !solidsAt(this.city, ...g, 2.4).length; }); this.crashes = 0; if (!dry.length) return;
    while (this.work < until) {
      const a = dry[Math.floor(this.rand() * dry.length)]; let b = null; for (let i = 0; i < 60 && !b; i++) { const q = dry[Math.floor(this.rand() * dry.length)], L = Math.hypot(q.x - a.x, q.z - a.z); if (L > 25 && L < 160) b = q; } if (!b) continue;
      d.put(a.x, a.z, toward(a.x, a.z, b.x, b.z)); d.ground = undefined; const speed = 8 + this.rand() * 45; let slow = 0, px = car.x, pz = car.z, tries = 0; this.crashes++;
      if (this.rand() < 0.5) { car.vx = Math.cos(car.yaw) * speed; car.vz = -Math.sin(car.yaw) * speed; car.fwdSpeed = car.speed = speed; }
      for (let k = 0; k < 60 * 18 && Math.hypot(b.x - car.x, b.z - car.z) > 6; k++) {
        const bad = this.steer(b.x, b.z, speed); if (bad === 'in the water') { this.drowned = (this.drowned ?? 0) + 1; break; } if (bad) { this.note(bad, d); if (bad !== 'lifted by a step in the ground') break; }
        if (k % 30 === 29) { slow = Math.hypot(car.x - px, car.z - pz) < 0.4 ? slow + 1 : 0; px = car.x; pz = car.z; if (slow >= 3) { slow = 0; const far = d.way(); if (far < 3) { this.note('stuck', d, { far: round(far) }); break; } this.getOut(); if (++tries > 2) break; for (let t = 0; t < 1.5; t += 1 / 60) d.step({ throttle: 0, brake: 1, steer: this.rand() * 2 - 1 }); } }
      }
    }
  }
  follow(line, then) {
    const d = this.driver, car = d.car; let i = 0, slow = 0, tries = 0, px = car.x, pz = car.z;
    for (let k = 0; k < 60 * (30 + line.length * 1.5); k++) {                // a point every 6 m, at 4 m/s
      while (i < line.length - 1 && Math.hypot(line[i][0] - car.x, line[i][1] - car.z) < 7) i++;
      const last = i === line.length - 1, [tx, tz] = line[i]; if (last && Math.hypot(tx - car.x, tz - car.z) < 8) return true;
      const a = Math.abs(wrap(toward(car.x, car.z, tx, tz) - car.yaw)), left = Math.hypot(line.at(-1)[0] - car.x, line.at(-1)[1] - car.z);
      const bad = this.steer(tx, tz, a > 0.5 ? 5 : Math.min(17, 6 + left * 0.35)); this.near(this.roadGrid, car.x, car.z, 13, (b) => { b.hit = true; });
      if (bad) { this.note(bad, d); if (bad !== 'lifted by a step in the ground') return false; }
      if (k % 30 === 29) { const m = Math.hypot(car.x - px, car.z - pz); px = car.x; pz = car.z; if (m < 0.4) slow++; else slow = 0;
        if (slow >= 4) { slow = 0; const far = d.way(); if (far < 3) { this.note('stuck', d, { far: round(far) }); return false; }
          if (++tries > 3) { this.note('road blocked', d); return false; }
          for (let t = 0; t < 1.8; t += 1 / 60) this.driver.step({ throttle: 0, brake: 1, steer: tries % 2 ? 0.7 : -0.7 }); for (let t = 0; t < 1.4; t += 1 / 60) this.driver.step({ throttle: 1, brake: 0, steer: tries % 2 ? -0.8 : 0.8 }); } }
    }
    this.note('road blocked', d); return false;
  }
  /** F, where the car is now: the game's own way out, and whether you can walk on from there. */
  getOut(by = 'getting out of the car') {
    const w = this.walker, c = this.driver.car, D = this.city.district; if (this.city.rail) this.city.rail.at = null; w.dt = 1 / 60;
    const out = w.me.exit(c, (x, z, y) => Math.max(D.elevationAt(x, z, y) ?? 0, this.city.groundHeightAt(x, z, y)), w.solid, (x, z) => !D.inWater(x, z)); this.exits++;
    this.outAt = [w.me.x, w.me.z]; w.keys = []; w.start = w.half = w.save(); if (!out) { this.note(`${by}: refused`, w); return false; }
    for (let i = 0; i < 6; i++) { const bad = w.step({}, w.me.camYaw); if (bad) this.note(`${by}: ${bad}`, w); }
    const far = w.way(1.2); if (far < 1) { this.note(`${by}: stuck`, w, { far: round(far) }); return false; } return true;
  }

  /* ------------------------------------------------------- where the game puts you */
  spawn(name, x, z, yaw) {
    const d = this.driver; if (yaw !== null) d.put(x, z, yaw); const c = d.car, x0 = c.x, z0 = c.z, n0 = this.places.length;
    d.start = d.half = d.save(); d.keys = []; d.ground = undefined; for (let i = 0; i < 20; i++) { const bad = d.step({ throttle: 0, brake: 0, steer: 0 }); if (bad) this.note(`spawn blocked (${name}): ${bad}`, d); }
    const pushed = Math.hypot(c.x - x0, c.z - z0); if (pushed > 0.6) this.note(`spawn blocked (${name}): pushed ${round(pushed, 1)} m`, d);
    const far = d.way(); if (far < 3) this.note(`spawn blocked (${name}): cannot drive off`, d, { far: round(far) }); this.getOut(`spawn (${name})`);
    this.spawns.push({ name, ok: this.places.length === n0, x: round(x0), z: round(z0) });
  }
  spawnPoints(every = 1) {
    const D = this.city.district, d = this.driver, again = respawner(this.city, d.car);
    this.spawn('start of the game', 2354, 1408, -Math.PI / 2);
    for (const p of D.places) { if (!['hosp', 'police'].includes(p.type) || !this.inside(p.x, p.y)) continue; again(p.x, p.y + 12); this.spawn(`waking at ${p.name}`, 0, 0, null); }
    for (const [k, l] of Object.entries(LANDMARKS)) if (!D.wall || D.wall.contains(l.x, l.z)) this.spawn(`/tp ${k}`, l.x, l.z, l.yaw);
    let k = 0; for (const n of D.graph.nodes) { if (!['cross', 'tee'].includes(n.kind) || k++ % every) continue; again(n.x, n.y); this.spawn('respawn at a junction', 0, 0, null); }
    for (const s of this.city.stores.list) { const [x, z] = S.toWorld(s, S.GETAWAY.x, S.GETAWAY.z); this.spawn(`the getaway car at ${s.name}`, x, z, s.yaw(0)); }
  }

  /* ------------------------------------------------------------------ the end */
  /** Again from the saved state with the same keys, and then harder: 32 ways for 3 s, at three frame rates. */
  replay(p) {
    if (p.kind === 'got out through a wall') { const d = this.driver; d.load(p.car); this.getOut(); const b = this.between(d.car.x, d.car.z, ...this.outAt, d.car.y); return { seen: b && p.kind, far: 0, at: this.outAt.map((v) => round(v)), ok: !!b }; }
    if (p.kind === 'drove through a wall') { const d = this.driver; d.load(p.start); d.ground = undefined; for (const [throttle, brake, steer] of p.keys) d.step({ throttle, brake, steer }); const ok = Math.hypot(d.car.x - p.x, d.car.z - p.z) < 0.5; return { seen: ok && p.kind, far: 0, at: [round(d.car.x), round(d.car.z)], ok }; }
    if (p.by === 'car') { const d = this.driver; d.load(p.start); d.ground = undefined; d.keys = []; let seen = null; for (const [throttle, brake, steer] of p.keys) seen = d.step({ throttle, brake, steer }) ?? seen; const far = d.way(5); return { seen, far: round(far), at: [round(d.car.x), round(d.car.z)], ok: /stuck|cannot drive/.test(p.kind) ? far < 3 : /road blocked|not passed|pushed/.test(p.kind) ? Math.hypot(d.car.x - p.x, d.car.z - p.z) < 1.5 : p.kind.endsWith(seen ?? '-') }; }
    const w = this.walker; w.load(p.start); w.keys = []; w.inside = 0; let seen = null; for (const [a, t, h, j] of p.keys) seen = w.step({ throttle: t, hold: !!h, handbrake: j }, a) ?? seen;
    const at = [round(w.me.x), round(w.me.z)], here = w.save(); let far = 0; for (const dt of [1 / 60, 1 / 30, 1 / 15]) { w.load({ ...here, dt }); far = Math.max(far, w.way(3, 32)); } w.load(here);
    return { seen, far: round(far), at, ok: /stuck|pocket/.test(p.kind) ? far < 1 : /not passed|refused|held by/.test(p.kind) ? Math.hypot(at[0] - p.x, at[1] - p.z) < 1 : p.kind.endsWith(seen ?? '-') };
  }
  confirm() { for (const p of this.places) p.again = this.replay(p); return this.places.filter((p) => p.again.ok); }
  report() {
    const share = (l) => ({ of: l.length * BIN, visited: l.filter((p) => p.hit).length * BIN, share: round(l.filter((p) => p.hit).length / (l.length || 1), 3) }), kind = (k) => { const l = this.walk.filter((p) => p.kind === k), h = l.filter((p) => p.hit).length; return { points: l.length, stood: h, share: round(h / (l.length || 1), 3) }; };
    return { seed: this.seed, driven: Math.round(this.driver.metres), walked: Math.round(this.walker.metres), road: share(this.road), pavement: kind('pavement'), ground: kind('ground'), pointsInsideSolids: this.built, tight: this.tightSeen ?? null, walls: this.wallsTried ?? null, crossed: this.crossed ?? null, highClimbsOutOfWater: this.walker.climbs ?? 0, swims: this.swims ?? null, targets: this.targets, unreached: this.unreached.length,
      doors: { tried: this.doors.length, passed: this.doors.filter((q) => q.ok).length }, spawns: { tried: this.spawns.length, clear: this.spawns.filter((q) => q.ok).length }, exits: this.exits, crossCountryRuns: this.crashes ?? 0, ranIntoWater: this.drowned ?? 0, places: this.places.length };
  }
}

/* ------------------------------------------------------------------ by hand */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true])), t0 = Date.now(), sec = () => ((Date.now() - t0) / 1000).toFixed(0) + ' s';
  const minutes = +(arg.minutes ?? 1), only = arg.only ? String(arg.only).split(',') : ['spawn', 'doors', 'rail', 'decks', 'drive', 'careless', 'walk', 'walls', 'tight', 'swim']
  console.info = () => {};
  const city = await buildCity({ full: !!arg.full }), bot = new Robot(city, { seed: +(arg.seed ?? 1) }), show = (p) => console.log(`  ${p.kind}  [${p.by}]  x ${p.x}  z ${p.z}  y ${p.y}  heading ${p.yaw}  seen ${p.seen}${p.far !== undefined ? `  got ${p.far} m` : ''}${p.again ? `  replay ${p.again.ok ? 'YES' : 'no'} (${p.again.far} m, ${p.again.seen ?? '-'})` : ''}\n      ${p.what.map((q) => `${q.what} ${q.size.join('x')} at ${q.at} (${round(q.d)})`).join('; ')}`);
  console.log(`city: ${[...city.world.solidsByChunk.values()].filter((l) => l.length).length} chunks with solids in them, built in ${sec()}`);
  if (arg.replay) { bot.places = JSON.parse(readFileSync(arg.replay)).places; bot.confirm(); bot.places.forEach(show); process.exit(0); }
  const end = minutes * 60; let how = {};
  /* Each part gets a share of what is left, so the default stays near a minute after the build; one with a natural end stops there. */
  const share = { drive: 0.35, careless: 0.25, walk: 0.45, walls: 0.5, tight: 1 }, left = (k) => { const later = only.slice(only.indexOf(k) + 1).some((q) => q in share); return bot.work + Math.max(5, (end - bot.work) * (later ? share[k] : 1)); };
  const part = { spawn: () => bot.spawnPoints(minutes < 3 ? 12 : 1), doors: () => bot.stores(minutes < 3), rail: () => bot.railway(), decks: () => bot.decks(minutes < 3 ? 12 : 1), drive: () => bot.drive(left('drive')), careless: () => bot.careless(left('careless')), walk: () => bot.roam(left('walk')), walls: () => bot.walls(left('walls')), tight: () => bot.tight(left('tight')), swim: () => bot.swim(minutes < 3 ? 10 : 60) };
  for (const k of only) { how[k] = part[k]() ?? 'done'; console.log(`${k}: ${how[k]}, ${sec()}`); }
  const r = bot.report(); r.confirmed = bot.confirm().length; console.log(JSON.stringify(r, null, 1));
  for (const q of bot.doors) if (!q.ok) console.log(`  door failed: ${q.name} at ${q.x}, ${q.z}`);
  bot.places.forEach(show); console.log(`done in ${sec()}, ${(process.memoryUsage().rss / 1e6).toFixed(0)} MB`);
  if (arg.out) writeFileSync(arg.out, JSON.stringify({ report: r, doors: bot.doors, spawns: bot.spawns, voids: bot.voids, unreached: bot.unreached, places: bot.places }));
  process.exit(0);
}
