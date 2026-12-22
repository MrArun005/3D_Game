import * as THREE from 'three';
import { artMaterial } from './artBuildings.js';
import { KERB_H } from './metrics.js';
import * as P from './railPlan.js';
import { Mesher, outdoor, underground, trainGlass, hallMaps, dropAtlas } from './railKit.js';
import { buildTrain, buildViaduct, buildWay, buildHall } from './railModels.js';

/**
 * The Little Tokyo railway (2026-12-22): a viaduct over the street you start
 * on, with a station, shops under it and two commuter trains, and a metro
 * below: two stations you walk down to and one train you can ride between them.
 *
 *   railPlan.js    where everything stands, the timetables, the rules (pure)
 *   railKit.js     mesh builder, sign atlas, materials
 *   railModels.js  the geometry
 *   here           the scene objects, and you: down, aboard, out, up
 *
 * Draws from the street: viaduct 3, the two trains 4. A hall is built when you
 * come within PREP of a way down and drawn only while you are in it: 6. The hall is
 * its own small world (`at` is not null): floor, walls and camera come from here,
 * not from the street, which keeps running above.
 */
const FAR = 750, TRAINS = 520, PREP = 45;
const X = P.HALL.hx, C = P.CAR;
const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));

export class TokyoRail {
  /** hooks: flash(text), blackout(fn), prepare(group), sound(name, ...args) */
  constructor(scene, district, world, hooks = {}) {
    this.scene = scene; this.hooks = hooks; this.frame = P.railFrame(district);
    this.stations = P.railStations(district).map((s) => ({ ...s, x: s.way.x, z: s.way.z }));
    this.time = 28; this.clock = 0; this.at = null; this.id = 0; this.car = 0; this.halls = []; this.own = []; this.busy = false;
    if (!this.frame) return;
    const f = this.frame, mask = [f, ...P.MASK];
    this.ends = [P.LINE.u0, P.LINE.u1].map((u) => P.out(f, u, P.LINE.v));              // for the big map
    this.mats = { kit: outdoor(), train: outdoor({ train: true, mask }), glass: trainGlass({ mask }), pane: new THREE.MeshStandardMaterial({ color: 0xb9d2d6, roughness: 0.06, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.3 }) };
    const v = buildViaduct({ local: { x: 84.2, z: -6.3, turn: 0 } });
    this.group = new THREE.Group(); this.group.name = 'tokyo_rail'; this.group.position.set(f.x, 0, f.z); this.group.rotation.y = -f.angle;
    this.#mesh(this.group, v.struct, artMaterial('concrete'), 'rail_concrete', true);
    this.#mesh(this.group, v.kit, this.mats.kit, 'rail_kit', true);
    this.#mesh(this.group, v.glass, this.mats.pane, 'rail_glass');
    const t = buildTrain('commuter'); this.trainGeo = { body: t.body.geometry(true), glass: t.glass.geometry(true) };
    this.trains = P.TRACK_V.map((z) => { const g = this.#train(this.trainGeo, this.mats.train, this.mats.glass); g.position.set(0, P.LINE.rail, z); this.group.add(g); return g; });
    scene.add(this.group);
    // the other way down, on its own corner
    const b = this.stations[1].way;
    this.way = this.#mesh(scene, buildWay(new Mesher(), 1), this.mats.kit, 'rail_way', true); this.way.position.set(b.x, 0, b.z); this.way.rotation.y = -b.angle;

    for (const s of P.railSolids(district)) (world.extraSolids ??= []).push({ ...s, landmark: true, rail: true });
    const keep = P.railKeepOut(district), before = district.landmarkKeepOut;
    district.landmarkKeepOut = (x, z, pad = 1.5) => keep(x, z, pad) || (before?.(x, z, pad) ?? false);
    district.railKeepOut = keep;                                            // the lamps, signs and bins along a kerb ask this one (dressing.js)
    this.lights = (world.heroLightsByChunk ??= new Map());
    const lamp = (u, v2, y, colour = 0xffe2b4) => { const [x, z] = P.out(f, u, v2); return { x, z, y, colour }; };
    this.lights.set('rail', [lamp(23, -1.5, 3), lamp(33, -1.5, 3, 0xd8b0ff), lamp(43, -1.5, 3), lamp(57, -1.5, 3, 0xe8f2ff), lamp(83, -6.3, 2.6, 0xe8f2ff), lamp(0, 2.5, 6.6, 0xfff1d6)]);
  }

  #mesh(into, m, mat, name, cast = false, train = false) {
    const g = m.isBufferGeometry ? m : m.geometry(train), q = new THREE.Mesh(g, mat);
    q.name = name; q.castShadow = cast; q.receiveShadow = cast; into.add(q); if (!m.isBufferGeometry) this.own.push(g);
    return q;
  }
  #train(geo, body, glass) {
    const g = new THREE.Group(), doors = new THREE.Vector2(); g.name = 'rail_train';
    for (const [q, m] of [[geo.body, body], [geo.glass, glass]]) this.#mesh(g, q, m, m.name).userData.doors = doors;
    g.userData = { doors, dir: (d) => { for (const k of g.children) k.userData.dir = d; } };
    return g;
  }

  /** The hall of station `id`: made on the first approach, kept after. */
  hall(id) {
    if (this.halls[id]) return this.halls[id];
    const h = this.stations[id].hall, spec = { ceil: P.HALL.ceil, hx: X, c: h.c, s: h.s };
    this.maps ??= hallMaps();
    this.under ??= { wall: underground({ map: this.maps.wall, metres: 1.2, hall: spec }), floor: underground({ map: this.maps.floor, metres: 1.2, gloss: 0.8, hall: spec }), kit: underground({ hall: spec }), train: underground({ train: true, hall: spec }), glass: trainGlass({ under: true }) };
    const g = new THREE.Group(), m = buildHall(id); g.name = `rail_hall_${id}`; g.position.set(h.x, P.HALL.y, h.z); g.rotation.y = -h.angle; g.visible = false;
    for (const k of ['wall', 'floor', 'kit']) this.#mesh(g, m[k], this.under[k], `rail_hall_${k}`);
    if (!this.metro) { const t = buildTrain('metro'), geo = { body: t.body.geometry(true), glass: t.glass.geometry(true) }; this.own.push(geo.body, geo.glass); this.metro = this.#train(geo, this.under.train, this.under.glass); this.metro.position.set(0, P.HALL.rail, P.HALL.track); g.add(this.metro); }
    /* It throws the shadow that keeps the street's sun off whoever is in it; nothing sees it. */
    if (!this.lid) this.own.push(this.lid = new THREE.BoxGeometry(2 * X, 0.4, 24));
    const lid = new THREE.Mesh(this.lid, (this.lidMat ??= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))); lid.position.set(0, P.HALL.ceil + 0.5, 2); lid.castShadow = true; g.add(lid);
    this.scene.add(g); this.halls[id] = g;
    if (this.hooks.prepare) { g.visible = true; this.hooks.prepare(g); g.visible = false; }       // compiled off the frame, before you are down there
    return g;
  }

  /* ------------------------------------------------------------------ you */
  #local(id, x, z) { return P.into(this.stations[id].hall, x, z); }
  #put(me, x, z, y, yaw = null) {
    me.x = x; me.z = z; me.y = me.groundY = y; me.vx = me.vz = me.vy = 0; me.isGrounded = true;
    if (yaw !== null) { me.yaw = me.camYaw = yaw; me.camPitch = 0.08; me.camSnap = true; me.boom = undefined; }
  }
  get hidden() { return this.at === 'hall' || this.at === 'car'; }
  /** Where the metro is now, in station `id`'s own frame. */
  #trainX(id) { return this.state.s - id * P.GAP; }

  #swap(fn) { if (this.busy) return; this.busy = true; const go = () => { fn(); this.busy = false; }; if (this.hooks.blackout) this.hooks.blackout(go); else go(); }
  descend(me, id) {
    this.#swap(() => {
      this.hall(id); this.at = 'hall'; this.id = id;
      if (P.waitFor(this.clock, id) > 9) this.clock = P.arriving(id, 8);      // nobody saw where the train was: have it on its way
      this.state = P.metroAt(this.clock);
      const h = this.stations[id].hall; this.#put(me, ...P.out(h, P.HALL.stairX, 1.1), P.HALL.y, -Math.PI / 2 - h.angle); this.#lamps(); this.hooks.flash?.(`${this.stations[id].name} STATION`);
    });
  }
  ascend(me) { this.#swap(() => { const w = this.stations[this.id].way; this.at = null; this.#put(me, ...P.out(w, -1.6, 0), KERB_H, Math.PI - w.angle); this.#lamps(); }); }
  /** The elevated platform, by the covered stairs. */
  climb(me, up) {
    this.#swap(() => { const f = this.frame; this.at = up ? 'deck' : null; this.#put(me, ...(up ? P.out(f, P.STAIR.u0 + 0.6, P.EL.v0 + 1.2) : P.out(f, P.STAIR.u1 + 0.9, (P.STAIR.v0 + P.STAIR.v1) / 2)), up ? P.EL.y : KERB_H, (up ? -Math.PI / 2 : 0) - f.angle); });
  }

  /** What F does here, as a line for the HUD; null when nothing. */
  offer(me) {
    if (!this.frame || !me.active || me.door || this.busy) return null;
    if (this.at === 'hall') {
      const [x, z] = this.#local(this.id, me.x, me.z), d = P.doorAt(this.state, this.id, x, z);
      if (d !== null) return { do: 'board', d, line: `F · BOARD FOR ${this.stations[1 - this.id].name}` };
      if (Math.abs(x - P.HALL.stairX) < 2.2 && z < 2.2) return { do: 'up', line: 'F · STAIRS TO THE STREET' };
      return z > 4.5 ? { do: null, line: this.state.at === this.id ? 'WALK TO AN OPEN DOOR' : `NEXT TRAIN ${Math.ceil(P.waitFor(this.clock, this.id))} s` } : null;
    }
    if (this.at === 'car') {
      const s = this.state;
      if (s.at < 0) return { do: null, line: `NEXT STOP ${this.stations[s.dir > 0 ? 1 : 0].name}` };
      return s.doors >= 0.9 ? { do: 'alight', line: `F · GET OFF AT ${this.stations[s.at].name}` } : { do: null, line: 'WAIT FOR THE DOORS' };
    }
    const [u, v] = P.into(this.frame, me.x, me.z);
    if (this.at === 'deck') return Math.abs(u - P.STAIR.u0 - 0.6) < 2.2 && v < -3.4 ? { do: 'down', line: 'F · STAIRS TO THE STREET' } : null;
    for (const s of this.stations) { const [a, b] = P.into(s.way, me.x, me.z); if (a > -3 && a < P.STEPS.run && Math.abs(b) < 1.7) return { do: 'in', id: s.id, line: `F · METRO · ${s.name}` }; }
    if (u > P.STAIR.u1 - 1.2 && u < P.STAIR.u1 + 2.6 && v > P.STAIR.v0 - 0.6 && v < P.STAIR.v1 + 0.6) return { do: 'climb', line: 'F · STAIRS TO THE PLATFORM' };
    return null;
  }
  prompt(me) { return this.offer(me)?.line ?? null; }
  /** F. True when it was ours (always, underground: the cars are ten metres up). */
  use(me) {
    const o = this.offer(me), H = P.HALL;
    if (o?.do === 'in') this.descend(me, o.id);
    else if (o?.do === 'up') this.ascend(me);
    else if (o?.do === 'climb' || o?.do === 'down') this.climb(me, o.do === 'climb');
    else if (o?.do === 'board') {
      this.car = clampTo(Math.round(o.d / C.L + (P.METRO_CARS - 1) / 2), 0, P.METRO_CARS - 1);
      this.at = 'car'; this.#put(me, ...P.out(this.stations[this.id].hall, this.#trainX(this.id) + o.d, H.track - 0.2), H.y);
    } else if (o?.do === 'alight') {
      const [x] = this.#local(this.id, me.x, me.z), t = this.#trainX(this.id), d = P.consist(P.METRO_CARS)[this.car], near = d.doors.map((q) => d.x + q + t).sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];
      this.at = 'hall'; this.#put(me, ...P.out(this.stations[this.id].hall, near, H.edge - 1.1), H.y);
    }
    return !!o?.do || this.at !== null;
  }

  /* The questions OnFoot asks the world. floor: null = ask the street. */
  floor(x, z) {
    if (this.at === 'deck') return P.EL.y;
    if (this.at === 'car') return P.HALL.y;
    if (this.at === 'hall') { const [, lz] = this.#local(this.id, x, z); return P.HALL.y + (lz < 0 ? Math.min(P.HALL.stairRise, (-lz / P.HALL.stairLen) * P.HALL.stairRise) : 0); }
    for (const s of this.stations) { const y = P.stepsAt(s, x, z); if (y !== null) return y; }
    return null;
  }
  solid(x, z, r) {
    const H = P.HALL;
    if (this.at === 'car') { const [lx, lz] = this.#local(this.id, x, z), t = this.#trainX(this.id), [a, b] = P.inCar(lx - t, lz - H.track, this.car); return P.out(this.stations[this.id].hall, a + t, b + H.track); }
    if (this.at === 'deck') {
      let [u, v] = P.into(this.frame, x, z); const e = P.EL, stairs = u > P.STAIR.u0 - 0.5 && u < P.STAIR.u0 + 2;
      u = clampTo(u, e.u0 + r + 0.1, e.u1 - r - 0.1); v = clampTo(v, e.v0 + (stairs ? 0.4 : 0.85) + r, e.v1 - 0.32);
      const n = Math.round((u - e.u0 - 2) / 9.8) * 9.8 + e.u0 + 2, q = 0.12 + r; if (Math.abs(u - n) < q && Math.abs(v + 4.25) < q) v = -4.25 + q;      // a canopy post
      return P.out(this.frame, u, v);
    }
    let [lx, lz] = this.#local(this.id, x, z); const off = lx - H.stairX;
    lx = clampTo(lx, -X + r, X - r); lz = Math.min(lz, H.edge - 0.3);
    if (lz < r && Math.abs(off) < H.stairW) { lz = Math.max(lz, -H.stairLen - 0.8); if (lz < -0.05) lx = H.stairX + clampTo(off, r - H.stairW, H.stairW - r); } else lz = Math.max(lz, r);
    for (const o of this.#things()) { const hx = o.hw + r, hz = o.hd + r, dx = lx - o.x, dz = lz - o.z; if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) continue; if (hx - Math.abs(dx) < hz - Math.abs(dz)) lx = o.x + (dx < 0 ? -hx : hx); else lz = o.z + (dz < 0 && o.z > 1 ? -hz : hz); }      // what stands against the wall pushes you off it, never into it
    return P.out(this.stations[this.id].hall, lx, lz);
  }
  #things() {
    return (this.furniture ??= [...P.COLUMNS.map((x) => ({ x, z: P.COLUMN.z, hw: P.COLUMN.h, hd: P.COLUMN.h })), ...P.BENCHES, { x: -13.4, z: 0.4, hw: 1.2, hd: 0.4 }, { x: 14.6, z: 0.4, hw: 1.2, hd: 0.4 }, { x: -3.85, z: 0.25, hw: 1.05, hd: 0.27 }, { x: 3.85, z: 0.25, hw: 1.05, hd: 0.27 }, { x: -17.05, z: 0.3, hw: 0.5, hd: 0.25 }, { x: 17.95, z: 0.3, hw: 0.5, hd: 0.25 }]);
  }
  /** How far the lens may be from your head along this ray before it leaves the room. */
  clear(x, y, z, dx, dy, dz, r) {
    const H = P.HALL;
    let inside;
    if (this.at === 'deck') inside = (px, py, pz) => { const [, v] = P.into(this.frame, px, pz); return v > P.EL.v0 + 0.3 && py < 13.3 && py > P.EL.y + 0.1; };
    else {
      const t = this.#trainX(this.id), car = P.consist(P.METRO_CARS)[this.car], c0 = car.x + t, half = C.L / 2 - 0.4, cab = car.end ? 2.2 : 0;
      const lo = c0 - half + (car.turn < 0 ? cab : 0), hi = c0 + half - (car.turn > 0 ? cab : 0);
      inside = (px, py, pz) => {
        const [lx, lz] = this.#local(this.id, px, pz), ly = py - H.y;
        if (this.at === 'car') return lx > lo && lx < hi && Math.abs(lz - H.track) < 1.14 && ly > 0.1 && ly < 1.93;
        if (lz < 0.1) return Math.abs(lx - H.stairX) < H.stairW - 0.12 && lz > -H.stairLen - 1.4 && ly > 0.1 && ly < 2.7 + Math.max(0, -lz) * 0.36;
        if (Math.abs(lx) > X - 0.15 || ly < 0.1 || ly > H.ceil - 0.18 || lz > (Math.abs(lx - t) < 36.5 ? H.edge - 0.05 : H.far - 0.2)) return false;
        for (const q of P.COLUMNS) if (Math.abs(lx - q) < P.COLUMN.h + 0.12 && Math.abs(lz - P.COLUMN.z) < P.COLUMN.h + 0.12) return false;
        return true;
      };
    }
    for (let d = 0.12; d < r; d += 0.12) if (!inside(x + dx * d, y + dy * d, z + dz * d)) return d;
    return Infinity;
  }

  #lamps() {                                                                 // the few real lights the game has: lend some to the hall you are in
    if (!this.hidden) { this.lights.delete('railHall'); return; }
    const h = this.stations[this.id].hall; this.lights.set('railHall', [-16, 0, 16].map((q) => { const [x, z] = P.out(h, q, 4.6); return { x, z, y: P.HALL.y + 3.3, colour: 0xf4f6ff, range: 22, intensity: 26 }; }));
  }

  /** Once a frame, before OnFoot moves. `me` is OnFoot, `x, z` wherever the player is. */
  update(dt, x, z, me) {
    if (!this.frame) return;
    this.time += dt; this.clock += dt;
    const was = this.state, now = (this.state = P.metroAt(this.clock));
    if (this.at && !me?.active) { this.at = null; this.#lamps(); }              // wasted, busted or sent somewhere else
    if (this.hidden) {
      const [lx, lz] = this.#local(this.id, me.x, me.z);
      if (Math.abs(lz) > 16 || (this.at === 'hall' && Math.abs(lx) > X + 6)) { this.at = null; this.#lamps(); }
      if (this.at === 'car' && was) {
        /* Aboard: you and the lens go with the train. Half way it is the same
           dark tunnel at either end, so there the ride changes halls unseen. */
        const shift = (dx, dz) => { me.x += dx; me.z += dz; if (me.camPos) { me.camPos.x += dx; me.camPos.z += dz; } };
        const h = this.stations[this.id].hall, d = now.s - was.s, next = now.s > P.GAP / 2 ? 1 : 0; shift(h.c * d, h.s * d);
        if (next !== this.id) { const [a, b] = this.#local(this.id, me.x, me.z), [nx, nz] = P.out(this.stations[next].hall, a + (this.id - next) * P.GAP, b); this.hall(next); this.id = next; shift(nx - me.x, nz - me.z); this.#lamps(); }
      }
      if (this.at === 'hall' && lz < -P.HALL.stairLen + 0.5) this.ascend(me);                          // walked all the way up
    }
    if (!this.at && me?.active) for (const s of this.stations) { const [a, b] = P.into(s.way, me.x, me.z); if (a > P.STEPS.go && a < P.STEPS.run + 1 && Math.abs(b) < P.STEPS.hw && me.y < -1) this.descend(me, s.id); }
    if (this.at === 'deck') { const [u, v] = P.into(this.frame, me.x, me.z); if (u < P.EL.u0 - 6 || u > P.EL.u1 + 6 || Math.abs(v) > 20) this.at = null; }

    // the street
    const [u, v] = P.into(this.frame, x, z), d = Math.hypot(Math.max(P.LINE.u0 - u, 0, u - P.LINE.u1), v);
    let loud = 0, fast = 0;
    this.group.visible = d < FAR && !this.hidden;
    if (d < TRAINS && !this.hidden) [P.commuterAt(this.time), P.expressAt(this.time)].forEach((s, i) => {
      const t = this.trains[i], k = s.on ? Math.max(0, 1 - Math.hypot(Math.max(0, Math.abs(u - s.u) - 45), v) / 130) : 0;
      t.visible = s.on; t.position.x = s.u; t.userData.doors.set(s.doors, 0); t.userData.dir(i ? -1 : 1);
      if (k * Math.abs(s.v) > loud * fast) { loud = k; fast = Math.abs(s.v); }
    }); else for (const t of this.trains) t.visible = false;
    this.way.visible = !this.hidden && Math.hypot(this.stations[1].x - x, this.stations[1].z - z) < 320;
    for (const s of this.stations) if (!this.halls[s.id] && Math.hypot(s.x - x, s.z - z) < PREP) this.hall(s.id);
    // the hall
    this.halls.forEach((h, i) => { h.visible = this.hidden && i === this.id; });
    if (this.hidden) {
      const h = this.halls[this.id]; if (this.metro.parent !== h) h.add(this.metro);
      this.metro.position.x = this.#trainX(this.id); this.metro.userData.doors.set(now.doors, 0); this.metro.userData.dir(now.dir);
      const [lx] = this.#local(this.id, me.x, me.z); loud = this.at === 'car' ? 0.8 : Math.max(0, 1 - Math.max(0, Math.abs(this.metro.position.x - lx) - 36) / 120); fast = Math.abs(now.v);
      if (was && now.at === this.id && (was.at < 0 || (was.left > 3.4 && now.left <= 3.4))) this.hooks.sound?.('chime');      // here; and mind the doors
    }
    this.hooks.sound?.('train', loud, fast);
  }

  dispose() {
    this.group?.removeFromParent(); this.way?.removeFromParent(); for (const h of this.halls) h?.removeFromParent();
    for (const g of this.own) g.dispose(); this.trainGeo?.body.dispose(); this.trainGeo?.glass.dispose();
    for (const m of [...Object.values(this.mats ?? {}), ...Object.values(this.under ?? {}), this.lidMat]) m?.dispose();
    this.maps?.wall.dispose(); this.maps?.floor.dispose(); dropAtlas(); this.lights?.delete('rail'); this.lights?.delete('railHall');
  }
}
