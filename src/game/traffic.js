import { spoken } from './chatter.js';
import * as THREE from 'three';
import { addHeat, DIFFICULTY, fireFromFor } from './difficulty.js';
import { CELL, LANE, ROAD_HALF } from '../world/metrics.js';
import { signalState, STOP_LINE } from '../world/signals.js';
import { mulberry32 } from '../core/rng.js';
import { personGeometry } from '../world/beach.js';
import { PAINT_COLOURS, BODY_KEYS, BODY_TYPES } from '../vehicle/config.js';
import { groundHeightAt } from '../world/metrics.js';
import { buildOfficer, poseOfficer, PoseBlender, lookAt, officerMaterial, dressOfficer } from '../world/officer.js';
import { officerPool } from '../world/officerSkinned.js';
import { buildWeaponMesh, ARSENAL } from './weapons.js';
import { weaponForWanted, aimJitter, burstFor, hasLineOfSight, shotLands, targetProfile, nextState, MAX_DEPLOYED, pickRooftops, coverSide, evasionDecay, searchRadius, crimeWitnessed, shouldFire, patrolCallDue,
  assignRoles, rushPlan, moveTarget, stepToward, fireControl, bystanderInLine, RUSH_COOL_S, Response, CHALLENGE_GAP, WalkField, clearWalk, walled } from './policeAi.js';
import { roofsNear } from '../world/districtWorld.js';
import { glow } from '../core/additive.js';
import { setLondonNight, fleetStyle } from '../world/londonVehicles.js';
import { liveryTexture } from '../vehicle/livery.js';
import { isTouchDevice } from '../core/device.js';

/* Every officer's muzzle-flash sphere shares one geometry and one material;
   a redeploy used to allocate both and never dispose them. */
let _flashGeo = null, _flashMat = null;
const _UP = new THREE.Vector3(0, 1, 0);

/* Pickup halos: GTA's glowing disc under a thing you can take. One shared
   circle, one additive glow material per kind (gun / grenade / armour). */
let _haloGeo = null; const _haloMat = {};
let _poolGeo = null;   // the cruisers' light pool disc
/* Two shared pool materials (red, blue) swapped per frame, not a material per
   cruiser: two pipelines to compile up front instead of one per cruiser on
   the first frame it lights up mid-chase. */
const _poolMat = {};
/* Bright in the middle, nothing at the rim: a flat disc had a hard edge on the road. */
function poolDisc() { const g = new THREE.CircleGeometry(3.4, 24).rotateX(-Math.PI / 2), c = new Float32Array(g.attributes.position.count * 3); c.fill(1, 0, 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
const poolMat = (hex) => (_poolMat[hex] ??= glow(new THREE.MeshBasicMaterial({ color: hex, vertexColors: true, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }), 0.7));

/** The shared muzzle-flash sphere on a gun, placed at that weapon's muzzle. roadblock.js uses it too. */
export function muzzleFlashMesh(kind = 'rifle') {
  const m = new THREE.Mesh(flashGeo(), flashMat());
  m.position.x = ARSENAL[kind].muzzle; m.visible = false;
  return m;
}

/** Every material the police layer creates lazily, built now so main can pre-compile their pipelines (a first-use compile is a 30-80 ms hitch). */
export function policeMaterials() {
  return [flashMat(), poolMat(0xff2a1c), poolMat(0x2f6dff), haloMesh('gun').material, haloMesh('grenade').material, haloMesh('armour').material];
}
const HALO_TINT = { gun: 0xfff2c8, grenade: 0x7cff8a, armour: 0x6fb2ff };
function haloMesh(kind) {
  _haloGeo ??= new THREE.CircleGeometry(0.55, 18).rotateX(-Math.PI / 2);
  const key = HALO_TINT[kind] ? kind : 'gun';
  _haloMat[key] ??= glow(new THREE.MeshBasicMaterial({ color: HALO_TINT[key], transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0.9);
  const m = new THREE.Mesh(_haloGeo, _haloMat[key]);
  m.renderOrder = 3;
  return m;
}
const flashGeo = () => (_flashGeo ??= new THREE.SphereGeometry(0.12, 8, 6));
const flashMat = () => (_flashMat ??= glow(new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false }), 2.5));

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** Whether a path [x, z, s] comes within `r` of a point, 35 m or more along it. */
const passes = (path, q, r) => path.some((p, i) => { if (!i || p[2] < 35) return false; const a = path[i - 1], vx = p[0] - a[0], vz = p[1] - a[1], u = Math.max(0, Math.min(1, ((q.x - a[0]) * vx + (q.z - a[1]) * vz) / (vx * vx + vz * vz || 1))); return Math.hypot(a[0] + vx * u - q.x, a[1] + vz * u - q.z) < r; });

/** Free-flow speed by road class, m/s. A street is not a bypass. */
const CLASS_SPEED = { freeway: 27, ramp: 14, arterial: 17, boundary: 13, street: 10.5 };
const LOOKAHEAD = 150;               // metres of path kept in front of a car
export const ZEBRA_DEPTH = 4.2;      // shared with the crossing paint in the world
/**
 * Half the widest road meeting at each junction, by node id (freeways and
 * ramps excepted). A crossing, stop line and stop gate sit outside THIS, not
 * outside their own road's half-width: where a 10 m street meets a 28 m
 * arterial the street's zebra used to land 9 m inside the arterial's lanes
 * (measured 2026-09-24: 1,117 of 5,308 signalled approaches). Pure; tested.
 */
export function junctionHalves(edges) {
  const m = new Map();
  for (const e of edges) {
    if (e.class === 'freeway' || e.class === 'ramp') continue;
    for (const id of [e.a, e.b]) m.set(id, Math.max(m.get(id) ?? 0, e.width / 2));
  }
  return m;
}
/* Shirts. A street where every driver wears the same colour reads as clones,
   and you see straight into these cabins now. */
const OCCUPANT = [0x2c3a4e, 0x6d4630, 0x3f5b45, 0x7a3540, 0x4a4a55, 0x8a7a58, 0x2f4f6b];
const rightOf = (d) => [-d[1], d[0]];
const axisOf = (d) => (d[0] !== 0 ? 0 : 1);

/** A point on the lane line for direction `d` through junction (i,j). */
function lanePoint(i, j, d, lane) {
  const r = rightOf(d);
  return [i * CELL + r[0] * lane * LANE, j * CELL + r[1] * lane * LANE];
}

/**
 * Traffic that lives on the grid.
 *
 * Each car follows a polyline that is extended one junction at a time. As a
 * segment is appended it records a "gate": the distance along the path at
 * which the car meets a stop line, and which junction and axis govern it. The
 * car then only ever has to look at the next gate to know whether to stop —
 * no per-frame search of the world, and it keeps working when the cell it is
 * driving through streams out behind it.
 */
/**
 * The night factor 0..1 for an hour, on main.js's own curve (the one it feeds
 * setStreakNight / setTokyoNight with): full from 20:30 to 05:12, up over
 * 18:00-20:30, down over 05:12-07:12. Pure, tested.
 */
export function nightOf(hr) {
  return hr >= 20.5 || hr < 5.2 ? 1 : hr >= 18 ? (hr - 18) / 2.5 : hr < 7.2 ? (7.2 - hr) / 2 : 0;
}

/**
 * Is a world point in the camera's view cone and near enough to be noticed?
 * Spawning and despawning use it so cars appear and vanish where the player is
 * not looking (GTA's rule). `cam` is { x, z, fx, fz } with (fx, fz) the
 * normalised flat forward; no camera means "never in view". Pure, tested.
 */
export function inView(x, z, cam, range = 180, cosHalf = 0.5) {
  if (!cam) return false;
  const dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz);
  if (d > range) return false;
  if (d < 12) return true;                      // right beside the lens: always seen
  return (dx * cam.fx + dz * cam.fz) / d > cosHalf;
}

/* Metres from you at which a street car (vehicle/bodies.js) loses its finest lines, and becomes one mesh. */
const LOD_NEAR = 32, LOD_FAR = 92;

export class Traffic {
  constructor(scene, assets, count = 18, night = 0) {
    /* clock.nightFactor, 0..1: setNight() drives the fleet's headlamp glow. The
       lamps are built on every car regardless (one shared material) and hidden
       by day, so a day boot that runs into the evening gets lit traffic. */
    this.night = +night;
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xfff2d0, emissiveIntensity: 2.6 * this.night });
    this.lamps = [];
    setLondonNight(this.night);   // a night boot lights the bus blinds and TAXI signs from the first frame
    this.scene = scene;
    this.assets = assets;
    this.rand = mulberry32(4242);
    this.cars = [];
    this.time = 0;

    /* Wanted level.
       Kept here rather than in its own system because the pursuit fleet is
       just traffic with a different opinion about where to go and whether red
       means stop -- all the path, gate and leader machinery is already here. */
    this.wanted = 0;
    this.holdFire = false;            // WASTED clip playing: officers keep their positions but do not fire (main.js onDeath)
    this.cool = 0;                    // seconds of clean driving
    this.bustT = 0;                   // how long they have had you surrounded
    this.police = [];
    this.response = new Response();   // has anybody got to where they last had you yet (policeAi.js)
    this._ways = [];                  // the last few ways round the buildings, by where they lead (#wayTo)
    /* London buses are a quota, not a weight (londonVehicles.fleetStyle: slot
       4 of every 11 -- 2 buses in an 18-car pool); every other slot is the
       weighted pick. A forced style skips one roll of the style dice. */
    for (let i = 0; i < count; i++) {
      const forced = fleetStyle(i);
      this.cars.push(this.#makeCar(forced && this.assets.geo.stunt?.[forced] ? forced : undefined));
    }
  }

  /** Report a collision. `tag` says what was hit; `force` is closing speed. */
  /** The rival field and the line it drives. Empty until startRace(). */
  racers = [];
  racePath = null;
  playerLeg = 0;

  /* `crash`: this report is a COLLISION (main.js's car.hitTag path), not one of
     the other crimes that borrow the 'traffic' tag for its 0.55 worth -- a
     gunshot, a grenade, a punched car, a carjack, a stolen parked car. */
  reportCrime(tag, force, { crash = false, called = false } = {}) {      // `called`: somebody rang it in, no other witness needed
    const worth = tag === 'police' ? 1.3
                : tag === 'person' ? 1.5
                : tag === 'traffic' ? 0.55
                : 0;                                  // walls and parked cars: nobody cares
    if (!worth) return;
    const px = this.player?.x ?? 0, pz = this.player?.z ?? 0;
    // Underworld Network (reputation <= -750): witnesses and cruisers must be half as close to report you
    const reach = (typeof window !== 'undefined' && (window._reputation?.score ?? 0) <= -750) ? 0.5 : 1;
    /* Just drive (difficulty.js pedsReportCrashes): a bump into a civilian car
       is reported only when a cruiser saw it. Downtown there is nearly always
       a pedestrian within 45 m, so ordinary lane-change contact made four
       crashes a star. People run over and cruisers hit still count, and so
       does every non-crash 'traffic' crime: keyed on the tag alone, a gunshot,
       grenade, carjack or car theft in front of a pavement full of people was
       worth 0 stars on easy (it was 40% of hard's before; review 2026-09-23). */
    const peds = (crash && tag === 'traffic' && this.difficulty?.pedsReportCrashes === false) ? [] : (this.crowd?.people ?? []);
    if (!called && !crimeWitnessed(tag, px, pz, peds, this.police, this.wanted, reach) && !(tag !== 'traffic' || !crash ? this.witness?.() : false)) return;   // nobody saw it (policeAi.crimeWitnessed)
    // one pedestrian is about two stars, not five: `force` is m/s, so the
    // multiplier has to be gentle or a single hit at speed maxes the meter
    const gain = worth * Math.min(1.4, 0.5 + force * 0.05);
    if (this.wanted === 0) { this.seenX = px; this.seenZ = pz; this.coldFor = 0; }   // the report says where: that is where they head
    this.wanted = addHeat(this.wanted, gain, this.difficulty ?? DIFFICULTY.hard);   // easy (the default in main): 40% of it, never past two stars from crimes alone
    this.cool = 0;
    if (typeof window !== 'undefined' && window._reputation) {
      window._reputation.adjust(-Math.round(gain * 10), 'CRIME REPORTED');
    }
  }

  /** How many cars should be hunting at this wanted level. */
  #wantedCars() {
    // one cruiser is always out on patrol (a witness, and a city that looks policed); the hunt scales with the stars
    return Math.max(this.patrol === false || !this.E ? 0 : 1, Math.min(6, Math.floor(this.wanted)));   // the patrol needs the road graph
  }

  /** Off-graph pursuit steering toward a point: the free-mode maths without the fleet spread. Used by the patrol's own chases. */
  #steerToward(c, tx, tz, dt, standoff, speedCap) {
    const bearing = Math.atan2(-(tz - c.z), tx - c.x);
    const aimX = tx - Math.cos(bearing) * standoff, aimZ = tz + Math.sin(bearing) * standoff;
    const want = Math.atan2(-(aimZ - c.z), aimX - c.x);
    const d = ((want - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    c.yaw += Math.max(-2.2 * dt, Math.min(2.2 * dt, d));
    const reach = Math.hypot(aimX - c.x, aimZ - c.z);
    const target = reach < 8 ? reach * 1.1 : speedCap;
    c.speed += Math.max(-14 * dt, Math.min(9 * dt, target - c.speed));
    c.x += Math.cos(c.yaw) * c.speed * dt;
    c.z -= Math.sin(c.yaw) * c.speed * dt;
  }

  /** The civilian road machinery for a cruiser: follow the graph, keep distance, place. */
  #driveRoad(c, player, dt) {
    let guard = 0;
    while (c.pathLen - c.s < LOOKAHEAD && guard++ < 40) this.#extendGraph(c);
    while (c.gates.length && c.gates[0].s < c.s - 2) c.gates.shift();
    const limit = Math.min(c.cruise, this.#leaderLimit(c, player));
    const accel = limit > c.speed ? 6.5 : 11;
    c.speed += Math.max(-accel, Math.min(accel, limit - c.speed)) * dt * 2.4;
    c.speed = Math.max(0, Math.min(c.cruise, c.speed));
    c.s += c.speed * dt;
    this.#place(c);
  }

  #makePolice() {
    const c = this.#makeCar(this.assets.geo.stunt.police ? 'police' : 'sedan');
    c.mesh.material.color.setHex(0x0d1526);
    c.mesh.material.metalness = 0.35;
    c.hunt = true;
    c.mode = 'road';
    c.lost = 0;
    c.best = Infinity;
    c.stale = 0;
    c.cruise = 26 + this.rand() * 5;
    c.pursuitCruise = c.cruise;   // kept across re-spawns: #spawnGraph hands civilians road-class speed, a hunter keeps this

    // the doors and the bar are what make it read as police in one glance
    const decal = liveryTexture(), own = c.kit.street?.near;
    if (own?.livery) {   // the band is the skin of the doors itself, and the bar stands on the roof this body has
      const band = c.street.livery = new THREE.Mesh(own.livery, new THREE.MeshStandardMaterial({ map: decal, transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      band.receiveShadow = true; c.mesh.add(band);
    } else for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(c.spec.L * 0.42, c.spec.bonnetY * 0.5),
        new THREE.MeshStandardMaterial({
          map: decal, transparent: true, roughness: 0.45,
          polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
        }),
      );
      // one plane per flank, facing outward, riding just proud of the paint
      // wMax is a HALF width, so *0.5 put both decals inside the car
      panel.position.set(c.spec.L * 0.03, c.spec.bonnetY * 0.66, side * (c.spec.wMax + 0.015));
      panel.rotation.y = side > 0 ? 0 : Math.PI;
      c.mesh.add(panel);
    }
    // roof band, so it reads as police from directly behind too
    if (!own?.bar) {
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(c.spec.L * 0.22, 0.05, c.spec.wMax * 1.5),
        new THREE.MeshStandardMaterial({ color: 0xeef1f6, roughness: 0.45 }));
      roof.position.set(0, c.spec.roofY ?? c.spec.bonnetY * 1.34, 0);
      c.mesh.add(roof);
    }
    const bar = [];
    for (const [i, hex] of [[-1, 0xff2a1c], [1, 0x2f6dff]]) {
      const lens = new THREE.Mesh(
        own?.bar ? own.bar[i < 0 ? 0 : 1] : new THREE.BoxGeometry(0.34, 0.16, 0.42),
        new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.4 }),
      );
      if (!own?.bar) lens.position.set(0, (c.spec.roofY ?? c.spec.bonnetY * 1.34) + 0.11, i * 0.26);
      c.mesh.add(lens);
      bar.push(lens.material);
    }
    c.bar = bar;
    /* The lightbar's pool on the road: an additive disc under the cruiser that
       takes the lit lens's colour each frame. At night the red/blue wash on the
       tarmac is most of what says 'police' from a distance; it is also what
       you see of a cruiser behind you. One quad per cruiser, six at most. */
    const pool = new THREE.Mesh(_poolGeo ??= poolDisc(), poolMat(0xff2a1c));
    pool.position.set(0, 0.04, 0); pool.visible = false; pool.renderOrder = 3;
    c.mesh.add(pool); c.pool = pool;

    /* The officer rides in the car and gets out when the chase stops being a
       chase. Kept in the scene rather than parented to the cruiser, because
       the whole point is that they leave it. */
    /* A real officer: seven vertex-coloured meshes with a face, a cap, a stab
       vest and a duty belt (world/officer.js). Geometry and material are shared
       by every officer in the city, so this costs meshes, not memory. */
    const built = buildOfficer(this.police.length + 1);   // seeded by unit number: the same faces every load
    const officer = built.group;
    c.joints = built.joints;
    c.blender = new PoseBlender();
    c.pose = 'idle';
    c.poseT = Math.random() * 6;
    /* The sidearm hangs off the right arm rather than the group, so it follows
       every pose for free -- no second animation to keep in sync. -Y is down
       the arm, so the weapon's +X muzzle turns onto it. */
    const gun = buildWeaponMesh('pistol');
    gun.position.set(0, -0.58, 0);
    gun.rotation.z = -Math.PI / 2;
    c.joints.armR.add(gun);
    c.gun = gun;
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false }));
    flash.position.set(ARSENAL.pistol.muzzle, 0, 0);   // at the muzzle, in gun space
    flash.visible = false;
    gun.add(flash);
    officer.visible = false;
    this.scene.add(officer);
    c.officer = officer;
    c.flash = flash;
    c.deployT = 0;
    c.holdT = 0;
    c.fireT = 0;
    // firefight state (policeAi.js): hp, cover state, weapon, burst bookkeeping
    c.hp = 100; c.down = 0; c.state = 'cover'; c.stateT = 0; c.gunKind = 'pistol'; c.burstLeft = 0; c.quietFor = 999; c.coverX = 0; c.coverZ = 0; c.slot = this.police.length;
    c.deployed = false;
    return c;
  }

  /** Send everyone home: used when the player is arrested. */
  standDown() {
    this.wanted = 0;
    this.holdFire = false;
    this.cool = 0;
    this.bustT = 0;
    for (const c of this.police) {
      c.live = false;
      c.mesh.visible = false;
      c.mode = 'road';
      c.deployed = false;
      c.deployT = 0; c.holdT = 0;
      c.dest = null; c.state = 'cover';
      if (c.officer) c.officer.visible = false;
      c.sk = officerPool(this.scene).release(c.sk);   // standDown fires on every arrest and on a repair below 3 stars: without this the rig is left standing in the road and the pool leaks a slot
    }
  }

  /** The lit headlamp of a street car: bowl, projectors and blade glow each as bright as the sheet draws them. */
  #drawnLamp(sheet) {
    if (!this.lampDrawn) { this.lampDrawn = this.lampMat.clone(); this.lampDrawn.color.setHex(0xffffff); this.lampDrawn.map = this.lampDrawn.emissiveMap = sheet; }
    return this.lampDrawn;
  }

  makeCar(force) {
    return this.#makeCar(force);
  }

  /* Which surface a car stands on where two share the plan point -- the
     expressway deck and the street under it (district.js elevationAt, 2026-09-25):
     its own last height, or the deck if it is on an expressway edge and has
     not been placed yet. Without it a cruiser on the expressway sat on the
     street below at every underpass where the street's centre was nearer. */
  layerHint(c) {
    const y = c.mesh?.position.y ?? 0;
    if (y > 0.5) return y;
    const e = typeof c.edge === 'number' ? this.E?.[c.edge] : c.edge;
    return e?.class === 'freeway' ? 99 : y;
  }

  #makeCar(force) {
    const rand = this.rand;
    const keys = this.assets.geo.stuntKeys ?? BODY_KEYS;    // vendor kits add taxi
    const style = force || keys[Math.floor(rand() * keys.length)];
    const kit = this.assets.geo.stunt[style];
    // taxi/police borrow the sedan's; a London kit brings its own (BODY_TYPES has no bus)
    const spec = (kit?.street ? { ...(BODY_TYPES[style] ?? BODY_TYPES.sedan), ...kit.spec } : BODY_TYPES[style] ?? kit?.spec) ?? BODY_TYPES.sedan;
    const mat = (kit?.paintMat ?? this.assets.mat.parked).clone();
    const paints = kit?.paints ?? kit?.palette ?? PAINT_COLOURS;             // buses are red and cabs black: their own short list, one roll as before
    mat.color.setHex(paints[Math.floor(rand() * paints.length)]);
    if (kit?.finish) { mat.metalness = kit.finish.metalness; mat.roughness = kit.finish.roughness; mat.envMapIntensity = kit.finish.env ?? mat.envMapIntensity; }
    let mesh, london = null, street = null, detailMesh = null, occupant = null;
    if (kit.group) {
      // a whole textured body (the owner's Sketchfab cars): one clone, its own materials, no paint tint
      /* Inside a unit-scale group. The kit's wrap carries the scale that
         brings a 5 cm Sketchfab export up to car length (~98x); the brake box
         and headlamps below are sized in metres and hung on `mesh`, so on the
         wrap itself they became 100 m red slabs and 30 m white blocks at 75 m
         up -- the "glow blocks in the sky" (measured 2026-09-03). */
      mesh = new THREE.Group();
      const body = kit.group.clone(true);
      body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      mesh.add(body);
      mesh.material = mat;                          // keeps the .material.color callers happy
    } else {
      mesh = new THREE.Mesh(kit.body, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // a vendor kit's `glass` is its whole detail part (glass, tyres, trim) in the kit palette
      const detail = new THREE.Mesh(kit.glass, kit.detailMat ?? this.assets.mat.carGlass);
      mesh.add(detail); detailMesh = detail;
      if (kit.occupant) {   // a London kit has none: its glazing is opaque, the driver would be a draw nobody sees
        const coat = Math.floor(rand() * OCCUPANT.length);
        const who = new THREE.Mesh(kit.street ? kit.street.drivers[coat % kit.street.drivers.length] : kit.occupant, kit.street ? kit.detailMat : this.assets.mat.parked.clone());
        if (!kit.street) {
          who.material.color.setHex(OCCUPANT[coat]);
          who.material.metalness = 0.0;
          who.material.roughness = 0.85;
        }
        if (kit.street) who.renderOrder = -1;   // before the glass, which is in the same pass and writes depth
        (kit.street ? detail : mesh).add(who); occupant = who;   // on the detail of a street car: goes with it at a distance (#streetLod), while `visible` stays the driver's own (roadRage.js)
      }
      if (kit.street) {
        const far = new THREE.Mesh(kit.lodBody, kit.lodMat.clone());
        far.visible = false; mesh.add(far);
        street = { at: 0, kit: kit.street, far, detail, tail: null, lamp: null, livery: null };
      }
      if (kit.london) {
        /* The London material reads these per OBJECT (world/londonVehicles.js):
           which blind the bus shows, whether the cab's TAXI sign is lit, how
           far the wheels have rolled (#londonTick writes it). The LOD shares
           the same userData, so its blind reads the same route. Beyond lodFar
           the paint and detail hide and the one-mesh LOD draws instead. */
        detail.userData.route = Math.floor(rand() * 4);
        detail.userData.hire = rand() < 0.7 ? 1 : 0;
        detail.userData.roll = 0;
        const lod = new THREE.Mesh(kit.lodBody, kit.detailMat);
        lod.userData = detail.userData;
        lod.visible = false;
        mesh.add(lod);
        london = { detail, lod, lodFar: kit.lodFar ?? 120, rollWrap: 2 * Math.PI * (spec.wheelR ?? 0.35), far: false };
      }
    }

    mesh.visible = false;

    const brakeMat = this.assets.mat.tailDim.clone();
    if (kit?.sheet) { brakeMat.color.setHex(0xffffff); brakeMat.map = brakeMat.emissiveMap = kit.sheet; }   // cells behind a cover, not a red plank (vehicle/streetArt.js)
    /* A London kit's brake lamps are its own lens shapes (shared geometry, in
       car space); everyone else gets the generic bar. Same brakeMat either way. */
    const tail = new THREE.Mesh(kit?.lamps?.tail ?? new THREE.BoxGeometry(0.06, 0.12, spec.wMax * 1.3), brakeMat);
    /* The REAR is -X: the fleet drives along +X (a Kenney SUV comes at the
       camera nose-first, headlights and all). This box sat at +L/2 -- on the
       bonnet -- from the day the loft was turned round, and nobody could
       tell on a hull with no lamps of its own. */
    if (!kit?.lamps) tail.position.set(-(spec.L * 0.5 - 0.06), spec.bonnetY * 0.86, 0);
    mesh.add(tail);
    /* headlamps: every car reads as lit at night (Phase 5), the nearest four
       also get a real spot (lighting.js). Both lamps in ONE mesh (two boxes
       merged: 40 draws for the fleet, not 80), the shared lampMat, hidden while
       the night factor is zero so the day pays no draw for them. A London
       kit's pair is shared geometry on its own lenses (the cab's are round). */
    if (kit?.lamps) {
      const lamp = new THREE.Mesh(kit.lamps.head, kit.sheet ? this.#drawnLamp(kit.sheet) : this.lampMat);
      lamp.visible = this.night > 0.02;
      mesh.add(lamp);
      this.lamps.push(lamp);
      if (street) { street.tail = tail; street.lamp = lamp; }
    } else {
      const lampGeo = new THREE.BoxGeometry(0.08, 0.16, 0.3);
      const pair = new THREE.BufferGeometry();
      const a = lampGeo.clone().translate(spec.L * 0.5 - 0.04, spec.bonnetY * 0.78, -spec.wMax * 0.62);
      const b = lampGeo.clone().translate(spec.L * 0.5 - 0.04, spec.bonnetY * 0.78, spec.wMax * 0.62);
      const n = a.attributes.position.count;
      for (const name of ['position', 'normal', 'uv']) {
        const A = a.attributes[name], B = b.attributes[name];
        const arr = new Float32Array(A.array.length + B.array.length); arr.set(A.array); arr.set(B.array, A.array.length);
        pair.setAttribute(name, new THREE.BufferAttribute(arr, A.itemSize));
      }
      const ia = a.index.array, ib = b.index.array, idx = new Uint16Array(ia.length + ib.length);
      idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + n;
      pair.setIndex(new THREE.BufferAttribute(idx, 1));
      lampGeo.dispose(); a.dispose(); b.dispose();
      const lamp = new THREE.Mesh(pair, this.lampMat);
      lamp.visible = this.night > 0.02;
      mesh.add(lamp);
      this.lamps.push(lamp);
    }
    this.scene.add(mesh);

    return {
      mesh, brakeMat, spec, style, live: false,   // style: what body this is, so a carjack can dress the hero in it
      path: [], gates: [], s: 0, pathLen: 0,
      speed: 0, cruise: 11 + rand() * 7,
      node: [0, 0], dir: DIRS[0], lane: 0.5,
      // three circles cover a car; a bus's spec lists five (collision.js, onfoot.js, breakables.js all walk the array)
      offsets: spec.offsets ?? [-spec.L * 0.31, 0, spec.L * 0.31],
      radius: Math.max(0.92, spec.wMax * 1.02),
      reach: spec.L * 0.5 + 0.6,
      x: 0, z: 0, yaw: 0, stopped: false,
      kit, detail: detailMesh, occupant, held: false, empty: false,      // for a driver who gets out (game/roadRage.js)
      london, street, fixedPaint: !!kit?.paints,   // fixedPaint: Little Tokyo's taxi liveries leave a red bus red
    };
  }

  /**
   * The street cars (vehicle/bodies.js) at three distances: every line on them
   * close by, a plainer one from LOD_NEAR, a single mesh from LOD_FAR. Same
   * meshes, other geometry, so a change costs no draw. A car whose door is off
   * (trafficDoor.js) is left alone until it is whole again.
   */
  #streetLod(car, d2) {
    const S = car.street, k = this._lodReach ??= isTouchDevice() ? 0.7 : 1;
    if (car.held || car.empty) return;
    const out = (r, was) => { const q = (r * k + (was ? -4 : 0)) ** 2; return d2 > q; };   // 4 m of slack, so that nothing flickers at the line
    const at = out(LOD_FAR, S.at === 2) ? 2 : out(LOD_NEAR, S.at > 0) ? 1 : 0;
    if (at === S.at) return;
    if (car.mesh.geometry !== S.kit.near.paint && car.mesh.geometry !== S.kit.mid.paint) return;
    S.at = at;
    const g = at ? S.kit.mid : S.kit.near;
    car.mesh.geometry = g.paint; S.detail.geometry = g.detail; S.tail.geometry = g.tail; S.lamp.geometry = g.head;
    if (S.livery) { S.livery.geometry = g.livery; S.livery.visible = at < 2; }
    car.mesh.material.visible = S.detail.visible = at < 2;   // the per-car paint: the root itself stays, its children hang on it
    S.far.visible = at === 2;
    if (at === 2) S.far.material.color.copy(car.mesh.material.color);
  }

  /** London LOD + wheel roll, once per stepped frame (d2: squared distance to the player). Beyond lodFar the paint and detail hide and the LOD draws: one draw, not two. */
  #londonTick(car, d2) {
    const L = car.london;
    const far = L.far ? d2 > (L.lodFar - 12) * (L.lodFar - 12) : d2 > L.lodFar * L.lodFar;   // 12 m of hysteresis: no flicker at the line
    if (far !== L.far) {
      L.far = far;
      car.mesh.material.visible = !far;   // the per-car paint clone: the root mesh stays visible so its children draw
      L.detail.visible = !far;
      L.lod.visible = far;
    }
    if (!far) L.detail.userData.roll = car.s % L.rollWrap;   // wrapped to one turn: the angle stays small in fp32
  }

  /**
   * Room to appear? A car spawning into (or onto) a bus -- or a bus onto
   * anything -- would sit inside it until one drove off: the leader check
   * stops the one behind, but only a car whose centre is AHEAD counts as a
   * leader. Two ordinary cars are left as before.
   */
  #crowded(car) {
    for (const list of [this.cars, this.police]) {
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        if (o === car || !o.live || !(car.spec.long || o.spec?.long)) continue;
        const need = car.spec.L * 0.5 + (o.spec?.L ?? 4.6) * 0.5 + 3;
        const dx = o.x - car.x, dz = o.z - car.z;
        if (dx * dx + dz * dz < need * need) return true;
      }
    }
    return false;
  }

  /* ------------------------------------------------------------------ race
     RIVALS: a field of cars that races you along a fixed route.

     They are ordinary fleet cars -- #makeCar gives them the same vendor
     bodies, paint, brake lights and headlamps as civilian traffic -- driven by
     #steerToward, which is the same routine that already makes a cruiser chase
     you at 1.7x cruise. Nothing new is modelled; a rival is a traffic car with
     a route instead of a lane and no interest in the speed limit.

     They follow the ROAD GRAPH between marks, not straight lines. Aiming a car
     at a waypoint 800 m away drives it through buildings and across the river;
     Navigation already answers "how do I drive from here to there", so the
     race path is those answers stitched end to end. Height comes from
     groundHeightAt, which folds in elevationAt, so the field climbs the bridges
     with you rather than swimming under them.
     ------------------------------------------------------------------------ */

  /**
   * Put a field of rivals on the start line.
   *
   * @param path   the driving line as [{x, z}, ...] -- already expanded
   *               through the road graph by the caller
   * @param count  how many rivals
   * @param yaw    the start heading, so they line up facing the right way
   */
  startRace(path, count = 5, yaw = 0) {
    this.endRace();
    if (!path || path.length < 2) return 0;
    this.racePath = path;
    this.racers = [];
    for (let i = 0; i < count; i++) {
      const c = this.#makeCar();
      c.live = true;
      c.isRacer = true;
      c.mesh.visible = true;
      /* Staggered on a grid behind the line, two per row, so they do not all
         spawn inside each other and shove the field apart on frame one. */
      const row = Math.floor(i / 2), side = (i % 2) ? 1 : -1;
      const back = 6 + row * 7, over = side * 3.0;
      c.x = path[0].x - Math.cos(yaw) * back - Math.sin(yaw) * over;
      c.z = path[0].z + Math.sin(yaw) * back - Math.cos(yaw) * over;
      c.yaw = yaw;
      c.speed = 0;
      c.leg = 0;                       // how far along racePath this rival is
      /* Skill spreads the field. Without it five identical cars drive the same
         line at the same speed for 5.7 km and finish in a tangle. */
      c.skill = 0.86 + (i / Math.max(1, count - 1)) * 0.26;
      c.raceCap = 26 * c.skill;        // m/s: ~94 km/h for the slowest, ~122 for the quickest
      c.mesh.position.set(c.x, groundHeightAt(c.x, c.z, this.layerHint(c)), c.z);
      c.mesh.rotation.y = c.yaw;
      this.racers.push(c);
    }
    return this.racers.length;
  }

  /** Take the field off the road and out of the scene. */
  endRace() {
    for (const c of this.racers ?? []) { c.live = false; if (c.mesh) c.mesh.visible = false; }
    this.racers = [];
    this.racePath = null;
  }

  /** Drive the field one step. Called from update(). */
  #driveRacers(dt) {
    const path = this.racePath;
    if (!path || !this.racers?.length) return;
    for (const c of this.racers) {
      if (!c.live) continue;
      /* Advance along the line by PROXIMITY, and let a rival skip a point it
         has already passed -- a car that clips a corner wide can end up nearer
         point n+1 than point n, and without the skip it turns round to collect
         the one it missed. */
      let guard = 0;
      while (c.leg < path.length - 1 && guard++ < 8) {
        const p = path[c.leg];
        if (Math.hypot(p.x - c.x, p.z - c.z) < 14) c.leg++;
        else break;
      }
      const t = path[Math.min(c.leg, path.length - 1)];
      // aim a little PAST the point so they carry speed through a corner
      const nx = path[Math.min(c.leg + 1, path.length - 1)];
      const aimX = t.x * 0.7 + nx.x * 0.3, aimZ = t.z * 0.7 + nx.z * 0.3;
      this.#steerToward(c, aimX, aimZ, dt, 0, c.raceCap);
      c.mesh.position.set(c.x, groundHeightAt(c.x, c.z, this.layerHint(c)), c.z);
      c.mesh.rotation.y = c.yaw;
      if (c.leg >= path.length - 1) { c.finished = true; c.speed *= 0.97; }
    }
  }

  /**
   * Where everyone is, best first.
   *
   * Progress is (points cleared, then how close to the next one), which is the
   * only ordering that survives a rival taking a different line: raw distance
   * to the finish puts a car that has cut across the map ahead of one properly
   * three marks up the road.
   */
  raceStandings(player) {
    const path = this.racePath;
    if (!path) return [];
    const progress = (x, z, leg) => {
      const t = path[Math.min(leg, path.length - 1)];
      return leg * 1e6 - Math.hypot(t.x - x, t.z - z);
    };
    let pLeg = this.playerLeg ?? 0;
    let guard = 0;
    while (pLeg < path.length - 1 && guard++ < 8) {
      const p = path[pLeg];
      if (Math.hypot(p.x - player.x, p.z - player.z) < 22) pLeg++;
      else break;
    }
    this.playerLeg = pLeg;
    const field = [{ who: 'YOU', p: progress(player.x, player.z, pLeg) }];
    for (const c of this.racers ?? []) field.push({ who: c.style, p: progress(c.x, c.z, c.leg) });
    field.sort((a, b) => b.p - a.p);
    return field;
  }

  /** Your place in the field, 1-based, and how many are racing. */
  racePlace(player) {
    if (!this.racePath) return null;
    const f = this.raceStandings(player);
    return { place: f.findIndex((e) => e.who === 'YOU') + 1, of: f.length };
  }

  /**
   * Move the whole fleet off the procedural grid and onto Halstead Bay's road
   * graph. Only route-finding changes: the path/gate/leader machinery below is
   * already geometry-agnostic, so signals, queueing and collision come along
   * untouched.
   */

  /** The clock's nightFactor 0..1: headlamp glow on every car; the lamps hide at 0 (no draw by day). */
  setNight(k) {
    this._nightFed = true;   // someone drives the night: update() stops following the HUD's clock
    this.#applyNight(k);
  }

  #applyNight(k) {
    k = Math.max(0, Math.min(1, +k || 0));
    setLondonNight(k);   // bus blinds, saloon lights, TAXI signs: one uniform in the London material
    if (Math.abs(k - this.night) < 0.005 && (k > 0.02) === this.lamps[0]?.visible) return;
    this.night = k; for (const h in _poolMat) _poolMat[h].opacity = 0.05 + 0.27 * k;      // the sun drowns a lamp's pool
    this.lampMat.emissiveIntensity = 2.6 * k; if (this.lampDrawn) this.lampDrawn.emissiveIntensity = 3.4 * k;
    const on = k > 0.02;
    for (const l of this.lamps) l.visible = on;
  }
  useGraph(district) {
    this.E = district.graph.edges;
    this.N = new Map(district.graph.nodes.map((n) => [n.id, n]));
    this.adj = new Map();
    this.E.forEach((e, i) => {
      for (const id of [e.a, e.b]) {
        const list = this.adj.get(id);
        if (list) list.push(i); else this.adj.set(id, [i]);
      }
    });
    for (const car of this.cars) { car.live = false; car.mesh.visible = false; }
  }

  /** The edge's polyline, guaranteed to start at `fromId`. Export order is not
      reliably a->b: 55 of the first 400 edges store their points backwards. */
  #oriented(e, fromId) {
    const n = this.N.get(fromId);
    const p = e.points;
    const head = Math.hypot(p[0][0] - n.x, p[0][1] - n.y);
    const tail = Math.hypot(p[p.length - 1][0] - n.x, p[p.length - 1][1] - n.y);
    return head <= tail ? p : p.slice().reverse();
  }

  /** Centre of lane `i` measured right of the centreline. */
  #laneOffset(e, i) {
    const lanes = Math.max(1, e.lanes || 1);
    const k = Math.min(i, lanes - 1);
    return (e.width / 2) * ((2 * k + 1) / (2 * lanes));
  }

  /** Shift a centreline right by `off`, one normal per segment. */
  #shift(pts, off) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.min(i, pts.length - 2)], b = pts[Math.min(i, pts.length - 2) + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1;
      out.push([pts[i][0] - (dz / l) * off, pts[i][1] + (dx / l) * off]);
    }
    return out;
  }

  /** Drive the current edge, stop-line to stop-line, then turn at its far end. */
  #extendGraph(car) {
    const e = this.E[car.edge];
    const line = this.#shift(this.#oriented(e, car.node), this.#laneOffset(e, car.lane));
    const far = e.a === car.node ? e.b : e.a;
    const node = this.N.get(far);
    const L = this.#edgeLen(line);
    /* Stop clear of the junction AND clear of the crossing in front of it.
       Clamping this to a fraction of the edge length instead -- which is what
       it used to do -- parked cars in the middle of short links, nowhere near
       a junction, waiting at a stop line that was 65% of the way down a 20m
       stub of road. */
    const jh = Math.max(e.width / 2, (this.JH ??= junctionHalves(this.E)).get(far) ?? 0);   // the crossing road's kerb, not ours
    const back = jh + 1.2 + ZEBRA_DEPTH + 1.0;
    const cut = L - back;
    const gated = cut > 3;                      // no room on this stub: no gate

    // run the edge, stopping `back` short of the junction it feeds
    let run = 0;
    for (let i = 1; i < line.length; i++) {
      const seg = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      const total = run + seg;
      if (gated && total > cut) {
        const t = Math.max(0, (cut - run) / (seg || 1));
        this.#push(car, [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t,
                         line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]);
        break;
      }
      run = total;
      this.#push(car, line[i]);
    }

    const stopAt = car.path[car.path.length - 1];
    // signalled junctions only: a quay or a dead end has nothing to obey
    if (gated && node && (node.kind === 'cross' || node.kind === 'tee')) {
      const dx = stopAt[0] - line[0][0], dz = stopAt[1] - line[0][1];
      car.gates.push({ s: car.pathLen, node: [far, 0], axis: Math.abs(dx) > Math.abs(dz) ? 0 : 1 });
    }

    // choose a way out: never double back unless the junction is a dead end
    const cand = (this.adj.get(far) ?? []).filter((id) => id !== car.edge);
    const heading = Math.atan2(stopAt[1] - line[0][1], stopAt[0] - line[0][0]);
    const next = cand.length ? this.#pickExit(cand, far, heading, car.hunt ? this.quarryAt ?? this.player : car.goal ?? null, car.goal ? (car.been ??= new Map()) : null) : car.edge;

    const ne = this.E[next];
    car.lane = Math.min(car.lane, Math.max(1, ne.lanes || 1) - 1);
    const nline = this.#shift(this.#oriented(ne, far), this.#laneOffset(ne, car.lane));
    const entry = this.#advance(nline, Math.min(ne.width / 2 + 1.2, (ne.length || 20) * 0.35));

    // one quadratic through the junction centre: sharp enough to read as a
    // corner, smooth enough that the leader check does not see a wall
    for (let k = 1; k <= 6; k++) {
      const t = k / 6, u = 1 - t;
      this.#push(car, [
        u * u * stopAt[0] + 2 * u * t * node.x + t * t * entry[0],
        u * u * stopAt[1] + 2 * u * t * node.y + t * t * entry[1],
      ]);
    }

    car.node = far;
    car.edge = next;
  }

  #edgeLen(line) {
    let L = 0;
    for (let i = 1; i < line.length; i++) L += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    return L;
  }

  /** Point `d` metres in from the start of a polyline. */
  #advance(line, d) {
    let run = 0;
    for (let i = 1; i < line.length; i++) {
      const seg = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      if (run + seg >= d) {
        const t = (d - run) / (seg || 1);
        return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t,
                line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t];
      }
      run += seg;
    }
    return line[line.length - 1];
  }

  /** Mostly straight on, the way real traffic distributes -- unless hunting,
      in which case take whichever exit closes on the target. */
  #pickExit(cand, from, heading, target, been = null) {
    const n = this.N.get(from);
    let best = cand[0], bestW = -Infinity;
    for (const id of cand) {
      const e = this.E[id];
      const p = this.#oriented(e, from);
      const far = this.N.get(e.a === from ? e.b : e.a);
      const out = Math.atan2(p[1][1] - n.y, p[1][0] - n.x);
      const turn = Math.abs(((out - heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      let w;
      if (target && far) {
        // greedy descent on the graph: the exit that ends up nearest the player
        w = -Math.hypot(far.x - target.x, far.y - target.z) - turn * 6 - (been?.get(id) ?? 0) * 150;      // `been`: a bus on its way somewhere does not go round one block for ever (game/busRide.js)
      } else {
        // weight straight-ahead heavily, then jitter so the fleet does not convoy
        w = (Math.PI - turn) * 2 + this.rand() * 1.4;
      }
      if (w > bestW) { bestW = w; best = id; }
    }
    been?.set(best, (been.get(best) ?? 0) + 1);
    return best;
  }

  /** The camera as { x, z, fx, fz } (flat, normalised), or null before the world has one. */
  #cam() {
    const c = this.world?.camera;
    if (!c) return null;
    const m = c.matrixWorld.elements;            // -Z of the camera, flattened
    const fx = -m[8], fz = -m[10], l = Math.hypot(fx, fz) || 1;
    return { x: c.position.x, z: c.position.z, fx: fx / l, fz: fz / l };
  }

  /** Drop a car onto a random edge in a ring around the player. */
  #spawnGraph(car, player) {
    if (!this.E || !this.E.length) return;   // no road graph yet (the district attaches after the first frames): try again next frame
    let pick = -1;
    /* Out of sight first (2026-09-22): the ring used to accept any edge 55-260 m
       away, so a car could materialise in the middle of the view. Forty tries
       insist on an edge the camera is not looking at; then anything in range. */
    const cam = this.#cam();
    const long = !!car.spec.long;
    for (let tries = 0; tries < 60 && pick < 0; tries++) {
      const id = Math.floor(this.rand() * this.E.length);
      const p = this.E[id].points[0];
      const d = Math.hypot(p[0] - player.x, p[1] - player.z);
      // a bus wants a whole edge to stand on: never a stub where it would straddle two junctions
      if (d > 55 && d < 260 && (tries >= 40 || !inView(p[0], p[1], cam, 240)) && (!long || this.#edgeLen(this.E[id].points) > car.spec.L + 12)) pick = id;
    }
    if (pick < 0) return;                       // nothing in range this frame

    const e = this.E[pick];
    car.edge = pick;
    car.node = e.a;
    car.lane = this.rand() < 0.65 ? 0 : 1;
    const road = (CLASS_SPEED[e.class] ?? 11) * (0.85 + this.rand() * 0.3);
    car.cruise = car.hunt ? (car.pursuitCruise ?? road) * (this.difficulty?.pursuit ?? 1) : road;   // a hunting cruiser keeps its own pace; the zero-star patrol drives at road speed like everyone else
    car.baseCruise = undefined; car.fleeT = 0; car.vhp = undefined; car.stoppedBy = undefined;   // a new incarnation: a new base for the flee boost, a whole engine
    car.path = []; car.gates = []; car.pathLen = 0; car.s = 0;
    const line = this.#shift(this.#oriented(e, e.a), this.#laneOffset(e, car.lane));
    this.#push(car, line[0]);
    let guard = 0;
    while (car.pathLen < LOOKAHEAD && guard++ < 40) this.#extendGraph(car);
    car.speed = car.cruise * 0.7;
    /* A bus starts half its length in, so its tail is clear of the junction
       it spawned at (a car's centre starts ON the node; a bus's rear axle
       sample needs path behind it too), and it only appears where it fits. */
    if (long) car.s = car.spec.L * 0.5 + 1;
    this.#place(car);
    if (this.#crowded(car)) { car.path = []; car.gates = []; car.pathLen = 0; car.s = 0; return; }   // no room: another edge next frame
    car.live = true;
    car.mesh.visible = true;
    // Little Tokyo runs on taxis: two in five civilians spawning there take the classic liveries (black, yellow-green, deep green) -- not a bus or a black cab, whose paint is the point
    if (!car.hunt && !car.fixedPaint && this.world?.district?.districtAt?.(car.x, car.z) === 'LITTLE TOKYO' && this.rand() < 0.4) car.mesh.material?.color?.setHex([0x101214, 0xd8d24c, 0x1d5a3a][Math.floor(this.rand() * 3)]);
  }

  /** A bus on its way to where you stand (game/busRide.js): one of the fleet, put on a road that comes past you, out of your sight. The car, or null. */
  sendBus(player) {
    const bus = this.cars.filter((c) => c.style === 'bus' && !c.held).sort((a, b) => (a.live ? Math.hypot(a.x - player.x, a.z - player.z) : 1e9) - (b.live ? Math.hypot(b.x - player.x, b.z - player.z) : 1e9)).pop();
    if (!bus || !this.E) return null;
    const cam = this.#cam(), goal = { x: player.x, z: player.z };
    for (const seen of [false, true]) for (let id = 0; id < this.E.length; id++) {
      const e = this.E[id]; if (e.class === 'freeway' || e.class === 'ramp') continue;
      for (const from of [e.a, e.b]) {
        const pts = this.#oriented(e, from), d = Math.hypot(pts[0][0] - goal.x, pts[0][1] - goal.z);
        if (d < 35 || d > 170 || (!seen && inView(pts[0][0], pts[0][1], cam, 240)) || this.#edgeLen(pts) < bus.spec.L + 12) continue;
        const lane = Math.max(1, e.lanes || 1) - 1, c = { edge: id, node: from, lane, goal, spec: bus.spec, path: [], gates: [], pathLen: 0, s: 0 };
        this.#push(c, this.#shift(pts, this.#laneOffset(e, lane))[0]);
        for (let k = 0; k < 12 && c.pathLen < LOOKAHEAD + 40; k++) this.#extendGraph(c);
        if (!c.path.some((p) => p[2] > 35 && Math.hypot(p[0] - goal.x, p[1] - goal.z) < 60) || !passes(c.path, goal, 13)) continue;
        Object.assign(bus, c, { s: bus.spec.L * 0.5 + 1, cruise: 11, speed: 8, fleeT: 0, vhp: undefined, baseCruise: undefined, stoppedBy: undefined, live: false });
        this.#place(bus); if (this.#crowded(bus)) continue;
        bus.live = true; bus.mesh.visible = true; return bus;
      }
    }
    return null;
  }

  /** Append the next block plus the manoeuvre through the junction at its end. */
  #extend(car) {
    const rand = this.rand;
    const { node, dir, lane } = car;
    const next = [node[0] + dir[0], node[1] + dir[1]];

    // run up to the stop line of the next junction
    const entry = lanePoint(next[0], next[1], dir, lane);
    const stop = [entry[0] - dir[0] * STOP_LINE, entry[1] - dir[1] * STOP_LINE];
    this.#push(car, stop);
    car.gates.push({ s: car.pathLen, node: next.slice(), axis: axisOf(dir) });

    // pick a way through: mostly straight, and never a U-turn
    const roll = rand();
    const turn = roll < 0.62 ? 0 : roll < 0.81 ? 1 : 3;      // straight / right / left
    const nd = DIRS[(DIRS.indexOf(dir) + turn) % 4];

    if (turn === 0) {
      this.#push(car, lanePoint(next[0], next[1], dir, lane));
      this.#push(car, [
        lanePoint(next[0], next[1], dir, lane)[0] + dir[0] * (ROAD_HALF + 2),
        lanePoint(next[0], next[1], dir, lane)[1] + dir[1] * (ROAD_HALF + 2),
      ]);
    } else {
      // both radii must stay inside the stop line, or the path doubles back:
      // the arc would start further out than the point the car stops at
      const radius = turn === 1 ? 6.5 : 9.2;                // right is tighter
      const pd = lanePoint(next[0], next[1], dir, lane);
      const pe = lanePoint(next[0], next[1], nd, lane);
      const C = dir[0] !== 0 ? [pe[0], pd[1]] : [pd[0], pe[1]];
      const start = [C[0] - dir[0] * radius, C[1] - dir[1] * radius];
      const centre = [start[0] + nd[0] * radius, start[1] + nd[1] * radius];
      this.#push(car, start);
      let a0 = Math.atan2(-nd[1], -nd[0]);
      let a1 = Math.atan2(dir[1], dir[0]);
      while (a1 - a0 > Math.PI) a1 -= Math.PI * 2;
      while (a1 - a0 < -Math.PI) a1 += Math.PI * 2;
      for (let k = 1; k <= 8; k++) {
        const a = a0 + (a1 - a0) * (k / 8);
        this.#push(car, [centre[0] + Math.cos(a) * radius, centre[1] + Math.sin(a) * radius]);
      }
      this.#push(car, [
        C[0] + nd[0] * (radius + ROAD_HALF), C[1] + nd[1] * (radius + ROAD_HALF),
      ]);
    }
    car.node = next;
    car.dir = nd;
  }

  #push(car, p) {
    const last = car.path[car.path.length - 1];
    if (last) car.pathLen += Math.hypot(p[0] - last[0], p[1] - last[1]);
    car.path.push([p[0], p[1], car.pathLen]);
  }

  spawn(car, player, first) {
    if (this.E) return this.#spawnGraph(car, player);
    const rand = this.rand;
    const pi = Math.round(player.x / CELL), pj = Math.round(player.z / CELL);
    const ring = first ? 1 : 2;
    const i = pi + Math.round((rand() * 2 - 1) * ring);
    const j = pj + Math.round((rand() * 2 - 1) * ring);
    car.dir = DIRS[Math.floor(rand() * 4)];
    car.lane = rand() < 0.5 ? 0.5 : 1.5;
    car.node = [i, j];
    car.path = []; car.gates = []; car.pathLen = 0; car.s = 0;
    const p0 = lanePoint(i, j, car.dir, car.lane);
    // start mid-block, never inside a junction box
    const back = CELL * 0.42;
    this.#push(car, [p0[0] - car.dir[0] * back, p0[1] - car.dir[1] * back]);
    this.#extend(car);
    this.#extend(car);
    car.speed = car.cruise * 0.7;
    car.live = true;
    car.mesh.visible = true;
    this.#place(car);
  }

  /** Point `s` metres along a car's path, into `out` [x, z]. */
  #at(path, s, out) {
    let k = 1;
    while (k < path.length - 1 && path[k][2] < s) k++;
    const a = path[k - 1], b = path[k];
    const t = Math.max(0, Math.min(1, (s - a[2]) / Math.max(1e-4, b[2] - a[2])));
    out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t;
    return out;
  }

  /** Position and heading at the current distance along the path. */
  #place(car) {
    const path = car.path;
    /* A long vehicle rides its two axles: each on the path, half a wheelbase
       either side of s, the body on the chord between them. On a straight it
       is the same as below; through a corner the rear cuts inside the front
       (off-tracking), where a 10.5 m body pinned tangent at its centre swung
       its tail across the other lane. */
    if (car.spec.long && path.length > 1) {
      const h = car.spec.axleHalf ?? car.spec.L * 0.28;
      const f = this.#at(path, car.s + h, this._pf ??= [0, 0]), r = this.#at(path, Math.max(0, car.s - h), this._pr ??= [0, 0]);
      car.x = (f[0] + r[0]) * 0.5;
      car.z = (f[1] + r[1]) * 0.5;
      const dx = f[0] - r[0], dz = f[1] - r[1];
      if (dx * dx + dz * dz > 1e-6) car.yaw = Math.atan2(-dz, dx);
      car.mesh.position.set(car.x, groundHeightAt(car.x, car.z, this.layerHint(car)), car.z);
      car.mesh.rotation.y = car.yaw;
      return;
    }
    let k = 1;
    while (k < path.length - 1 && path[k][2] < car.s) k++;
    const a = path[k - 1], b = path[k];
    const seg = Math.max(1e-4, b[2] - a[2]);
    const t = Math.max(0, Math.min(1, (car.s - a[2]) / seg));
    car.x = a[0] + (b[0] - a[0]) * t;
    car.z = a[1] + (b[1] - a[1]) * t;
    car.yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    // bridges: the deck is 7.6m up, and a car at y=0 drives through it
    car.mesh.position.set(car.x, groundHeightAt(car.x, car.z, this.layerHint(car)), car.z);
    car.mesh.rotation.y = car.yaw;
  }

  bodies(target = null) {
    const out = target || [];
    if (!target) out.length = 0;
    for (let i = 0; i < this.police.length; i++) {
      const c = this.police[i];
      if (!c.live) continue;
      if (!c.body) {
        c.body = { x: c.x, z: c.z, yaw: c.yaw, offsets: c.offsets, radius: c.radius, reach: c.reach, tag: 'police', car: c };
      } else {
        c.body.x = c.x; c.body.z = c.z; c.body.yaw = c.yaw;
      }
      out.push(c.body);
    }
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (!c.live) continue;
      if (!c.body) {
        c.body = { x: c.x, z: c.z, yaw: c.yaw, offsets: c.offsets, radius: c.radius, reach: c.reach, tag: 'traffic', car: c };
      } else {
        c.body.x = c.x; c.body.z = c.z; c.body.yaw = c.yaw;
      }
      out.push(c.body);
    }
    return out;
  }

  /* Dropped weapons: a downed officer's gun stays on the road for 40 s and the
     player can walk over it to take it (GTA's oldest loop). One list, no
     allocation beyond the drop record; the gun mesh is re-parented, not cloned. */
  #dropWeapon(c) {
    this.drops ??= [];
    const g = c.gun; if (!g) return;
    c.joints.armR.remove(g);
    g.position.set(c.officer.position.x + 0.4, groundHeightAt(c.officer.position.x, c.officer.position.z) + 0.03, c.officer.position.z + 0.3);
    g.rotation.set(Math.PI / 2, 0, this.rand() * Math.PI * 2);
    g.visible = true;
    this.scene.add(g);
    this.drops.push({ kind: c.gunKind, mesh: g, t: 40, x: g.position.x, z: g.position.z, halo: this.#halo('gun', g.position.x, g.position.z) });
    c.gun = null;
    if (this.rand() < 0.15) {   // some wore a vest worth having: half your armour back (main handles 'armour')
      /* ponytail: a vertex-coloured box in the officers' material, shared geometry. A transient pickup, not city detail (rule 3's range-board exception). */
      if (!this._vestGeo) {
        const g = new THREE.BoxGeometry(0.44, 0.10, 0.34), n = g.attributes.position.count, col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { col[i * 3] = 0.10; col[i * 3 + 1] = 0.14; col[i * 3 + 2] = 0.26; }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        this._vestGeo = g;
      }
      const v = new THREE.Mesh(this._vestGeo, officerMaterial());
      v.position.set(c.officer.position.x - 0.3, groundHeightAt(c.officer.position.x, c.officer.position.z) + 0.05, c.officer.position.z + 0.5);
      v.rotation.y = this.rand() * Math.PI;
      this.scene.add(v);
      this.drops.push({ kind: 'armour', mesh: v, t: 40, x: v.position.x, z: v.position.z, halo: this.#halo('armour', v.position.x, v.position.z) });
    }
    if (this.rand() < 0.2) {   // one in five carried a grenade
      const look = this.grenadeLook;   // the thrown grenade's own geometry and material, so a dropped one is the same object
      if (!look) return;
      const n = new THREE.Mesh(look.geo, look.mat);
      n.position.set(c.officer.position.x - 0.5, groundHeightAt(c.officer.position.x, c.officer.position.z) + 0.08, c.officer.position.z - 0.2);
      this.scene.add(n);
      this.drops.push({ kind: 'grenade', mesh: n, t: 40, x: n.position.x, z: n.position.z, halo: this.#halo('grenade', n.position.x, n.position.z) });
    }
  }

  /** The glowing disc under a drop, a hair above the ground. */
  #halo(kind, x, z) {
    const h = haloMesh(kind);
    h.position.set(x, groundHeightAt(x, z) + 0.02, z);
    this.scene.add(h);
    return h;
  }

  /** One entry point for 'a player round hit an officer-shaped thing': door officer or rooftop marksman. Posts belong to the roadblock. */
  hitAny(ref, damage = 26) {
    if (!ref) return false;
    if (ref.mesh) return this.officerHit(ref, damage);
    if (ref.roof) return this.hitMark(ref, damage);
    return false;
  }

  /** Rooftop marksmen as weapon targets. */
  markTargets(out) {
    for (const m of this.marks ?? []) if (!m.down) out.push({ x: m.group.position.x, z: m.group.position.z, y: m.group.position.y + 1.15, r: 0.42, kind: 'officer', ref: m });
  }

  /** A player round hit a marksman: two rifle rounds and he is gone from the roof. */
  hitMark(m, damage = 26) {
    if (!m || m.down) return false;
    m.hp = (m.hp ?? 60) - damage;
    if (m.hp <= 0) {
      this.onOfficerDown?.(m.group.position.x, m.group.position.z);
      // he falls where he stood and lies on the roof for a while; #rooftops plays the fall and clears him
      m.down = 0.001; m.gun && (m.gun.visible = false);
      this.blood?.stamp(m.group.position.x, m.group.position.y + 0.01, m.group.position.z, 0, 1, 0, 1.1);
      this.chatter?.radioPool?.('down');
      return true;
    }
    return false;
  }

  /** Called by main each frame: hands back a dropped weapon kind if the player stands on one. */
  pickupAt(x, z) {
    if (!this.drops) return null;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (Math.hypot(d.x - x, d.z - z) < 1.2) { this.scene.remove(d.mesh); if (d.halo) this.scene.remove(d.halo); this.drops.splice(i, 1); return d.kind; }
    }
    return null;
  }

  #tickDrops(dt) {
    if (!this.drops) return;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.t -= dt;
      d.mesh.rotateOnWorldAxis(_UP, dt * 1.4);                        // a pickup turns slowly: it reads as something to take, not litter
      if (d.t < 6) d.mesh.visible = Math.floor(d.t * 5) % 2 === 0;   // the last six seconds blink, the way GTA's pickups say 'last chance'
      if (d.halo) { d.halo.visible = d.mesh.visible; d.halo.scale.setScalar(1 + 0.12 * Math.sin(d.t * 4)); }   // the halo breathes
      if (d.t <= 0) { this.scene.remove(d.mesh); if (d.halo) this.scene.remove(d.halo); this.drops.splice(i, 1); }
    }
  }

  /** A player round hit a deployed officer. Two rifle rounds or four pistol rounds put him down. */
  officerHit(c, damage = 26) {
    if (!c?.deployed || c.down > 0) return false;
    c.hp -= damage;
    c.quietFor = 0;
    c.hitT = 0.35;                                     // stagger: torso snaps away from the round, then eases back
    if (c.hp <= 0) { c.state = 'down'; c.down = 0.001; this.chatter?.radioPool?.('down'); this.#dropWeapon(c); this.blood?.stamp(c.officer.position.x, c.officer.position.y + 0.01, c.officer.position.z, 0, 1, 0, 1 + this.rand() * 0.6); this.onOfficerDown?.(c.officer.position.x, c.officer.position.z); return true; }   // whoever did it and with what: a bullet, a fist, a grenade or a bonnet (storyMissions.js counts these)
    return false;
  }

  /* One aimed police round at the player, whoever fires it: the target's
     profile (crouched is smaller), the shooter's skill at this star level on
     top of the weapon's own spread, the roll, and the report to main. The
     door officers, the rooftop rifles, the door gunner and the roadblock's
     posts all fire through here, so a change to how the police shoot is one
     change. Public for roadblock.js. */
  fireAt(ox, oy, oz, player, kind, stars, jitterMul = 1, dmgMul = 1) {
    const prof = targetProfile(!!player.onFoot, !!player.crouch);
    const ty = (player.y ?? 0) + prof.y;
    const gap = Math.hypot(player.x - ox, player.z - oz);
    const w = ARSENAL[kind];
    const landed = shotLands(ox, oy, oz, player.x, ty, player.z, prof.r, aimJitter(stars, gap, player.speed ?? 0) * jitterMul + w.restSpread, this.rand);
    this._from ??= { x: 0, y: 0, z: 0 };
    this._from.x = ox; this._from.y = oy; this._from.z = oz;
    this.onShot?.(gap, landed, w.damage * dmgMul, this._from, kind);
    if (gap < 60) this.puffs?.puff(ox, oy, oz, { r: 0.20, g: 0.19, b: 0.18, life: 0.5, vy: 0.5 });   // a wisp off his muzzle too
    if (gap < 30) { const dl = Math.hypot(player.x - ox, player.z - oz) || 1; this.brass?.(ox, oy - 0.05, oz, (player.x - ox) / dl, (player.z - oz) / dl); }   // and brass off his breech (weapon.eject)
    if (this.flashLight && gap < 35) {
      // the muzzle lights the street for a frame: the player's flash light, borrowed (grenades borrow it too)
      this.flashLight.position.set(ox, oy, oz); this.flashLight.intensity = 3.2; this._flashT = 0.06;
    }
    if (this.tracers) {
      // a hit stops at you; a miss goes past, offset the way a miss is: a stride wide, on through
      const miss = landed ? 0 : 0.6 + this.rand() * 1.4, a = this.rand() * Math.PI * 2;
      const ex = player.x + Math.cos(a) * miss, ey = ty + (landed ? 0 : (this.rand() - 0.5) * 0.8), ez = player.z + Math.sin(a) * miss;
      const over = landed ? 1 : 1 + 18 / Math.max(1, gap);   // a miss carries ~18 m past you
      this.tracers.add(ox, oy, oz, ox + (ex - ox) * over, oy + (ey - oy) * over, oz + (ez - oz) * over, 'police');
    }
    return landed;
  }

  /* --- rooftop marksmen (four stars and up) ---
     Two rifles on the two tallest roofs 45-130 m out, crossing fire. They are
     not in cars and never come down: they appear when the level is reached,
     fire aimed bursts with a real line of sight from height (their own roof's
     box is excluded from the test, or it would block them), and leave when the
     stars fall. Cost: 2 officers = 16 meshes, and they are seeded like the rest. */
  #rooftops(player, dt) {
    const stars = Math.floor(this.wanted);
    this.marks ??= [];
    if (stars < 4) {
      for (const m of this.marks) { this.scene.remove(m.group); }
      this.marks.length = 0;
      return;
    }
    // you have moved on: marksmen 220 m behind you are scenery, so re-place them
    let nearest = Infinity; for (const m of this.marks) { const d = Math.hypot(m.group.position.x - player.x, m.group.position.z - player.z); if (d < nearest) nearest = d; }
    if (this.marks.length && nearest > 220) {
      for (const m of this.marks) this.scene.remove(m.group);
      this.marks.length = 0;
    }
    if (!this.marks.length && this.world?.district) {
      const roofs = roofsNear(this.world.district, player.x, player.z, 140, 24);
      const picks = pickRooftops(roofs, player.x, player.z);
      for (let i = 0; i < picks.length; i++) {
        const r = picks[i];
        const built = buildOfficer(90 + i, { swat: true });   // rooftops are a four-star response: tactical dress
        built.group.position.set(r.x, r.h + 0.5, r.z);
        // at five stars the first marksman carries the sniper rifle: one round every 1.15 s that takes most of your health
        const kind = stars >= 5 && i === 0 ? 'sniper' : 'rifle';
        const gun = buildWeaponMesh(kind); gun.position.set(0, -0.58, 0); gun.rotation.z = -Math.PI / 2;
        const flash = muzzleFlashMesh(kind); gun.add(flash);   // you see the rooftop shot before you hear it
        built.joints.armR.add(gun);
        this.scene.add(built.group);
        this.marks.push({ group: built.group, joints: built.joints, blender: new PoseBlender(), roof: r, fireT: 1.5 + i, burstLeft: 0, poseT: 0, gun, flash, flashT: 0, down: 0, kind });
        this.chatter?.radioPool?.('rooftops');
      }
    }
    const ty = (player.y ?? 0) + targetProfile(!!player.onFoot, !!player.crouch).y;
    for (let mi = this.marks.length - 1; mi >= 0; mi--) {
      const m = this.marks[mi];
      if (m.down > 0) {   // down: the fall plays out, then he is cleared from the roof
        m.down += dt;
        m.blender.apply(m.joints, 'fall', Math.min(1, m.down / 0.6), dt, 0.1);
        if (m.down > 9) { this.scene.remove(m.group); this.marks.splice(mi, 1); }
        continue;
      }
      const gx = m.group.position.x, gz = m.group.position.z, gy = m.group.position.y + 1.3;
      const face = Math.atan2(-(player.z - gz), player.x - gx);
      m.group.rotation.y = face;
      m.poseT += dt;
      m.blender.apply(m.joints, 'aim', m.poseT, dt, 0.3);
      if (m.flash) { m.flashT -= dt; m.flash.visible = m.flashT > 0; }
      const bldg = (this._bldg || []).filter((b) => Math.hypot(b.x - m.roof.x, b.z - m.roof.z) > 1);   // his own roof cannot block him
      const canSee = hasLineOfSight(gx, gy, gz, player.x, ty, player.z, bldg, this.cars, null);
      m.fireT -= dt;
      if (canSee && m.fireT <= 0) {
        const mk = m.kind ?? 'rifle';
        if (m.burstLeft <= 0) m.burstLeft = mk === 'sniper' ? 1 : burstFor('rifle').shots;
        m.burstLeft--;
        m.fireT = m.burstLeft > 0 ? burstFor('rifle').gap : (mk === 'sniper' ? 2.6 + this.rand() * 1.4 : 1.4 + this.rand() * 1.2);
        this.fireAt(gx, gy, gz, player, mk, stars, mk === 'sniper' ? 0.6 : 0.8);   // a braced rifle from height: steadier than the street; the sniper steadier still
        m.flashT = 0.07;
      }
    }
  }

  /* --- the door gunner (five stars) ---
     The helicopter already holds a searchlight on you; at five stars somebody
     leans out of it with an SMG. Bursts every 2.5 s with a line of sight from
     altitude, wide jitter for a moving platform. No new mesh: the muzzle is
     the aircraft's position. */
  #airGunner(player, dt) {
    const h = this.heli;
    if (!h || Math.floor(this.wanted) < 5 || h.landed) { this._gunT = 1.5; return; }
    if (this._heliFlashT > 0) { this._heliFlashT -= dt; if (this._heliFlashT <= 0 && h.gunFlash) h.gunFlash.visible = false; }
    this._gunT = (this._gunT ?? 1.5) - dt;
    if (this._gunT > 0) return;
    const ty = (player.y ?? 0) + targetProfile(!!player.onFoot, !!player.crouch).y;
    const canSee = hasLineOfSight(h.pos.x, h.pos.y - 1, h.pos.z, player.x, ty, player.z, this._bldg || [], [], null);
    this._gunBurst = (this._gunBurst ?? 0) > 0 ? this._gunBurst - 1 : burstFor('smg').shots - 1;
    this._gunT = this._gunBurst > 0 ? burstFor('smg').gap : 2.5 + this.rand() * 1.5;
    if (!canSee) return;
    this.fireAt(h.pos.x, h.pos.y - 1, h.pos.z, player, 'smg', 5, 1.3);   // a moving platform: wide
    if (h.group && !h.gunFlash) { h.gunFlash = muzzleFlashMesh('smg'); h.gunFlash.position.set(0.4, -0.9, 1.3); h.group.add(h.gunFlash); }   // the door gun's flash, on the aircraft
    if (h.gunFlash) { h.gunFlash.visible = true; this._heliFlashT = 0.07; }
    this.crowd?.panic?.(player.x, player.z, 18);
  }

  update(player, dt, time) {
    /* The night path. 15f63a9 had main call setNight(clock.nightFactor) every
       frame; the call is gone from main (lost in a merge), so a day boot ran
       into the night with every headlamp -- and every London blind, saloon
       light and TAXI sign -- still dark, while main's setStreakNight drew
       streaks on the dark lamps. Until main feeds it again, follow the HUD's
       clock on main's own curve (nightOf); one external setNight() call takes
       over for good. Cheap: setNight returns early unless the factor moved. */
    if (!this._nightFed) { const hr = this.hud?.clock?.hour; if (hr !== undefined) this.#applyNight(nightOf(hr)); }
    this.#driveRacers(dt);
    /* One building scan for the whole frame: every shooter is within ~65 m of
       the player, so the player's 9-chunk neighbourhood serves them all. Eleven
       per-shooter scans at four stars were eleven allocations a frame. */
    this.player = player;   // the roadblock's rifles aim at whoever this is, on foot or in the car
    this._bldg = this.world?.nearbyBuildings ? this.world.nearbyBuildings(player.x, player.z) : [];
    this._onDoor = 0; this._deployed = 0; for (const q of this.police) if (q.deployed) this._deployed++;
    for (const v of this.cars) if (v.fleeT > 0) { v.fleeT -= dt; if (v.fleeT <= 0 && v.baseCruise) v.cruise = v.baseCruise; }
    this.#tickDrops(dt);
    if (this._flashT > 0) { this._flashT -= dt; if (this._flashT <= 0) this.flashLight.intensity = 0; }
    if (this.puffs) {   // dead engines smoke: every disabled vehicle within 120 m puts up a grey puff eight times a second
      this._puffT = (this._puffT ?? 0) - dt;
      if (this._puffT <= 0) {
        this._puffT = 0.125;
        for (const v of this.cars) if (v.live && v.vhp === 0 && Math.hypot(v.x - player.x, v.z - player.z) < 120) this.puffs.puff(v.x + Math.cos(v.yaw) * 1.4, (v.mesh?.position.y ?? 0) + 1.0, v.z - Math.sin(v.yaw) * 1.4, { r: 0.13, g: 0.13, b: 0.14, life: 2.2, vy: 1.1 });
        for (const v of this.police) if (v.live && v.vhp === 0 && Math.hypot(v.x - player.x, v.z - player.z) < 120) this.puffs.puff(v.x + Math.cos(v.yaw) * 1.4, (v.mesh?.position.y ?? 0) + 1.0, v.z - Math.sin(v.yaw) * 1.4, { r: 0.13, g: 0.13, b: 0.14, life: 2.2, vy: 1.1 });
      }
    }
    this.#rooftops(player, dt);
    this.#airGunner(player, dt);
    this.hot = false;   // set true below by any officer who can see you this frame
    this.time = time !== undefined ? time : this.time + dt;
    const t = this.time;
    this.player = player;
    /* Street Intimidation (reputation <= -300): civilians ahead of you yield.
       Coming up fast behind a car, it puts its foot down and pulls on for a
       few seconds (the same flee boost the fugitive chases use), one in five
       with a horn. Outlaws get an open road; everyone else sits in traffic. */
    if (typeof window !== 'undefined' && (window._reputation?.score ?? 0) <= -300 && Math.abs(player.fwdSpeed ?? 0) > 14) {
      const fx = Math.cos(player.yaw ?? 0), fz = -Math.sin(player.yaw ?? 0);
      for (const v of this.cars) {
        if (!v.live || v.fleeT > 0) continue;
        const dx = v.x - player.x, dz = v.z - player.z, d = Math.hypot(dx, dz);
        if (d > 30 || d < 3 || dx * fx + dz * fz < d * 0.8) continue;   // ahead of you, in your lane's cone
        v.baseCruise ??= v.cruise; v.cruise = Math.max(v.cruise, v.baseCruise * 1.45); v.fleeT = 4;
        if (this.rand() < 0.2) this.honk?.(v.x, v.z);
      }
    }
    this.#updateWanted(player, dt, t);
    /* Two ways to lose them (policeAi.evasionDecay): get 240 m clear of
       every cruiser, or break line of sight and stay unseen for ten seconds
       while they search where they last had you. `hot` is THIS frame's
       answer: update() resets it, #updateWanted's loop sets it, then this runs. */
    if (this.blind) this.hot = false;            // underground, or in a train under way (main.js, world/tokyoRail.js)
    if (this.spotted) { this.hot = true; this.spotted = false; }      // the railway's own police (railPeople.js)
    if (this.hot) {
      if (this.coldFor > 6 && this.wanted > 0) this.chatter?.radioPool?.('regained');
      this.coldFor = 0; this.seenX = player.x; this.seenZ = player.z;
    } else {
      this.coldFor = (this.coldFor ?? 0) + dt;
      if (this.wanted > 0 && this.coldFor > 5 && (this._nearest ?? Infinity) < 200) {
        this._searchT = (this._searchT ?? 0) - dt;
        if (this._searchT <= 0) {
          this._searchT = 9 + this.rand() * 5;
          // half the calls name the district they last had you in; the rest are the pool
          const dn = this.seenX !== undefined && this.world?.district?.districtAt?.(this.seenX, this.seenZ);
          if (dn && this.rand() < 0.5) this.chatter?.radio?.(`Last seen in ${spoken(dn)}. Units sweep the area.`); else this.chatter?.radioPool?.('search');
        }
      }
    }
    /* ...and neither counts until somebody ANSWERING has been where they last
       had you, or you are well away from there yourself (policeAi.Response). */
    const hiding = this.response.update(dt, { wanted: this.wanted, hot: this.hot || !!this.eyesOn, coldFor: this.coldFor, x: this.seenX, z: this.seenZ, at: this._atScene, inside: this._inShop });
    if (this.wanted > 0) {
      const away = this.response.there || Math.hypot(player.x - (this.seenX ?? player.x), player.z - (this.seenZ ?? player.z)) > 200;
      this.cool = (away && (this._nearest ?? Infinity) > 240 && !this.eyesOn) ? this.cool + dt : 0;
      let rate = evasionDecay({ hot: this.hot, eyesOn: this.eyesOn, coldFor: hiding, nearest: this.response.there ? 0 : Infinity, wanted: this.wanted, cool: this.cool });
      // Civic Priority (reputation >= 750): heat drops half again as fast. Listed as a perk since the phone shipped; consumed here since 2026-09-08.
      if (rate > 0 && typeof window !== 'undefined' && (window._reputation?.score ?? 0) >= 750) rate *= 1.5;
      if (this.trail) rate = 0;                  // they know which train you are on (railPolice.js RideTrail)
      rate *= (this.difficulty ?? DIFFICULTY.hard).decayScale;   // easy: they give up two and a half times faster
      if (rate > 0) {
        const before = this.wanted;
        this.wanted = Math.max(0, this.wanted - dt * rate);
        if (before > 0 && this.wanted === 0 && this.coldFor > 5) { this.chatter?.radioPool?.('lost'); this.hud?.flash?.('YOU LOST THEM'); }
      }
    } else this.coldFor = 0;
    if (this.wanted < 4) this._swatShown = false;
    if (this.wanted <= 0) this._told = false;

    // Hoist police-active check out of per-car loop
    /* Which cruisers have their lights on -- hunting you, or a patrol on a
       call / chase. Civilians pull over for any of them, not only for yours. */
    const lit = this._lit ??= [];
    lit.length = 0;
    for (let i = 0; i < this.police.length; i++) {
      const q = this.police[i];
      if (q.live && ((this.wanted >= 1 && q.hunt) || q.respondT > 0)) lit.push(q);
    }
    const policeActive = lit.length > 0;
    const nearLit = (x, z, r) => { for (let i = 0; i < lit.length; i++) { const q = lit[i]; if (Math.hypot(q.x - x, q.z - z) < r) return true; } return false; };

    /* Far tier (2026-09-22). A civilian more than 220 m out (despawn is 320)
       is a few pixels on the horizon: it steps every 4th frame with dt*4,
       staggered by index so a quarter of the far cars step each frame. Every
       integration in this loop uses `step`, so speed and distance per second
       are unchanged and the stop-line clamp below is a hard constraint at any
       step; the accel lag (limit - speed) * 2.2 * step stays under 1 up to
       step = 0.45 s, so a 4x step never overshoots the limit. Whatever matters
       stays per frame: cars within 220 m, a fugitive being chased (fleeT > 0),
       hunt / chase / ramming. `farEvery` is the bench's off switch (1).
       Bench, scratchpad/rec/traffic-bench.mjs (node, 40 cars, 29 near / 11
       far, 600 frames at 1/60): farEvery=1 reproduces the old positions bit
       for bit; farEvery=4 costs 0.030 -> 0.025 ms per update, and with the
       route dice fixed 25 of 40 cars sit within 5 cm of the per-frame run
       after 10 s (speeds equal) -- the rest differ by a light or lane
       decision sampled a frame apart, the worst two straddling the 220 m
       line itself. */
    const farEvery = this.farEvery ?? 4;
    const frame = this._frame = ((this._frame ?? 0) + 1) | 0;
    const cars = this.cars;
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      if (!car.live) { this.spawn(car, player, false); continue; }
      let step = dt;
      const pdx = car.x - player.x, pdz = car.z - player.z;
      if (pdx * pdx + pdz * pdz > 220 * 220 && !car.hunt && !car.chase && !(car.ramming > 0) && !(car.fleeT > 0)) {
        if ((i + frame) % farEvery !== 0) continue;
        step = dt * farEvery;
      }

      // keep at least a junction of path in front of us
      let guard = 0;
      while (car.pathLen - car.s < (this.E ? LOOKAHEAD : CELL * 1.2) && guard++ < 40) {
        if (this.E) this.#extendGraph(car); else this.#extend(car);
      }
      while (car.gates.length && car.gates[0].s < car.s - 2) car.gates.shift();

      let limit = car.cruise;

      /* --- the light at the next junction ---
         The deceleration curve alone is not enough: braking asymptotically
         still trickles a car over the line at walking pace, and once the gate
         is behind it the check stops applying and it bolts across. A stop line
         is a hard constraint, so it is enforced as one below. */
      let hold = null;
      const gate = car.gates[0];
      if (gate) {
        /* The line is where the NOSE stops. gate.s was tuned for a sedan's
           centre (half length 2.31 m); a bus's centre stops stopBack earlier
           (2.94 m), or its front half sat across the crossing. */
        const gs = gate.s - (car.spec.stopBack || 0);
        const gap = gs - car.s;
        if (gap < 60) {
          const state = signalState(gate.node[0], gate.node[1], gate.axis, t);
          // amber only stops you if you could still pull up for it
          const mustStop = state === 'red'
            || (state === 'amber' && gap > car.speed * 1.1);
          /* -0.05: never drag a committed car back. A far-tier car (step = 4 dt)
             checks the line a quarter as often, so it can already be
             speed * (step - dt) past it when it looks -- and then bolt through a
             red the per-frame car stopped for (bench: one car 61.7 m ahead
             after 10 s). Widen the window by exactly that overshoot: zero for a
             per-frame car, up to ~1.1 m at 17 m/s for a far one. */
          if (mustStop && gap > -0.05 - car.speed * (step - dt)) {
            hold = gs;
            limit = Math.min(limit, Math.sqrt(Math.max(0, gap) * 2 * 4.5));
          }
        }
      }

      /* --- whatever is in front, including the player --- */
      const lead = this.#leaderLimit(car, player);
      limit = Math.min(limit, lead);
      if ((this.wet || 0) > 0.3) limit = Math.min(limit, car.cruise * (1 - 0.28 * this.wet));   // rain: civilians ease off, up to 28% (main sets traffic.wet from the weather)
      /* Held by a CAR (not a light) at a standstill for a few seconds: a horn,
         with a cooldown so a jam is a scatter of horns, not a chord. The player
         parked across a lane gets the same treatment -- that is the point. */
      if (!car.hunt && lead < 1.0 && car.speed < 0.6) {
        car.stuckT = (car.stuckT ?? 0) + step;
        if (car.stuckT > 2.5 + this.rand() * 2) { car.stuckT = -2 - this.rand() * 4; this.honk?.(car.x, car.z); }
      } else if ((car.stuckT ?? 0) > 0) car.stuckT = 0;
      /* Sirens: civilians within 70 m of a pursuit slow to a crawl and drift
         to the kerb lane, so a chase runs through parting traffic. */
      if (!car.hunt && policeActive && car.fleeT <= 0 && nearLit(car.x, car.z, 70)) {   // (a fleeing fugitive does not pull over for its own pursuer)
        limit = Math.min(limit, 2.5);
        car.lane = Math.max(car.lane, Math.max(1, this.E[car.edge]?.lanes || 1) - 1);   // car.edge is an INDEX into E
      }

      if (car.held) limit = 0;                        // the driver has stopped to deal with you (game/roadRage.js)

      const accel = limit > car.speed ? 4.5 : 9.0;
      car.speed += Math.max(-accel, Math.min(accel, limit - car.speed)) * step * 2.2;
      car.stopped = car.speed < 0.4;
      if (car.laneCooldown > 0) {
        car.laneCooldown -= step;
        if (car.laneCooldown <= 0) {
          car.changingLane = false;
          if (car.lane !== 0 && !car.hunt) {
            car.lane = 0;
            car.laneCooldown = 4.0;
          }
        }
      }
      if (car.panic > 0) {
        car.panic -= step;
        const flash = Math.sin(t * 18) > 0;
        car.brakeMat.emissiveIntensity = flash ? 3.2 : 0.2;
      } else {
        car.brakeMat.emissiveIntensity = limit < car.speed - 0.3 || car.stopped ? 2.4 : 0.35;
      }

      car.s += car.speed * step;
      if (hold !== null && car.s > hold) { car.s = hold; car.speed = 0; }
      this.#place(car);

      const ddx = car.x - player.x, ddz = car.z - player.z;
      if (car.london) this.#londonTick(car, ddx * ddx + ddz * ddz);
      if (car.street) this.#streetLod(car, ddx * ddx + ddz * ddz);
      if (ddx * ddx + ddz * ddz > 320 * 320) {   // same 320 m despawn, squared: no hypot per car
        car.live = false;
        car.mesh.visible = false;
      }
    }
  }

  /**
   * The chase.
   *
   * Two modes, because neither alone works. On the graph a pursuit car can
   * navigate a 4km city but can never follow you onto a beach; free-driving
   * straight at you looks right up close but has no idea where the roads are.
   * So: graph at range, direct pursuit inside 70m, and a respawn on the graph
   * near you if it loses you badly enough that re-acquiring an edge would be
   * guesswork.
   */
  #updateWanted(player, dt, t) {
    // heat bleeds off once you stop hitting things and get clear
    /* From one star, only the units that were sent: a patrol going the other
       way is not an answer. `_atScene`: how near one of them, or his officer,
       is to where they last had you; `_inShop`: see policeAi.Response. */
    let nearest = Infinity, scene = Infinity;
    const sent = this.wanted >= 1, sx0 = this.seenX ?? player.x, sz0 = this.seenZ ?? player.z;
    let shop = sent && player.onFoot ? this.entry?.shop?.(player.x, player.z, 1e9, 1e9) ?? null : null;
    for (let i = 0; i < this.police.length; i++) {
      const c = this.police[i];
      if (!c.live || (sent && (!c.hunt || c.leaving))) continue;
      nearest = Math.min(nearest, Math.hypot(c.x - player.x, c.z - player.z)); scene = Math.min(scene, Math.hypot(c.x - sx0, c.z - sz0));
      if (c.deployed && !c.down) { scene = Math.min(scene, Math.hypot(c.coverX - sx0, c.coverZ - sz0)); if (shop === false) shop = this.entry.shop(player.x, player.z, c.coverX, c.coverZ); }
    }
    this._nearest = nearest; this._atScene = scene; this._inShop = shop;

    /* The arrest is the fleet's, not the first car's.
       Running the clock per-cop meant whoever arrived first ended it before
       anyone else had climbed out -- you were nicked by one officer while
       four cruisers were still parking. Now it only counts while at least
       two are out, or one if that is all there is. */
    /* Perf (2026-09-22): this block allocated three filter() arrays, one
       map() array and one object per deployed officer EVERY frame (6-10
       allocations a frame, more at four stars), all consumed within the same
       frame. The three lists are now module-lifetime arrays refilled in place
       and each officer keeps one `_mate` record that is updated, not rebuilt:
       zero steady-state allocations. Same membership, same order. */
    const apart = !!player.onFoot && !!this.entry?.apart;       // up on a platform: whoever is in the street below has not got you
    const out = this._out ??= []; out.length = 0;
    let near = false;
    for (let i = 0; i < this.police.length; i++) {
      const c = this.police[i];
      if (!c.live || !c.deployed) continue;
      out.push(c);
      const o = c.officer.position;
      if (!near && (apart ? this.entry.together(c) && !c.down && Math.hypot(o.x - player.x, o.z - player.z) < 4.5 && Math.abs(o.y - (player.y ?? 0)) < 2
        // on foot it is the officer who has you, not the car he left 22 m away; at the wheel it is the cars boxing you in
        : player.onFoot ? c.state === 'arrest' && Math.hypot(o.x - player.x, o.z - player.z) < 4.5 : Math.hypot(c.x - player.x, c.z - player.z) < 13)) near = true;
    }
    const enough = apart || out.length >= Math.min(2, this.#wantedCars());
    this.bustT = (near && !this.blind) && (enough || player.onFoot) ? this.bustT + (enough ? dt : dt * 0.5) : Math.max(0, this.bustT - dt);
    if (this.bustT > (apart ? 4 : 5.5) && this.onBust) { this.bustT = 0; this.onBust(); return; }

    const want = this.#wantedCars();
    while (this.police.length < want) this.police.push(this.#makePolice());
    const free = this._free ??= []; free.length = 0;   // was rebuilt per cruiser per frame, then per frame; now refilled in place
    /* Bounding overwatch (policeAi.assignRoles): one man moves, the rest keep
       your head down. Decided for the WHOLE squad once a frame -- per officer
       it is a crowd, because nobody can see what anyone else is doing. */
    const squad = this._squad ??= []; squad.length = 0;
    const mates = this._mates ??= []; mates.length = 0;   // built ONCE a frame; bystanderInLine skips anything within 1.2 m of the shooter, so each officer excludes himself
    for (let i = 0; i < this.police.length; i++) {
      const q = this.police[i];
      if (!q.live) continue;
      if (q.mode === 'free') free.push(q);
      if (q.deployed && !q.down) {
        squad.push(q);
        const m = q._mate ??= { x: 0, z: 0, y: 1.0, r: 0.5 };
        m.x = q.coverX; m.z = q.coverZ;
        mates.push(m);
      }
    }
    this._rushing = 0;
    if (squad.length) {
      for (const q of squad) q.gap = Math.hypot(q.officer.position.x - player.x, q.officer.position.z - player.z);
      const roles = assignRoles(squad, { wanted: Math.floor(this.wanted) });
      squad.forEach((q, k) => { q.role = roles[k]; });
      for (const q of squad) if (q.state === 'rush') this._rushing++;
      // cover candidates, refreshed twice a second: the far side of every parked solid and every cruiser
      this._coverT = (this._coverT ?? 0) - dt;
      if (this._coverT <= 0 || !this._covers) {
        this._coverT = 0.5;
        const away = (x, z, r) => { const a = Math.atan2(z - player.z, x - player.x); return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }; };
        const solids = this.world?.nearbyParked ? this.world.nearbyParked(player.x, player.z) : [];
        this._covers = [];
        for (const s of solids) if (s.tag === 'parked') this._covers.push(away(s.x, s.z, (s.radius ?? 1) + 0.8));
        for (const q of this.police) if (q.live) this._covers.push(away(q.x, q.z, 2.4));
      }
    }
    for (let i = 0; i < this.police.length; i++) {
      const c = this.police[i];
      if (i >= want) {
        /* The stars dropped and this car is surplus. Vanishing in view was the
           pop GTA never shows: a cruiser still in its car, in view and close,
           goes off duty and drives on; it is removed once it is out of sight
           or far away (or at once if its officers are out on foot). */
        if (c.live && !c.deployed && Math.hypot(player.x - c.x, player.z - c.z) < 150 && inView(c.x, c.z, this.#cam())) {
          if (!c.leaving) { c.leaving = true; c.cruise = c.baseCruise ?? (CLASS_SPEED[this.E?.[c.edge]?.class] ?? 11); }
        } else { c.live = false; c.mesh.visible = false; c.leaving = false; continue; }
      } else if (c.leaving) c.leaving = false;   // needed again before it got away
      if (!c.live) { this.#spawnGraph(c, player); c.best = Infinity; c.stale = 0; continue; }

      const dx = player.x - c.x, dz = player.z - c.z;
      const gap = Math.hypot(dx, dz);
      if (c.street) this.#streetLod(c, gap * gap);
      // how far the man himself is once he is out: his car stands where he left it, 20 m off, and it was the CAR that never got near enough to arrest you
      const reach = c.deployed ? Math.hypot(player.x - c.coverX, player.z - c.coverZ) : gap;

      /* No stars: this is a PATROL. Lights off, no pursuit steering
         (#pickExit routes toward the player only for a hunter), officers in
         the car, and it re-spawns nearby once you have left it behind. It is
         what makes crimeWitnessed bite -- a cruiser 80 m away saw that. */
      c.hunt = this.wanted >= 1 && !c.leaving;   // a leaving car is off duty
      if (c.hunt !== c._wasHunt && c.vhp !== 0) { c._wasHunt = c.hunt; c.cruise = c.hunt ? (c.pursuitCruise ?? c.cruise) * (this.difficulty?.pursuit ?? 1) : (c.baseCruise ?? (CLASS_SPEED[this.E?.[c.edge]?.class] ?? 11)); }   // the stars flipped mid-life: patrol pace <-> pursuit pace
      if (c.hunt && c.chase) { const f = c.chase; if (f.baseCruise) { f.cruise = f.baseCruise; f.fleeT = 0; } c.chase = null; }   // you outrank the fugitive
      if (!c.hunt) {
        /* Street life: every so often the patrol 'takes a call' -- lights on,
           foot down for eight seconds, then back to a crawl. Nothing to do
           with you; a city where sirens pass is a city with other people in it. */
        c.respondT = (c.respondT ?? 0) - dt;
        // just drive (difficulty.js patrolCalls false): no calls, so no lights, sirens, NPC pursuits or dispatch voice; the patrol still drives its beat
        if (patrolCallDue(c.respondT, dt, this.rand, this.difficulty?.patrolCalls !== false)) {
          c.respondT = 8; c.cruise = (c.baseCruise ??= c.cruise) * 1.7;
          /* Two calls in five are a real one: a civilian within 160 m becomes
             the fugitive. It runs (the flee boost), the patrol hunts it with
             lights and siren, pulls it over when it gets alongside, and after
             the stop -- or 25 s -- the cruiser is released and re-spawns on
             the graph. None of it involves you; that is the point. */
          if (this.rand() < 0.4) {
            let best = null, bd = 160;
            for (const v of this.cars) { if (!v.live || v.vhp === 0) continue; const d = Math.hypot(v.x - c.x, v.z - c.z); if (d < bd && d > 25) { bd = d; best = v; } }
            if (best) { c.chase = best; c.chaseT = 25; c.stopT = 0; best.baseCruise ??= best.cruise; best.cruise = best.baseCruise * 1.8; best.fleeT = 25; c.respondT = 25; this.chatter?.radioPool?.('npcChase'); }
          }
        }
        if (c.chase) {
          const f = c.chase; c.chaseT -= dt;
          const gapF = Math.hypot(f.x - c.x, f.z - c.z);
          if (!f.live || c.chaseT <= 0 || gapF > 260) { c.chase = null; c.live = false; c.mesh.visible = false; c.respondT = 0; if (f.baseCruise) { f.cruise = f.baseCruise; f.fleeT = 0; } continue; }
          if (gapF < 7 && (f.speed || 0) < 3) {
            // pulled over: both sit with lights going for six seconds, then the fugitive drives off and the cruiser is released
            c.stopT += dt; c.speed = Math.max(0, c.speed - 14 * dt);
            if (c.stopT > 2 && !c.bailed) { c.bailed = true; if (this.rand() < 0.3) this.crowd?.eject?.(f.x, f.z, f.yaw); }   // some make a run for it
            if (c.stopT > 6) { c.chaseT = 0; c.bailed = false; }
          } else if (gapF < 9) { f.fleeT = 0; f.cruise = 0; }                 // alongside: the fugitive gives up and stops
          else this.#steerToward(c, f.x, f.z, dt, 4, (c.baseCruise ?? c.cruise) * 1.7);
          c.mesh.position.set(c.x, groundHeightAt(c.x, c.z, this.layerHint(c)), c.z); c.mesh.rotation.y = c.yaw;
          const lit = Math.floor(t * 6) % 2;
          if (c.bar) { c.bar[0].emissiveIntensity = lit ? 5.5 : 0.15; c.bar[1].emissiveIntensity = lit ? 0.15 : 5.5; }
          if (c.pool) { c.pool.visible = true; c.pool.material = poolMat(lit ? 0xff2a1c : 0x2f6dff); }
          continue;
        }
        if (c.respondT <= 0 && c.baseCruise && c.cruise > c.baseCruise) c.cruise = c.baseCruise;
        const lit = c.respondT > 0 && Math.floor(t * 6) % 2;
        if (c.bar) { c.bar[0].emissiveIntensity = lit ? 5.5 : 0.15; c.bar[1].emissiveIntensity = c.respondT > 0 && !lit ? 5.5 : 0.15; }
        if (c.pool) { c.pool.visible = c.respondT > 0; c.pool.material = poolMat(lit ? 0xff2a1c : 0x2f6dff); }
        if (c.deployed) { c.deployed = false; c.officer.visible = false; c.sk = officerPool(this.scene).release(c.sk); }
        c.mode = 'road'; c.best = Infinity; c.stale = 0; c.deployT = 0;
        if (gap > 320) { c.live = false; c.mesh.visible = false; continue; }
        this.#driveRoad(c, player, dt);
        continue;
      }

      // lightbar: alternating, and fast enough to read as urgent
      if (c.bar) {
        const flash = Math.floor(t * 6) % 2;
        c.bar[0].emissiveIntensity = flash ? 5.5 : 0.15;
        c.bar[1].emissiveIntensity = flash ? 0.15 : 5.5;
        if (c.pool) { c.pool.visible = true; c.pool.material = poolMat(flash ? 0xff2a1c : 0x2f6dff); }
      }

      /* ponytail: greedy descent, not A*. It closes on the player from
         anywhere connected, but it can sit in a local minimum -- across the
         river from you with the nearest bridge in the wrong direction. Rather
         than pathfind properly, notice a cop that has stopped closing and
         re-deploy it. Swap in A* over `edges` if pursuit routing ever needs
         to be more than plausible. */
      const lead = Math.hypot(this.quarryAt.x - c.x, this.quarryAt.z - c.z);   // to where they think you are
      if (c.mode === 'road') {
        if (lead < (c.best ?? Infinity) - 4) { c.best = lead; c.stale = 0; }
        else c.stale += dt;
        if (c.stale > 11) { c.live = false; c.mesh.visible = false; c.best = Infinity; c.stale = 0; continue; }
      }

      // a cruiser at speed scatters the pavement it passes: pedestrians within 10 m break into a run
      if (c.speed > 8) { c.panicT = (c.panicT ?? 0) - dt; if (c.panicT <= 0) { c.panicT = 0.5; this.crowd?.panic?.(c.x, c.z, 10); } }
      // a cruiser with a line on you inside 70 m has eyes on you as much as an officer on foot does
      c.seesYou = !c.deployed && gap < 70 * ((player.onFoot && this.difficulty?.footSight) || (this.difficulty?.sight ?? 1)) && !(apart && this.entry.blocks(c.x, 1.2, c.z, player.x, player.y ?? 0, player.z)) && hasLineOfSight(c.x, 1.2, c.z, player.x, (player.y ?? 0) + 1.0, player.z, this._bldg, [], null);
      if (c.seesYou) this.hot = true;
      /* From three stars the passenger leans out and fires on the move: a
         pistol from a swerving car, so the jitter is wide (1.6x). GTA's cops
         do this and it is what makes a three-star chase feel different from
         a two-star one before anyone has stepped out. */
      if (c.seesYou && c.mode === 'free' && this.wanted >= 3 && gap < 42 && c.speed > 2) {
        c.driveByT = (c.driveByT ?? 1.5) - dt;
        if (c.driveByT <= 0) { c.driveByT = 1.4 + this.rand() * 1.2; this.fireAt(c.x, 1.3, c.z, player, 'pistol', Math.floor(this.wanted), 1.6); }
      }
      if (c.mode === 'road' && Math.min(gap, lead) < 70) c.mode = 'free';
      if (c.mode === 'free' && Math.min(gap, lead) > 150) { c.lost += dt; } else { c.lost = 0; }
      if (c.lost > 3) { c.live = false; c.mesh.visible = false; c.mode = 'road'; c.lost = 0; this.chatter?.radioPool?.('lost'); continue; }

      /* --- out of the car ---
         A pursuit that ends with four cars idling around you is not an
         arrest. Once you have stopped and they have you, officers get out,
         open fire, and if you stay put you are nicked. */
      /* Decay rather than reset. Five cruisers boxing you in are also
         constantly nudging you, so an instant "are you stopped?" test never
         held true for the second it needed -- nobody ever got out. */
      const stopped = (player.speed ?? 0) < 3.4;
      const close = gap < 24;   // GTA's cops step out from further than a car length
      /* Officers get out when you have stopped close by -- or whenever you are
         ON FOOT within 40 m. Before, a player who left the car and kept moving
         never met an officer: they circled in their cruisers forever. */
      const footContact = !!player.onFoot && c.mode === 'free' && (c.deployed ? Math.min(gap, reach) : gap) < 40;
      const disabled = c.cruise === 0 && gap < 60;   // shot up: the car is done, so they come out whatever you are doing
      if ((c.mode === 'free' && stopped && close) || footContact || disabled) c.deployT += dt * (footContact ? 1.6 : 1);
      else c.deployT = Math.max(0, c.deployT - dt * 0.8);
      if (!c.deployed && c.deployT > 1.0 && this._deployed < MAX_DEPLOYED) {
        c.deployed = true; this._deployed++; c.fireT = 0.5; c.state = 'cover'; c.stateT = 0; c.hp = 100; c.down = 0; c.deck = null; c.dest = null; c.fired = false; c.quietFor = 999;   // fresh out of the car: nobody has shot at him, so a one-star officer holds fire (policeAi.shouldFire)
        // the response draws heavier guns as the stars climb; the mesh swaps geometry, not material
        c.gunKind = weaponForWanted(Math.floor(this.wanted), c.slot);
        const swat = Math.floor(this.wanted) >= 4;   // four stars: the tactical unit steps out (geometry swap, same material)
        if (!!c.joints.swat !== swat) dressOfficer(c.joints, swat);
        if (swat) c.hp = 150;   // plate carrier: half again as many rounds to put down
        if (!c.gun) {   // his last one is lying in the road from the time he went down
          c.gun = buildWeaponMesh(c.gunKind); c.gun.position.set(0, -0.58, 0); c.gun.rotation.z = -Math.PI / 2; c.joints.armR.add(c.gun);
          c.flash = new THREE.Mesh(flashGeo(), flashMat()); c.flash.visible = false; c.gun.add(c.flash);   // shared: one sphere, one material for every muzzle
        }
        c.gun.geometry = buildWeaponMesh(c.gunKind).geometry;
        c.flash.position.x = ARSENAL[c.gunKind].muzzle;
        c.sk = officerPool(this.scene, { max: 4 }).acquire(c.slot + 1, swat);   // null past the cap: he stays a primitive officer
        c.sk?.takeOver(c.joints, c.gun);
        { const cs = this.#outside(coverSide(c.x, c.z, c.yaw, player.x, player.z)); c.coverX = cs.x; c.coverZ = cs.z; c.officer.position.set(cs.x, groundHeightAt(cs.x, cs.z), cs.z); }   // the door away from you, car between
        if (swat) {
          this.chatter?.radioPool?.('swat');
          if (!this._swatShown) { this._swatShown = true; this.hud?.flash?.('TACTICAL UNIT ON SCENE'); }   // once per four-star spell (reset below four)
        } else this.chatter?.radioPool?.(Math.floor(this.wanted) >= 3 ? 'deployHot' : 'deploy');
      }
      if (c.deployed && ((player.onFoot ? Math.min(gap, reach) > 65 : gap > 30) || c.deployT <= 0)) {   // on foot they stay out and follow further
        c.deployed = false;
        c.officer.visible = false;
        c.holdT = 0;
        c.sk = officerPool(this.scene).release(c.sk);
      }

      if (c.deployed) {
        /* --- the firefight (policeAi.js) ---
           Cover behind the door, peek out to fire an aimed burst that needs a
           real line of sight, back into cover, advance to the next cover when
           you go quiet, cuff you when you stop, go down when hit. */
        // run down by the car: a deployed officer within a bonnet's length of a moving car goes down
        if (!c.down && !player.onFoot && (player.speed ?? 0) > 4 && Math.hypot(c.officer.position.x - player.x, c.officer.position.z - player.z) < 1.7) {
          this.officerHit(c, 100);
          this.reportCrime?.('police', 6);
        }
        if (c.down > 0) {
          c.down += dt;
          poseOfficer(c.joints, 'fall', Math.min(1, c.down / 0.6));
          c.sk?.sync(dt, c.officer, 'fall', 0, 0, 0, 0);
          if (c.gun) c.gun.visible = false; if (c.flash) c.flash.visible = false;
          if (c.down > 10.5) c.officer.position.y -= dt * 0.9;   // the last seconds: the body sinks out of the street rather than blinking off
          if (c.down > 12) { c.deployed = false; c.officer.visible = false; c.live = false; c.mesh.visible = false; c.mode = 'road'; c.sk = officerPool(this.scene).release(c.sk); }
          continue;
        }
        const ty = (player.y ?? 0) + targetProfile(!!player.onFoot, !!player.crouch).y;
        const foot = !!player.onFoot;
        const gunY = c.officer.position.y + (c.state === 'cover' || c.state === 'peek' ? 0.9 : 1.3);
        const bldg = this._bldg;
        // parked cars are cover too: their collision solids join the moving traffic in the line-of-sight test
        const parked = this.world?.nearbyParked ? this.world.nearbyParked(player.x, player.z) : null;
        if (parked !== this._losParkedSrc) { this._losParkedSrc = parked; this._losBlockers = [...this.cars, ...((parked || []).filter((s) => s.tag === 'parked').map((s) => ({ x: s.x, z: s.z, r: (s.radius ?? 1) + 0.3, y: 0.8 })))]; }
        const blockers = this._losBlockers || this.cars;
        const mate = apart && this.entry.together(c), dgap = apart ? (mate ? reach : Math.max(reach, 30)) : player.onFoot ? reach : gap;
        const canSee = mate ? true : foot && this.difficulty?.footSight && reach > 70 * this.difficulty.footSight ? false : apart && this.entry.blocks(c.coverX, gunY, c.coverZ, player.x, player.y ?? 0, player.z) ? false : c.state === 'cover' ? hasLineOfSight(c.coverX, gunY, c.coverZ, player.x, ty, player.z, bldg, blockers, null) : hasLineOfSight(c.officer.position.x, gunY, c.officer.position.z, player.x, ty, player.z, bldg, blockers, null);
        if (canSee) this.hot = true;
        /* Four stars: a tactical officer who has had no line on you for four
           seconds, with you 10-28 m away and behind something, lobs a grenade
           at where you were last seen (Grenades.throwFrom -- your count is
           untouched). Twelve-second cooldown per officer; never inside 10 m,
           he is not suicidal. Cover stops bullets, not this. */
        c.noLosT = canSee ? 0 : (c.noLosT ?? 0) + dt;
        c.nadeT = (c.nadeT ?? 6) - dt;
        if (c.joints.swat && c.noLosT > 4 && c.nadeT <= 0 && gap > 10 && gap < 28 && this.grenadeLook?.throwFrom && this.seenX !== undefined) {
          c.nadeT = 12; c.noLosT = 0;
          const gx = c.officer.position.x, gz = c.officer.position.z;
          if (this.grenadeLook.throwFrom(gx, c.officer.position.y + 1.4, gz, this.seenX, this.seenZ, Math.hypot(this.seenX - gx, this.seenZ - gz))) this.chatter?.radioPool?.('frag');
        }
        c.quietFor = (player.firedAt !== undefined && performance.now() - player.firedAt < 1500) ? 0 : c.quietFor + dt;
        c.stateT += dt;
        // a mover with no plan gets one; rushPlan returns null when there is no cover worth crossing for, and then he simply does not rush
        if ((c.role === 'rush' || c.role === 'flank') && c.state !== 'rush' && !c.dest && (c.rushCool ?? 0) <= 0) {
          const plan = rushPlan(c, { px: player.x, pz: player.z, covers: this._covers || [] });   // reads c.coverX/coverZ: no per-frame copy of the officer
          if (plan) { c.dest = plan; c.rushTime = plan.time; }
        }
        /* On foot and quiet: he comes right up to you. Below the level they
           fire on sight from (difficulty.js) he does nothing but that; above
           it he shoots, then closes. In a car it is the stand-off it was. */
        const fires = shouldFire(Math.floor(this.wanted), c.quietFor, fireFromFor(this.difficulty, this.modes?.active));
        c.stop = foot && c.quietFor > 4 ? CHALLENGE_GAP : undefined;
        const lost = foot && !mate && this.coldFor > 3 && this.seenX !== undefined;      // he goes by where they last had you, and looks round there
        if (foot && !fires && canSee && reach < 20 && !this._told) { this._told = true; this.hud?.flash?.('POLICE · STAND STILL AND THEY ARREST YOU'); }
        const next = nextState({ state: c.state, hp: c.hp, gap: lost && !canSee ? Math.max(6.6, Math.hypot(this.quarryAt.x - c.coverX, this.quarryAt.z - c.coverZ)) : dgap, playerSpeed: player.speed ?? 0, quietFor: c.quietFor, canSee, fires: foot ? fires : undefined, fired: c.fired, resisting: c.quietFor < 3, burstLeft: c.burstLeft, t: c.stateT, playerOnFoot: !!player.onFoot,
          role: c.role, dest: c.dest, reloadLeft: c.reloadLeft, arrived: c.arrived, rushTime: c.rushTime });
        if (next !== c.state) {
          if (next === 'peek') c.fired = true; else if (next === 'advance') c.fired = false;
          if (next === 'peek') {
            const b = burstFor(c.gunKind); c.burstLeft = b.shots; c.fireT = 0.12;
            c.bursts = (c.bursts ?? 0) + 1;
            if (c.bursts % 4 === 0) { c.reloading = ARSENAL[c.gunKind].reload; this.chatter?.radioPool?.('reload'); }
          }
          if (next === 'down') { c.down = 0.001; this.chatter?.radioPool?.('down'); this.#dropWeapon(c); this.blood?.stamp(c.officer.position.x, c.officer.position.y + 0.01, c.officer.position.z, 0, 1, 0, 1 + this.rand() * 0.6); }
          else if (next === 'advance' && c.stateT > 1.5) this.chatter?.radioPool?.('advance');
          else if (next === 'arrest') this.chatter?.radioPool?.('arrest');
          else if (next === 'peek' && c.state === 'cover' && c.stateT > 3) this.chatter?.radioPool?.('pinned');
          if (next === 'rush') { c.arrived = false; this.chatter?.radioPool?.('advance'); }
          if (c.state === 'rush') { c.rushCool = RUSH_COOL_S; if (c.dest?.flank) c.flanks = (c.flanks ?? 0) + 1; c.dest = null; }
          c.state = next; c.stateT = 0;
        }
        /* He WALKS or RUNS to where he wants to be. coverX/coverZ is his position
           (the mesh is placed from it below); moveTarget says where, stepToward
           moves him, moveSpeed is what the model animates to -- 0 standing,
           ~1.6 walking, 4.4+ running. */
        c.rushCool = Math.max(0, (c.rushCool ?? 0) - dt);   // WITHOUT this every officer rushes exactly once and then stands still for the rest of the fight: assignRoles gates movers on rushCool <= 0
        {
          const door = this.entry && player.onFoot ? this.entry.step(c.coverX, c.coverZ, player.x, player.z, this._onDoor++, c) : null;      // a store's wall between you: he comes by the door (robbery.js StoreEntry)
          let px = player.x, pz = player.z; const walls = this.#footWalls();
          if (lost) { const a = i * 2.1, r = door ? 0 : Math.min(14, (this.coldFor - 3) * 1.5); px = this.quarryAt.x + Math.cos(a) * r; pz = this.quarryAt.z + Math.sin(a) * r; }   // a ring that widens, one side each
          let m = door ?? moveTarget(c, { px, pz });   // reads c.coverX/coverZ, not the cruiser's c.x/c.z
          if (m.speed > 0 && !apart && !c.deck) m = this.#wayTo(c, m, door ? m : { x: px, z: pz });
          const st = stepToward(c.coverX, c.coverZ, m.x, m.z, m.speed, dt);
          if (!apart && !c.deck && !this.entry?.floor(st.x, st.z, c) && !this.entry?.floor(c.coverX, c.coverZ, c) && walled(walls, st.x, st.z, 0.3) && !walled(walls, c.coverX, c.coverZ, 0.3)) {   // never into a wall: along it, or not at all
            if (!walled(walls, st.x, c.coverZ, 0.3)) st.z = c.coverZ; else if (!walled(walls, c.coverX, st.z, 0.3)) st.x = c.coverX; else { st.x = c.coverX; st.z = c.coverZ; }
            st.moved = Math.hypot(st.x - c.coverX, st.z - c.coverZ);
          }
          const fl = (c.floor = this.entry?.floor(st.x, st.z, c) ?? null);
          c.coverX = fl?.x ?? st.x; c.coverZ = fl?.z ?? st.z; c.arrived = door ? false : st.arrived;
          c.moveSpeed = dt > 0 ? st.moved / dt : 0;
        }
        const sx = c.coverX, sz = c.coverZ;
        // he faces where he thinks you are: you, with a line; where he last had you, without one for a few seconds
        const cold = this.coldFor > 3 && this.seenX !== undefined;
        const fx = cold ? this.seenX : player.x, fz = cold ? this.seenZ : player.z;
        const face = Math.atan2(-(fz - sz), fx - sx);
        // stand ON the road, not at sea level -- officers deploy on bridges too
        c.officer.position.set(sx, c.floor?.y ?? groundHeightAt(sx, sz), sz);
        c.officer.rotation.y = face;             // was -face + 90 deg: he looked at you from one bearing only, and away from every other
        c.officer.visible = true;
        c.speed = 0;

        /* Close and stopped is an arrest; anything else is a stand-off. The
           pose carries the whole read at this distance -- braced and levelling
           a sidearm, or bent over you with the cuffs out. */
        c.poseT += dt;
        const arresting = c.state === 'arrest';
        const want = arresting ? 'cuff' : c.state === 'peek' ? 'peek' : (c.moveSpeed ?? 0) > 0.3 ? 'walk' : 'crouch';   // the pose follows the FEET, so rush, advance and arrest all walk
        if (want !== c.pose) c.pose = want;
        // the stride clock ACCUMULATES the scaled dt: multiplying a running poseT by a speed factor snapped the phase by tens of seconds every time he started or stopped running
        c.strideT = (c.strideT ?? 0) + dt * (1 + (c.moveSpeed ?? 0) * 1.9);
        c.blender.apply(c.joints, c.pose, c.strideT, dt, c.pose === 'peek' ? 0.12 : 0.22);
        // eyes on you: the head turns toward the player within what a neck allows
        lookAt(c.joints, Math.atan2(-(fz - sz), fx - sx) - face);
        c.sk?.sync(dt, c.officer, c.pose, fx, ty, fz, c.hitT);
        if (c.hitT > 0) {   // the stagger rides on top of whatever pose he is in
          c.hitT -= dt;
          const k = Math.max(0, c.hitT / 0.35);
          c.joints.torso.rotation.z -= 0.35 * k; c.joints.torso.rotation.y += 0.25 * k;
          c.joints.head.rotation.z -= 0.2 * k; c.joints.cap.rotation.z -= 0.2 * k;
        }
        if (c.gun) c.gun.visible = !arresting;

        /* Fire only from 'peek', only with a line, one aimed shot per weapon
           cycle inside the burst. Each shot is a real ray with the officer's
           skill on top of the weapon's spread; a miss is heard, not felt. */
        if (c.flash) c.flash.visible = c.fireT > -0.06 && c.fireT < 0 && c.state === 'peek';
        /* fireControl owns the trigger now: burst discipline, an aim settle before
           the first round, a reload that costs time, and suppression while a
           team-mate is crossing. No shooting through a civilian or through the
           man who is rushing (this._mates is built once a frame, above). */
        const inLine = bystanderInLine(c.coverX, gunY, c.coverZ, player.x, ty, player.z, this.crowd?.people ?? [])
          || bystanderInLine(c.coverX, gunY, c.coverZ, player.x, ty, player.z, this._mates || []);
        const f = fireControl(c, {
          dt, canSee, blocked: !!inLine || !!this.holdFire || !!this.blind,
          stars: Math.floor(this.wanted), quietFor: c.quietFor, fireFrom: fireFromFor(this.difficulty, this.modes?.active),   // easy: 3 -- two stars from crashes means an arrest, not a firefight; hold-out keeps 2 (main.js sets traffic.modes)
          suppressing: c.role === 'suppress' && this._rushing > 0,
        });
        c.fireT = f.fireT; c.burstLeft = f.burstLeft; c.ammo = f.ammo; c.settleLeft = f.settleLeft; c.reloadLeft = f.reloadLeft;
        if (f.reloadStart) this.chatter?.radioPool?.('reload');   // magazine out: the shout, and the gun is down for ARSENAL[kind].reload
        if (f.fire) {
          const landed = this.fireAt(c.officer.position.x, gunY, c.officer.position.z, player, c.gunKind, Math.floor(this.wanted), 1, c.gunKind === 'shotgun' ? 3 : 1);
          this.crowd?.panic?.(c.officer.position.x, c.officer.position.z, 20);
          c.sk?.kick();
          if (!landed && this.decals && player.onFoot) {
            // the round went somewhere: a mark in the road a stride from you says how close
            const a = this.rand() * Math.PI * 2, r = 0.6 + this.rand() * 1.6;
            const mx = player.x + Math.cos(a) * r, mz = player.z + Math.sin(a) * r;
            this.decals.stamp(mx, groundHeightAt(mx, mz), mz, 0, 1, 0, c.gunKind === 'shotgun' ? 1.6 : 1);
          }
        }
        c.holdT += dt;
        continue;
      }

      if (c.mode === 'free') {
        /* Each car takes a different side.
           All of them steering at the same point produced a scrum: four
           cruisers converging on one spot, shunting each other off the road
           and shoving the player's car through a wall. They aim for a slot
           around you instead, and hold each other at arm's length. */
        const live = this._free;   // built once per frame before the loop; a cruiser that went 'free' THIS frame is not in it yet
        const slot = Math.max(0, live.indexOf(c));
        /* Where they think you are. With a line on you it is you; once you
           have been out of sight for a few seconds it is where they last had
           you, and they sweep a ring around it that widens as the trail goes
           cold (the same searchRadius the minimap draws). They only find you
           again by SEEING you -- a cruiser's line of sight sets `hot`. */
        const cold = !this.hot && this.coldFor > 3 && this.seenX !== undefined;
        let hx = player.x, hz = player.z;
        if (cold) {
          const ring = searchRadius(this.coldFor) * 0.6, a = t * 0.25 + slot * 2.1;
          hx = this.seenX + Math.cos(a) * ring; hz = this.seenZ + Math.sin(a) * ring;
        }
        const hdx = hx - c.x, hdz = hz - c.z, hgap = Math.hypot(hdx, hdz);
        const bearing = Math.atan2(-hdz, hdx);
        /* The PIT. From three stars the lead cruiser, when it has a line on you
           inside 30 m, drops its standoff and drives INTO you for three seconds
           every 9-14 s -- the cruiser is a solid body to the hero's collision,
           so the shove is real. The other units keep their slots. */
        c.ramT = (c.ramT ?? 8) - dt;
        const canRam = slot === 0 && !cold && this.wanted >= 3 && c.seesYou && gap < 30 && gap > 5 && (player.speed ?? 0) > 3;
        if (canRam && c.ramT <= 0) { c.ramT = 9 + this.rand() * 5; c.ramming = 3; this.chatter?.radioPool?.('ram'); }
        if (c.ramming > 0) c.ramming -= dt;
        const ram = c.ramming > 0 && !cold;
        const spread = ram ? 0 : live.length > 1 ? ((slot / live.length) - 0.5) * 2.2 : 0;
        const standoff = cold || ram ? 0 : Math.max(3.4, Math.min(11, hgap * 0.55));
        const aimX = hx - Math.cos(bearing + spread) * standoff;
        const aimZ = hz + Math.sin(bearing + spread) * standoff;

        const want = Math.atan2(-(aimZ - c.z), aimX - c.x);
        let d = ((want - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        c.yaw += Math.max(-2.2 * dt, Math.min(2.2 * dt, d));
        const reach = Math.hypot(aimX - c.x, aimZ - c.z);
        // stop shoving once you are cornered: a pursuit that keeps ramming a
        // stationary car can never resolve into an arrest
        /* ...and it brakes in time to stop there (2026-12-22). It came on at full
           pace to 8 m short of its slot, which at 26-31 m/s and 14 m/s2 is 20 m
           too late: a car standing with one star on it was hit at 21 m/s and
           thrown 48 m, in 29 of 40 runs (tools/sense). Only a ram may arrive fast.
           `away`: how fast you are leaving it, so a chase keeps its pace. */
        const away = ((player.vx || 0) * dx + (player.vz || 0) * dz) / Math.max(1, gap);
        const pull = Math.max(0, away + Math.sqrt(2 * 10 * Math.max(0, gap - 7)));
        const target = c.held ? 0 : ram ? c.cruise * 1.2 : (!cold && gap < 7) ? 0 : reach < 8 ? reach * 1.1 : cold ? c.cruise * 0.55 : Math.min(c.cruise, pull);   // a ram does not slow for the contact; a search is driven slowly
        // a free-mode cruiser sitting still far from you has no other way out (stale is road-mode, lost needs 150 m): six seconds, then it re-spawns
        c.stuckT = (c.speed < 0.5 && gap > 40) ? (c.stuckT ?? 0) + dt : 0;
        if (c.stuckT > 6) { c.live = false; c.mesh.visible = false; c.mode = 'road'; c.stuckT = 0; continue; }
        c.speed += Math.max(-14 * dt, Math.min(9 * dt, target - c.speed));
        c.x += Math.cos(c.yaw) * c.speed * dt;
        c.z -= Math.sin(c.yaw) * c.speed * dt;

        // keep the fleet out of each other's paint
        for (const q of live) {
          if (q === c) continue;
          const ox = c.x - q.x, oz = c.z - q.z;
          const od = Math.hypot(ox, oz);
          if (od > 4.6 || od < 1e-3) continue;
          const push = (4.6 - od) * 0.5;
          c.x += (ox / od) * push;
          c.z += (oz / od) * push;
        }

        c.mesh.position.set(c.x, groundHeightAt(c.x, c.z, this.layerHint(c)), c.z);
        c.mesh.rotation.y = c.yaw;
        continue;
      }

      // road mode: the civilian machinery, minus any respect for signals
      this.#driveRoad(c, player, dt);
    }
  }

  /** Where they are heading: you, or where they last had you once the trail is over 3 s cold. */
  get quarryAt() {
    const q = this._quarry ??= { x: 0, z: 0 }, cold = this.coldFor > 3 && this.seenX !== undefined && this.wanted >= 1;
    q.x = cold ? this.seenX : this.player.x; q.z = cold ? this.seenZ : this.player.z; return q;
  }

  /** A spot to get out at: `p`, or the nearest place that is not inside a building (a cruiser takes no notice of walls). */
  #outside(p) {
    const w = this.#footWalls(); if (!walled(w, p.x, p.z)) return p;
    for (let r = 2; r <= 16; r += 2) for (let i = 0; i < 12; i++) { const x = p.x + Math.cos(i * Math.PI / 6) * r, z = p.z + Math.sin(i * Math.PI / 6) * r; if (!walled(w, x, z)) return { x, z }; }
    return p;
  }

  /** What an officer on foot walks round: this frame's buildings without parapets overhead, the railway's (railPolice.js) and shop furniture. */
  #footWalls() {
    const all = this._bldg, w = this._walls ??= [];
    if (this._wallsOf !== all) { this._wallsOf = all; w.length = 0; for (const b of all) if (b.baseY === undefined && !b.rail && !(b.store && b.height < 3)) w.push(b); }
    return w;
  }

  /** `m` as it is when he can walk there in a line; else the next few metres of the way round the buildings to `goal`. */
  #wayTo(c, m, goal) {
    const walls = this.#footWalls(), x = c.coverX, z = c.coverZ;
    if (walled(walls, x, z, 0.2) || clearWalk(walls, x, z, m.x, m.z)) { c.way = null; return m; }        // a cruiser can stop inside a block: he walks out of it
    if (c.way && c.wayT > this.time && Math.hypot(c.way.x - x, c.way.z - z) > 0.4) return { x: c.way.x, z: c.way.z, speed: m.speed };
    let f = this._ways.find((q) => Math.hypot(q.gx - goal.x, q.gz - goal.z) < 3 && this.time - q.at < 4 && q.at <= this.time);
    if (!f) {
      f = this._ways.length < 4 ? new WalkField() : this._ways.reduce((a, b) => (a.at < b.at ? a : b)); if (!this._ways.includes(f)) this._ways.push(f);
      f.build(walls, goal.x, goal.z); f.at = this.time;
    }
    c.way = f.next(x, z, walls); c.wayT = this.time + 1;
    return c.way ? { x: c.way.x, z: c.way.z, speed: m.speed } : m;
  }

  /** Distance-keeping: 8m minimum gap, 1.2s headway, overtaking lane changes (Phase 4). */
  #leaderLimit(car, player) {
    const minGap = 8.0;
    const headway = 1.2;
    const look = minGap + car.speed * headway + 14;
    let nearest = Infinity;
    let leaderSpeed = car.cruise;
    let leaderExtra = 0;   // how much longer than a sedan the leader's rear half is: a bus's tail is 5.25 m behind its centre, not 2.31

    /* Perf (2026-09-22): this is the one O(N^2) loop in traffic -- every car
       against every car, every frame. It used to allocate an `ahead` closure
       per car and take cos+sin of the SAME yaw inside it for every other car
       (40 cars: 40 closures + 3,280 trig calls a frame). Now the trig is taken
       once per car (82 calls) and a squared-distance gate skips any pair too
       far to pass BOTH tests: along < look and side < 2.2 imply
       dx^2+dz^2 = along^2+side^2 < look^2+2.2^2, so the gate is exact -- same
       `nearest`, same `leaderSpeed`, same lane-change decisions. Microbench
       (scratchpad/leader-bench.mjs, 40 cars x 40 others + player, node,
       identical results asserted over 80,000 car-updates): 43.3 us -> 4.6 us
       per update() for this loop (9.4x); 3,200 -> 80 trig calls, 40 -> 0
       closures a frame. */
    const cx = car.x, cz = car.z;
    const fx = Math.cos(car.yaw), fz = -Math.sin(car.yaw);
    const reach2 = look * look + 2.2 * 2.2;
    const cars = this.cars;
    for (let i = 0; i < cars.length; i++) {
      const other = cars[i];
      if (other === car || !other.live) continue;
      const dx = other.x - cx, dz = other.z - cz;
      if (dx * dx + dz * dz >= reach2) continue;
      const along = dx * fx + dz * fz;
      if (along <= 0 || along >= look || along >= nearest) continue;
      const side = Math.abs(dx * -fz + dz * fx);
      if (side < 2.2) { nearest = along; leaderSpeed = other.speed ?? 0; leaderExtra = other.spec.long ? other.spec.L * 0.5 - 2.31 : 0; continue; }
      /* ...or ahead ROUND A BEND (2026-09-24). The straight corridor above
         is the car's own heading, and a stopped bus 18 m on past a 7 degree
         kink in the road stands 2.2 m off it: unseen, so the cab behind sped
         BACK UP (6.5 -> 10 m/s at 15 m) and ran into its tail (the -1.65 m in
         the bus scenario). So ask the car's own path: the leader is ahead if
         it stands within 2.2 m of the path over the next `look` metres, at
         that path distance. Only for cars already inside the reach gate and
         heading the same way, so the corridor test still settles most pairs. */
      const ox = Math.cos(other.yaw), oz = -Math.sin(other.yaw);
      if (ox * fx + oz * fz < 0) continue;
      const P = car.path;
      for (let k = 1; k < P.length; k++) {
        const a0 = P[k - 1], a1 = P[k];
        if (a1[2] < car.s) continue;
        if (a0[2] > car.s + look) break;
        const vx = a1[0] - a0[0], vz = a1[1] - a0[1], l2 = vx * vx + vz * vz || 1;
        if (ox * vx + oz * vz < 0.8 * Math.sqrt(l2)) continue;   // heading the way the PATH goes there: a car half way round a corner points elsewhere, and did not see the bus standing past it (2026-12-22)
        const u = Math.max(0, Math.min(1, ((other.x - a0[0]) * vx + (other.z - a0[1]) * vz) / l2));
        const qx = a0[0] + vx * u - other.x, qz = a0[1] + vz * u - other.z;
        if (qx * qx + qz * qz < 2.2 * 2.2) {
          const ps = a0[2] + (a1[2] - a0[2]) * u - car.s;
          if (ps > 0 && ps < look && ps < nearest) { nearest = ps; leaderSpeed = other.speed ?? 0; leaderExtra = other.spec.long ? other.spec.L * 0.5 - 2.31 : 0; }
          break;
        }
      }
    }
    {
      const dx = player.x - cx, dz = player.z - cz;
      const along = dx * fx + dz * fz;
      const side = Math.abs(dx * -fz + dz * fx);
      if (along > 0 && along < look && side < 2.2 && along < nearest) { nearest = along; leaderSpeed = player.speed || 0; leaderExtra = 0; }
    }

    if (nearest === Infinity) return Infinity;

    // Multilane lane-change overtaking when leader is slow
    const edgeObj = typeof car.edge === 'number' ? this.E[car.edge] : car.edge;
    const lanes = Math.max(1, edgeObj?.lanes || 1);
    if (edgeObj && lanes > 1 && leaderSpeed < car.cruise * 0.60 && !car.changingLane) {
      car.changingLane = true;
      car.laneCooldown = 6.0; // resets changingLane so traffic can overtake repeatedly
      car.lane = car.lane === 0 ? 1 : 0;
    }

    const gap = nearest - (car.spec.L * 0.5 + minGap + leaderExtra);
    if (gap <= 0) return 0;
    return Math.min(car.cruise, Math.sqrt(gap * 2 * 3.8));
  }
}

