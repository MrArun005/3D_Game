import * as THREE from 'three';
import { HumanOfficer } from './officerHuman.js';
import { mulberry32 } from '../core/rng.js';
import { KERB_H } from './metrics.js';
import * as P from './railPlan.js';
import { hold } from './railPlaces.js';

/**
 * Who uses the railway, works on it and watches it (2026-12-22), on the crowd's
 * bodies (humans.js HumanFleet), so passengers add no draws of their own.
 *
 * Everybody is a record; the nearest BODIES of them that could be seen wear a
 * body. Trains carry their passengers with them (car coordinates); at an open
 * door some step out and walk to the way out, and those waiting walk in.
 * Staff wear a cap, cleaners a yellow vest, police the full kit (3 draws each).
 * Not done: nobody here reacts to a gun or to your wanted level.
 */
const BODIES = 34, STREET = 20, CREW = 6, SEE = 75, WALK = { m: ['walk', 1.4367], f: ['walk_f', 1.0787] };
const WHO = ['marcus', 'raj', 'andre', 'walter', 'kenji', 'omar', 'leo', 'emma', 'amara', 'yuki', 'priya', 'ruth'], WOMEN = new Set(['emma', 'amara', 'yuki', 'priya', 'ruth']);
const STAND = ['idle', 'phone', 'idle_shift', 'idle_look', 'idle_hips', 'idle_folded', 'phone'], near = (a, b, k) => a + (b - a) * Math.min(1, k), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Seats of a car: { x, z (the hips), face } in its own frame; +x is the cab of a head car. Pure. */
export function seatsOf(end) {
  const d = end ? P.HEAD_DOORS : P.MID_DOORS, out = [];
  for (let i = 0; i < d.length - 1; i++) { const a = d[i] + 0.74, b = d[i + 1] - 0.74, n = Math.floor((b - a) / 0.46), m = (a + b) / 2; for (let k = 0; k < n; k++) for (const q of [-1, 1]) out.push({ x: m + (k - (n - 1) / 2) * 0.46, z: q * 0.93, face: q < 0 ? Math.PI / 2 : -Math.PI / 2 }); }
  return out;
}
/** Where people stand: by the doors that never open (the right-hand side), two to a door. */
export function standsOf(end, turned) { const q = turned < 0 ? -1 : 1; return (end ? P.HEAD_DOORS : P.MID_DOORS).flatMap((d) => [-0.42, 0.42].map((e) => ({ x: d + e, z: q * 0.76, face: q > 0 ? -Math.PI / 2 : Math.PI / 2 }))); }

const S = P.SANDS, Z = P.SHOPS.v1, bay = (i) => P.SHOPS.u0 + (i + 0.5) * ((P.SHOPS.u1 - P.SHOPS.u0) / 7);
/** Fixed people: [kind, u, v, facing (0 along +u, PI/2 along +v), extra]. */
const POSTS = {
  el: [['staff', 58.5, -1.75, 2.2], ['police', 74, -2.9, 0, { to: [102, -2.9] }], ['cleaner', 37.6, -4.7, 0.6],
    ['keeper', bay(0) + 0.6, Z - 2.2, Math.PI / 2, { who: 'kenji', top: '#f2f2ec', bottom: '#23262c', y: KERB_H }], ['keeper', bay(1) - 1.3, Z - 2.75, Math.PI / 2, { who: 'yuki', top: '#1f5a45', y: KERB_H }], ['keeper', bay(2) + 1.8, Z - 1.5, Math.PI / 2, { who: 'walter', top: '#6b5a3a', y: KERB_H }], ['keeper', bay(3) - 0.5, Z - 2.2, Math.PI / 2, { who: 'raj', top: '#2a2422', y: KERB_H }],
    ...[[0, 1], [0, 3], [3, 0], [3, 2], [3, 3]].map(([b, k], i) => ['guest', P.SHOPS.u0 + b * ((P.SHOPS.u1 - P.SHOPS.u0) / 7) + 1.32 + 0.78 * k, Z - 0.53, -Math.PI / 2, { y: KERB_H + 0.28, clip: 'sit', seed: i * 5 + 2 }]), ['guest', bay(2) - 1.6, Z + 0.35, -Math.PI / 2, { y: KERB_H, clip: 'idle_look', seed: 9 }]],
  hall0: [['staff', 5.9, 1.2, 1.9], ['police', -8, 2.6, 0, { to: [22, 2.6] }], ['cleaner', -27, 1.4, 0.3]],
  hall1: [['staff', -5.9, 1.2, 1.3], ['police', 26, 2.6, 0, { to: [-6, 2.6] }], ['cleaner', 29, 1.4, 2.6]],
  sands: [['staff', 5.9, -4.4, 0], ['staff', -13, -4.6, 2.4], ['keeper', 10.4, S.v0 + 1.25, Math.PI / 2, { who: 'priya', top: '#13969c' }], ['police', 8.6, -2, Math.PI / 2, { to: [8.6, 7] }], ['police', -24, 5.4, 0, { to: [-70, 5.4] }], ['cleaner', -49, -5.6, 0.4], ['keeper', 11.6, S.v1 - 0.9, -Math.PI / 2, { who: 'emma', top: '#26375c' }]],
};
const WAY_OUT = { el: [[64.35, -4.4], [64.35, -7.0], [78, -7.1]], hall0: [[0, 0.9], [0, -8]], hall1: [[0, 0.9], [0, -8]], sands: [[-1.2, 0], [2.6, 3.25], [6.4, 3.25], [12.5, 3], [19, 3]] };
const WAIT = { el: 9, hall0: 9, hall1: 7, sands: 12 };

class Crew extends HumanOfficer {
  /** Standing or walking at `v`, arms down, no weapon. */
  duty(dt, p, v) {
    const I = this.input; if (this.yaw === null) this.yaw = p.yaw; this.yaw += turn(p.yaw - this.yaw) * (1 - Math.exp(-6 * dt));
    I.speed = v; I.dir = 0; I.turn = 0; I.posture = 'normal'; this.motion.update(dt, I); this.hold = this.up = this.stoop = 0; this.arms = 'bag'; this.free = true; this.beat += dt;
    this.dir.set(1, 0, 0); this.root.visible = true; this.show(p); return this.motion.speed;
  }
}
let HIVIS = null;
const hivis = (geo) => { if (HIVIS) return HIVIS; const g = (HIVIS = geo.clone()), c = g.attributes.color, p = g.attributes.position, a = new THREE.Color(0xd8e02a), w = new THREE.Color(0xe8ecee); for (let i = 0; i < c.count; i++) { const q = Math.abs(p.getY(i) + 0.06) < 0.03 ? w : a; c.setXYZ(i, q.r, q.g, q.b); } return g; };

export class RailPeople {
  /** `cast`: the HumanOfficers pool (fleet, clips and motion library). */
  constructor(rail, cast) {
    this.rail = rail; this.cast = cast; this.fleet = cast.fleet; this.ids = []; this.free = []; this.crew = Array.from({ length: CREW }, () => null); this.tick = 0; this.time = 0; this.seq = 1; this.r = mulberry32(8841);
    for (let i = 0; i < BODIES; i++) { const id = this.fleet.spawn(i % 12, i + 40); if (id < 0) break; this.ids.push(id); this.free.push(id); }
    /* aboard */
    this.folk = [];
    for (const t of rail.trains) t.formation.forEach((c, i) => { const seats = seatsOf(c.end), st = standsOf(c.end, c.turn), n = t.id === 'through' ? 5 : 8 + Math.floor(this.r() * 4); this.#shuffle(seats).slice(0, n).forEach((q) => this.#add({ train: t, car: i, ...q, seat: true, clip: this.r() < 0.35 ? 'sit_crossed' : 'sit' })); this.#shuffle(st).slice(0, 3).forEach((q) => this.#add({ train: t, car: i, ...q, stand: q })); });
    /* waiting, and at work */
    for (const k of Object.keys(WAIT)) { for (let i = 0; i < WAIT[k]; i++) this.#wait(k); }
    this.posts = Object.entries(POSTS).flatMap(([k, list]) => list.map(([kind, u, v, face, o = {}], i) => ({ place: k, kind, x: u, z: v, home: [u, v], face, seed: k.length * 31 + i * 7 + 3, v: 0, pause: i, ...o })));
    for (const p of this.posts) if (p.kind === 'keeper' || p.kind === 'guest') this.#add({ place: p.place, x: p.x, z: p.z, face: p.face, fixed: true, y: p.y, clip: p.clip ?? 'idle_shift', seat: p.clip === 'sit', who: p.who, over: p.top ? { top: p.top, accent: '#1c1e22', ...(p.bottom ? { bottom: p.bottom } : {}) } : {} });
  }
  #shuffle(a) { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
  #add(p) { const seed = this.seq++; return this.folk.push({ seed, who: WHO[Math.floor(this.r() * 12)], t: this.r() * 9, clip: STAND[Math.floor(this.r() * STAND.length)], face: 0, v: 0, body: -1, over: {}, ...p }), this.folk.at(-1); }
  /** Somebody to wait at a platform: on it already, or `fresh` down the way in. */
  #wait(k, fresh = false) {
    const pl = this.rail.places[k], e = pl.edges[Math.floor(this.r() * pl.edges.length)], cx = k === 'sands' ? -52 : k === 'el' ? 67 : 0; let u, v;
    for (let i = 0; i < 12; i++) { u = cx + (this.r() - 0.5) * 66; v = e.v - 1.15 - this.r() * 1.3; const [a, b] = hold(pl, u, v); if (Math.hypot(a - u, b - v) < 0.02 && !this.folk.some((q) => q.place === k && Math.hypot((q.goal?.[0] ?? q.x) - u, (q.goal?.[1] ?? q.z) - v) < 0.8)) break; }
    const way = WAY_OUT[k].slice().reverse(), p = this.#add({ place: k, x: u, z: v, edge: e, face: Math.PI / 2 + (this.r() - 0.5) * 1.6 }); if (fresh) { [p.x, p.z] = way[0]; p.path = [...way.slice(1), [u, v]]; p.goal = [u, v]; } return p;
  }

  /** The world: { x, y, z, yaw } of somebody. Sitting puts the hips 0.44 m behind the feet's origin. */
  #pose(p) {
    if (p.train) { const q = p.train.poses[p.car], w = p.turned ?? p.train.formation[p.car].turn, f = p.seat ? 0.44 : 0, x = (p.x + Math.cos(p.face) * f) * w, z = (p.z + Math.sin(p.face) * f) * w, a = q.angle + p.face + (w < 0 ? Math.PI : 0); return { x: q.x + x * q.c - z * q.s, z: q.z + x * q.s + z * q.c, y: q.y + P.CAR.floor + q.g * x, yaw: -a }; }
    const pl = this.rail.places[p.place], [x, z] = P.out(pl.frame, p.x, p.z); return { x, z, y: p.y ?? pl.floor(p.x, p.z) , yaw: -(pl.frame.angle + p.face) };
  }
  /** Walk along p.path; true when there. */
  #walk(p, dt) {
    const to = p.path?.[0]; if (!to) { p.v = near(p.v, 0, dt * 6); return true; }
    const dx = to[0] - p.x, dz = to[1] - p.z, d = Math.hypot(dx, dz), w = WALK[WOMEN.has(p.who) ? 'f' : 'm'], last = p.path.length === 1; p.v = near(p.v, last && d < 0.5 ? 0.55 : 1, dt * 4);
    p.face += turn(Math.atan2(dz, dx) - p.face) * Math.min(1, dt * 7); const s = Math.min(d, w[1] * p.v * dt); if (d > 1e-4) { p.x += (dx / d) * s; p.z += (dz / d) * s; }
    p.stuck = (p.stuck ?? 0) + dt; if (d - s < 0.12 || p.stuck > 40) { p.path.shift(); p.stuck = 0; if (!p.path.length) { p.path = null; return true; } } return false;
  }
  /** Doors open at a place: some get out, those waiting get in. */
  #exchange(k, e, t) {
    const pl = this.rail.places[k], doorU = (d) => t.now.s + d + e.u0, out = this.folk.filter((p) => p.train === t && p.stand && !p.path), away = WAY_OUT[k];
    for (const p of out) {
      if (this.r() < (t.now.at === 0 && t.id === 'local' ? 0.35 : 0.6)) continue; const c = t.formation[p.car], x = c.x + p.x * c.turn, d = t.doors.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
      const [u, v] = [doorU(x), e.v + 1.52 + p.z * c.turn]; Object.assign(p, { train: null, stand: null, place: k, x: u, z: v, wasIn: true, path: [[doorU(d), e.v + 0.5], [doorU(d) + (this.r() - 0.5), e.v - 1.3], ...away.map((q) => [q[0] + (this.r() - 0.5) * 0.3, q[1]])], leaving: true, v: 0, face: p.face + (c.turn < 0 ? Math.PI : 0) });
    }
    for (const p of this.folk) if (p.place === k && p.edge === e && !p.leaving && !p.boarding && !p.path) {
      const d = t.doors.reduce((a, b) => (Math.abs(doorU(b) - p.x) < Math.abs(doorU(a) - p.x) ? b : a)); if (Math.abs(doorU(d) - p.x) > 8) continue;
      const i = t.formation.findIndex((c) => Math.abs(d - c.x) < P.CAR.L / 2), c = t.formation[i], taken = this.folk.filter((q) => (q.train === t && q.car === i && q.stand) || (q.boarding?.t === t && q.boarding.i === i)).map((q) => q.stand ?? q.boarding.q), spot = standsOf(c.end, c.turn).filter((q) => !taken.some((b) => b.x === q.x)).sort((a, b) => Math.abs(c.x + a.x * c.turn - d) - Math.abs(c.x + b.x * c.turn - d))[0];
      if (!spot) continue; p.boarding = { t, i, q: spot, d }; p.path = [[doorU(d), e.v - 0.9], [doorU(d), e.v + 0.9], [doorU(c.x + spot.x * c.turn), e.v + 1.52 + spot.z * c.turn]]; p.hold = 1.2 + this.r() * 3;
    }
  }

  update(dt, x, z, me) {
    const R = this.rail, F = this.fleet; if (!F.ready) return; this.time += dt; const y = me?.active ? me.y : 0;
    const by = this.near ??= {}; if ((this.tick -= dt) <= 0) { this.tick = 0.4; for (const k in R.places) { const pl = R.places[k], [a, b] = P.out(pl.frame, k === 'el' ? 67 : k === 'sands' ? -30 : 0, 0); by[k] = pl.under ? R.at === k || (R.hidden && Math.hypot(a - x, b - z) < 110) : !R.hidden && Math.hypot(a - x, b - z) < 190; } this.#cast(x, y, z); }
    /* doors */
    for (const k in R.places) if (by[k]) for (const e of R.places[k].edges) { const t = R.by[e.sv], open = t.now.at === e.stop && t.now.doors > 0.85 && t.now.left > 8; if (open && e.done !== t) { e.done = t; this.#exchange(k, e, t); } else if (t.now.at !== e.stop) e.done = null; }
    for (let i = this.folk.length - 1; i >= 0; i--) {
      const p = this.folk[i]; if (p.place && !by[p.place]) { if (p.leaving || p.boarding || p.path) { if (p.leaving) { this.#drop(p); this.folk.splice(i, 1); this.#wait(p.place); } else { if (p.goal) [p.x, p.z] = p.goal; else if (p.boarding) p.x += 0; p.path = p.boarding = null; } } continue; }
      p.t += dt; if (p.hold > 0) { p.hold -= dt; continue; }
      if (!p.path) { if (p.v > 0) p.v = Math.max(0, p.v - dt * 5); if (p.edge && !p.boarding) { p.look0 ??= Math.PI / 2 + (((p.seed * 37) % 100) / 100 - 0.5) * 1.5; p.face += turn(p.look0 - p.face) * Math.min(1, dt * 3); } if (p.stand && p.train) p.face += turn(p.stand.face - p.face) * Math.min(1, dt * 4); continue; }
      if (p.boarding && (p.boarding.t.now.at < 0 || p.boarding.t.now.doors < 0.5) && p.z < p.edge.v + 0.2) { p.path = null; p.boarding = null; if (p.z > p.edge.v - 0.9) p.path = [[p.x, p.edge.v - 1.4]]; continue; }      // missed it
      const done = this.#walk(p, dt), b = p.boarding;
      if (b && (done || (b.t.now.at < 0 && p.z > p.edge.v + 0.2))) { const k = p.place, w = b.t.formation[b.i].turn; Object.assign(p, { train: b.t, car: b.i, place: null, x: b.q.x, z: b.q.z, face: p.face + (w < 0 ? Math.PI : 0), stand: b.q, edge: null, boarding: null, path: null, goal: null }); this.#wait(k, true).hold = 3 + this.r() * 14; }
      else if (done && p.leaving) { this.#drop(p); this.folk.splice(i, 1); if (this.folk.filter((q) => q.place === p.place && q.edge).length < WAIT[p.place]) this.#wait(p.place, true).hold = 2 + this.r() * 9; }
    }
    for (const p of this.folk) if (p.body >= 0) {
      const q = this.#pose(p), who = WALK[WOMEN.has(p.who) ? 'f' : 'm'][0], k = Math.min(1, p.v); if (k > 0) p.wt = (p.wt ?? 0) + dt * Math.max(0.5, p.v); 
      if (p.seat) F.setPose(p.body, q.x, q.y, q.z, q.yaw, p.clip, p.t); else F.setPose(p.body, q.x, q.y, q.z, q.yaw, p.clip, p.t, who, p.wt ?? 0, k);
      if (((p.seed * 7) % 10) < 4 && !k) F.setLook(p.body, 0.5 * Math.sin(p.t * 0.23 + p.seed) * (Math.sin(p.t * 0.11 + p.seed * 2) > 0 ? 1 : 0), 0); 
    }
    this.#work(dt, x, z, by);
  }
  #drop(p) { if (p.body >= 0) { this.fleet.hide(p.body); this.free.push(p.body); p.body = -1; } }
  /** The bodies go to whoever is nearest. */
  #cast(x, y, z) {
    const R = this.rail, list = [];
    for (const p of this.folk) { if (p.place && !this.near[p.place]) { this.#drop(p); continue; } if (p.train) { const q = p.train.poses[p.car]; if (Math.hypot(q.x - x, q.z - z) > SEE || Math.abs(q.y - y) > 14 || (p.train.id !== 'metro' && q.at < 9.4) || (q.y < -4.4) !== R.hidden) { this.#drop(p); continue; } } const q = this.#pose(p), d = Math.hypot(q.x - x, (q.y - y) * 1.5, q.z - z) - (p.body >= 0 ? 2.5 : 0); if (d < SEE) list.push([d, p]); else this.#drop(p); }
    list.sort((a, b) => a[0] - b[0]); const most = Math.min(this.ids.length, R.at ? BODIES : STREET); for (const [, p] of list.slice(most)) this.#drop(p);
    for (const [, p] of list.slice(0, most)) if (p.body < 0 && this.free.length) { const id = (p.body = this.free.pop()), v = this.fleet.variants.findIndex((q) => q.name === p.who); this.fleet.dress(id, v < 0 ? p.seed % 12 : v, p.seed, p.over); this.fleet.setLook(id, 0, 0); this.fleet.setHands(id, 0.3); }
  }
  /** Staff and police: three-piece kit, so only a few at a time. */
  #work(dt, x, z, by) {
    const R = this.rail, want = this.posts.filter((p) => p.kind !== 'keeper' && p.kind !== 'guest' && by[p.place]).map((p) => { const [a, b] = P.out(R.places[p.place].frame, p.x, p.z); return [Math.hypot(a - x, b - z), p]; }).filter(([d]) => d < 90).sort((a, b) => a[0] - b[0]).slice(0, CREW).map((q) => q[1]);
    this.crew.forEach((c, i) => { if (c && !want.includes(c.post)) { c.post.crew = null; c.giveBack(); c.root.removeFromParent(); this.crew[i] = null; } });
    for (const p of want) {
      if (!p.crew) { const i = this.crew.indexOf(null); if (i < 0) continue; const c = (this.crew[i] = new Crew(this.cast, i)); if (!this.#dress(c, p)) { c.root.removeFromParent(); this.crew[i] = null; continue; } c.post = p; p.crew = c; c.takeOver(null, null); }
      let v = 0; if (p.to) { const goal = p.back ? p.home : p.to, d = Math.hypot(goal[0] - p.x, goal[1] - p.z); if (p.pause > 0) { p.pause -= dt; } else if (d < 0.3) { p.back = !p.back; p.pause = 5 + ((p.seed * 13) % 7); } else { v = 1.05; p.face = Math.atan2(goal[1] - p.z, goal[0] - p.x); } }
      const pl = R.places[p.place], [a, b] = P.out(pl.frame, p.x, p.z), s = p.crew.duty(dt, (p.pos ??= new THREE.Vector3()).set(a, pl.floor(p.x, p.z), b) && Object.assign(p.pos, { yaw: -(pl.frame.angle + p.face) }), v);
      if (v) { p.x += Math.cos(p.face) * s * dt; p.z += Math.sin(p.face) * s * dt; }
    }
  }
  #dress(c, p) {
    if (p.kind === 'police') return c.wear(p.seed, false);
    const staff = p.kind === 'staff', name = staff ? ['andre', 'emma', 'marcus', 'leo'][p.seed % 4] : ['raj', 'leo', 'omar'][p.seed % 3]; if (!c.dressAs(name, p.seed, staff ? { top: '#2b4a7a', bottom: '#1c2230', shoe: '#16181d', accent: '#c9a227' } : { top: '#3a4650', bottom: '#2a3138', shoe: '#1c1a18' })) return false;
    c.belt.visible = false; if (staff) c.vest.visible = false; else { c.cap.visible = false; c.vest.geometry = hivis(c.vest.geometry); } return true;
  }
  dispose() { for (const id of this.ids) this.fleet.release(id); for (const c of this.crew) if (c) { c.giveBack(); c.root.removeFromParent(); } this.folk.length = 0; HIVIS?.dispose(); HIVIS = null; }
}
