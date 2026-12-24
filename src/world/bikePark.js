import { BIKES, KINDS } from '../vehicle/bikeSpecs.js';
import { mulberry32 } from '../core/rng.js';
import { inBuilding } from './frontage.js';
import { KERB_H } from './metrics.js';
import { railKeepOut, railStations, railFrame, out as fromLine, STAIR } from './railPlan.js';

/**
 * Every bicycle nobody is riding (2026-12-22). In Little Tokyo they stand along the kerb in
 * twos and threes, thicker by the stations and in front of the shops; anywhere in the city
 * two or three stand at a cycle stand. The plan is seeded and pure (no three); a chunk's
 * bikes appear when its street furniture is in, so none stands in a bin. What you leave
 * lies where you left it, and a car topples what it touches.
 */
const CHUNK = 256, PITCH = 13, SOLID_R = 0.3, LOOSE = 8, BACK_AFTER = 180;
const MIX = [['city', 0.72], ['trail', 0.88], ['road', 1]];
export const PAINT = {
  city: [0x9aa3a8, 0x2c3f57, 0x6e1f24, 0xd9d4c5, 0x24282c, 0x4f6d5c, 0xb9895a],
  road: [0xb3201f, 0xe8e8e4, 0x1b2430, 0x1d5f8a, 0xd8a21c],
  moto: [0xb5121b, 0x15181c, 0x1656b0, 0xe08a12, 0xe4e2da, 0x1f7a4d],
  trail: [0x2b6b3d, 0xd2571b, 0x23262b, 0x2f5d94, 0x8d9196],
};
const keyOf = (x, z) => `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
export const someBike = (r) => { const t = r(), kind = MIX.find((m) => t < m[1])[0], c = PAINT[kind]; return { kind, paint: c[Math.floor(r() * c.length)] }; };

/** Where bikes stand in Little Tokyo: [{ x, z, yaw, kind, paint, steer, seat }], the same every time. `near` are the places people leave them at. */
export function parkPlan(district, near = []) {
  const f = railFrame(district), keep = railKeepOut(district), list = [], r = mulberry32(0x51c1e);
  const magnets = [...near.map((p) => ({ x: p.x, z: p.z, r: 24 })), ...railStations(district).map((s) => ({ x: s.way.x, z: s.way.z, r: 34 }))];
  if (f) { const [x, z] = fromLine(f, (STAIR.u0 + STAIR.u1) / 2, STAIR.v0); magnets.push({ x, z, r: 34 }); }
  const nodes = district.graph?.nodes ?? [];
  for (const s of district.segments) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz); if (L < 20) continue;
    const mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2, hot = magnets.some((m) => Math.hypot(m.x - mx, m.z - mz) < m.r + L / 2);
    if (!hot && district.districtAt(mx, mz) !== 'LITTLE TOKYO') continue;
    const ux = dx / L, uz = dz / L;
    for (const side of [1, -1]) for (let t = 8 + r() * PITCH; t < L - 8; t += PITCH * (0.7 + r() * 0.6)) {
      const cx = s.ax + ux * t - uz * (s.half + 0.8) * side, cz = s.az + uz * t + ux * (s.half + 0.8) * side, m = magnets.some((q) => Math.hypot(q.x - cx, q.z - cz) < q.r);
      if (!m && district.districtAt(cx, cz) !== 'LITTLE TOKYO') continue;
      if (r() > (m ? 0.95 : 0.34)) continue;
      const n = m ? 4 + Math.floor(r() * 5) : 1 + Math.floor(r() * 3), turn = r() < 0.5 ? 1 : -1, slant = 0.42 + r() * 0.2;
      /* Nose to the street at a slant, half a metre apart, where the pavement is deep enough to pass behind; else in line along the kerb. */
      const deep = !inBuilding(district, cx - uz * 2.6 * side, cz + ux * 2.6 * side, 0.2), way = Math.atan2(-uz, ux);
      for (let i = 0; i < n; i++) {
        const a = deep ? (i - (n - 1) / 2) * 0.62 : (i - (n - 1) / 2) * 1.95, o = s.half + (deep ? 1.0 : 0.5), x = s.ax + ux * (t + a) - uz * o * side, z = s.az + uz * (t + a) + ux * o * side;
        const seat = r(), wob = (r() - 0.5) * 0.12, st = (r() - 0.3) * 0.5, b = someBike(r); if (!deep && i > 2) continue;
        if (r() < 0.12) continue;                                                              // a gap: somebody rode off
        const yaw = deep ? way + side * (Math.PI / 2 - slant * turn) * 1 + wob : way + (turn < 0 ? Math.PI : 0) + wob * 0.6, c = Math.cos(yaw), q = -Math.sin(yaw);
        if ([-0.8, 0, 1].some((e) => { const px = x + c * e, pz = z + q * e; return district.tarmacDepth(px, pz) < 0.12 || inBuilding(district, px, pz, 0.35) || keep(px, pz, 0.3) || district.laneAt?.(px, pz, 0.8); })) continue;      // a lane's mouth stays open
        if (nodes.some((p) => Math.abs(p.x - x) < 14 && Math.abs(p.y - z) < 14 && Math.hypot(p.x - x, p.y - z) < s.half + 6)) continue;      // the crossing stays clear
        if (near.some((p) => Math.hypot(p.x - x, p.z - z) < 1.9)) continue;                     // and so does the shop's door
        if (list.some((e) => Math.abs(e.x - x) < 0.5 && Math.abs(e.z - z) < 0.5)) continue;
        list.push({ x, z, yaw, kind: b.kind, paint: b.paint, steer: st, seat });
      }
    }
  }
  /* Motorbikes: one here and there all over the town, two or three where people gather, tail to the kerb. */
  const m = mulberry32(0x3071);
  for (const s of district.segments) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz); if (L < 46) continue; const ux = dx / L, uz = dz / L;
    for (let t = 16 + m() * 40; t < L - 16; t += 110 + m() * 130) {
      const side = m() < 0.5 ? 1 : -1, n = m() < 0.25 ? 3 : m() < 0.4 ? 2 : 1, way = Math.atan2(-uz, ux), yaw = way - side * Math.PI / 2 + (m() - 0.5) * 0.25;
      for (let i = 0; i < n; i++) {
        const o = s.half + 1.15, a = t + (i - (n - 1) / 2) * 1.15, x = s.ax + ux * a - uz * o * side, z = s.az + uz * a + ux * o * side, c = Math.cos(yaw), q = -Math.sin(yaw), paint = PAINT.moto[Math.floor(m() * PAINT.moto.length)], seat = m(), steer = m() * 0.4;
        if ([-0.9, 0, 0.9].some((e) => { const px = x + c * e, pz = z + q * e; return district.tarmacDepth(px, pz) < 0.1 || inBuilding(district, px, pz, 0.45) || keep(px, pz, 0.4) || district.laneAt?.(px, pz, 0.8); })) continue;
        if (nodes.some((p) => Math.hypot(p.x - x, p.y - z) < s.half + 7) || near.some((p) => Math.hypot(p.x - x, p.z - z) < 2.4) || list.some((e) => Math.hypot(e.x - x, e.z - z) < 1.05)) continue;
        list.push({ x, z, yaw, kind: 'moto', paint, steer, seat });
      }
    }
  }
  return list;
}

/** `p` pushed back until it clears the guard rails at the kerb (world/tokyoLane.js), nose and tail; null when the pavement has no room for that. */
export function behindRail(p, rails, district) {
  let out = p;
  for (const b of rails) {
    const c = Math.cos(b.angle), s = Math.sin(b.angle), ends = [-0.8, 0, 0.9].map((e) => [out.x + Math.cos(out.yaw) * e - b.x, out.z - Math.sin(out.yaw) * e - b.z]);
    if (!ends.some(([x, z]) => Math.abs(x * c + z * s) < b.hw + 0.3) || Math.abs((out.z - b.z) * c - (out.x - b.x) * s) > 2.2) continue;
    const side = Math.sign((out.z - b.z) * c - (out.x - b.x) * s) || 1, near = Math.min(...ends.map(([x, z]) => (z * c - x * s) * side)), push = 0.35 - near;
    if (push <= 0) continue;
    const x = out.x - s * side * push, z = out.z + c * side * push;
    if (push > 1.3 || [-0.8, 0, 0.9].some((e) => inBuilding(district, x + Math.cos(out.yaw) * e, z - Math.sin(out.yaw) * e, 0.3))) return null;
    out = { ...out, x, z };
  }
  return out;
}

export class BikePark {
  /**
   * near: [{x, z}] shop doors. ground(x, z) -> height. tint(hex) -> a colour the fleet can use.
   */
  constructor(district, { near = [], ground = null, tint = (h) => h, plan = null } = {}) {
    this.district = district; this.ground = ground ?? ((x, z) => KERB_H + (district.elevationAt?.(x, z) ?? 0)); this.tint = tint;
    this.byChunk = new Map(); this.plan = new Map(); this.loose = []; this.gone = new Map(); this.t = 0;
    for (const p of plan ?? parkPlan(district, near)) { const k = keyOf(p.x, p.z); (this.plan.get(k) ?? this.plan.set(k, []).get(k)).push(p); }
  }
  #make(p, id) {
    const b = BIKES[p.kind], y = this.ground(p.x, p.z);
    return { id, kind: p.kind, x: p.x, y, z: p.z, yaw: p.yaw, lean: b.restLean, pitch: 0, steer: b.stand === 'centre' ? p.steer * 0.5 : 0.15 + Math.abs(p.steer) * 0.6, wheel: p.seat * 6, crank: p.seat * 5, seat: 0.62 + p.seat * 0.12, stand: 1, lamps: false, color: this.tint(p.paint), down: false };
  }
  /** A chunk's furniture is in (districtWorld's onBreakables): stand its bikes round it. */
  arrive(k, tracked, solids, rails = []) {
    const list = [], props = tracked.map((t) => ({ name: t.name, e: t.matrix.elements })).filter((p) => p.e[13] < 12);
    const free = (x, z, r) => !props.some((p) => p.name !== 'props/bike_rack' && Math.hypot(p.e[12] - x, p.e[14] - z) < r) && !solids.some((s) => Math.hypot(s.x - x, s.z - z) < r + 0.1 + (s.tag === 'parked' ? 1.1 : s.radius ?? 0.3) - 0.3);
    const fits = (p) => [-0.55, 0.05, 0.7].every((e) => free(p.x + Math.cos(p.yaw) * e, p.z - Math.sin(p.yaw) * e, 0.55));
    (this.plan.get(k) ?? []).forEach((q, i) => { const id = `${k}:${i}`, p = this.gone.has(id) ? null : behindRail(q, rails, this.district); if (p && fits(p)) list.push(this.#make(p, id)); });
    props.filter((p) => p.name === 'props/bike_rack').forEach((p, i) => {
      const e = p.e, X = e[12], Z = e[14], yaw = Math.atan2(-e[2], e[0]), r = mulberry32((Math.round(X * 7) * 73856093) ^ Math.round(Z * 7));
      for (const [a, o] of [[-0.8, 0.3], [0.85, -0.3], [-0.75, -0.3], [0.8, 0.3]]) {              // two each side of the hoops, facing either way
        const go = r() < 0.62, flip = r() < 0.5 ? Math.PI : 0, b = someBike(r), c = Math.cos(yaw), s = Math.sin(yaw), q = { x: X + c * a + s * o, z: Z - s * a + c * o, yaw: yaw + flip, kind: b.kind, paint: b.paint, steer: r() - 0.3, seat: r() }, id = `${k}:r${i}${a}${o}`;
        if (go && !this.gone.has(id) && this.district.tarmacDepth(q.x, q.z) > 0.1 && fits(q)) list.push(this.#make(q, id));
      }
    });
    this.byChunk.set(k, list);
  }
  leave(k) { this.byChunk.delete(k); }

  *near(x, z, r) {
    const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK), a = r > 60 ? 1 : 0;
    for (let u = Math.min(i - a, Math.floor((x - r) / CHUNK)); u <= Math.max(i + a, Math.floor((x + r) / CHUNK)); u++) for (let v = Math.min(j - a, Math.floor((z - r) / CHUNK)); v <= Math.max(j + a, Math.floor((z + r) / CHUNK)); v++) { const L = this.byChunk.get(`${u},${v}`); if (L) for (const b of L) if (Math.abs(b.x - x) < r && Math.abs(b.z - z) < r) yield b; }
    for (const b of this.loose) if (Math.abs(b.x - x) < r && Math.abs(b.z - z) < r) yield b;
  }
  /** The bike in reach of (x, z), or null. */
  reach(x, z, y = 0, r = 1.7) { let best = null, d = r; for (const b of this.near(x, z, r)) { const e = Math.hypot(b.x - x, b.z - z); if (e < d && Math.abs(b.y - y) < 1.2 && !b.moving) { d = e; best = b; } } return best; }
  /** Somebody takes it: it is theirs until they leave it somewhere. */
  take(b) {
    const i = this.loose.indexOf(b); if (i >= 0) { this.loose.splice(i, 1); return b; }
    for (const L of this.byChunk.values()) { const j = L.indexOf(b); if (j >= 0) { L.splice(j, 1); this.gone.set(b.id, this.t); break; } }
    return b;
  }
  /** Leave one here. `throw_`: { vx, vz, spin } when it was not put down but dropped. */
  drop(b, thrown = null) {
    const o = { id: null, kind: b.kind, x: b.x, y: b.y, z: b.z, yaw: b.yaw, lean: b.lean, pitch: b.pitch || 0, steer: b.steer, wheel: b.wheel, crank: b.crank, seat: b.seat, stand: b.stand, lamps: false, color: b.color, down: false };
    if (thrown) Object.assign(o, { moving: true, vx: thrown.vx, vz: thrown.vz, spin: thrown.spin ?? 0, side: thrown.side ?? (b.lean < 0 ? -1 : 1), fall: 0.4 });
    this.loose.push(o); if (this.loose.length > LOOSE) this.loose.shift();
    return o;
  }
  topple(b, vx, vz) { if (b.moving) return; Object.assign(b, { moving: true, vx, vz, spin: (vx * 0.31 + vz * 0.17) % 1.5, side: Math.sin(b.yaw) * vx + Math.cos(b.yaw) * vz > 0 ? -1 : 1, fall: b.down ? 0 : 0.6 }); this.onFall?.(b); }

  /** `cars`: whatever is heavy and moving: [{ x, z, yaw, speed }]. solve(x, z, r, y) keeps a sliding bike out of walls. */
  update(dt, you, cars, solve = null) {
    this.t += dt;
    for (const c of cars) {
      const v = c.speed ?? 0; if (Math.abs(v) < 1 || Math.hypot(c.x - you.x, c.z - you.z) > 90) continue; const cx = Math.cos(c.yaw), cz = -Math.sin(c.yaw);
      for (const b of this.near(c.x, c.z, 3.4)) { const dx = b.x - c.x, dz = b.z - c.z, a = dx * cx + dz * cz, s = dx * -cz + dz * cx; if (Math.abs(a) < 2.9 && Math.abs(s) < 1.35 && Math.abs(b.y - (c.y ?? b.y)) < 2) { const k = Math.min(7, Math.abs(v)) * Math.sign(v) * 0.75; this.topple(b, cx * k - cz * Math.sign(s) * 1.2, cz * k + cx * Math.sign(s) * 1.2); } }
    }
    for (const b of this.near(you.x, you.z, 110)) if (b.moving) this.#slide(b, dt, solve);
    if (this.gone.size && this.t > (this.nextBack ?? 0)) { this.nextBack = this.t + 5; for (const [id, at] of this.gone) if (this.t - at > BACK_AFTER) this.gone.delete(id); }      // the street fills up again: when its chunk is next built
  }
  /** Over it goes, on its side, sliding till the tarmac stops it. */
  #slide(b, dt, solve) {
    const FLAT = 1.33, a = Math.abs(b.lean); b.fall = a >= FLAT - 1e-3 ? 0 : b.fall + (9.81 / 1.0) * Math.max(0.25, Math.sin(a)) * dt;
    b.lean = Math.max(-FLAT, Math.min(FLAT, b.lean + b.side * b.fall * dt)); if (Math.abs(b.lean) >= FLAT - 1e-3) { if (!b.down) this.onClatter?.(b); b.down = true; }
    const v = Math.hypot(b.vx, b.vz), k = v > 0 ? Math.max(0, v - (b.down ? 5.5 : 1.6) * dt) / v : 0; b.vx *= k; b.vz *= k; b.spin *= Math.exp(-2.2 * dt); b.yaw += b.spin * dt; b.steer += (0.5 * b.side - b.steer) * Math.min(1, dt * 4); b.wheel += v * dt * 2; b.pitch *= Math.exp(-5 * dt); b.stand = 0;
    let x = b.x + b.vx * dt, z = b.z + b.vz * dt; if (solve) { const q = solve(x, z, SOLID_R, b.y); if (Math.hypot(q[0] - x, q[1] - z) > 0.01) { b.vx *= 0.3; b.vz *= 0.3; } [x, z] = q; } b.x = x; b.z = z;
    const g = this.ground(x, z); b.vy = b.y > g + 0.01 ? (b.vy || 0) - 9.81 * dt : 0; b.y = Math.max(g, b.y + b.vy * dt); if (b.y < g + 0.01) b.y = g;
    if (b.down && v < 0.05) b.moving = false;
  }
  /** What a walker bumps into: pushed on `out` in makeSolver's shape. */
  solids(x, z, out, skip = null) { for (const b of this.near(x, z, 2.2)) if (b !== skip && !b.moving && !b.down) out.push(b.body ??= { x: b.x, z: b.z, yaw: b.yaw, offsets: [-0.42, 0.1, 0.6], radius: 0.13, reach: 0.9, tag: 'bike' }); return out; }
}
export { KINDS };
