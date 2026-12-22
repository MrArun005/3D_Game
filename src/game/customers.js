import { mulberry32 } from '../core/rng.js';
import { TILL, CASES, HW, HD, furniture } from '../world/stores.js';

/**
 * The customers of a store (2026-12-22): they come in, look along the shelves,
 * pick things up, queue at the till, pay, and leave; then somebody else comes.
 * Pure, in the store's own frame; robbery.js gives them bodies.
 *
 * In a robbery whoever has a clear way to the door runs for it, somebody under
 * your sights puts their hands up, and the rest get down where they are; a few
 * of those bolt once you are not near the door and not looking.
 */
export const R = 0.32, WALK = 1.05, RUN = 3.6, QUEUE = 4;
const CELL = 0.3, NX = Math.floor((HW * 2 - 0.9) / CELL) + 1, NZ = Math.floor((HD * 2 - 0.9) / CELL) + 1, X0 = -HW + 0.45, Z0 = -HD + 0.45;
const FACE = { '+x': 0, '-x': Math.PI, '-z': Math.PI / 2, '+z': -Math.PI / 2 }, OUT = [[0, HD - 0.5], [0, HD + 1.4]];
const AWAY = 12;                                             // metres along the pavement where they come from and go to
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Where the queue stands: the one paying, and those behind, straight back from the counter, so whoever has paid walks out past them. */
export const slot = (i) => (i === 0 ? { x: TILL.x + 0.95, z: TILL.z } : { x: TILL.x + 1.05 + i * 0.72, z: TILL.z - 0.06 * i });
/** Where you look at things: { x, z, yaw, pick: a point on the shelf }. */
export function spots(kind) {
  const o = [], put = (x, z, way, d, y) => o.push({ x, z, yaw: FACE[way], pick: way[1] === 'x' ? [x + (way[0] === '+' ? d : -d), y, z] : [x, y, z - d] });
  if (kind === 'jewel') for (const c of CASES) { put(c.x - 0.4, c.z + 0.86, '-z', 0.5, 0.98); put(c.x + 0.45, c.z + 0.86, '-z', 0.5, 0.98); }
  else for (const z of [-2.2, -1.1, 0.2, 1.4]) { put(1.12, z, '+x', 0.48, 1.05); put(2.9, z + 0.3, '-x', 0.48, 1.25); put(3.52, z, '+x', 0.48, 0.95); put(5.3, z + 0.2, '-x', 0.48, 1.2); }
  for (const x of [-1.6, 0.4, 2.2, 3.9, 5.6]) put(x, -4.12, '-z', 0.5, 1.2);
  return o.filter((s) => free(kind, s.x, s.z));
}
const grids = {};
export function free(kind, x, z, r = R) { return Math.abs(x) <= HW - 0.44 && Math.abs(z) <= HD - 0.44 && furniture(kind).every((f) => Math.abs(x - f.x) >= f.hw + r || Math.abs(z - f.z) >= f.hd + r); }
const clear = (kind, a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 0.12); for (let i = 1; i < n; i++) if (!free(kind, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, R - 0.04)) return false; return true; };
/** A walk between two points round the furniture, as corners; null when there is none. */
export function route(kind, from, to) {
  if (clear(kind, from, to)) return [to];
  const g = (grids[kind] ??= Array.from({ length: NX * NZ }, (_, i) => free(kind, X0 + (i % NX) * CELL, Z0 + Math.floor(i / NX) * CELL))), cell = ([x, z]) => { let b = -1, bd = 9; for (let i = 0; i < g.length; i++) if (g[i]) { const d = Math.hypot(X0 + (i % NX) * CELL - x, Z0 + Math.floor(i / NX) * CELL - z); if (d < bd) { bd = d; b = i; } } return b; };
  const s = cell(from), e = cell(to), was = new Int32Array(NX * NZ).fill(-1), q = [e]; was[e] = e;
  for (let k = 0; k < q.length && was[s] < 0; k++) { const i = q[k], x = i % NX, z = Math.floor(i / NX); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Z = z + b, j = Z * NX + X; if (X >= 0 && Z >= 0 && X < NX && Z < NZ && g[j] && was[j] < 0) { was[j] = i; q.push(j); } } }
  if (was[s] < 0) return null;
  const all = [from]; for (let i = s; i !== e; i = was[i]) all.push([X0 + (i % NX) * CELL, Z0 + Math.floor(i / NX) * CELL]); all.push(to);
  const out = []; for (let i = 0; i < all.length - 1;) { let j = all.length - 1; while (j > i + 1 && !clear(kind, all[i], all[j])) j--; out.push(all[j]); i = j; }      // pulled tight
  return out;
}

const RANK = { run: 3, leave: 2, queue: 1, browse: 0 };                     // who goes first where two would meet
export class Customers {
  constructor(kind, seed, n) {
    this.kind = kind; this.r = mulberry32((seed * 7919 + 13) | 0); this.spots = spots(kind); this.list = []; this.time = 0;
    for (let i = 0; i < n; i++) { const p = { i, down: false, seed: seed * 3 + i, v: 0 }; this.list.push(p); this.#visit(p, true); }
  }
  get queue() { return this.list.filter((p) => p.q !== undefined && !p.gone).sort((a, b) => a.q - b.q); }
  /** Somebody new, at the door; or, when the shop is first seen, already looking at something. */
  #visit(p, inside = false) {
    Object.assign(p, { state: 'browse', t: 0, left: 1 + Math.floor(this.r() * 3), gone: inside ? 0 : 6 + this.r() * 22, q: undefined, bag: false, path: null, how: null, spot: null });
    if (!inside) { [p.x, p.z] = [this.r() < 0.5 ? -AWAY : AWAY, HD + 2.4]; p.yaw = p.x < 0 ? 0 : Math.PI; p.fresh = true; this.#look(p); return; }
    const s = this.#spot(p); if (!s) { p.gone = 5 + this.r() * 20; return; } p.spot = s; p.x = s.x; p.z = s.z; p.yaw = s.yaw; p.t = 2 + this.r() * 7;
  }
  #spot(p) { const open = this.spots.filter((s) => !this.list.some((q) => q !== p && !q.gone && q.spot && Math.hypot(q.spot.x - s.x, q.spot.z - s.z) < 0.95)); return open[Math.floor(this.r() * open.length)] ?? null; }
  #go(p, x, z) { p.path = (p.z > HD - 0.6 ? [...(p.z > HD + 1.5 ? [OUT[1]] : []), OUT[0], ...(route(this.kind, OUT[0], [x, z]) ?? [])] : route(this.kind, [p.x, p.z], [x, z])) ?? null; }
  #look(p) { const s = this.#spot(p); p.state = 'browse'; if (!s) { p.t = 2; return; } p.spot = s; p.t = 5 + this.r() * 9; this.#go(p, s.x, s.z); }
  #leave(p, run = false) { p.state = run ? 'run' : 'leave'; p.q = undefined; p.spot = null; p.path = [...(route(this.kind, [p.x, p.z], OUT[0]) ?? [OUT[0]]), OUT[1], [this.r() < 0.5 ? -AWAY : AWAY, HD + 2.7]]; }

  /**
   * `w`: { scared (something is going on), x, z (you, inside or not), inside,
   * on(p): your sights are on them, block(p): somebody stands in front }.
   * Each gets `pose`: idle | pick | up | cower | fall, and `want`, the speed asked for.
   */
  update(dt, w) {
    this.time += dt; const queue = this.queue; queue.forEach((p, i) => { p.place = i; });
    for (const p of this.list) {
      p.pose = 'idle'; p.want = 0;
      if (p.down) { p.pose = 'fall'; continue; }
      if (p.gone > 0) { if (!w.scared) p.gone -= dt; if (p.gone > 0) continue; p.gone = 0; if (!p.path && p.fresh) this.#look(p); p.fresh = false; }
      if (w.scared && p.state !== 'run') this.#fright(p, dt, w);
      else if (!w.scared && p.how) { p.how = null; p.t = 1 + this.r() * 3; if (this.r() < 0.7) this.#leave(p); else { p.state = 'browse'; p.path = null; } }
      if (p.how) { p.pose = p.how; p.v = 0; if (p.how === 'up' || w.inside) p.yaw += turn(Math.atan2(-(w.z - p.z), w.x - p.x) - p.yaw) * Math.min(1, dt * 5); continue; }
      if (p.path) { this.#walk(p, dt, w); continue; }
      if (p.state === 'leave' || p.state === 'run') { this.#visit(p); if (w.scared) p.gone = 60 + this.r() * 60; continue; }
      p.t -= dt;
      if (p.state === 'queue') {
        const s = slot(p.place); if (Math.hypot(s.x - p.x, s.z - p.z) > 0.12) { this.#go(p, s.x, s.z); p.t = 5 + this.r() * 5; continue; }
        const f = p.place ? queue[p.place - 1] : { x: TILL.x - 0.8, z: TILL.z }; this.#face(p, Math.atan2(-(f.z - p.z), f.x - p.x), dt);
        if (p.place === 0) { p.pose = p.t > 1.5 && p.t < 3.5 ? 'pick' : 'idle'; p.pick = [TILL.x + 0.1, 1.02, TILL.z]; if (p.t <= 0) { p.bag = true; this.#leave(p); } } else p.t = 5 + this.r() * 5;
        continue;
      }
      if (p.spot) { this.#face(p, p.spot.yaw, dt); const k = (this.time * 0.17 + p.seed * 0.37) % 1; if (k < 0.28 && p.t > 0.6) { p.pose = 'pick'; p.pick = p.spot.pick; } }
      if (p.t > 0) continue;
      if (--p.left > 0) this.#look(p);
      else if (queue.length < QUEUE && this.r() < 0.8) { p.state = 'queue'; p.spot = null; p.q = this.time; p.t = 5 + this.r() * 5; const s = slot(queue.length); this.#go(p, s.x, s.z); }
      else this.#leave(p);
    }
  }
  #face(p, yaw, dt) { p.yaw += turn(yaw - p.yaw) * Math.min(1, dt * 6); }
  /** What somebody does about a gun. */
  #fright(p, dt, w) {
    p.t -= dt; if (w.on(p)) { p.how = 'up'; p.t = 2; return; } if (p.how === 'up' && p.t > 0) return;
    if (p.z > HD - 0.3) { this.#leave(p, true); p.how = null; return; }                                     // on the step already
    const way = route(this.kind, [p.x, p.z], OUT[0]) ?? [OUT[0]], me = Math.hypot(w.x - p.x, w.z - p.z); let near = Infinity, a = [p.x, p.z];
    if (w.inside) for (const b of [...way, OUT[1]]) { const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((w.x - a[0]) * dx + (w.z - a[1]) * dz) / (dx * dx + dz * dz || 1))); near = Math.min(near, Math.hypot(a[0] + dx * k - w.x, a[1] + dz * k - w.z)); a = b; }
    if (!p.how) { if (near > 1.8 && me > 1.8 && this.r() < 0.85) { this.#leave(p, true); return; } p.how = 'cower'; p.path = null; p.t = 5 + this.r() * 9; return; }
    p.how = 'cower'; if (p.t <= 0) { p.t = 3 + this.r() * 5; if (near > 3 && this.r() < 0.4) { p.how = null; this.#leave(p, true); } }
  }
  #walk(p, dt, w) {
    const to = p.path[0], dx = to[0] - p.x, dz = to[1] - p.z, d = Math.hypot(dx, dz), run = p.state === 'run'; this.#face(p, Math.atan2(-dz, dx), dt);
    let want = run ? RUN : d < 0.4 && p.path.length === 1 ? 0.6 : WALK;
    if (!run && (p.wait = (p.wait ?? 0) + dt) > 0) for (const q of [...this.list, ...(w.inside ? [w] : [])]) {                                             // not through each other: the one behind waits a moment
      if (q === p || q.gone > 0 || q.down || (q.want > 0 && RANK[q.state] * 100 + q.i < RANK[p.state] * 100 + p.i)) continue; const ex = q.x - p.x, ez = q.z - p.z, e = Math.hypot(ex, ez); if (e < 0.62 && ex * dx + ez * dz > 0.3 * e * d && p.wait < 2.5) { want = 0; break; }
    }
    if (!run) for (const q of this.list) {                                                                  // and a shoulder out of the way
      if (q === p || q.gone > 0 || q.down) continue; const ex = p.x - q.x, ez = p.z - q.z, e = Math.hypot(ex, ez) || 1; if (e > 0.6) continue;
      const k = (0.5 * dt) / e, X = p.x + (ex - ez * 0.7) * k, Z = p.z + (ez + ex * 0.7) * k; if (p.z > HD - 0.6 || free(this.kind, X, Z, R - 0.04)) { p.x = X; p.z = Z; }
    }
    if (want) p.wait = Math.min(p.wait, 0); else if (p.wait >= 2.4) p.wait = -1.5;
    p.want = want; const s = Math.min(d, (p.v ?? 0) * dt); if (d > 1e-6) { p.x += (dx / d) * s; p.z += (dz / d) * s; }
    if (d - s < 0.07) { p.path.shift(); if (!p.path.length) p.path = null; }
  }
}
