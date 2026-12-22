import * as THREE from 'three';
import { StoreBody } from './storePeople.js';
import { scaredArms } from './scaredArms.js';
import { Habits, handsFree } from '../game/habits.js';
import { mulberry32 } from '../core/rng.js';
import { KERB_H } from './metrics.js';
import * as P from './railPlan.js';
import { hold, holdAboard } from './railPlaces.js';

/**
 * Who uses the railway, works on it and watches it (2026-12-22), on the crowd's
 * bodies (humans.js HumanFleet), so passengers add no draws of their own.
 *
 * Everybody is a record; the nearest BODIES of them that could be seen wear a
 * body. Trains carry their passengers with them (car coordinates); at an open
 * door some step out and walk to the way out, and those waiting walk in.
 * Staff wear a cap, cleaners a yellow vest, police the full kit (3 draws each).
 *
 * Afraid (`p.fear`): under your sights the hands go up; round a gun or a shot
 * those on a platform run for the way out, or for the far end when you stand in
 * it; those in a train, on a seat or at a counter get down where they are, and
 * run at the next open door. The railway's own police know you when the street's
 * have seen you lately, or from three stars: they come, aim, and arrest you if
 * you stand still beside them; #work and `law` (main.js).
 *
 * Everybody has a spot of their own (`spot` on a platform, `stand` in a car),
 * APART from the others'. Whoever is in your way steps aside (#makeRoom) and
 * goes back when you have gone; those walking go round people (#steer), in on
 * one side of the stairs and out on the other. Whoever is still to come
 * (`away`) has no body, and comes when the way in is clear.
 */
const UP_AT = 5;                              // seconds on the floor before somebody only knocked over gets up
const BODIES = 34, STREET = 20, CREW = 6, SEE = 75, WALK = { m: ['walk', 1.4367], f: ['walk_f', 1.0787], run: ['run', 4.2] };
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
  el: [['staff', 58.5, -1.75, 2.2], ['police', 74, -3.66, 0, { to: [102, -3.66] }], ['cleaner', 37.6, -4.7, 0.6],
    ['keeper', bay(0) + 0.6, Z - 2.2, Math.PI / 2, { who: 'kenji', top: '#f2f2ec', bottom: '#23262c', y: KERB_H }], ['keeper', bay(1) - 1.3, Z - 2.75, Math.PI / 2, { who: 'yuki', top: '#1f5a45', y: KERB_H }], ['keeper', bay(2) + 1.8, Z - 1.5, Math.PI / 2, { who: 'walter', top: '#6b5a3a', y: KERB_H }], ['keeper', bay(3) - 0.5, Z - 2.2, Math.PI / 2, { who: 'raj', top: '#2a2422', y: KERB_H }],
    ...[[0, 1], [0, 3], [3, 0], [3, 2], [3, 3]].map(([b, k], i) => ['guest', P.SHOPS.u0 + b * ((P.SHOPS.u1 - P.SHOPS.u0) / 7) + 1.32 + 0.78 * k, Z - 0.53, -Math.PI / 2, { y: KERB_H + 0.28, clip: 'sit', seed: i * 5 + 2 }]), ['guest', bay(2) - 1.6, Z + 0.35, -Math.PI / 2, { y: KERB_H, clip: 'idle_look', seed: 9 }]],
  hall0: [['staff', 5.9, 1.2, 1.9], ['police', -8, 2.6, 0, { to: [22, 2.6] }], ['cleaner', -27, 1.4, 0.3]],
  hall1: [['staff', -5.9, 1.2, 1.3], ['police', 26, 2.6, 0, { to: [-6, 2.6] }], ['cleaner', 29, 1.4, 2.6]],
  sands: [['staff', 5.9, -4.4, 0], ['staff', -13, -4.6, 2.4], ['keeper', 10.4, S.v0 + 1.25, Math.PI / 2, { who: 'priya', top: '#13969c' }], ['police', 8.6, -2, Math.PI / 2, { to: [8.6, 7] }], ['police', -24, 5.4, 0, { to: [-70, 5.4] }], ['cleaner', -49, -5.6, 0.4], ['keeper', 11.6, S.v1 - 0.9, -Math.PI / 2, { who: 'emma', top: '#26375c' }]],
};
const WAY_OUT = { el: [[64.55, -4.4], [64.55, -6.8], [78, -6.85]], hall0: [[0.5, 0.9], [0.5, -8]], hall1: [[0.5, 0.9], [0.5, -8]], sands: [[-1.2, 0.5], [2.6, 3.25], [6.4, 3.25], [12.5, 3.3], [19, 3.3]] };
const WAY_IN = { el: [[78, -7.35], [64.15, -7.3], [64.15, -4.4]], hall0: [[-0.5, -8], [-0.5, 0.9]], hall1: [[-0.5, -8], [-0.5, 0.9]], sands: [[19, 1.9], [12.5, 1.9], [6.4, 1.95], [2.6, 1.95], [-1.2, -0.5]] };
const SPACE = 0.8, APART = 0.55, YOURS = 0.72;       // between two spots; between two people; round you
/** The free spot nearest (x, z): `keep` puts a try on the floor (null: not there), nobody of `others` is within APART of it, nor you within YOURS. Null when there is none. Pure. */
export function freeSpot(x, z, keep, others, you, reach = 3) {
  for (let r = 0; r <= reach; r += 0.15) for (let i = 0; i < (r ? 16 : 1); i++) {
    const q = keep(x + Math.cos(i * Math.PI / 8) * r, z + Math.sin(i * Math.PI / 8) * r); if (!q || (you && Math.hypot(q[0] - you.x, q[1] - you.z) < YOURS) || others.some((o) => Math.hypot(q[0] - o.x, q[1] - o.z) < APART)) continue;
    return { x: q[0], z: q[1] };
  }
  return null;
}
/** From (x, z) to where one of the staff stands or walks up and down. */
const toPost = ([kind, u, v, , o], x, z) => { if (kind === 'keeper' || kind === 'guest') return Infinity; const [a, b] = o?.to ?? [u, v], dx = a - u, dz = b - v, k = Math.max(0, Math.min(1, ((x - u) * dx + (z - v) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - u - dx * k, z - v - dz * k); };
const WAIT = { el: 9, hall0: 9, hall1: 7, sands: 12 };

class Crew extends StoreBody {
  kit = true;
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
    this.rail = rail; this.cast = cast; this.fleet = cast.fleet; this.ids = []; this.free = []; this.crew = Array.from({ length: CREW }, () => null); this.tick = 0; this.time = 0; this.seq = 1; this.r = mulberry32(8841); this.alarmed = {}; this.look = 0;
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
    const pl = this.rail.places[k], e = pl.edges[Math.floor(this.r() * pl.edges.length)], s = this.#spot(k, e);
    const way = WAY_IN[k], p = this.#add({ place: k, x: s.x, z: s.z, spot: s, edge: e, face: Math.PI / 2 + (this.r() - 0.5) * 1.6 }); if (fresh) { [p.x, p.z] = way[0]; p.path = [...way.slice(1), [s.x, s.z]]; p.away = true; } return p;
  }
  /** Fewer waiting, or on their way to, than a place should have? */
  #short(k) { let n = 0; for (const q of this.folk) if (q.place === k && q.edge) n++; return n < WAIT[k]; }
  /** A place to wait at an edge, SPACE from everybody else's and from where the staff are; the loneliest of the tries if it is that full. */
  #spot(k, e) {
    const pl = this.rail.places[k], cx = k === 'sands' ? -52 : k === 'el' ? 67 : 0; let best = { x: cx, z: e.v - 1.6 }, bd = -1;
    for (let i = 0; i < 40 && bd < SPACE; i++) {
      const x = cx + (this.r() - 0.5) * 66, z = e.v - 1.15 - this.r() * 1.3, [a, b] = hold(pl, x, z); if (Math.hypot(a - x, b - z) > 0.02) continue;
      let D = Math.min(...POSTS[k].map((q) => toPost(q, x, z))); for (const q of this.folk) if (q.place === k && q.spot) D = Math.min(D, Math.hypot(q.spot.x - x, q.spot.z - z)); if (D > bd) { bd = D; best = { x, z }; }
    }
    return best;
  }
  /** Ten times a second: whoever stands where you are finds a spot beside it, and keeps to it until you have gone. */
  #makeRoom(me) {
    const R = this.rail, aboard = R.at === 'car', y = this.you, cars = new Map(); if (!R.at || !me?.active) return;
    const seen = (t, i) => { let q = cars.get(i); if (!q) { const [a, b] = P.into(t.poses[i], me.x, me.z), w = t.formation[i].turn < 0 ? -1 : 1; cars.set(i, (q = { x: a * w, z: b * w })); } return q; };
    for (const p of [...this.folk, ...this.posts]) {
      const post = !!p.home, base = p.train ? p.stand : post ? (p.rest0 ??= { x: p.home[0], z: p.home[1] }) : p.spot;
      if (!base || p.path || p.seat || p.fixed || p.down || p.fear || p.away || p.to || (post && !p.crew) || (aboard ? p.train !== R.ride || Math.abs(p.car - R.car) > 1 : p.place !== R.at)) { p.side = null; continue; }
      const you = aboard ? seen(p.train, p.car) : y, far = (q) => Math.hypot(q.x - you.x, q.z - you.z); if (!you) continue;
      if (far(base) > YOURS + 0.2) { p.side = null; continue; } if (far(p.side ?? base) >= YOURS) continue;
      const others = []; for (const q of this.folk) if (q !== p && !q.away && !q.fixed && (aboard ? q.train === p.train && q.car === p.car : q.place === p.place)) { others.push(q.side ?? q); const b = q.train ? q.stand : q.spot; if (b) others.push(b); }
      const c = p.train?.formation[p.car], w = c?.turn < 0 ? -1 : 1, pl = R.places[p.place], keep = c ? (u, v) => { if (Math.abs(u) > 8.2) return null; const h = holdAboard(c.x + u * w, v * w, p.train.cars, false); return h.car === p.car ? [(h.x - c.x) * w, h.z * w] : null; } : (u, v) => hold(pl, u, v);
      p.side = freeSpot(p.x, p.z, keep, others, you) ?? p.side;
    }
  }
  /** Who is in the way of somebody walking (ux, uz): how far to give way to the right (+) or left, and how fast to go on. */
  #steer(p, ux, uz) {
    const o = (this.way ??= { side: 0, slow: 1, met: false }), y = this.you; o.side = 0; o.slow = 1; o.met = false;
    const meet = (x, z, r, slow) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d >= r) return; const on = dx * ux + dz * uz, off = dz * ux - dx * uz; if (on < -0.15) return; o.met = true; o.side += (Math.abs(off) > 0.02 ? off < 0 : p.seed & 1 ? true : false) ? r - d : d - r; if (slow && on > 0.15 && Math.abs(off) < 0.3) o.slow = 0.35; };
    for (const q of this.folk) if (q !== p && q.place === p.place && !q.away && !q.fixed && Math.abs(q.x - p.x) < 0.8) meet(q.x, q.z, 0.7, !!q.path && Math.cos(q.face) * ux + Math.sin(q.face) * uz > 0.3);
    if (y && y.place === p.place) meet(y.x, y.z, 0.85, false); if (p.run) o.slow = 1; return o;
  }

  /** The world: { x, y, z, yaw } of somebody. Sitting puts the hips 0.44 m behind the feet's origin. */
  #pose(p) {
    if (p.train) { const q = p.train.poses[p.car], w = p.turned ?? p.train.formation[p.car].turn, f = p.seat ? 0.44 : 0, x = (p.x + Math.cos(p.face) * f) * w, z = (p.z + Math.sin(p.face) * f) * w, a = q.angle + p.face + (w < 0 ? Math.PI : 0); return { x: q.x + x * q.c - z * q.s, z: q.z + x * q.s + z * q.c, y: q.y + P.CAR.floor + q.g * x, yaw: -a }; }
    const pl = this.rail.places[p.place], [x, z] = P.out(pl.frame, p.x, p.z); return { x, z, y: p.y ?? pl.floor(p.x, p.z) , yaw: -(pl.frame.angle + p.face) };
  }
  /** Walk along p.path; true when there. */
  #walk(p, dt) {
    const to = p.path?.[0]; if (!to) { p.v = near(p.v, 0, dt * 6); return true; }
    const dx = to[0] - p.x, dz = to[1] - p.z, d = Math.hypot(dx, dz), w = WALK[p.run ? 'run' : WOMEN.has(p.who) ? 'f' : 'm'], last = p.path.length === 1, pl = this.rail.places[p.place], inDoor = pl.edges.some((e) => p.z > e.v - 0.3 && p.z < e.v + 3), o = inDoor || d < 1e-4 ? null : this.#steer(p, dx / d, dz / d); p.v = near(p.v, last && d < 0.5 && !p.run ? 0.55 : o?.slow ?? 1, dt * 4);
    p.face += turn(Math.atan2(dz, dx) - p.face) * Math.min(1, dt * 7); const s = Math.min(d, w[1] * p.v * dt); if (d > 1e-4) { p.x += (dx / d) * s; p.z += (dz / d) * s; }
    if (o?.side) { const k = Math.max(-1, Math.min(1, o.side * 2.5)) * dt, x = p.x - (dz / d) * k, z = p.z + (dx / d) * k, [a, b] = hold(pl, x, z); if (Math.hypot(a - x, b - z) < 1e-3) { p.x = x; p.z = z; } }
    p.stuck = (p.stuck ?? 0) + dt; if (d - s < (o?.met ? 0.6 : 0.12) || p.stuck > 40) { p.path.shift(); p.stuck = 0; if (!p.path.length) { p.path = null; return true; } } return false;
  }
  /** Doors open at a place: some get out, those waiting get in. */
  #exchange(k, e, t, only = false) {
    const alarm = this.time < (this.alarmed[k] ?? 0);
    const pl = this.rail.places[k], doorU = (d) => t.now.s + d + e.u0, out = this.folk.filter((p) => p.train === t && (p.fear ? p.how !== 'up' : p.stand && !only) && !p.path), away = WAY_OUT[k], queue = new Map();
    for (const p of out) if (!p.down) {
      if (!p.fear && this.r() < (t.now.at === 0 && t.id === 'local' ? 0.35 : 0.6)) continue; const c = t.formation[p.car], x = c.x + p.x * c.turn, d = t.doors.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
      const [u, v] = [doorU(x), e.v + 1.52 + p.z * c.turn], turn_ = queue.get(d) ?? 0; queue.set(d, turn_ + 1); Object.assign(p, { hold: turn_ * 0.9, side: null, spot: null, run: !!p.fear, how: 'flee', clip: p.seat ? 'idle' : p.clip, seat: false, train: null, stand: null, place: k, x: u, z: v, wasIn: true, path: [[doorU(d), e.v + 0.5], [doorU(d) + (this.r() - 0.5), e.v - 1.3], ...away.map((q) => [q[0] + (this.r() - 0.5) * 0.3, q[1]])], leaving: true, v: 0, face: p.face + (c.turn < 0 ? Math.PI : 0) });
    }
    if (!alarm && !only) for (const p of this.folk) if (p.place === k && p.edge === e && !p.fear && !p.down && !p.leaving && !p.boarding && !p.path) {
      const d = t.doors.reduce((a, b) => (Math.abs(doorU(b) - p.x) < Math.abs(doorU(a) - p.x) ? b : a)); if (Math.abs(doorU(d) - p.x) > 8) continue;
      const i = t.formation.findIndex((c) => Math.abs(d - c.x) < P.CAR.L / 2), c = t.formation[i], taken = this.folk.filter((q) => (q.train === t && q.car === i && q.stand) || (q.boarding?.t === t && q.boarding.i === i)).map((q) => q.stand ?? q.boarding.q), spot = standsOf(c.end, c.turn).filter((q) => !taken.some((b) => b.x === q.x)).sort((a, b) => Math.abs(c.x + a.x * c.turn - d) - Math.abs(c.x + b.x * c.turn - d))[0];
      if (!spot) continue; p.boarding = { t, i, q: spot, d }; p.side = null; p.path = [[doorU(d), e.v - 0.9], [doorU(d), e.v + 0.9], [doorU(c.x + spot.x * c.turn), e.v + 1.52 + spot.z * c.turn]]; p.hold = 1.2 + this.r() * 3;
    }
  }

  update(dt, x, z, me) {
    const R = this.rail, F = this.fleet; if (!F.ready) return; this.time += dt; const y = me?.active ? me.y : 0;
    const by = this.near ??= {}; if ((this.tick -= dt) <= 0) { this.tick = 0.4; for (const k in R.places) { const pl = R.places[k], [a, b] = P.out(pl.frame, k === 'el' ? 67 : k === 'sands' ? -30 : 0, 0); by[k] = pl.under ? R.at === k || (R.hidden && Math.hypot(a - x, b - z) < 110) : !R.hidden && Math.hypot(a - x, b - z) < 190; } this.#cast(x, y, z); }
    /* doors */
    for (const k in R.places) if (by[k]) for (const e of R.places[k].edges) { const t = R.by[e.sv], open = t.now.at === e.stop && t.now.doors > 0.85 && t.now.left > 8; if (open && e.done !== t) { e.done = t; this.#exchange(k, e, t); } else if (open) { if (this.folk.some((p) => p.train === t && p.fear > 0 && p.how === 'cower' && !p.down)) this.#exchange(k, e, t, true); } else if (t.now.at !== e.stop) e.done = null; }
    this.you = me?.active && R.places[R.at] ? (([a, b]) => ({ place: R.at, x: a, z: b }))(P.into(R.places[R.at].frame, me.x, me.z)) : null; if ((this.roomy = (this.roomy ?? 0) - dt) <= 0) { this.roomy = 0.1; this.#makeRoom(me); }
    this.#menace(dt, me);
    for (let i = this.folk.length - 1; i >= 0; i--) {
      const p = this.folk[i]; if (p.down || p.fear) p.hold = 0; if (p.place && !by[p.place]) { if (p.leaving || p.boarding || p.path) { if (p.leaving) { this.#drop(p); this.folk.splice(i, 1); if (this.#short(p.place)) this.#wait(p.place); } else { if (p.spot) { p.x = p.spot.x; p.z = p.spot.z; } p.path = p.boarding = null; p.away = false; p.hold = 0; } } continue; }
      p.t += dt; if ((p.down || p.fear) && this.#afraid(p, dt, me)) { if (p.gone) { this.#drop(p); this.folk.splice(i, 1); if (p.place && !p.fixed && this.#short(p.place)) this.#wait(p.place, true).hold = 20; } continue; }
      if (p.hold > 0) { p.hold -= dt; continue; }
      if (p.away) { const y = this.you; if ((y?.place === p.place && Math.hypot(y.x - p.x, y.z - p.z) < 1.4) || this.folk.some((q) => q.place === p.place && !q.away && !q.fixed && Math.hypot(q.x - p.x, q.z - p.z) < 1.1)) { p.hold = 0.6 + this.r(); continue; } p.away = false; }      // one after the other
      if (!p.path) {
        const to = (R.at && p.side) || (p.train ? p.stand : p.edge && !p.boarding ? p.spot : null), D = to ? Math.hypot(to.x - p.x, to.z - p.z) : 0; if (D > 1.7 && p.place && !p.side) { p.path = [[to.x, to.z]]; continue; }
        if (D > 0.02) { const k = Math.min(1, (1.3 * dt) / D); p.x += (to.x - p.x) * k; p.z += (to.z - p.z) * k; p.v = near(p.v, 0.6, dt * 6); } else if (p.v > 0) p.v = Math.max(0, p.v - dt * 5);
        if (p.edge && !p.boarding) { p.look0 ??= Math.PI / 2 + (((p.seed * 37) % 100) / 100 - 0.5) * 1.5; p.face += turn(p.look0 - p.face) * Math.min(1, dt * 3); } if (p.stand && p.train) p.face += turn(p.stand.face - p.face) * Math.min(1, dt * 4); continue; }
      if (p.boarding && (p.boarding.t.now.at < 0 || p.boarding.t.now.doors < 0.5) && p.z < p.edge.v + 0.2) { p.boarding = null; p.path = p.spot ? [[p.spot.x, p.spot.z]] : null; continue; }      // missed it
      const done = this.#walk(p, dt), b = p.boarding;
      if (b && (done || (b.t.now.at < 0 && p.z > p.edge.v + 0.2))) { const k = p.place, w = b.t.formation[b.i].turn; Object.assign(p, { train: b.t, car: b.i, place: null, x: b.q.x, z: b.q.z, face: p.face + (w < 0 ? Math.PI : 0), stand: b.q, edge: null, boarding: null, path: null, spot: null }); this.#wait(k, true).hold = 3 + this.r() * 14; }
      else if (done && p.leaving) { this.#drop(p); this.folk.splice(i, 1); if (this.#short(p.place)) this.#wait(p.place, true).hold = 2 + this.r() * 9 + Math.max(0, (this.alarmed[p.place] ?? 0) - this.time); }
    }
    for (const p of this.folk) if (p.body >= 0) {
      const q = this.#pose(p), who = WALK[p.run ? 'run' : WOMEN.has(p.who) ? 'f' : 'm'][0], k = Math.min(1, p.v); if (k > 0) p.wt = (p.wt ?? 0) + dt * Math.max(0.5, p.v); 
      if (p.down && p.seat) { F.setHook?.(p.body, null); F.setPose(p.body, q.x, q.y, q.z, q.yaw, 'sit', p.t); F.setLook(p.body, 0, -Math.min(0.9, p.down * 3)); continue; }
      if (p.down) { const up = p.down > UP_AT && !p.dead; F.setPose(p.body, q.x, q.y, q.z, q.yaw, up ? 'getup_back' : 'fall_back', up ? Math.min(4.7, p.down - UP_AT) : Math.min(1.78, p.down * 1.3)); F.setHook?.(p.body, null); continue; }
      const s = p.scared ?? 0; F.setHook?.(p.body, s > 0.02 ? (p.hook ??= (Q, h) => scaredArms(Q, h, F.variants[p.v_].offsets, p.how, p.scared)) : this.#fidget(p, dt, k) ? p.habits.hook : null);
      if (s > 0.02 && !k) { F.setPose(p.body, q.x, q.y, q.z, q.yaw, p.clip, p.t, p.seat || p.how === 'up' ? (p.seat ? p.clip : 'idle') : 'crouch', p.t, s); F.setLook(p.body, 0, 0); continue; }
      if (p.seat) F.setPose(p.body, q.x, q.y, q.z, q.yaw, p.clip, p.t); else F.setPose(p.body, q.x, q.y, q.z, q.yaw, p.clip, p.t, who, p.wt ?? 0, k);
      if (p.stare) { F.setLook(p.body, Math.max(-1, Math.min(1, turn(Math.atan2(-(me.z - q.z), me.x - q.x) - q.yaw))), 0); continue; }
      if (((p.seed * 7) % 10) < 4 && !k) F.setLook(p.body, 0.5 * Math.sin(p.t * 0.23 + p.seed) * (Math.sin(p.t * 0.11 + p.seed * 2) > 0 ? 1 : 0), 0); 
    }
    this.#work(dt, x, z, by, me);
  }

  /** Waiting for a train is when people scratch, yawn and stretch (game/habits.js). True while there is something to add. */
  #fidget(p, dt, k) {
    const who = this.fleet.variants[p.v_]; if (!who) return false;
    if (p.habits?.who !== who) p.habits = new Habits(who, p.seed + 1);
    return p.habits.update(dt, !!p.place && !p.fixed && !p.seat && !p.path && !p.fear && !p.stare && k < 0.05 && STAND.includes(p.clip) && handsFree(p.clip));
  }

  /* ----------------------------------------------------------- when you are trouble */
  /** The room somebody is in, to compare with yours: a platform's name, or a train. */
  #room(p) { return p.train ?? p.place; }
  get #mine() { const R = this.rail; return R.at === 'car' ? R.ride : R.at; }
  /** What you are doing about it: main.js; nothing in a test without one. */
  get law() { return this.rail.hooks.law; }
  /** A shot or a blast at (x, y, z): everybody who hears it as one. */
  alarm(x, y, z, r = 24) {
    const mine = this.#mine; let n = 0, fresh = 0;
    for (const p of this.folk) { if (p.down || p.away || !(p.place ? this.near?.[p.place] : p.body >= 0)) continue; const q = this.#pose(p), d = Math.hypot(q.x - x, q.z - z), same = this.#room(p) === mine; if (d < (same ? r * 2 : r) && Math.abs(q.y - y) < (same ? 6 : 4)) { if (!p.fear) fresh++; this.scare(p, 'flee', 11 + this.r() * 6, x, z); n++; } }
    if (fresh) this.rail.hooks?.fright?.(fresh, x, z);
    for (const p of this.posts) if (p.crew && p.kind !== 'police' && !p.down) this.scare(p, 'cower', 11 + this.r() * 5); else if (p.crew && p.kind === 'police' && mine === p.place) p.alert = 8;
    return n;
  }
  /** `how` they would like to; where they are decides. */
  scare(p, how, t, x, z) {
    if (p.down) return; const more = p.fear; p.fear = Math.max(p.fear ?? 0, t);
    if (p.crew || p.fixed || p.train || p.seat) { p.how = how === 'up' ? 'up' : 'cower'; return; }
    this.alarmed[p.place] = this.time + 20; if (p.boarding && p.z > p.edge.v - 0.3) return;            // half way in: in
    if (how === 'up') { p.how = 'up'; return; } if (more && p.how === 'flee' && p.path) return; if (more && p.how === 'cower') return;
    const pl = this.rail.places[p.place], way = WAY_OUT[p.place], [a, b] = P.into(pl.frame, x, z), out0 = way[0], barred = Math.hypot(out0[0] - a, out0[1] - b) < Math.min(7, Math.hypot(out0[0] - p.x, out0[1] - p.z));
    p.how = 'flee'; p.run = true; p.boarding = null; p.side = null; if (p.leaving && p.path) return;
    if (barred) { const e = p.x > a ? 1 : -1, U = p.place === 'sands' ? [-100, -6] : p.place === 'el' ? [P.EL.u0 + 3, P.EL.u1 - 3] : [-46, 46], u = Math.max(U[0], Math.min(U[1], p.x + e * (14 + this.r() * 10))); p.path = [[u, p.z]]; p.leaving = false; }
    else { p.leaving = true; p.edge = null; p.spot = null; p.path = way.map((q) => [q[0] + (this.r() - 0.5) * 0.3, q[1]]); }
  }
  /** Ten times a second: who has a gun on them, and who has only noticed you. */
  #menace(dt, me) {
    if ((this.look -= dt) > 0) return; this.look = 0.1; const L = this.law, mine = this.#mine, w = L?.you?.() ?? null; if (!w || !mine || !me?.active) { if (this.stared) { for (const p of this.folk) p.stare = false; this.stared = false; } return; }
    const fx = Math.cos(me.camYaw), fz = -Math.sin(me.camYaw), bold = w.aiming && w.gun; this.stared = w.stars > 0;
    const see = (p, q) => { if (Math.abs(q.y - me.y) > 3) { p.stare = false; return; } const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz), on = d < 9 && dx * fx + dz * fz > d * 0.93;
      if (bold && on) this.scare(p, 'up', 2.2, me.x, me.z); else if ((bold && d < 13) || (w.gun && w.stars >= 1 && d < 6)) this.scare(p, 'flee', 9 + this.r() * 4, me.x, me.z); p.stare = !p.fear && w.stars >= 1 && d < 11; };
    for (const p of this.folk) if (!p.down && this.#room(p) === mine && p.body >= 0) see(p, this.#pose(p));
    for (const p of this.posts) if (p.crew && p.pos && p.kind !== 'police' && !p.down && p.place === mine) see(p, p.pos);
  }
  /** One frame of somebody afraid or on the floor. True while they are not walking anywhere. */
  #afraid(p, dt, me) {
    if (p.down) { p.down += dt; p.v = 0; if (p.dead) p.gone = p.down > 40; else if (p.down > UP_AT + 4.6) { p.down = 0; p.fear = 0; if (p.place && !p.fixed) this.scare(p, 'flee', 12, me?.x ?? 0, me?.z ?? 0); } return true; }
    p.fear -= dt; const still = p.how !== 'flee' || !p.path; if (p.how === 'flee' && !p.path) p.how = 'cower';
    if (p.fear <= 0) { p.fear = 0; if (!p.leaving) { p.run = false; if (p.place && !p.path && !p.fixed && !p.edge) p.edge = this.rail.places[p.place].edges[0]; if (p.edge) p.spot ??= this.#spot(p.place, p.edge); } }
    p.scared = near(p.scared ?? 0, still && p.fear > 0 ? 1 : 0, dt * 7); if (!still) return false; if (!p.fear) { if (p.scared < 0.02) p.scared = 0; else p.fear = 1e-3; }
    p.v = Math.max(0, p.v - dt * 5); const t = p.train;
    if (t && p.how === 'cower' && !p.seat && t.now.at >= 0) return false;                                  // the next open door: #exchange has them out
    if (p.how === 'up' && !p.seat && !p.fixed && me) { const q = this.#pose(p), want = turn(Math.atan2(-(me.z - q.z), me.x - q.x) - q.yaw); p.face -= want * Math.min(1, dt * 5); }
    return true;
  }
  /** People and police you could hit from where you are, for the weapon. */
  targets(list, y) {
    const mine = this.#mine; if (!mine) return;                               // the shops under the platform are its people too, a floor down: `y` is yours
    for (const p of this.folk) if (p.body >= 0 && !p.down && this.#room(p) === mine) { const q = this.#pose(p); if (Math.abs(q.y - y) < 3) list.push({ x: q.x, y: q.y + (p.seat || p.scared > 0.5 && p.how === 'cower' ? 0.75 : 1.05), z: q.z, r: 0.42, kind: 'rail', ref: p }); }
    for (const p of this.posts) if (p.crew && p.pos && !p.down && p.place === mine) list.push({ x: p.pos.x, y: p.pos.y + 1.1, z: p.pos.z, r: 0.42, kind: 'rail', ref: p });
  }
  /** @returns 'police' or 'person', for the crime it is. */
  hit(p, damage) {
    const police = p.kind === 'police'; p.hp = (p.hp ?? (police ? 100 : 30)) - damage; if (police) p.alert = 12;
    if (p.hp <= 0 || !police) { p.down = 0.001; p.dead = p.hp <= 0; p.path = p.boarding = null; p.fear = 0; p.scared = 0; if (p.train && !p.seat) p.face = Math.abs(turn(p.face)) < Math.PI / 2 ? 0 : Math.PI; }      // along the car: there is no room across it
    return police ? 'police' : 'person';
  }
  /** A fist (game/fists.js): the first ones put their hands up or send them running, the third puts them on the floor. Nobody dies of it. True when they went down. */
  struck(p, power, x, z) {
    if ((p.bruise = (p.bruise ?? 0) + power) < 3) { this.scare(p, p.seed % 5 < 2 ? 'up' : 'flee', 4, x, z); return false; }
    p.bruise = 0; p.down = 0.001; p.dead = false; p.path = p.boarding = null; p.fear = 0; p.scared = 0; if (p.train && !p.seat) p.face = Math.abs(turn(p.face)) < Math.PI / 2 ? 0 : Math.PI;
    return true;
  }
  /** Is there anybody about who would tell? */
  get witnessed() { const mine = this.#mine; return !!mine && (this.folk.some((p) => p.body >= 0 && !p.down && this.#room(p) === mine) || this.posts.some((p) => p.crew && !p.down && p.place === mine)); }
  /**
   * Bodies for somebody else, out of those nobody here can be wearing: away
   * from the railway only STREET of the BODIES are ever used. `n` is how many
   * they are to have from now on; returns how many they have got.
   */
  lend(n) {
    n = Math.min(n, BODIES - STREET); this.lent ??= 0;
    while (this.lent < n && this.free.length) { const id = this.free.pop(); this.ids.splice(this.ids.indexOf(id), 1); this.fleet.release(id); this.lent++; }
    while (this.lent > n) { const id = this.fleet.spawn(this.lent % 12, this.lent + 40); if (id < 0) break; this.ids.push(id); this.free.push(id); this.lent--; }
    return this.lent;
  }
  #drop(p) { if (p.body >= 0) { this.fleet.setHook?.(p.body, null); this.fleet.hide(p.body); this.free.push(p.body); p.body = -1; } }
  /** The bodies go to whoever is nearest. */
  #cast(x, y, z) {
    const R = this.rail, list = [];
    for (const p of this.folk) { if (p.away || (p.place && !this.near[p.place])) { this.#drop(p); continue; } if (p.train) { const q = p.train.poses[p.car]; if (Math.hypot(q.x - x, q.z - z) > SEE || Math.abs(q.y - y) > 14 || (p.train.id !== 'metro' && q.at < 9.4) || (q.y < -4.4) !== R.hidden) { this.#drop(p); continue; } } const q = this.#pose(p), d = Math.hypot(q.x - x, (q.y - y) * 1.5, q.z - z) - (p.body >= 0 ? 2.5 : 0); if (d < SEE) list.push([d, p]); else this.#drop(p); }
    list.sort((a, b) => a[0] - b[0]); const most = Math.min(this.ids.length, R.at ? BODIES : STREET); for (const [, p] of list.slice(most)) this.#drop(p);
    for (const [, p] of list.slice(0, most)) if (p.body < 0 && this.free.length) { const id = (p.body = this.free.pop()), v = this.fleet.variants.findIndex((q) => q.name === p.who); p.v_ = v < 0 ? p.seed % 12 : v; this.fleet.dress(id, v < 0 ? p.seed % 12 : v, p.seed, p.over); this.fleet.setLook(id, 0, 0); this.fleet.setHands(id, 0.3); }
  }
  /** Staff and police: three-piece kit, so only a few at a time. */
  #work(dt, x, z, by, me) {
    const R = this.rail, want = this.posts.filter((p) => p.kind !== 'keeper' && p.kind !== 'guest' && by[p.place] && !((p.off ??= 0) > this.time)).map((p) => { const [a, b] = P.out(R.places[p.place].frame, p.x, p.z); return [Math.hypot(a - x, b - z), p]; }).filter(([d]) => d < 90).sort((a, b) => a[0] - b[0]).slice(0, CREW).map((q) => q[1]);
    this.crew.forEach((c, i) => { if (c && !want.includes(c.post)) { c.post.crew = null; c.disarm(); c.giveBack(); c.root.removeFromParent(); this.crew[i] = null; } });
    for (const p of want) {
      if (!p.crew) { const i = this.crew.indexOf(null); if (i < 0) continue; const c = (this.crew[i] = new Crew(this.cast, i)); if (!this.#dress(c, p)) { c.root.removeFromParent(); this.crew[i] = null; continue; } c.post = p; p.crew = c; c.takeOver(null, null); }
      const pf = R.places[p.place], put = () => { const [a, b] = P.out(pf.frame, p.x, p.z); (p.pos ??= new THREE.Vector3()).set(a, pf.floor(p.x, p.z), b); p.pos.yaw = -(pf.frame.angle + p.face); return p.pos; };
      if (p.down) { p.down += dt; p.crew.act(dt, put(), 'fall', me?.x ?? 0, me?.z ?? 0); if (p.down > 14) { p.off = this.time + 120; p.down = 0; p.dead = false; p.hp = undefined; p.alert = 0; [p.x, p.z] = p.home; } continue; }
      if (p.kind === 'police') { if (this.#officer(dt, p, pf, put, me)) continue; }
      else if (p.fear > 0) { p.fear -= dt; p.crew.act(dt, put(), p.how === 'up' ? 'up' : 'cower', me?.x ?? 0, me?.z ?? 0); continue; }
      let v = 0; if (p.to) { const goal = p.back ? p.home : p.to, d = Math.hypot(goal[0] - p.x, goal[1] - p.z); if (p.pause > 0) { p.pause -= dt; } else if (d < 0.3) { p.back = !p.back; p.pause = 5 + ((p.seed * 13) % 7); } else { v = 1.05; p.face = Math.atan2(goal[1] - p.z, goal[0] - p.x); const y = this.you, a = y?.place === p.place ? [y.x - p.x, y.z - p.z] : null; if (a && Math.hypot(...a) < 1 && a[0] * Math.cos(p.face) + a[1] * Math.sin(p.face) > 0) { v = 0; if ((p.barred = (p.barred ?? 0) + dt) > 2.5) { p.barred = 0; p.back = !p.back; } } } }      // you are in the way: wait, then turn round
      else { const goal = p.side ?? { x: p.home[0], z: p.home[1] }, d = Math.hypot(goal.x - p.x, goal.z - p.z); p.rest ??= p.face; if (d > 0.15) { v = 0.9; p.face = Math.atan2(goal.z - p.z, goal.x - p.x); } else p.face = p.rest; }
      const pl = R.places[p.place], [a, b] = P.out(pl.frame, p.x, p.z), s = p.crew.duty(dt, (p.pos ??= new THREE.Vector3()).set(a, pl.floor(p.x, p.z), b) && Object.assign(p.pos, { yaw: -(pl.frame.angle + p.face) }), v);
      if (v) { p.x += Math.cos(p.face) * s * dt; p.z += Math.sin(p.face) * s * dt; }
    }
  }
  /** A policeman of the railway's who knows you. True while he is after you. */
  #officer(dt, p, pl, put, me) {
    const L = this.law, w = L?.you?.(), stop = this.rail.at === 'car' && this.rail.ride.now.at >= 0 ? this.rail.ride : null, here = !!me?.active && (this.rail.at === p.place || (stop && pl.edges.some((e) => e.sv === stop.id && e.stop === stop.now.at)));
    p.alert = Math.max(0, (p.alert ?? 0) - dt); if (!w || !here || w.stars < 1) { p.alert = here && w?.gun && w.aiming ? p.alert : 0; p.near = 0; p.crew.disarm(); return false; }
    const [u, v] = P.into(pl.frame, me.x, me.z), d = Math.hypot(u - p.x, v - p.z); if (d < 24 && (w.cold < 8 || w.stars >= 3 || w.gun && w.aiming)) p.alert = 8;
    if (!p.alert) { p.near = 0; p.told = false; p.crew.disarm(); return false; }
    if (!p.told) { p.told = true; L.say?.('RAILWAY POLICE · STAND STILL'); } p.face = Math.atan2(v - p.z, u - p.x);
    const s = p.crew.act(dt, put(), 'gun', me.x, me.z, null, d > 1.9 ? (d > 4 ? 3.2 : 1.6) : 0); if (s > 0) { const [a, b] = hold(pl, p.x + Math.cos(p.face) * s * dt, p.z + Math.sin(p.face) * s * dt); p.x = a; p.z = b; }
    L.seen?.(me.x, me.z); p.near = d < 2.6 && Math.hypot(me.vx || 0, me.vz || 0) < 1.2 ? (p.near ?? 0) + dt : 0; if (p.near > 3) { p.near = 0; p.alert = 0; L.bust?.(); return true; }
    if (w.stars >= (L.fireFrom?.() ?? 3) && d < 26) { p.fire = (p.fire ?? 1.2) - dt; if (p.fire <= 0) { p.fire = 0.9 + this.r() * 0.9; p.crew.kick(); L.fire?.(p.pos.x, p.pos.y + 1.4, p.pos.z); } }
    return true;
  }
  #dress(c, p) {
    if (p.kind === 'police') return c.wear(p.seed, false);
    const staff = p.kind === 'staff', name = staff ? ['andre', 'emma', 'marcus', 'leo'][p.seed % 4] : ['raj', 'leo', 'omar'][p.seed % 3]; if (!c.dressAs(name, p.seed, staff ? { top: '#2b4a7a', bottom: '#1c2230', shoe: '#16181d', accent: '#c9a227' } : { top: '#3a4650', bottom: '#2a3138', shoe: '#1c1a18' })) return false;
    c.belt.visible = false; if (staff) c.vest.visible = false; else { c.cap.visible = false; c.vest.geometry = hivis(c.vest.geometry); } return true;
  }
  dispose() { for (const id of this.ids) this.fleet.release(id); for (const c of this.crew) if (c) { c.giveBack(); c.root.removeFromParent(); } this.folk.length = 0; HIVIS?.dispose(); HIVIS = null; }
}
