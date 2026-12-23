import { thingAt } from '../world/footThings.js';
import { StreetCast } from './streetCast.js';
import * as THREE from 'three';
import { FigureFleet, FOOT_DROP } from '../world/figure.js';
import { CYCLE, signalState } from '../world/signals.js';
import { groundHeightAt } from '../world/metrics.js';

/**
 * People on the pavements.
 *
 * They exist for three reasons: a city with no one in it reads as a model, the
 * pavements built last round had nothing standing on them, and the wanted
 * system shipped with a `person` crime that nothing could ever commit -- the
 * only people in the world were on a beach with no collision bodies.
 *
 * Streamed like traffic: assigned to a graph edge near the player, walked
 * along the kerb line, recycled when they fall behind.
 */

const COUNT = 320;   // Phase 4: 320 downtown; spawn radius keeps them where the camera is
const SPAWN_MIN = 22, SPAWN_MAX = 150, DESPAWN = 200;
const WALK_R = 70;      // on foot three in four are put down this close: with 80 people over 150 m there was nobody within 15 m of you

const SKIN = [0xf0c8a0, 0xd9a173, 0xa8724a, 0x7a4f33, 0x5a3a26];
const WEAR = [0x2b3444, 0x6a3f38, 0x2f5d4a, 0x7a6a48, 0x4a3f5e, 0x8a3a3a, 0x35485e, 0xa8a29a,
  0xc94a3a, 0xe0b23a, 0x2e7fb8, 0xd8d3c8, 0x6a9a4a, 0x8a4a9a, 0xe07a3a, 0x1f1f24];   // real clothes: reds, mustard, blues, white
// trousers: denim, black, khaki, grey -- deliberately duller than the tops
const TROUSERS = [0x2a3550, 0x1d1f24, 0x6b6045, 0x3b3f47, 0x27303d];

const NONE = [];

export class Crowd {
  constructor(scene, district, count = COUNT) {
    this.district = district;
    this.edges = district.graph.edges.filter(
      (e) => e.class !== 'freeway' && e.class !== 'ramp' && (e.length || 0) > 40,
    );
    /* Spawning picks from the edges NEAR you (2026-09-23). It drew from all
       of them, and the 22-150 m ring is ~0.3% of the district: most of the
       40 tries per person per frame missed, and every non-live person
       retried every frame -- the crowd's largest cost in the profile while it
       filled. Each edge's bounds are measured once; the near list is rebuilt
       after 25 m of travel. */
    for (const e of this.edges) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const [x, z] of e.points) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      e._bb = [x0, z0, x1, z1];
    }
    this.nearEdges = [];
    this._nearAt = { x: Infinity, z: Infinity };
    this.people = [];
    this.rand = mulberry(9137);

    this.scene = scene;
    this.fleet = new FigureFleet(scene, count, { shadows: true, umbrellas: true });   // umbrellas open with the rain (world/umbrellas.js)
    for (let i = 0; i < count; i++) {
      this.fleet.colour(i, WEAR[i % WEAR.length], SKIN[(i * 3) % SKIN.length], TROUSERS[(i * 7) % TROUSERS.length]);
      this.people.push({ live: false, x: 0, z: 0, yaw: 0, speed: 0, phase: 0, down: 0,
                         height: 0.94 + this.rand() * 0.14 });
    }
    this.fleet.flush();
    this.bodies = null;      // game/streetPeople.js, once main has loaded it: real bodies instead of the figures
    this.clock = 0;
    // junction nodes (degree >= 3): people gather at their kerbs and cross in waves
    const deg = new Map();
    for (const e of district.graph.edges) for (const id of [e.a, e.b]) deg.set(id, (deg.get(id) || 0) + 1);
    this.junctions = new Map(district.graph.nodes.filter((n) => (deg.get(n.id) || 0) >= 3).map((n) => [n.id, n]));
  }

  /**
   * Buildings within a few steps of (x, z). The pavement line is 2.4 m off the
   * kerb wherever the plan puts it, and in Little Tokyo a wall often stands
   * there: people walked through shopfronts. `solids(x, z)` is main's
   * world.nearbyBuildings; without it (tests, race) nothing is in the way.
   */
  #walls(x, z) {
    return this.solids ? this.solids(x, z).filter((b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(b.hw, b.hd) + 6) : [];
  }

  /** The captured people take over from the built figures; the fleet stays for its umbrellas and as the list of who is where. */
  wear(bodies) {
    this.bodies = bodies;
    this.fleet.bare();
    for (let i = 0; i < this.people.length; i++) if (this.people[i].live) bodies.arrive(i, this.people[i]);
  }

  /** No captured people (`?figures`, or the files did not come): the nearest six wear the rigged characters, as before. */
  startCast() { this.cast ??= new StreetCast(this.scene); }

  #hide(i) { this.fleet.hide(i); this.bodies?.hide(i); }
  /** Slot i has got into a car. */
  gone(i) { this.#hide(i); this.people[i].met = false; }

  #write(i, p, dt, state) {
    const lift = this.district?.elevationAt?.(p.x, p.z) ?? 0;   // bridge pavements
    // lift by FOOT_DROP or they hover 11.5 cm above the pavement
    const y = this.bodies ? groundHeightAt(p.x, p.z) + (p.scene ? p.lift : 0) : FOOT_DROP * p.height + lift;
    this.fleet.write(i, p.x, y, p.z, p.yaw, p.phase, p.scene?.kind === 'ride' ? 3 : state, this.bodies ? this.bodies.reach[i] : p.height);   // umbrellas read this
    this.bodies?.write(i, p.x, y, p.z, p.yaw, dt, state, this.rain || 0);
  }

  /** Something frightening happened at (x,z): everyone within r runs from it. */
  panic(x, z, r = 18) {
    let n = 0;
    for (const p of this.people) {
      if (!p.live || p.down) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > r) continue;
      if (!(p.panic > 0)) n++;
      p.panic = 5 + this.rand() * 3;
      p.yaw = Math.atan2(-(p.z - z), p.x - x);      // away from it
      p.cross = null;
    }
    if (n) this.onFright?.(n, x, z);                 // heard (game/ears.js)
  }

  /** Put a pedestrian on the pavement of some edge in a ring around the car. */
  /** Edges whose bounds come within the spawn ring of (x, z), rebuilt after 25 m of travel. */
  #nearFor(x, z) {
    if (Math.hypot(x - this._nearAt.x, z - this._nearAt.z) < 25) return this.nearEdges;
    this._nearAt.x = x; this._nearAt.z = z;
    const r = SPAWN_MAX + 25, list = this.nearEdges;
    list.length = 0;
    for (const e of this.edges) {
      const b = e._bb;
      if (x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r) list.push(e);
    }
    return list;
  }

  #spawn(p, car) {
    const near = this.#nearFor(car.x, car.z);
    const pool = near.length ? near : this.edges;
    for (let tries = 0, asked = 0; tries < 40 && asked < 4; tries++) {
      const e = pool[Math.floor(this.rand() * pool.length)];
      const pts = e.points;
      const i = Math.floor(this.rand() * (pts.length - 1));
      const ax = pts[i][0], az = pts[i][1];
      const dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az;
      const L = Math.hypot(dx, dz) || 1;
      /* Keep clear of the junctions. A pavement offset from one road's
         centreline lands in the middle of the crossing road's carriageway
         near a junction, which is how pedestrians ended up standing in
         four lanes of traffic. */
      const margin = Math.min(L * 0.4, e.width / 2 + 8);
      if (L < margin * 2 + 6) continue;
      const t = (margin + this.rand() * (L - margin * 2)) / L;
      const ux = dx / L, uz = dz / L;
      const side = this.rand() < 0.5 ? 1 : -1;
      let off = (e.width / 2 + 2.4) * side;
      let x = ax + ux * L * t - uz * off;
      let z = az + uz * L * t + ux * off;
      const d = Math.hypot(x - car.x, z - car.z);
      if (d < SPAWN_MIN || d > SPAWN_MAX || (car.onFoot && d > WALK_R && this.rand() < 0.75)) continue;
      /* Offsetting from one road's centreline is not enough. Halstead Bay's
         roads run 14-44m wide and overlap freely at junctions and where they
         run in parallel, so a correct pavement offset from road A regularly
         lands in the middle of road B. Ask the world what is actually
         underfoot instead. */
      if (this.district.roadDepth(x, z) < 0.8) continue;
      /* Little Tokyo is crowded. While you are in it, six in ten candidate spots
         outside it are thrown back, so the fleet concentrates on its pavements;
         and more of its people stand -- shop windows, phones, queues. */
      const inTokyo = this.tokyo && this.district.districtAt?.(x, z) === 'LITTLE TOKYO';
      if (this.tokyo && !inTokyo && this.rand() < 0.6) continue;
      asked++;
      const walls = this.#walls(x, z);
      if (inWall(walls, x, z)) {            // a shopfront on the usual line: is there room along the kerb?
        off -= 1.3 * side; x += uz * 1.3 * side; z -= ux * 1.3 * side;
        if (inWall(walls, x, z) || this.district.roadDepth(x, z) < 0.8) continue;
      }
      p.walls = walls; p.look = 0.5;
      p.live = true; p.x = x; p.z = z; p.down = 0; p.dead = false; p.mate = null;
      p.hx = x; p.hz = z;          // leash anchor: the verified pavement spot
      // walk along the kerb, in the direction the pavement runs
      p.yaw = Math.atan2(-uz, ux) + (this.rand() < 0.5 ? 0 : Math.PI);
      p.speed = this.rand() < (inTokyo ? 0.28 : 0.12) ? 0 : 1.0 + this.rand() * 0.5;   // some just stand: phones, shop windows
      p.phase = this.rand() * 6.28;
      p.wait = 0; p.jitter = this.rand() * CYCLE;
      // the far pavement: mirror this spot across the road's centreline (Phase 4b crossing target)
      p.ox = 2 * uz * off; p.oz = -2 * ux * off; p.cross = null; p.crossed = false;
      const ja = this.junctions.get(e.a), jb = this.junctions.get(e.b);
      const near = [ja, jb].filter(Boolean).sort((m, n) => Math.hypot(m.x - x, m.y - z) - Math.hypot(n.x - x, n.y - z))[0];
      p.j = near && Math.hypot(near.x - x, near.y - z) < 60 ? near : null;
      // a companion: one in four spawns as a pair walking together
      if (this.rand() < 0.25) {
        const q = this.people.find((o) => !o.live && o !== p);
        if (q) { p.mate = q; q.mate = p; p.talks = true; q.talks = false; Object.assign(q, { live: true, met: false, x: x + Math.cos(p.yaw + 1.57) * 0.7, z: z - Math.sin(p.yaw + 1.57) * 0.7, walls, look: 0.4, hx: x, hz: z, yaw: p.yaw, speed: p.speed, phase: this.rand() * 6.28, down: 0, wait: 0, jitter: p.jitter, j: p.j });
          if (p.speed === 0) { p.yaw += Math.PI / 2; q.yaw = p.yaw + Math.PI; }   // standing, they are talking: face each other
        }
      }
      return;
    }
  }

  /** A free body for somebody who steps out of a car, or null when everybody is in use close by. */
  stepOut(x, z, yaw, eye, fit = null) {
    const F = this.bodies?.fleet, ok = (k) => !fit || !F?.variants?.length || fit(F.variants[F.variant[this.bodies.ids[k]]]);
    const n = this.people.length, from = Math.floor(this.rand() * n);      // from anywhere in the list, or it is the same person every time
    const free = (test) => { for (let c = 0; c < n; c++) { const k = (from + c) % n; if (!this.people[k].live && test(k)) return k; } return -1; };
    let i = free(ok); if (i < 0) i = free(() => true);
    if (i < 0) { let far = 45; this.people.forEach((q, k) => { const d = Math.hypot(q.x - eye.x, q.z - eye.z); if (!q.scene && !q.mate && d > far) { far = d; i = k; } }); }
    if (i < 0) return null;
    const p = this.people[i];
    Object.assign(p, { live: true, down: 0, dead: false, x, z, hx: x, hz: z, yaw, mate: null, met: true, panic: 0, watch: 0, speed: 0, phase: 0, fighting: false, cross: null, crossed: true, j: null, walls: this.#walls(x, z), look: 0.5 });
    this.bodies?.arrive(i, p);
    return p;
  }

  /** People as something you bump into: shoulder to shoulder, not through. Whoever lies down is stepped over. */
  bodiesNear(x, z, out) {
    for (const p of this.people) if (p.live && !p.down && Math.abs(p.x - x) < 1.2 && Math.abs(p.z - z) < 1.2) {
      const b = p.solid ??= { x: 0, z: 0, yaw: 0, offsets: [0], radius: 0.1, reach: 0.5, tag: 'person' }; b.x = p.x; b.z = p.z; out.push(b);
    }
    return out;
  }
  /** Round what stands in the way: a bench, a bin, you. Which way to step (0: nothing there). */
  #round(p, you) {
    const c = Math.cos(p.yaw), s = -Math.sin(p.yaw), ax = p.x + c * 0.9, az = p.z + s * 0.9, list = this.things?.near(ax, az, 2.6) ?? NONE;
    let b = thingAt(list, ax, az, 0.32) ?? thingAt(list, p.x, p.z, 0.3);
    if (!b && you?.onFoot && Math.hypot(you.x - ax, you.z - az) < 0.75) b = you;
    if (!b) { p.side = 0; return 0; }
    return p.side ||= ((b.x - p.x) * -s + (b.z - p.z) * c) > 0 ? -1 : 1;      // away from its middle, and keep to that
  }

  /** Turf a driver out onto the road and let them run for it. */
  eject(x, z, yaw) {
    const p = this.people.find((q) => !q.live) || this.people.find((q) => !q.scene) || this.people[0];
    p.live = true; p.down = 0; p.dead = false;
    p.x = x + Math.cos(yaw + Math.PI / 2) * 1.9;
    p.z = z - Math.sin(yaw + Math.PI / 2) * 1.9;
    p.hx = p.x; p.hz = p.z;
    p.yaw = yaw + Math.PI / 2;
    p.mate = null; p.met = false; p.panic = 0;
    p.speed = 2.6;                       // running, not strolling
    p.phase = 0;
  }

  update(car, dt, onHit) {
    this.clock += dt;
    this.tokyo = this.district.districtAt?.(car.x, car.z) === 'LITTLE TOKYO';   // where you are steers where the crowd spawns (see #spawn)
    /* this.people.length, not COUNT: the fleet is built with the constructor's
       count (160 under LITE) and the module constant is 320, so LITE crashed
       every frame on people[160].live -- found 2026-09-11 the moment LITE
       became the default on integrated GPUs. */
    let spawns = 6;   // at most six new people a frame: a teleport or a fresh fill spreads over a few frames instead of spiking one
    for (let i = 0; i < this.people.length; i++) {
      const p = this.people[i];
      if (!p.live) {
        if (spawns-- > 0) this.#spawn(p, car);
        if (!p.live) { this.#hide(i); p.met = false; continue; }
      }
      if (!p.down && (p.look = (p.look ?? 0) - dt) <= 0) {        // what stands around them, twice a second
        p.look = 0.5; p.walls = this.#walls(p.x, p.z);
        // the street was built after they were put there: nobody can see them in there, so take them out
        if (inWall(p.walls, p.x, p.z, 0)) { p.live = false; this.#hide(i); p.met = false; continue; }
      }
      if (!p.met) { p.met = true; this.bodies?.arrive(i, p); }

      const gap = Math.hypot(p.x - car.x, p.z - car.z);
      if (gap < 2.4 && gap > 1.7 && (car.speed || 0) > 7 && !p.down && this.onNear) this.onNear(p);   // a near miss at speed: somebody shouts (main throttles the voice)
      /* Being run over is reported from here, not from the hull collision.
         Going down removes them from bodies(), so the collision pass never
         sees the impact it would have had to infer the crime from -- and a
         0.36m circle barely registers against the hull probes anyway. */
      if (!p.down && gap < (p.scene ? 3 : 1.7) && car.speed > 2.2 && !car.onFoot && (!p.scene || p.scene.under(car, p))) {      // somebody standing at your window is beside the car, not under it   // on foot main passes the walker: a jog into someone is not a hit-and-run
        p.down = 0.001;
        p.dead = car.speed > 12.5;   // ~45 km/h and up is fatal (2026-09-22): nobody used to die, everyone stood up after 4.8 s
        const push = Math.max(3.0, car.speed * 0.48);
        p.vx = Math.cos(car.yaw) * push;
        p.vz = -Math.sin(car.yaw) * push;
        if (onHit) onHit(car.speed, p);   // who, as well as how hard: main marks the road where they fell
      }
      if (p.down) {
        p.down += dt;
        if (p.down < 1.6) {
          const x = p.x + (p.vx || 0) * dt, z = p.z + (p.vz || 0) * dt;
          if (inWall(p.walls, x, z)) p.vx = p.vz = 0; else { p.x = x; p.z = z; }
          p.vx = (p.vx || 0) * Math.pow(0.18, dt);
          p.vz = (p.vz || 0) * Math.pow(0.18, dt);
        }
        this.bodies?.fall(i, p, dt);
        if (p.dead) {
          if (p.down > 45) { p.live = false; p.dead = false; p.down = 0; }   // cleared a while later (also on DESPAWN, as for anyone)
        } else if (p.down > 4.8) {
          // Recover: stand back up and panic run away
          p.down = 0;
          p.panic = 5.0;
        }
      } else if (p.scene) {                          // in the middle of something (game/roadRage.js): it says where, this walks them there
        const v = this.bodies ? this.bodies.pace(i, p, p.want, dt) : p.want, h = p.yaw + p.dir;
        const x = p.x + Math.cos(h) * v * dt, z = p.z - Math.sin(h) * v * dt;
        if (!inWall(p.walls, x, z, 0.25)) { p.x = x; p.z = z; }
        this.#write(i, p, dt, v > 0.15 ? 1 : 0);
        continue;
      } else {
        /* Kerb wave (Phase 4b, first cut): within 7m of a junction node,
           the crowd holds on the kerb during the red half of the signal cycle
           and moves off together on the green half. */
        let speed = p.speed;
        if ((this.rain || 0) > 0.4 && speed > 0.15) speed *= 1 + 0.35 * this.rain;   // in the rain people hurry (main sets crowd.rain from the weather)
        if (p.panic > 0) { p.panic -= dt; speed = 2.8; }   // running
        if (p.watch > 0 && !(p.panic > 0)) { p.watch -= dt; speed = 0; p.phase += dt; if (p.watch <= 0) p.yaw = p.wasYaw; }      // stopped to look at a row
        const atKerb = p.j && Math.hypot(p.j.x - p.x, p.j.y - p.z) < 7;
        /* Wait for the light. The road being crossed runs across the crossing
           vector (ox, oz); its cars are held when that axis reads red, and that
           is when the green man shows (districtWorld's pedestrian lamps use the
           same rule). Without a signal time from main -- or a junction the
           graph never lit -- the old shared cycle phase stands in. */
        const axis = Math.abs(p.ox ?? 0) > Math.abs(p.oz ?? 0) ? 1 : 0;
        const held = atKerb && (this.signalTime !== undefined && p.j.id !== undefined
          ? signalState(p.j.id, 0, axis, this.signalTime) !== 'red'
          : ((this.clock + p.jitter * 0.1) % CYCLE) / CYCLE < 0.45);
        p.kerbWait = held;
        if (atKerb && !p.cross) {
          if (held) speed = 0;
          // green man: the ones who waited cross together to the far pavement
          else if (!p.crossed && p.ox !== undefined && this.rand() < dt * 1.5) {
            const tx = p.x + p.ox, tz = p.z + p.oz;
            if (inWall(this.#walls(tx, tz), tx, tz)) p.crossed = true;   // a wall where the far pavement should be
            else p.cross = { tx, tz };
          }
        }
        if (p.cross) {
          const dx = p.cross.tx - p.x, dz = p.cross.tz - p.z, dist = Math.hypot(dx, dz);
          const step = Math.min(dist, (this.bodies ? this.bodies.pace(i, p, 1.4, dt) : 1.4) * dt);
          if (dist > 1e-4) { p.x += dx / dist * step; p.z += dz / dist * step; }
          p.yaw = Math.atan2(-dz, dx);
          if (dist < 0.3) { p.cross = null; p.crossed = true; p.hx = p.x; p.hz = p.z; p.yaw += Math.PI / 2 * (this.rand() < 0.5 ? 1 : -1); }
          p.phase += 1.4 * dt * 2.6;
          if (gap > DESPAWN) { p.live = false; this.#hide(i); continue; }
          this.#write(i, p, dt, 1);
          continue;
        }
        if (this.bodies) speed = this.bodies.pace(i, p, speed, dt);
        const step = speed > 0.1 && gap < 60 ? this.#round(p, car) : 0, on = step ? speed * 0.45 : speed, aside = step * 0.9 * dt;
        const nx = p.x + Math.cos(p.yaw) * on * dt + Math.sin(p.yaw) * aside;
        const nz = p.z - Math.sin(p.yaw) * on * dt + Math.cos(p.yaw) * aside;
        /* Walking in a straight line off a verified pavement spot eventually
           walks you past the end of the road and into the junction. Leash
           them to the stretch of kerb they started on, and turn them round if
           the next step would put them on tarmac. */
        const fromHome = Math.hypot(nx - p.hx, nz - p.hz);
        if (p.panic > 0 ? fromHome > 60 : (fromHome > 26 || this.district.roadDepth(nx, nz) < 0.5) || inWall(p.walls, nx, nz)) {
          p.yaw += Math.PI;
        } else { p.x = nx; p.z = nz; }
        if (gap > DESPAWN) { p.live = false; this.#hide(i); continue; }
      }

      // the stride advances with distance covered, so feet do not skate
      const moving = p.panic > 0 || p.speed > 0.15 && !p.kerbWait;
      if (!p.down && moving) p.phase += p.speed * dt * 2.6;
      const state = p.down ? 3 : !moving ? 0 : (p.panic > 0 || p.speed > 2.2) ? 2 : 1;
      if (!p.down && state === 0) p.phase += dt * 1.4;      // idle breathing
      this.#write(i, p, dt, state);
    }
    this.fleet.focus = this.focus ?? car;   // the nearest people get the detailed mesh (world/figure.js); main points focus at the camera
    this.fleet.rain = this.rain || 0;
    this.cast?.update(this.fleet, dt, this.people);
    this.fleet.flush();
    this.bodies?.flush(this.fleet.focus);
  }
}

/** Is (x, z) inside one of these oriented boxes, or within `pad` of it? */
export function inWall(boxes, x, z, pad = 0.35) {
  if (boxes) for (const b of boxes) {
    const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = x - b.x, dz = z - b.z;
    if (Math.abs(dx * c + dz * s) < b.hw + pad && Math.abs(dz * c - dx * s) < b.hd + pad) return true;
  }
  return false;
}

/* Local RNG so the crowd cannot perturb any other deterministic stream. */
function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
