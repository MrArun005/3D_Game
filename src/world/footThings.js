/**
 * What a walker and a bicycle bump into besides buildings (2026-12-23; Arun: "character
 * just go past things"). Of what the kit puts on the ground, only lamps, phone boxes and
 * trees were ever solid: 5,700 benches, fences, hoardings, traffic lights, bins and
 * planters were air.
 *
 * One box a placement, from the asset's own size in the manifest, turned with it, with a
 * height: whoever is above `top` passes, so a low thing can be jumped. A few shapes are
 * not their bounding box (`SHAPE`). The heavy ones stop a car too (`carSolid`).
 * Pure: no scene, tests run it.
 */
const post = (r) => [{ hw: r, hd: r }];
/** Pieces in the asset's own axes: { x, z, hw, hd, top }. [] is nothing at all. */
export const SHAPE = {
  'props/path_segment': [], 'props/path_junction': [],
  'props/lamp_local': post(0.12), 'props/lamp_arterial': post(0.14), 'props/double_lantern_lamp': post(0.14), 'props/traffic_signal': post(0.13), 'props/street_sign': post(0.05),
  'props/utility_pole': post(0.16), 'props/banner_pole': post(0.1), 'props/parking_meter': post(0.09), 'props/cafe_umbrella': post(0.07), 'props/sign_gantry': [],
  'props/park_gate': [{ x: -2.35, hw: 0.33, hd: 0.33 }, { x: 2.35, hw: 0.33, hd: 0.33 }],
  'props/swing_set': [{ x: -1.95, hw: 0.14, hd: 1.2 }, { x: 1.95, hw: 0.14, hd: 1.2 }],
  'props/bench': [{ hw: 0.88, hd: 0.3, top: 0.47 }], 'props/park_bench': [{ hw: 0.95, hd: 0.3, top: 0.47 }],      // the seat: you can jump up on it
  'props/square_cafe_parasol': post(0.07), 'props/moored_motor_yacht': [],
  'props/shrub_mass': [{ hw: 0.36, hd: 0.55 }], 'props/flower_bed': [{ hw: 1.3, hd: 0.85, top: 0.45 }],
};
/** What a car does not drive through. `break`: breakables.js knocks it over at speed. */
export const CAR = new Set(['props/fence_panel', 'props/hoarding', 'props/roadblock_jersey', 'props/traffic_signal', 'props/double_lantern_lamp', 'props/planter', 'props/bench', 'props/park_bench', 'props/picnic_table', 'props/market_stall', 'props/hedge_run', 'props/park_gate']);

const UP = 1.4, FLAT = 0.25, CELL = 8, REACH = 3;

/**
 * The boxes of one placement. `e`: Matrix4.elements; `bounds`: { min, max } from the
 * manifest; `ground`: height there. Hung on a wall, or flat on the ground: none.
 */
export function boxesOf(name, e, bounds, ground = 0) {
  if (!bounds || !name.startsWith('props/')) return [];
  const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]), lo = e[13] + bounds.min[1] * sy, hi = e[13] + bounds.max[1] * sy;
  if (lo - ground > UP || hi - ground < FLAT) return [];
  const mx = (bounds.min[0] + bounds.max[0]) / 2, mz = (bounds.min[2] + bounds.max[2]) / 2;
  const list = SHAPE[name] ?? [{ x: mx, z: mz, hw: (bounds.max[0] - bounds.min[0]) / 2, hd: (bounds.max[2] - bounds.min[2]) / 2 }], angle = Math.atan2(e[2], e[0]);
  return list.map((p) => { const x = p.x ?? 0, z = p.z ?? 0; return { x: e[12] + e[0] * x + e[8] * z, z: e[14] + e[2] * x + e[10] * z, angle, hw: p.hw * sx, hd: p.hd * sz, top: p.top ? e[13] + p.top * sy : hi, thing: name }; });
}
/** The same as circles along its length, which is what stops a car (vehicle/collision.js). `foot: false`: walkers have the box. */
export function carSolid(b) {
  const long = Math.max(b.hw, b.hd), r = Math.max(0.14, Math.min(b.hw, b.hd)), n = Math.max(1, Math.ceil(long / Math.max(r, 0.45))), yaw = b.hw >= b.hd ? -b.angle : -b.angle - Math.PI / 2, reachable = Math.max(0, long - r);
  return { x: b.x, z: b.z, yaw, offsets: n === 1 ? [0] : Array.from({ length: n }, (_, i) => -reachable + (2 * reachable * i) / (n - 1)), radius: r, reach: long + 0.4, tag: 'prop', foot: false };
}

const cell = (x, z) => (Math.floor(x / CELL) + 8192) * 32768 + Math.floor(z / CELL) + 8192;
/** All of them, found by place. A chunk brings its own and takes them away again. */
export class Things {
  constructor() { this.grid = new Map(); this.chunks = new Map(); }
  arrive(key, list) { this.leave(key); this.chunks.set(key, list); for (const b of list) { const k = cell(b.x, b.z), a = this.grid.get(k); if (a) a.push(b); else this.grid.set(k, [b]); } }
  leave(key) { for (const b of this.chunks.get(key) ?? []) this.#out(b); this.chunks.delete(key); }
  #out(b) { const k = cell(b.x, b.z), a = this.grid.get(k), i = a ? a.indexOf(b) : -1; if (i >= 0) { a.splice(i, 1); if (!a.length) this.grid.delete(k); } }
  /** Knocked over: it is not there any more. */
  gone(x, z) { for (const b of this.near(x, z, 0.8)) if (Math.hypot(b.x - x, b.z - z) < 0.8) this.#out(b); }
  /** The height of whatever you are standing on or coming down on, if it is one of these. Nobody steps UP on one: that is a jump. */
  top(x, z, y) {
    let best = -Infinity; if (y === undefined) return best;
    for (const b of this.near(x, z, REACH)) if (b.top <= y + 0.13 && b.top > best && b.top - y > -2.5 && thingAt([b], x, z, 0.1)) best = b.top;
    return best;
  }
  near(x, z, r = REACH, out = []) {
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const a = this.grid.get((i + 8192) * 32768 + j + 8192); if (a) for (const b of a) out.push(b); }
    return out;
  }
}

/** Is there one of them at (x, z)? For somebody walking by, who goes round it. */
export function thingAt(list, x, z, pad = 0.3) {
  for (const b of list ?? []) { const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = x - b.x, dz = z - b.z; if (Math.abs(dx * c + dz * s) < b.hw + pad && Math.abs(dz * c - dx * s) < b.hd + pad) return b; }
  return null;
}

/** A batch that belongs to no chunk (the river's bank, the promenade). `ground`: (x, z, y) => height. */
export function placed(batch, catalogue, ground = (x, z, y) => y) {
  const out = []; for (const [name, places] of batch.buckets) { const b = catalogue.assets?.get(name)?.def?.bounds; if (b) for (const p of places) { const e = (p.isMatrix4 ? p : p.matrix).elements; out.push(...boxesOf(name, e, b, ground(e[12], e[14], e[13]))); } }
  return out;
}
