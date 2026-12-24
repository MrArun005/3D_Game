import * as THREE from 'three';
import { mulberry32 } from '../core/rng.js';
import { BIKES, legOf, saddleFor } from '../vehicle/bikeSpecs.js';
import { RideBody } from './rideBody.js';
import { RushHud } from '../ui/rushHud.js';

/**
 * BIKE RUSH (2026-12-24): one lap of Kingsway on motorbikes, you and three others, through whatever traffic there is.
 *
 * The road is one line (`rushLine`: the corners of LOOP joined over the road graph, the corners cut round), everything on it
 * lives at (s, o): metres along, metres to the right of the middle. Rivals ride that line with a speed each bend allows, change
 * their side for what is in front, and wait a little for you or hurry a little after you. They sit in bodies of the street
 * (`crowd.stepOut`, the way game/cyclists.js does it), so what knocks a cyclist down knocks them down.
 *
 * Points: cars passed close, wheelies, rivals kicked off, the place you finish in. A chain grows while you keep doing it.
 */
export const LOOP = [[2205, 1690], [2220, 962], [2900, 955], [2896, 1690]];
export const RIVALS = [
  { name: 'DICE', paint: 0x1656b0, skill: 0.965, side: 2.4 },
  { name: 'MOCHI', paint: 0xe08a12, skill: 0.93, side: -2.2 },
  { name: 'SUNNY', paint: 0x15181c, skill: 0.9, side: 0.4 },
];
export const PRIZE = [6000, 2500, 1000, 300];
const STEP = 4, GRIP = 9.2, SLOW = 7.5, TOP = 47, NEAR = 1.45, KICK = 0.42, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** The shortest way over the graph from one node to another, as points. */
function way(graph, from, to) {
  const out = new Map(); for (const e of graph.edges) for (const n of [e.a, e.b]) (out.get(n) ?? out.set(n, []).get(n)).push(e);
  const at = new Map(graph.nodes.map((n) => [n.id, n])), best = new Map([[from, 0]]), via = new Map(), open = new Set([from]);
  while (open.size) {
    let n = null, m = Infinity; for (const k of open) if (best.get(k) < m) { m = best.get(k); n = k; } open.delete(n); if (n === to) break;
    for (const e of out.get(n) ?? []) { const o = e.a === n ? e.b : e.a; let L = 0; for (let i = 1; i < e.points.length; i++) L += Math.hypot(e.points[i][0] - e.points[i - 1][0], e.points[i][1] - e.points[i - 1][1]); const c = m + L * (e.width < 20 ? 2 : 1); if (at.has(o) && c < (best.get(o) ?? Infinity)) { best.set(o, c); via.set(o, [n, e]); open.add(o); } }
  }
  const pts = [], w = []; for (let n = to; n !== from;) { const v = via.get(n); if (!v) return null; const [p, e] = v, q = e.a === p ? e.points : [...e.points].reverse(); for (let i = q.length - 1; i > 0; i--) { pts.unshift(q[i]); w.unshift(e.width); } n = p; }
  const s = at.get(from); pts.unshift([s.x, s.y]); w.unshift(w[0]); return { pts, w };
}
/** The lap: [{ x, z, yaw, half, v }] every STEP metres, `v` what the bend ahead allows. Null when the city has no such road. */
export function rushLine(district, loop = LOOP) {
  const G = district.graph, near = ([x, z]) => G.nodes.reduce((b, n) => { const d = Math.hypot(n.x - x, n.y - z); return d < b[0] ? [d, n] : b; }, [90, null])[1], N = loop.map(near); if (N.some((n) => !n)) return null;
  const raw = [], wide = []; for (let i = 0; i < N.length - 1; i++) { const q = way(G, N[i].id, N[i + 1].id); if (!q) return null; for (let k = i ? 1 : 0; k < q.pts.length; k++) { raw.push(q.pts[k]); wide.push(q.w[k]); } }
  const back = way(G, N.at(-1).id, N[0].id); if (!back) return null; for (let k = 1; k < back.pts.length; k++) { raw.push(back.pts[k]); wide.push(back.w[k]); }
  /* the corners cut round: 17 m before to 17 m after */
  const P = [], W = [], add = (x, z, w) => { P.push([x, z]); W.push(w); }; add(...raw[0], wide[0]);
  for (let i = 1; i < raw.length - 1; i++) {
    const [a, b, c] = [raw[i - 1], raw[i], raw[i + 1]], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]); if (l1 < 0.5 || l2 < 0.5) continue; const u = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], v = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], bend = Math.abs(u[0] * v[1] - u[1] * v[0]);
    if (bend < 0.12) { add(b[0], b[1], wide[i]); continue; } const r = Math.min(17, l1 * 0.48, l2 * 0.48); for (let k = 0; k <= 8; k++) { const t = k / 8, p = (j) => (1 - t) ** 2 * (b[j] - u[j] * r) + 2 * t * (1 - t) * b[j] + t * t * (b[j] + v[j] * r); add(p(0), p(1), wide[i]); }
  }
  add(...raw.at(-1), wide.at(-1));
  const L = []; let left = 0; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], l = Math.hypot(bx - ax, bz - az); for (; left < l; left += STEP) L.push({ x: ax + ((bx - ax) * left) / l, z: az + ((bz - az) * left) / l, half: W[i] / 2 }); left -= l; }
  for (let i = 0; i < L.length; i++) { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; L[i].yaw = Math.atan2(-(b.z - a.z), b.x - a.x); }
  for (let i = 0; i < L.length; i++) { const a = L[Math.max(0, i - 2)], b = L[Math.min(L.length - 1, i + 2)]; L[i].k = wrap(b.yaw - a.yaw) / (4 * STEP); L[i].v = Math.min(TOP, Math.sqrt(GRIP / Math.max(1e-4, Math.abs(L[i].k)))); }
  for (let i = L.length - 2; i >= 0; i--) L[i].v = Math.min(L[i].v, Math.sqrt(L[i + 1].v ** 2 + 2 * SLOW * STEP));
  L.length_ = (L.length - 1) * STEP; return L;
}
/** The place `s` metres along and `o` to the right of the middle. */
export function onLine(L, s, o = 0, out = {}) {
  const t = clamp(s / STEP, 0, L.length - 1.001), i = Math.floor(t), f = t - i, a = L[i], b = L[i + 1]; out.yaw = a.yaw + wrap(b.yaw - a.yaw) * f; out.half = a.half; out.k = a.k + (b.k - a.k) * f; out.v = a.v + (b.v - a.v) * f;
  out.x = a.x + (b.x - a.x) * f + Math.sin(out.yaw) * o; out.z = a.z + (b.z - a.z) * f + Math.cos(out.yaw) * o; return out;
}
/** Where (x, z) is on it, looking `span` metres either side of `s`: { s, o, far }. */
export function findOn(L, x, z, s = null, span = 60, out = {}) {
  let i0 = 0, i1 = L.length - 1; if (s !== null) { i0 = clamp(Math.floor((s - span) / STEP), 0, i1); i1 = clamp(Math.ceil((s + span) / STEP), 0, i1); }
  let best = i0, bd = Infinity; for (let i = i0; i <= i1; i++) { const d = (L[i].x - x) ** 2 + (L[i].z - z) ** 2; if (d < bd) { bd = d; best = i; } }
  const p = L[best], dx = x - p.x, dz = z - p.z, c = Math.cos(p.yaw), n = Math.sin(p.yaw); out.s = clamp(best * STEP + dx * c - dz * n, 0, L.length_); out.o = dx * n + dz * c; out.far = Math.sqrt(bd); return out;
}
/** What the finish is worth: the place, and the points on top. */
export const purse = (place, points) => PRIZE[place - 1] + Math.round(points / 4 / 10) * 10;

export class Rush {
  /** { district, bikes, crowd, traffic, scene, ground(x, z), say(who, line), flash(t), pay(amount, why), sound(kind, k), tint(hex), store } */
  constructor(g) {
    this.g = g; this.state = 'idle'; this.line = rushLine(g.district); this.hud = new RushHud(); this.rand = mulberry32(2207); this.best = Number(g.store?.getItem('hb.rush')) || 0; this.riders = []; this.cars = [];
    if (this.line) { this.start = onLine(this.line, 14, 0); this.#gate(); }
  }
  get on() { return this.state !== 'idle'; }
  /** The arch over the line, the arrows on the road. Both are there from the start, so nothing compiles in a race. */
  #gate() {
    const L = this.line, c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#0d0f16'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#ff2f6d'; x.fillRect(0, 0, 1024, 10); x.fillRect(0, 118, 1024, 10); x.font = 'italic 800 92px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('BIKE RUSH', 512, 68); x.fillStyle = '#ff2f6d'; for (let i = 0; i < 6; i++) for (const s of [70, 790]) { x.beginPath(); const a = s + i * 28; x.moveTo(a, 34); x.lineTo(a + 14, 34); x.lineTo(a + 32, 64); x.lineTo(a + 14, 94); x.lineTo(a, 94); x.lineTo(a + 18, 64); x.fill(); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const p = onLine(L, 26), w = p.half * 2 + 3, G = this.arch = new THREE.Group(), y = this.g.ground(p.x, p.z), dark = new THREE.MeshLambertMaterial({ color: 0x1b1d24 });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.4, 0.5), dark); m.position.set(0, 3.7, (s * w) / 2); G.add(m); } const sign = new THREE.MeshBasicMaterial({ map }), beam = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.7, w), dark); beam.position.y = 6.9; G.add(beam);
    for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w, 13.6), 1.7), sign); q.position.set(s * 0.37, 6.9, 0); q.rotation.y = (s * Math.PI) / 2; G.add(q); } G.position.set(p.x, y, p.z); G.rotation.y = p.yaw; G.name = 'rush-gate'; this.g.scene.add(G);
    this.legs = [-1, 1].map((s) => ({ x: p.x + (Math.sin(p.yaw) * s * w) / 2, z: p.z + (Math.cos(p.yaw) * s * w) / 2 }));
    /* arrows ahead of you: where the road goes, green while you may open it up, red where you had better not */
    const a = new THREE.BufferGeometry(); a.setAttribute('position', new THREE.Float32BufferAttribute([1.5, 0, 0, -0.5, 0, -1.7, -1.3, 0, -1.7, 0.6, 0, 0, -1.3, 0, 1.7, -0.5, 0, 1.7], 3)); a.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]); a.computeVertexNormals();
    const m = this.arrows = new THREE.InstancedMesh(a, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide }), 18); m.frustumCulled = false; m.count = 0; m.name = 'rush-arrows'; m.renderOrder = 4; const col = new THREE.Color(1, 1, 1); for (let i = 0; i < 18; i++) m.setColorAt(i, col); this.g.scene.add(m); this._m = new THREE.Matrix4(); this._c = col;
  }
  /** Near the arch and on foot (or on a bike): you can enter. */
  offer(you) { return this.state === 'idle' && this.line && Math.hypot(you.x - this.start.x, you.z - this.start.z) < 13; }

  /** To the grid. The city has been told where you are going; `ready()` says when it is there. */
  begin(ready = () => true) {
    if (!this.line || this.on) return false; const g = this.g, R = g.bikes.ride; this.ready = ready; this.s = this.was = 8; this.time = 0; this.points = 0; this.chain = 0; this.mult = 1; this.quiet = 0; this.passed = new Map(); this.off = 0; this.place = 4; this.kicks = 0; this.closest = 0; this.topV = 0; this.wait = 0; this.falls = 0; this.ended = 0;
    const p = onLine(this.line, 8, 4.4); R.put('moto', g.tint(0xb5121b), p.x, p.z, p.yaw); R.hold = true;
    this.riders = RIVALS.map((r, i) => ({ ...r, s: 12 - i * 2.2, o: [1.6, -1.2, -4.0][i], v: 0, lane: r.side, t: i, down: 0, kick: 0, body: null, done: 0, bike: null }));
    this.state = 'grid'; this.count = 3.2; this.hud.show(true); this.hud.big('GET READY'); if (g.how) g.flash(g.how()); return true;
  }
  /** Off the line: everything of the race goes. */
  stop(why = null) {
    if (!this.on) return; this.state = 'idle'; this.g.bikes.ride.hold = false; for (const r of this.riders) this.#away(r); this.riders = []; this.arrows.count = 0; this.hud.show(false); if (why) this.g.flash(why);
  }
  #away(r, ran = false) {
    const S = r.body; if (!S) return; r.body = null; const { p, i } = S, C = this.g.crowd; if (p.scene === S) { p.scene = null; p.posture = null; p.pin = false; p.lift = 0; C.bodies?.unstage(i); if (!ran) { p.live = false; C.gone(i); } }
  }
  /** A body of the street for this one. */
  #sit(r, you) {
    const C = this.g.crowd, B = C?.bodies; if (!B || (r.next = (r.next ?? 0) - 1) > 0) return; r.next = 20; const p = onLine(this.line, r.s, r.o), body = C.stepOut(p.x, p.z, p.yaw, you); if (!body) return;
    const i = C.people.indexOf(body), id = B.ids[i], F = B.fleet, who = F.variants[F.variant[id]], size = F.sizeOf(id) || 1, spec = BIKES.moto, rider = new RideBody(who, size, 'moto'), y = this.g.ground(p.x, p.z);
    r.bike ??= { kind: 'moto', pitch: 0, steer: 0, wheel: 0, crank: Math.PI / 2, stand: 0, lamps: true, lean: 0, color: this.g.tint(r.paint), x: p.x, y, z: p.z, yaw: p.yaw }; r.bike.seat = saddleFor(spec, legOf(who), size); rider.bike = r.bike; rider.foot = r.v < 1 ? 1 : 0;
    const S = { kind: 'ride', body: rider, bike: r.bike, spec, p: body, i, under: () => false, leave: () => { r.body = null; r.hit = true; C.bodies?.unstage(i); body.scene = null; body.posture = null; body.pin = false; body.lift = 0; } };
    Object.assign(body, { scene: S, want: 0, dir: 0, posture: 'normal', lift: 0, up: 0, lean: 0, headYaw: 0, headNod: 0, pin: true, panic: 0, watch: 0 }); r.body = S;
  }

  /** Down they go; they are back on the road a little later, a little behind. */
  #knock(r, side, mine) {
    const b = r.bike, v = r.v * 0.75, S = r.body; if (b) { const c = Math.cos(b.yaw), n = Math.sin(b.yaw), vx = c * v + n * side * 4, vz = -n * v + c * side * 4; if (S) { const p = S.p; this.#away(r, true); p.vx = vx * 0.8; p.vz = vz * 0.8; p.dead = false; p.down = 0.001; p.met = true; p.speed = 0; p.hx = p.x; p.hz = p.z; } this.g.bikes.park.drop({ ...b }, { vx, vz, spin: side * 2.4, side }); }
    r.bike = null; r.down = 6.5; r.v = 0; r.hit = false; if (mine) { this.kicks++; this.#score(500, `${r.name} OFF THE BIKE`); this.g.sound?.('kick', 1); }
  }
  #score(n, name) { this.chain++; this.mult = Math.min(5, 1 + Math.floor(this.chain / 3)); this.quiet = 0; const pts = n * this.mult; this.points += pts; this.hud.pop(name, pts, this.mult); }
  /** What came off on one wheel (game/stunts.js), told by bikes.js. */
  stunt(e) { if (this.state === 'race' && e.kind === 'stunt') this.#score(Math.max(50, Math.round(e.pts / 2)), e.name); }
  /** The leg goes out to the side somebody is on. */
  kick() {
    const R = this.g.bikes.ride, B = R.bike; if (this.kicking > 0 || !B) return; const c = Math.cos(B.yaw), n = Math.sin(B.yaw); let side = 0, best = 3.4, who = null;
    for (const r of this.riders) if (r.bike && !r.down) { const dx = r.bike.x - B.x, dz = r.bike.z - B.z, a = dx * c - dz * n, l = dx * n + dz * c; if (Math.abs(a) < 2.4 && Math.abs(l) < best) { best = Math.abs(l); side = Math.sign(l) || 1; who = r; } }
    this.kicking = KICK; this.kickSide = side || (Math.abs(wrap((R.onFoot?.camYaw ?? 0) - B.yaw)) > 0.05 ? -Math.sign(wrap(R.onFoot.camYaw - B.yaw)) : 1); this.aimed = who && best < 2.1 ? who : null; this.g.sound?.('swing', 1);
  }

  /** Every frame, before the bikes are drawn. `you`: { x, z, speed }. `dead`: somebody else has you now. */
  update(dt, dead = false) {
    const g = this.g, R = g.bikes.ride; if (!this.on) return; const L = this.line; if (dead) return this.stop();
    const B = R.bike, you = B ?? R.onFoot; this.#traffic(dt, you);
    if (this.state === 'grid') {
      const ok = this.ready(); for (const r of this.riders) { if (!r.body) this.#sit(r, you); this.#place(r, dt); } if (!ok && this.wait < 12) { this.wait += dt; return; }
      const n = Math.ceil(this.count - 0.2); this.count -= dt; const m = Math.ceil(this.count - 0.2); if (m !== n) { if (m > 0) { this.hud.big(String(m)); g.sound?.('beep', 0); } } if (this.count <= 0.2) { this.state = 'race'; R.hold = false; this.hud.big('GO', true); g.sound?.('beep', 1); }
      return;
    }
    /* ---- you ---- */
    const at = findOn(L, you.x, you.z, this.s, 70, this._at ??= {}); if (at.far < 26) this.s = at.s; const v = B ? B.v : 0; this.topV = Math.max(this.topV, v); if (this.state === 'race') this.time += dt;
    if (this.state === 'race') {
      this.off = at.far > 34 || (B && Math.cos(wrap(B.yaw - onLine(L, this.s, 0, this._p ??= {}).yaw)) < -0.3 && v > 5) ? this.off + dt : 0; if (this.off > 3.5) { this.off = 0; this.hud.pop('BACK ON THE ROAD', 0, 1); this.#back(); }
      if (!B && !R.phase) { this.falls++; this.chain = 0; this.mult = 1; this.#back(); }
      else if (R.phase === 'crash' && R.t > 1.35) { this.falls++; this.chain = 0; this.mult = 1; this.#back(); }
      this.quiet += dt; if (this.quiet > 6 && this.chain) { this.chain = 0; this.mult = 1; }
      if (B) this.#close(B, v);
    }
    /* ---- the leg ---- */
    if (this.kicking > 0) {
      const u = 1 - this.kicking / KICK; this.kicking -= dt; if (R.rider) { R.rider.kick = Math.sin(Math.min(1, u * 1.15) * Math.PI); R.rider.kickSide = this.kickSide; }
      if (this.aimed && u > 0.35) { const r = this.aimed; this.aimed = null; if (r.bike && !r.down) this.#knock(r, this.kickSide, true); } if (this.kicking <= 0 && R.rider) R.rider.kick = 0;
    }
    for (const r of this.riders) this.#ride(r, dt, you, B);
    /* ---- the places, the end ---- */
    if (this.state === 'race') { this.place = 1 + this.riders.filter((r) => r.done || r.s > this.s).length; if (this.s >= L.length_ - 12) this.#finish(); } else if ((this.ended += dt) > 9 || !R.riding) return this.stop();
    this.#arrows(); this.hud.set({ place: this.place, of: this.riders.length + 1, at: this.s / L.length_, others: this.riders.map((r) => r.s / L.length_), time: this.time, points: this.points, mult: this.mult, chain: this.chain, race: this.state === 'race' });
  }
  /** Cars you went by with next to nothing between. */
  #close(B, v) {
    if (v < 13) return; const c = Math.cos(B.yaw), n = Math.sin(B.yaw);
    for (const q of this.cars) { const dx = q.x - B.x, dz = q.z - B.z, a = dx * c - dz * n, l = Math.abs(dx * n + dz * c), t = this.passed.get(q.car); if (a > 0 && a < 6 && t === undefined) this.passed.set(q.car, 9); else if (t !== undefined) { if (Math.abs(a) < 3) this.passed.set(q.car, Math.min(t, l)); else if (a < -3 && a > -16) { this.passed.delete(q.car); if (t < 0.95 + NEAR) { this.closest++; this.#score(100, t < 1.75 ? 'PAINT SWAPPED' : 'CLOSE'); } } else if (Math.abs(a) > 24) this.passed.delete(q.car); } }
  }
  /** Where the traffic is, on the line: ten times a second. */
  #traffic(dt, you) { this.look = (this.look ?? 0) - dt; if (this.look > 0) { for (const q of this.cars) { q.x = q.car.x; q.z = q.car.z; q.s += q.vs * dt; } return; } this.look = 0.1; this.cars.length = 0; for (const list of [this.g.traffic.cars, this.g.traffic.police]) for (const v of list ?? []) if (v.live && Math.abs(v.x - you.x) < 260 && Math.abs(v.z - you.z) < 260) { const f = findOn(this.line, v.x, v.z); if (f.far < 16) this.cars.push({ car: v, x: v.x, z: v.z, s: f.s, o: f.o, vs: (v.speed || 0) * Math.cos(wrap(v.yaw - onLine(this.line, f.s, 0, this._q ??= {}).yaw)) }); } }

  #ride(r, dt, you, B) {
    const L = this.line, end = L.length_; r.t += dt;
    if (r.hit || (r.body && (r.body.p.down || r.body.p.scene !== r.body))) { r.hit = false; this.#knock(r, 1, false); }
    if (r.down) { r.down -= dt; if (r.down > 0) return; r.down = 0; r.v = 12; if (r.s > this.s + 260) r.s = this.s + 260; }
    if (r.s >= end - 2) { if (!r.done) r.done = this.time || 1; if (r.s >= end - 0.5) { this.#away(r); return; } }
    const P = onLine(L, r.s, 0, r.p ??= {}), gap = this.s - r.s, elastic = this.state === 'race' ? clamp(gap / 260, -0.17, 0.2) : 0; let want = Math.min(P.v * (0.93 + 0.12 * r.skill), TOP * r.skill * (1 + elastic));
    /* what is in front: the side with the longest clear road, and off the gas when there is none */
    if ((r.think = (r.think ?? 0) - dt) <= 0) {
      r.think = 0.22; const most = P.half - 1.6, free = (o) => { let d = 70; for (const q of this.cars) { const a = q.s - r.s, meet = a / Math.max(4, r.v - q.vs) ; if (a > -2 && a < 70 && meet < 3.5 && Math.abs(q.o - o) < 2.0) d = Math.min(d, Math.max(0, a - 4) + Math.max(0, q.vs) * 1.2); } for (const e of this.riders) if (e !== r && !e.down) { const a = e.s - r.s; if (a > -1 && a < 9 && Math.abs(e.o - o) < 1.2) d = Math.min(d, a * 4); } return d; };
      let best = -99; for (const o of [r.lane, 0, 2.4, -2.4, 4.6, -4.6, 6.8, -6.8]) { if (Math.abs(o) > most) continue; const f = free(o) - Math.abs(o - r.o) * 2.2 - Math.abs(o - r.side) * 0.6; if (f > best) { best = f; r.lane = o; } } r.clear = free(r.lane);
      /* beside you: they lean on you, and now and then they kick too */
      if (B && this.state === 'race' && Math.abs(gap) < 3 && !this.passive) { const mine = this._at.o; if (Math.abs(mine - r.o) < 3.2) { r.lane = clamp(mine + Math.sign(r.o - mine || 1) * 1.25, -most, most); if (r.t > (r.again ?? 5) && Math.abs(mine - r.o) < 1.8) { r.again = r.t + 5 + this.rand() * 5; r.kick = KICK; r.kickAt = Math.sign(mine - r.o) || 1; } } }
    }
    if (r.clear < 24) want = Math.min(want, 9 + r.clear * 1.1); r.v += clamp(want - r.v, -SLOW * 1.3 * dt, (r.v < 14 ? 8.5 : 5.2) * dt); r.s = Math.min(end, r.s + r.v * dt);
    const go = clamp((r.lane - r.o) * 1.5, -1, 1) * Math.min(5.2, 0.6 + r.v * 0.2); r.vo = (r.vo ?? 0) + (go - (r.vo ?? 0)) * Math.min(1, dt * 3.5); r.o += r.vo * dt;
    if (r.kick > 0) { const u = 1 - r.kick / KICK; r.kick -= dt; if (r.body) { r.body.body.kick = Math.sin(Math.min(1, u * 1.15) * Math.PI); r.body.body.kickSide = r.kickAt; if (r.kick <= 0) r.body.body.kick = 0; } if (u > 0.4 && !r.landed) { r.landed = true; if (B && Math.hypot(r.bike.x - B.x, r.bike.z - B.z) < 2.3 && !B.air) { B.balRate += r.kickAt * -2.1; B.v *= 0.9; B.jolt = 0.6; this.g.sound?.('kick', 0.6); this.hud.pop(`${r.name} KICKED YOU`, 0, this.mult); } } } else r.landed = false;
    if (!r.body) this.#sit(r, you); this.#place(r, dt);
  }
  /** The bike and the body on it, where (s, o) says. */
  #place(r, dt) {
    const b = r.bike; if (!b) return; const P = onLine(this.line, r.s, r.o, this._b ??= {}), slip = Math.atan2(r.vo ?? 0, Math.max(6, r.v)), yaw = P.yaw - slip, k = P.k - ((r.vo ?? 0) - (r.v0 ?? 0)) / Math.max(0.016, dt) / Math.max(60, r.v * r.v) * 0.5, lean = Math.atan(clamp((r.v * r.v * k) / 9.81, -1.15, 1.15)), e = 1 - Math.exp(-6 * dt); r.v0 = r.vo ?? 0;
    b.x = P.x; b.z = P.z; b.yaw += wrap(yaw - b.yaw) * (1 - Math.exp(-14 * dt)); b.lean += (lean + (r.v < 0.5 ? 0.06 : 0) - b.lean) * e; b.steer += (clamp(k * 1.4, -0.3, 0.3) - b.steer) * e; b.wheel += (r.v * dt) / 0.315;
    const c = Math.cos(b.yaw), n = Math.sin(b.yaw), gf = this.g.ground(b.x + c * 0.7, b.z - n * 0.7), gr = this.g.ground(b.x - c * 0.7, b.z + n * 0.7); b.y += ((gf + gr) / 2 - b.y) * (1 - Math.exp(-18 * dt)); b.pitch += (Math.atan2(gf - gr, 1.4) + (this.state === 'race' && r.v > 5 && r.v < 11 && r.skill > 0.95 ? 0.28 : 0) - b.pitch) * (1 - Math.exp(-7 * dt));
    const S = r.body; if (S) { const p = S.p; p.x = b.x; p.z = b.z; p.yaw = b.yaw; p.lift = b.y - this.g.ground(b.x, b.z); p.live = true; S.body.foot += clamp((r.v < 0.8 ? 1 : 0) - S.body.foot, -2.6 * dt, 3 * dt); S.body.nod = 0.05; }
  }
  put(fleet) { for (const r of this.riders) if (r.bike && r.body && r.s < this.line.length_ - 0.6) fleet.put(r.bike); }
  /** Up again and rolling, on the clear side of the road. */
  #back() { const R = this.g.bikes.ride, L = this.line, p = onLine(L, Math.max(8, this.s - 6), 0); let o = 2.4, best = -1; for (const q of [2.4, 5.4, -2.4, 0]) { if (Math.abs(q) > p.half - 2) continue; const d = Math.min(60, ...this.cars.map((c) => (Math.abs(c.o - q) < 2 && c.s > this.s - 12 ? Math.abs(c.s - this.s) : 60))); if (d > best) { best = d; o = q; } } const t = onLine(L, Math.max(8, this.s - 6), o); R.put('moto', this.g.tint(0xb5121b), t.x, t.z, t.yaw, 9); this.passed.clear(); }
  #arrows() {
    const m = this.arrows, L = this.line, from = Math.ceil((this.s + 14) / 13) * 13; let n = 0; if (this.state === 'race') for (let i = 0; i < 18; i++) { const s = from + i * 13; if (s > L.length_ - 6) break; const p = onLine(L, s, 0, this._r ??= {}), hot = clamp(((this.g.bikes.ride.bike?.v ?? 0) - p.v) / 12, 0, 1); this._m.makeRotationY(p.yaw).setPosition(p.x, this.g.ground(p.x, p.z) + 0.15, p.z); m.setMatrixAt(n, this._m); m.setColorAt(n++, this._c.setRGB(0.12 + 0.95 * hot, 0.95 - 0.75 * hot, 0.55 - 0.35 * hot)); } m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  #finish() {
    this.state = 'over'; this.ended = 0; const place = this.place, bonus = this.points, cash = purse(place, bonus), first = !this.best || this.time < this.best; if (first) { this.best = this.time; try { this.g.store?.setItem('hb.rush', this.time.toFixed(2)); } catch { /* private window */ } } this.arrows.count = 0;
    const rows = this.riders.map((r) => ({ name: r.name, time: r.done || this.time + Math.max(0.4, (this.line.length_ - r.s) / 34 + (r.down || 0)) })).concat({ name: 'YOU', time: this.time, you: true }).sort((a, b) => a.time - b.time); this.g.pay?.(cash, 'BIKE RUSH'); this.g.sound?.('end', place === 1 ? 1 : 0); this.hud.result({ place, rows, cash, points: bonus, close: this.closest, kicks: this.kicks, falls: this.falls, top: this.topV, best: this.best, first });
  }
}
