import { onceOnly } from '../core/letGo.js';
import * as THREE from 'three';
import { KERB_H } from './metrics.js';
import { SHADOW_ONLY_LAYER } from '../core/renderer.js';
import * as P from './railPlan.js';
import { railRoute, services, trench, ACROSS, PIERS, BANK, GROUND } from './railRoute.js';
import { landPlan, landPiece, rotorShape, nacelleShape, LAND, REACH, MILLS, MILLS_RANGE } from './railLand.js';
import { railPlaces, railRoofs, hold, holdAboard } from './railPlaces.js';
import { buildCar } from './railCars.js';
import { carMaterial, paneMaterial, boardOf, goingOf, dropLook } from './railLook.js';
import { siteMaterial, glassMaterial, setClocks, dropSite } from './railSiteLook.js';
import { CHUNK, SLEEPER_GAP, lineChunk, tunnelChunk, metroChunk, westBox, sleeperGeometry, clipGeometry } from './railWay.js';
import { darkAt, glowGeometry, glowMaterial } from './seafrontGlow.js';
import { HOTELS, SEAWALL, buildHotels, buildSeawall, hotelSolids, wallLine, kerb } from './seafront.js';
import { buildElevated, buildWay, buildHall, buildSands } from './railStations.js';
import { seatsOf } from './railPeople.js';

/**
 * The railway (2026-12-22). Two lines from the street you start on out to the
 * beach: the Harbour Line over Little Tokyo's flyover, and the Bay Metro below
 * it, which comes up into daylight on the way. Both can be ridden there and back.
 *
 *   railPlan.js, railRoute.js   where everything lies, and the timetables (pure)
 *   railPlaces.js               where you can walk and what the lens may see (pure)
 *   railMesh / railParts        builders;  railLook / railSiteLook  materials and signs
 *   railCars.js                 the two trains;  railWay.js  the track;  railStations.js
 *   railPeople.js               passengers, staff, police
 *   here                        what is built and drawn when, and you
 *
 * `at` is where you are: null (the street's world), 'el' or 'sands' (platforms
 * you walk up to), 'hall0' / 'hall1' (the metro halls; a blackout on the
 * stairs), or 'car'. While it is not null, floor, walls and lens come from here.
 * Pieces are built one at a time, nearest first, and drawn by distance:
 * structure 950 m, fittings 330 m, furniture 110 m, saloons 32 m.
 */
const FAR = 950, FIT = 200, TRIM = 75, FINE = 20, MID = 75, C = P.CAR, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const M4 = new THREE.Matrix4();
export { KERB_H };

export class TokyoRail {
  /** hooks: flash(text), blackout(fn), prepare(group), sound(name, ...args), hour() */
  constructor(scene, district, world, hooks = {}) {
    this.scene = scene; this.world = world; this.district = district; this.hooks = hooks; this.at = null; this.busy = false; this.car = 0; this.own = []; this.jobs = []; this.items = []; this.tick = 0; this.time = 0;
    this.stations = P.railStations(district).map((s) => ({ ...s, x: s.way.x, z: s.way.z })); this.route = this.stations.length ? railRoute(district) : null; this.frame = this.route?.frame ?? null;
    if (!this.frame) return;
    const R = this.route; this.places = railPlaces(R); this.trains = services(R); this.by = Object.fromEntries(this.trains.map((t) => [t.id, t])); this.trench = trench(R.metro);
    this.by.local.clock = this.by.local.table.T - 14; this.by.through.clock = 8; this.by.metro.clock = 0;
    for (const t of this.trains) { t.formation = P.consist(t.cars); t.doors = P.doorsOf(t.cars); t.now = t.table.at(t.clock); t.poses = t.formation.map(() => ({})); this.#pose(t); }
    this.covers = railRoofs(R, this.stations); this.carRoofs = this.trains.flatMap((t) => t.poses.map((q) => ({ frame: q, u0: -C.L / 2, u1: C.L / 2, v0: -C.w - 0.05, v1: C.w + 0.05, top: (u) => q.y + 3.5 + q.g * u }))); this.over = [];
    /* for the big map */
    const pts = (p) => { const o = []; for (let s = 0; s < p.length; s += 20) { const q = p.at(s); o.push([q.x, q.z]); } const e = p.at(p.length); return [...o, [e.x, e.z]]; };
    this.lines = { rail: pts(R.line), metro: pts(R.metro) }; const st = P.out(R.frame, P.EL.stop, -3); this.marks = [...this.stations.map((s) => ({ x: s.x, z: s.z, m: true })), { x: st[0], z: st[1] }, { x: R.sands.x, z: R.sands.z, m: true }];
    this.#street(district, world);
    if (scene.isScene) this.#build();
  }

  /* ------------------------------------------------------------- the street */
  #street(district, world) {
    const R = this.route, solids = (world.extraSolids ??= []), put = (x, z, hw, hd, angle, height, what) => solids.push({ x, z, hw, hd, angle, height, landmark: true, rail: true, what });
    for (const s of railSolidsAll(district, R)) put(s.x, s.z, s.hw, s.hd, s.angle, s.height, s.what);
    const near = P.railKeepOut(district), cells = new Map(), key = (x, z) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`, add = (x, z, r) => { const k = key(x, z); if (!cells.has(k)) cells.set(k, []); cells.get(k).push([x, z, r]); };
    for (let s = 380; s < R.line.length; s += 5) { const p = R.line.at(s); add(p.x, p.z, s > BANK ? 7.5 + Math.max(0, p.y) * 1.6 : 5.6); }
    for (let s = this.trench.a - 4; s < R.metro.length; s += 5) { const p = R.metro.at(s); add(p.x, p.z, 4.5); }
    const keep = (x, z, pad = 1.5) => {
      if (near(x, z, pad)) return true; const [u, v] = P.into(R.sands, x, z); if ((u > -110 && u < 48 && v > -20 && v < 26) || (u > 19 && u < 39 && v >= 26 && v < 70)) return true;   // station, forecourt, path to the sand
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b, r] of cells.get(key(x + i * 16, z + j * 16)) ?? []) if ((a - x) ** 2 + (b - z) ** 2 < (r + pad) ** 2) return true;
      return false;
    };
    const before = district.landmarkKeepOut; district.landmarkKeepOut = (x, z, pad = 1.5) => keep(x, z, pad) || (before?.(x, z, pad) ?? false); district.railKeepOut = keep;
    this.lights = (world.heroLightsByChunk ??= new Map());
    const lamp = (fr, u, v, y, colour = 0xffe2b4) => { const [x, z] = P.out(fr, u, v); return { x, z, y, colour }; }, f = this.frame;
    this.lights.set('rail', [lamp(f, 20, -4.5, 2.9), lamp(f, 26.5, -4.5, 2.9, 0xfff0d8), lamp(f, 33, -4.5, 2.9), lamp(f, 39, -4.5, 2.9, 0xffc890), lamp(f, 57, -3, 2.8, 0xe8f2ff), lamp(f, 84.2, -6.3, 2.6, 0xe8f2ff), lamp(f, 0, 2.5, 6.6, 0xfff1d6), ...[-80, -52, -24].flatMap((u) => [lamp(R.sands, u, -6.6, 5.5, 0xf4f6ff), lamp(R.sands, u, 7, 5.5, 0xf4f6ff)]), lamp(R.sands, 5, 2, 5.6, 0xf4f6ff)]);
    this.held = [0, 1, 2].map(() => ({ x: 0, z: 0, y: 0, colour: 0xf6f3ea, range: 20, intensity: 24 }));
  }
  /** True within `d` metres of the line or the terminus: main.js keeps the city's chunks built there. */
  nearLine(x, z, d) { for (const [a, b] of (this.coarse ??= this.lines.rail.filter((_, i) => i % 3 === 0))) if ((a - x) ** 2 + (b - z) ** 2 < d * d) return true; return false; }

  /** The roofs and the cars whose cover reaches within `r` of (x, z): the rain keeps out of them (weather.js). */
  roofs(x, z, r = 26) {
    const o = this.over; if (!o) return null; o.length = 0;
    for (const list of [this.covers, this.carRoofs]) for (const c of list) { const [u, v] = P.into(c.frame, x, z); if (u > c.u0 - r && u < c.u1 + r && v > c.v0 - r && v < c.v1 + r) o.push(c); }
    return o;
  }

  /* --------------------------------------------------------- building pieces */
  #mesh(geo, mat, name, into, { cast = false, matrix = null } = {}) { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = cast; m.receiveShadow = true; if (matrix) { m.applyMatrix4(matrix); m.updateMatrix(); } m.matrixAutoUpdate = false; m.visible = false; into.add(m); this.own.push(geo); onceOnly(geo); return m; }
  /** A piece: drawn within `parts[i].range` of (x, z); `under`: only seen from below ground. */
  #piece(x, z, r, under, make, first = false) { const it = { x, z, r, under, make, parts: null, first }; this.items.push(it); this.jobs.push(it); return it; }
  #build() {
    const R = this.route, root = (this.root = new THREE.Group()), day = (this.day = siteMaterial('day')), glass = (this.glass = glassMaterial()), hallM = (this.hallMat = siteMaterial('hall', { tubes: [1.95, 6.0], top: 3.7 })), tun = (this.tunMat = siteMaterial('tunnel'));
    root.name = 'tokyo_rail'; this.scene.add(root); this.sleeper = sleeperGeometry(); this.own.push(this.sleeper);
    const at = (fr, y = 0) => M4.clone().makeRotationY(-fr.angle).setPosition(fr.x, y, fr.z), kits = (b, fr, y, mat, name, cast, ranges) => { const o = [{ mesh: this.#mesh(b.kit.geometry(), mat, name, root, { cast, matrix: at(fr, y) }), range: ranges[0] }]; if (b.trim) o.push({ mesh: this.#mesh(b.trim.geometry(), mat, name + '_trim', root, { matrix: at(fr, y) }), range: ranges[1] }); if (b.glass?.tris) o.push({ mesh: this.#mesh(b.glass.geometry(), glass, name + '_glass', root, { matrix: at(fr, y) }), range: ranges[1] * 2 }); return o; };
    const chunk = (path, s0, s1, make, under) => { const p = path.at((s0 + s1) / 2), o = [p.x, p.z], low = Math.min(path.y(s0), path.y(s1)); this.#piece(p.x, p.z, (s1 - s0) / 2, under, () => {
      const c = make(s0, s1, o), m = M4.clone().makeTranslation(p.x, 0, p.z), parts = [];
      if (c.struct?.tris) parts.push({ mesh: this.#mesh(c.struct.geometry(), under ? tun : day, 'rail_way', root, { cast: true, matrix: m }), range: FAR });
      if (c.kit?.tris) parts.push({ mesh: this.#mesh(c.kit.geometry(), day, 'rail_fittings', root, { matrix: m }), range: FIT });
      if (c.sleepers?.length) { const q = new THREE.InstancedMesh(this.sleeper, day, c.sleepers.length); c.sleepers.forEach((x, i) => q.setMatrixAt(i, x)); q.name = 'rail_sleepers'; q.receiveShadow = true; q.applyMatrix4(m); q.updateMatrix(); q.matrixAutoUpdate = false; q.visible = false; q.computeBoundingSphere(); root.add(q); (this.inst ??= []).push(q); parts.push({ mesh: q, range: 160, above: low }); }
      return parts;
    }); };
    for (let s = 0; s < R.line.length; s += CHUNK) chunk(R.line, s, Math.min(R.line.length, s + CHUNK), (a, b, o) => lineChunk(R, a, b, o), false);
    /* the country on both sides of the level stretch (railLand.js); its trees are the city's */
    for (let s = BANK - 92; s < R.line.length; s += LAND) { const p = R.line.at(Math.min(R.line.length, s + LAND / 2)), o = [p.x, p.z]; this.#piece(p.x, p.z, 250, false, () => {
      const plan = (this.land ??= landPlan(R, this.district)), c = landPiece(R, plan, s, s + LAND, o), forest = this.world?.forest; if (!c.tris) return [];
      if (forest) for (const t of plan.trees) if (t.s >= s && t.s < s + LAND) { const m = new THREE.Matrix4().makeRotationY(t.turn).scale(new THREE.Vector3(t.k, t.k, t.k)).setPosition(t.x, t.low ? -2.3 * t.k : -0.1, t.z); forest.add('railside', t.sp, m, t.leaf, REACH); }
      return [{ mesh: this.#mesh(c.geometry(), day, 'rail_land', root, { matrix: M4.clone().makeTranslation(p.x, 0, p.z) }), range: 900 }];
    }); }
    { const blades = rotorShape().geometry(), pod = nacelleShape().geometry(); this.mills = [];
      for (const [s, o] of MILLS) { const p = R.line.at(s, o); this.#piece(p.x, p.z, 20, false, () => { const at = M4.clone().makeRotationY(0.6).setPosition(p.x, 46, p.z), hub = new THREE.Vector3(1.9, 0, 0).applyMatrix4(at), pd = this.#mesh(pod, day, 'mill_pod', root, { matrix: at }), r = this.#mesh(blades, day, 'mill_rotor', root); r.matrixAutoUpdate = true; r.position.copy(hub); r.rotation.set(s, 0.6, 0, 'YXZ'); this.mills.push(r); return [{ mesh: pd, range: MILLS_RANGE }, { mesh: r, range: MILLS_RANGE }]; }); } }
    for (let s = 0; s < this.trench.a; s += CHUNK) chunk(R.metro, s, Math.min(this.trench.a, s + CHUNK), (a, b, o) => ({ struct: tunnelChunk(R, a, b, o, { stub: a === 0 ? 0.5 : null }) }), true);
    for (let s = this.trench.a; s < R.metro.length; s += CHUNK) chunk(R.metro, s, Math.min(R.metro.length, s + CHUNK), (a, b, o) => metroChunk(R, a, b, o), false);
    { const p = R.line.at(10); this.#piece(p.x, p.z, 12, false, () => [{ mesh: this.#mesh(westBox(R.line, [p.x, p.z]).geometry(), day, 'rail_west', root, { cast: true, matrix: M4.clone().makeTranslation(p.x, 0, p.z) }), range: FAR }]); }
    const f = this.places.el.frame, [ex, ez] = P.out(f, 67, -4); this.#piece(ex, ez, 50, false, () => {
      const o = kits(buildElevated(), f, 0, day, 'rail_little_tokyo', true, [700, TRIM]), low = o.find((q) => q.mesh.name.endsWith('_trim')), g = low.mesh.geometry, y = g.attributes.position, up = [], down = [];
      for (let i = 0; i < g.index.count; i += 3) { const t = [g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)]; (y.getY(t[0]) > P.EL.y - 1.5 ? up : down).push(...t); }
      const top = new THREE.BufferGeometry(); for (const k in g.attributes) top.setAttribute(k, g.attributes[k]); top.setIndex(up); g.setIndex(down); low.below = P.EL.y + 0.8; o.push({ mesh: this.#mesh(top, day, 'rail_platform_trim', root, { matrix: at(f) }), range: TRIM, above: P.EL.y }); return o;      // the platform's furniture: not seen from the street
    });
    const q = this.places.sands.frame, [tx, tz] = P.out(q, -30, 2); this.#piece(tx, tz, 80, false, () => kits(buildSands(), q, 0, day, 'rail_sands', true, [FAR, TRIM + 30]));
    /* the hotels on the front, two to a piece, and the wall by the sand */
    for (let i = 0; i < HOTELS.length; i += 2) { const l = HOTELS.slice(i, i + 2), [x, z] = P.out(q, (l[0].u + l.at(-1).u) / 2, l[0].v - 7); this.#piece(x, z, 26, false, () => kits(buildHotels(l), q, 0, day, 'sands_hotels', true, [1100, 170])); }
    for (let i = 0; i < SEAWALL.length; i += 11) { const l = SEAWALL.slice(i, i + 11), m = (l[0][0] + l.at(-1)[1]) / 2, [x, z] = P.out(q, m, wallLine(m)); this.#piece(x, z, 66, false, () => kits({ kit: buildSeawall(l) }, q, 0, day, 'sands_seawall', true, [380])); }
    { const [x, z] = P.out(q, -58, 40); this.#piece(x, z, 210, false, () => { const m = this.neonLight = glowMaterial(); this.own.push(m); return [{ mesh: this.#mesh(glowGeometry(), m, 'sands_glow', root, { matrix: at(q, 0) }), range: 420 }]; }); }      // what the neon throws on walls and pavement
    for (const s of this.stations) this.#piece(s.x, s.z, 6, false, () => kits(buildWay(s.id), s.way, 0, day, 'rail_way_down', true, [320, 160]));
    for (const id of [0, 1]) { const pl = this.places[`hall${id}`]; const [hx, hz] = P.out(pl.frame, 0, 5); pl.piece = this.#piece(hx, hz, 50, true, () => { const o = kits(buildHall(id), pl.frame, P.HALL.y, hallM, `rail_hall_${id}`, true, [140, 140]); for (const p of o) this.#warm(p.mesh); return o; }); }
    /* the trains: every length of detail once, shared by all their cars */
    this.carMat = carMaterial(); this.paneMat = paneMaterial(); this.shapes = {};
    for (const fam of ['commuter', 'metro']) for (const head of [true, false]) { const make = (l) => { const b = buildCar(fam, head, l); this.own.push(b.body); onceOnly(b.body); if (b.pane) { this.own.push(b.pane); onceOnly(b.pane); } return b; }, L = [null, make('mid'), make(false)]; if (this.hooks.reach) { let fine; Object.defineProperty(L, 0, { get: () => (fine ??= make(true)) }); } else L[0] = make(true); this.shapes[fam + head] = L; }      // a phone makes the finest one when a train stands before you
    for (const t of this.trains) t.meshes = t.formation.map((c) => {
      const L = this.shapes[t.family + c.end], u = { doors: new THREE.Vector2(), lamps: 0, under: 0 }, g = new THREE.Group(); g.rotation.order = 'YXZ'; g.name = `rail_${t.id}`; g.visible = false; root.add(g);
      const body = new THREE.Mesh(L[2].body, this.carMat), pane = new THREE.Mesh(L[this.hooks.reach ? 1 : 0].pane, this.paneMat); body.userData = pane.userData = u; body.receiveShadow = true;
      const cast = new THREE.Mesh(L[2].body, this.carMat); cast.userData = u; cast.castShadow = true; cast.layers.set(SHADOW_ONLY_LAYER); cast.name = 'rail_cast';      // what it casts, a level below what you see
      g.add(body, pane, cast); return { g, body, pane, cast, u, L, lod: 2, turn: c.turn };
    });
    /* the roof that keeps the street's sun off whoever is below */
    const lid = (this.lid = new THREE.Mesh(new THREE.BoxGeometry(110, 0.4, 26), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))); lid.castShadow = true; lid.visible = false; root.add(lid); this.own.push(lid.geometry, lid.material);
    const clip = (this.clips = new THREE.InstancedMesh(clipGeometry(), day, 190)); clip.frustumCulled = false; clip.name = 'rail_clips'; clip.visible = false; clip.receiveShadow = true; root.add(clip); this.own.push(clip.geometry); this.inst = [...(this.inst ?? []), clip];
  }
  #warm(o) { if (!this.hooks.prepare) return; const v = o.visible; o.visible = true; try { this.hooks.prepare(o); } catch { /* compiled when it is first seen */ } o.visible = v; }
  /** Make what is missing, nearest first: `all` that is within reach, or one piece. */
  #make(x, z, all = 0) {
    if (!this.jobs.length) return; const reach = this.hooks.reach?.() ?? Infinity, d = (j) => Math.hypot(j.x - x, j.z - z) - j.r + (j.under && !this.hidden ? 150 : 0); this.jobs.sort((a, b) => d(b) - d(a));
    if (!all && d(this.jobs.at(-1)) > reach) return;                    // a phone builds what it can see and leaves the rest for when you go there
    while (this.jobs.length && (d(this.jobs.at(-1)) < all || all === 0)) { const j = this.jobs.pop(); j.parts = j.make(); if (!all) break; }
  }

  /* ----------------------------------------------------------------- trains */
  #pose(t) {
    t.formation.forEach((c, i) => {
      const s = t.now.s + c.x, a = t.path.at(s - 6, t.o), b = t.path.at(s + 6, t.o), q = t.poses[i], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
      q.x = (a.x + b.x) / 2; q.z = (a.z + b.z) / 2; q.y = (a.y + b.y) / 2; q.angle = Math.atan2(dz, dx); q.c = dx / L; q.s = dz / L; q.g = (b.y - a.y) / L; q.at = s;
    });
  }
  /** Seconds until `t` next stands at `stop`, never more than `wait` when nobody can tell: its clock is moved on unseen. */
  #hurry(t, stop, x, z, wait, reach) {
    if (this.at === 'car' && this.ride === t) return; const w = t.table.wait(t.clock, stop); if (w <= wait) return;
    if (t.poses.some((p) => Math.hypot(p.x - x, p.z - z) < reach && !(t.id === 'metro' && p.y < -4 && !this.hidden))) return;
    const calls = t.table.calls(stop); this.last ??= {}; const k = (this.last[t.id + stop] = ((this.last[t.id + stop] ?? -1) + 1) % calls.length); t.clock = calls[k].t - wait + t.table.T; t.now = t.table.at(t.clock); this.#pose(t);
  }
  /** Doors standing open along a place's edges: [u, v of the edge, train]. */
  #open(place) { const o = []; for (const e of place.edges) { const t = this.by[e.sv]; if (t.now.at === e.stop && t.now.doors > 0.85) for (const d of t.doors) o.push([t.now.s + d + e.u0, e.v, t, d]); } return o; }

  /* ------------------------------------------------------------------ you */
  get place() { return this.at && this.at !== 'car' ? this.places[this.at] : null; }
  /** Below ground: the street is neither drawn from here nor does it see you. */
  /** Down below with no way to see out: main.js leaves the city's blocks out of the picture. */
  get sealed() { if (!this.hidden) return false; const p = this.mouth ??= this.route.metro.at(this.trench.a), q = this.at === 'car' ? this.ride.poses[this.car] : this.place.frame; return Math.hypot(p.x - q.x, p.z - q.z) > 300; }
  get hidden() { return this.at === 'hall0' || this.at === 'hall1' || (this.at === 'car' && this.ride.poses[this.car].y < -3.4); }
  get indoors() { return this.at === 'car' || !!this.place?.under; }
  #put(me, x, z, y, yaw = null) { me.x = x; me.z = z; me.y = me.groundY = y; me.vx = me.vz = me.vy = 0; me.isGrounded = true; if (yaw !== null) { me.yaw = me.camYaw = yaw; me.camPitch = 0.08; me.camSnap = true; me.boom = undefined; } }
  #swap(fn) { if (this.busy) return; this.busy = true; const go = () => { fn(); this.busy = false; }; if (this.hooks.blackout) this.hooks.blackout(go); else go(); }
  descend(me, id) {
    this.#swap(() => {
      const p = this.places[`hall${id}`]; this.at = `hall${id}`; const [x, z] = P.out(p.frame, P.HALL.stairX, 1.1); this.#make(x, z, 160);
      this.#hurry(this.by.metro, p.stop, x, z, 15, 0); this.#put(me, x, z, P.HALL.y, -Math.PI / 2 - p.frame.angle); this.#lamps(me); this.hooks.flash?.(`${p.name} STATION`);
    });
  }
  ascend(me) { const id = this.place.id; this.#swap(() => { const w = this.stations[id].way; this.at = null; this.#put(me, ...P.out(w, -1.6, 0), KERB_H, Math.PI - w.angle); this.#lamps(me); }); }
  /** You, along and across the train you are in: x from its middle, z to the right, h above the floor. */
  aboard(me, i = this.car) { const q = this.ride.poses[i], [a, b] = P.into(q, me.x, me.z); return { x: a + this.ride.formation[i].x, z: b, h: me.y - (q.y + C.floor + q.g * a) }; }
  #enter(me, t, x, z, snap) {
    this.ride = t; this.car = clamp(Math.round(x / C.L + (t.cars - 1) / 2), 0, t.cars - 1); this.at = 'car'; const q = t.poses[this.car];
    if (snap) this.#put(me, ...P.out(q, x - t.formation[this.car].x, z), q.y + C.floor);
    this.hooks.flash?.(`${t.id === 'metro' ? 'BAY METRO' : 'HARBOUR LINE'} · ${this.#to(t)}`); this.#lamps(me);
  }
  #placeOf(t, stop) { const e = Object.entries(this.places).find(([, p]) => p.edges.some((q) => q.sv === t.id && q.stop === stop)); return e; }
  #to(t) { return this.#placeOf(t, t.now.to)?.[1].name ?? ''; }
  #leave(me, snap) {
    me.sit = null;
    const t = this.ride, [key, p] = this.#placeOf(t, t.now.at); this.at = key;
    if (snap) { const e = p.edges.find((q) => q.sv === t.id && q.stop === t.now.at), [u] = P.into(p.frame, me.x, me.z), d = t.doors.map((q) => t.now.s + q + e.u0).sort((a, b) => Math.abs(a - u) - Math.abs(b - u))[0], y = p.floor(d, e.v - 1); this.#put(me, ...P.out(p.frame, d, e.v - 0.9), y); }
    this.hooks.flash?.(`${p.name}`); this.#lamps(me);
  }

  /** The name of the next stop of the train you are in. */
  get bound() { return this.at === 'car' ? this.#to(this.ride) : ''; }

  /** The nearest empty seat of the car you are in, within reach: { car, x, z, face } in that car's own frame. */
  #seat(me) {
    const c = this.ride.formation[this.car], w = c.turn < 0 ? -1 : 1, [a, b] = P.into(this.ride.poses[this.car], me.x, me.z); let best = null, bd = 0.95;
    for (const s of seatsOf(c.end)) {
      const d = Math.hypot(s.x * w - a, s.z * w - b); if (d >= bd) continue;
      if (this.people?.folk?.some((p) => p.train === this.ride && p.car === this.car && p.seat && Math.abs(p.x - s.x) < 0.2 && Math.abs(p.z - s.z) < 0.2)) continue;
      bd = d; best = { car: this.car, x: s.x * w, z: s.z * w, face: s.face + (w < 0 ? Math.PI : 0) };
    }
    return best;
  }
  #sit(me, s) {
    me.sit = s; const q = this.ride.poses[s.car];                            // the lens goes along the car, not out of the window behind you
    me.camYaw = -(q.angle + (s.x > 0 ? Math.PI : 0)); me.camPitch = 0.05; me.camSnap = true; me.boom = undefined; this.#hold(me);
  }
  /** Keep you on your seat: as with the passengers, the hips are 0.44 m behind where the body stands. */
  #hold(me) {
    const s = me.sit, q = this.ride.poses[s.car], u = s.x + Math.cos(s.face) * 0.44; [me.x, me.z] = P.out(q, u, s.z + Math.sin(s.face) * 0.44);
    me.y = me.groundY = q.y + C.floor + q.g * u; me.yaw = -(q.angle + s.face); me.vx = me.vz = me.vy = 0; me.isGrounded = true;
  }

  /** What F does here, as a line for the HUD; null when nothing. */
  offer(me) {
    if (!this.frame || !me.active || me.door || this.busy) return null;
    if (this.at === 'car') {
      const t = this.ride, s = t.now; if (s.at >= 0 && s.doors > 0.85) return { do: 'alight', line: `F · GET OFF AT ${this.#placeOf(t, s.at)[1].name}` };
      const line = s.at < 0 ? `NEXT STOP ${this.#to(t)} · ${Math.ceil(s.left)} s` : s.left < 3 ? 'DOORS CLOSING' : 'WAIT FOR THE DOORS';
      if (me.sit) return { do: 'stand', line: `${line} · F · STAND UP` };
      const seat = this.#seat(me); return seat ? { do: 'sit', seat, line: `${line} · F · SIT DOWN` } : { do: null, line };
    }
    const p = this.place;
    if (p) {
      const [u, v] = P.into(p.frame, me.x, me.z), d = this.#open(p).filter((q) => Math.abs(q[0] - u) < 1.1 && Math.abs(q[1] - v) < 1.9)[0];
      if (d) return { do: 'board', d, line: `F · BOARD FOR ${this.#to(d[2])}` };
      if (p.under && Math.abs(u - P.HALL.stairX) < 2.2 && v < 2.2) return { do: 'up', line: 'F · STAIRS TO THE STREET' };
      if (this.at === 'el' && v < -5.9) return null;
      const e = p.edges.filter((q) => Math.abs(q.v - v) < 3.6 && u < 0.5 * P.HALL.hx + 200 * !p.under).sort((a, b) => Math.abs(a.v - v) - Math.abs(b.v - v))[0]; if (!e) return null;
      const t = this.by[e.sv], w = t.table.wait(t.clock, e.stop); return { do: null, line: w === 0 ? 'WALK TO AN OPEN DOOR' : `NEXT TRAIN ${Math.ceil(w)} s` };
    }
    for (const s of this.stations) { const [a, b] = P.into(s.way, me.x, me.z); if (a > -3 && a < P.STEPS.run && Math.abs(b) < 1.7) return { do: 'in', id: s.id, line: `F · METRO · ${s.name}` }; }
    const [u, v] = P.into(this.frame, me.x, me.z); if (u > P.RISE.foot - 0.4 && u < P.STAIR.u1 + 2.6 && v > P.STAIR.v0 - 0.6 && v < P.STAIR.v1 + 0.6) return { do: null, line: 'HARBOUR LINE · UP THE STAIRS' };
    return null;
  }
  prompt(me) { return this.offer(me)?.line ?? null; }
  /** F. True when it was ours (always, while the railway holds you). */
  use(me) {
    const o = this.offer(me);
    if (o?.do === 'in') this.descend(me, o.id); else if (o?.do === 'up') this.ascend(me); else if (o?.do === 'board') this.#enter(me, o.d[2], o.d[3], -0.45, true); else if (o?.do === 'alight') this.#leave(me, true); else if (o?.do === 'sit') this.#sit(me, o.seat); else if (o?.do === 'stand') me.sit = null;
    return !!o?.do || this.at !== null;
  }

  /* The questions OnFoot asks the world. floor: null = ask the street. */
  floor(x, z) {
    if (this.at === 'car') { const q = this.ride.poses[this.car], [a, b] = P.into(q, x, z); return b < -1.45 && this.ride.now.at >= 0 ? this.#placeOf(this.ride, this.ride.now.at)[1].floor(0, -3) : q.y + C.floor + q.g * a; }
    const p = this.place; if (p) { const [u, v] = P.into(p.frame, x, z); return p.floor(u, v); }
    for (const s of this.stations) { const y = P.stepsAt(s, x, z); if (y !== null) return y; }
    return null;
  }
  solid(x, z) {
    if (this.at === 'car') {
      if (this.sitting) return [x, z];
      const t = this.ride, q = t.poses[this.car], c = t.formation[this.car], [a, b] = P.into(q, x, z), h = holdAboard(a + c.x, b, t.cars, t.now.at >= 0 && t.now.doors > 0.85);
      return P.out(t.poses[h.car], h.x - t.formation[h.car].x, h.z);
    }
    const p = this.place; if (!p) return [x, z];
    const [u, v] = P.into(p.frame, x, z); return P.out(p.frame, ...hold(p, u, v, this.#open(p)));
  }
  /** How far the lens may be from your head along this ray before it leaves the room. */
  clear(x, y, z, dx, dy, dz, r) {
    let inside;
    if (this.at === 'car') {
      const t = this.ride, q = t.poses[this.car], c = t.formation[this.car], lo = c.end && c.turn < 0 ? -6.3 : -12, hi = c.end && c.turn > 0 ? 6.3 : 12;
      inside = (px, py, pz) => { const [a, b] = P.into(q, px, pz), h = py - q.y - C.floor - q.g * a; return a > lo && a < hi && Math.abs(b) < (Math.abs(a) > 8.4 ? 0.5 : 1.12) && h > 0.1 && h < 1.8; };
    } else {
      const p = this.place; if (!p) return Infinity;
      const block = p.edges.map((e) => ({ e, t: this.by[e.sv] })).filter(({ e, t }) => Math.abs(t.now.s - t.table.stops[e.stop]) < 100).map(({ e, t }) => [t.now.s + e.u0 - (t.cars * C.L) / 2 - 0.4, t.now.s + e.u0 + (t.cars * C.L) / 2 + 0.4, e.v]);
      inside = (px, py, pz) => { const [u, v] = P.into(p.frame, px, pz); if (!p.room(u, v, py)) return false; for (const [a, b, e] of block) if (u > a && u < b && v > e - 0.3 && v < e + 3 && py < p.floor(u, e - 1) + 2.9) return false; return true; };
    }
    for (let d = 0.12; d < r; d += 0.12) if (!inside(x + dx * d, y + dy * d, z + dz * d)) return d;
    return Infinity;
  }
  /** The few real lights the game has: three go with you below ground and in a car. */
  #lamps(me) {
    if (!this.indoors) { this.lights.delete('railHeld'); return; }
    this.lights.set('railHeld', this.held); const fr = this.at === 'car' ? this.ride.poses[this.car] : this.place.frame, [u] = P.into(fr, me.x, me.z), car = this.at === 'car';
    this.held.forEach((h, i) => { [h.x, h.z] = P.out(fr, car ? (i - 1) * 5 : u + (i - 1) * 9, car ? 0 : 4.4); h.y = car ? fr.y + 3 : P.HALL.y + 3.2; h.range = car ? 9 : 20; h.intensity = car ? 7 : 24; });
  }

  /** Once a frame, before OnFoot moves. `me` is OnFoot, `x, z` wherever the player is. */
  update(dt, x, z, me) {
    if (!this.frame) return;
    this.time += dt; if (this.hooks.hour) { const h = this.hooks.hour(); setClocks(h); if (this.neonLight) { const k = darkAt(h); this.neonLight.level.value = k; this.neonLight.visible = k > 0.01; } } const was = this.ride && this.at === 'car' ? { ...this.ride.poses[this.car] } : null;
    if (this.at && !me?.active) { this.at = null; this.lights.delete('railHeld'); }              // wasted, busted or sent somewhere else
    for (const t of this.trains) { t.was = t.now; t.clock = (t.clock + dt) % t.table.T; t.now = t.table.at(t.clock); this.#pose(t); }
    for (const r of this.mills ?? []) if (r.visible) r.rotation.x += dt * 1.15;
    const pl = this.place;
    if (this.at === 'car') {
      const t = this.ride;
      if (Math.hypot(me.x - was.x, me.z - was.z) > 40) this.at = null;
      else {
        /* You and the lens go with the car: along, round and up. */
        const q = t.poses[this.car], a = turn(q.angle - was.angle), move = (o) => { const [u, v] = P.into(was, o.x, o.z), [nx, nz] = P.out(q, u, v), dy = q.y + q.g * u - was.y - was.g * u; o.x = nx; o.z = nz; o.y += dy; };
        move(me); me.groundY = me.isGrounded ? me.y : me.groundY; if (me.camPos) move(me.camPos); me.yaw -= a; if (me.camYaw !== undefined) me.camYaw -= a;
        const c = Math.cos(a), s = Math.sin(a), vx = me.vx, vz = me.vz; me.vx = c * vx - s * vz; me.vz = s * vx + c * vz;
        if (me.sit) this.#hold(me);
        const h = this.aboard(me); this.car = clamp(Math.round(h.x / C.L + (t.cars - 1) / 2), 0, t.cars - 1);
        if (h.z < -1.62 && t.now.at >= 0) this.#leave(me, false);
      }
    } else if (pl) {
      const [u, v] = P.into(pl.frame, me.x, me.z);
      if (Math.abs(v) > 40 || u > 60 + 60 * !pl.under || u < -160) this.at = null;
      else if (pl.leave(u, v)) { if (pl.under) this.ascend(me); else this.at = null; }
      else for (const e of pl.edges) { const t = this.by[e.sv]; if (v > e.v + 0.22 && v < e.v + 1.6 && t.now.at === e.stop && t.now.doors > 0.5 && t.doors.some((q) => Math.abs(t.now.s + q + e.u0 - u) < C.doorW / 2)) { this.#enter(me, t, u - e.u0 - t.now.s, 0, false); break; } }
    } else if (me?.active) {
      for (const s of this.stations) { const [a, b] = P.into(s.way, me.x, me.z); if (a > P.STEPS.go && a < P.STEPS.run + 1 && Math.abs(b) < P.STEPS.hw && me.y < -1) this.descend(me, s.id); }
      let [u, v] = P.into(this.frame, me.x, me.z); if (u < 77.9 && u > 77 && v > -7.9 && v < -6.3) this.at = 'el';
      [u, v] = P.into(this.route.sands, me.x, me.z); if (u < P.SANDS.steps.b + 0.1 && u > P.SANDS.steps.b - 1.6 && v > P.SANDS.steps.v0 && v < P.SANDS.steps.v1) { this.at = 'sands'; this.hooks.flash?.('HALSTEAD SANDS'); }
    }
    if (me?.sit && this.at !== 'car') me.sit = null; this.sitting = !!me?.sit;
    if (me?.active) { x = me.x; z = me.z; }
    if ((this.tick -= dt) <= 0) {                                                // four times a second: unseen trains, lamps, what is in reach
      this.tick = 0.25; const near = (p, r) => { const [a, b] = P.out(p.frame, 0, 0); return Math.hypot(a - x, b - z) < r; };
      const [ex, ez] = P.out(this.frame, 67, 0); if (Math.hypot(ex - x, ez - z) < 160) this.#hurry(this.by.local, 0, x, z, 42, 700);
      if (near(this.places.sands, 170)) { this.#hurry(this.by.local, 1, x, z, 42, 700); this.#hurry(this.by.metro, 2, x, z, 40, 640); }
      if (this.indoors && me) this.#lamps(me);
      if (this.root) { this.#make(x, z); this.#fasten(x, z); }
    }
    this.people?.update(dt, x, z, me);
    if (this.root) this.#show(x, z, me);
    /* the sound of the nearest one, and the two notes */
    let loud = 0, fast = 0, kind = 'local', hid = this.hidden; const y = me?.active ? me.y : 0;
    for (const t of this.trains) for (const q of t.poses) { if (q.at < 6 && t.id !== 'metro') continue; const d = Math.hypot(q.x - x, q.z - z, (q.y - y) * 3), k = Math.max(0, 1 - Math.max(0, d - 10) / 120), v = Math.abs(t.now.v); if (k * (v + 1) > loud * (fast + 1)) { loud = k; fast = v; kind = t.id; } } void hid;
    if (this.at === 'car') { loud = 0.8; fast = Math.abs(this.ride.now.v); kind = this.ride.id; }
    const e = this.at === 'car' ? [this.ride, this.ride.now.at] : null, heard = e ? [e] : (this.place?.edges ?? []).map((q) => [this.by[q.sv], q.stop]);
    for (const [t, stop] of heard) if (t.now.at >= 0 && t.now.at === stop && (t.was.at < 0 || (t.was.left > 3.4 && t.now.left <= 3.4))) this.hooks.sound?.('chime');
    /* the doors of a train at your platform, or of yours, as they start to move */
    for (const [t, stop] of heard) { const d = t.now.at === stop ? t.now.doors : 0, w = t.was.at === stop ? t.was.doors ?? 0 : 0; if (w < 0.05 && d >= 0.05) this.hooks.sound?.('trainDoors', true, 0, e ? 0 : 0.15); else if (w > 0.95 && d <= 0.95) this.hooks.sound?.('trainDoors', false, 0, e ? 0 : 0.15); }
    this.hooks.sound?.('train', loud, fast, kind, this.at === 'car');
  }

  /** Clips and pads on the sleepers round you. */
  #fasten(x, z) {
    const best = [[this.route.line, [ACROSS.a, ACROSS.b]], [this.route.metro, [0]]].map(([p, o]) => ({ p, o, n: p.near(x, z, 12) })).filter((q) => Math.abs(q.n.o) < 30 && (q.p !== this.route.metro || q.n.s > this.trench.a)).sort((a, b) => Math.abs(a.n.o) - Math.abs(b.n.o))[0];
    this.clips.visible = !!best && !this.hidden && !(this.eye < best.p.at(best.n.s).y); if (!this.clips.visible) return; const k = Math.round(best.n.s / 4); if (this.fastened === k && this.fastOn === best.p) return; this.fastened = k; this.fastOn = best.p;
    let n = 0; const e = new THREE.Euler(), i0 = Math.round(best.n.s / SLEEPER_GAP); this.clips.position.set(x, 0, z); this.clips.updateMatrix();
    for (const o of best.o) for (let i = i0 - 28; i <= i0 + 28 && n < 190; i++) { const s = i * SLEEPER_GAP; if (s < 19 || s > best.p.length || (best.p === this.route.metro && s < this.trench.a)) continue; const p = best.p.at(s, o); this.clips.setMatrixAt(n++, M4.makeRotationFromEuler(e.set(0, -p.a, p.g)).setPosition(p.x - x, p.y, p.z - z)); }
    this.clips.count = n; this.clips.instanceMatrix.needsUpdate = true;
  }
  #show(x, z) {
    const hid = this.hidden, inTun = this.at === 'car' && this.ride.id === 'metro', p = this.route.metro.at(this.trench.a), mouth = Math.hypot(p.x - x, p.z - z), seeUnder = hid || (inTun && mouth < 260), seeDay = !hid || mouth < 220;
    const eye = this.eye = this.hooks.eye?.() ?? 99;                      // the lens: from below nobody sees what lies on a viaduct
    for (const it of this.items) { if (!it.parts) continue; const d = Math.max(0, Math.hypot(it.x - x, it.z - z) - it.r); for (const q of it.parts) q.mesh.visible = (it.under ? seeUnder || (mouth < 200 && it.r < CHUNK && d < 260 && Math.hypot(it.x - p.x, it.z - p.z) < 130) : seeDay) && d < q.range * (it.under && !this.place?.under ? 0.4 : 1) && !(eye < q.above) && !(eye > q.below); }
    this.lid.visible = hid; if (hid) { const fr = this.at === 'car' ? this.ride.poses[this.car] : this.place.frame, [a, b] = this.at === 'car' ? [fr.x, fr.z] : P.out(fr, 0, 2); this.lid.position.set(a, (this.at === 'car' ? fr.y + 5.6 : P.HALL.y + P.HALL.ceil + 0.5), b); this.lid.rotation.y = -fr.angle; }
    for (const t of this.trains) t.meshes.forEach((m, i) => {
      const q = t.poses[i], below = q.y < -4.4, d = Math.hypot(q.x - x, q.z - z), vis = d < 1300 && !(t.id !== 'metro' && q.at < 9.4) && (below ? seeUnder || mouth < 150 : seeDay); m.g.visible = vis; if (!vis) return;
      m.g.position.set(q.x, q.y, q.z); m.g.rotation.set(0, -q.angle + (m.turn < 0 ? Math.PI : 0), Math.atan(q.g) * m.turn);
      const dd = d - 9, lod = dd < FINE * (eye < q.y - 1 ? 0.3 : 1) * (m.lod === 0 ? 1.15 : 1) ? 0 : dd < MID * (m.lod <= 1 ? 1.08 : 1) * (eye < q.y - 1 ? 0.3 : 1) ? 1 : 2; if (lod !== m.lod) { m.lod = lod; m.body.geometry = m.L[lod].body; if (m.L[lod].pane) m.pane.geometry = m.L[lod].pane; } m.pane.visible = lod < 2; m.cast.visible = lod < 2; const by = m.L[dd < MID / 2 ? 1 : 2].body; if (m.cast.geometry !== by) m.cast.geometry = by;
      m.u.doors.set(m.turn > 0 ? t.now.doors : 0, m.turn > 0 ? 0 : t.now.doors); m.u.lamps = t.formation[i].end ? m.turn * (t.now.dir || 1) : 0; m.u.under = clamp((-2.4 - q.y) / 2.4, 0, 1); m.u.board = boardOf(t.family, goingOf(t.id, t.now.dir));
    });
  }

  dispose() {
    this.world?.forest?.cells.delete('railside');
    this.people?.dispose(); this.root?.removeFromParent(); for (const m of this.inst ?? []) m.dispose(); for (const g of this.own) g.dispose();
    for (const m of [this.day, this.glass, this.hallMat, this.tunMat, this.carMat, this.paneMat]) m?.dispose(); dropLook(); dropSite(); this.lights?.delete('rail'); this.lights?.delete('railHeld');
  }
}

/** Everything of the railway you walk or drive into, as { x, z, hw, hd, angle, height, what }. */
export function railSolidsAll(district, R) {
  const list = P.railSolids(district), put = (path, s, o, hw, hd, height, what) => { const p = path.at(s, o); list.push({ x: p.x, z: p.z, hw, hd, angle: p.a, height, what }); };
  for (const p of PIERS) put(R.line, p.s, p.o, p.o ? 0.8 : 0.95, p.o ? 0.62 : 0.8, R.line.y(p.s) - 2, 'leg');
  put(R.line, BANK + 0.4, 0, 0.6, 4.6, R.line.y(BANK), 'bank');
  for (let s = BANK + 1; s < R.line.length - 112; s += 12) { const y = R.line.y(s + 6); put(R.line, s + 6, 0, 6.1, y > GROUND + 0.4 ? 5 + (y - 0.6) * 0.8 : 5, Math.max(1.6, y), 'bank'); }
  const { a } = trench(R.metro); for (let s = a; s < R.metro.length - 116; s += 12) put(R.metro, s + 6, 0, 6.1, 3.2, 1.6, 'cutting');
  const A = P.SANDS, [x, z] = P.out(R.sands, (A.u0 + A.u1) / 2 - 3, (A.v0 + A.v1) / 2); list.push({ x, z, hw: (A.u1 - A.u0) / 2 + 3, hd: (A.v1 - A.v0) / 2 + 0.7, angle: R.sands.angle, height: 10, what: 'terminus' });
  for (const v of [A.steps.v0 - 0.4, A.steps.v1 + 0.4]) { const [q, w] = P.out(R.sands, 15.8, v); list.push({ x: q, z: w, hw: 1.9, hd: 0.3, angle: R.sands.angle, height: 2, what: 'steps' }); }
  for (const q of hotelSolids()) { const [x, z] = P.out(R.sands, q.u, q.v); list.push({ x, z, hw: q.hw, hd: q.hd, angle: R.sands.angle + q.a, height: q.h, what: 'hotel' }); }
  for (const [a, b] of SEAWALL) { const u = (a + b) / 2, [x, z] = P.out(R.sands, u, wallLine(u)); list.push({ x, z, hw: (b - a) / 2 + 0.3, hd: 0.28, angle: R.sands.angle + Math.atan2(kerb(b) - kerb(a), b - a), height: 1, what: 'seawall' }); }
  return list;
}
