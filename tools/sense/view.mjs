/**
 * What the camera SEES, as numbers: one ray through the middle of each cell of
 * a 48 x 27 grid over the frame, against the city's collision boxes, the props,
 * the cars and the ground. `picture()` prints it; `inWords()` says it.
 *
 * It sees SOLIDS, not models: a building is its collision box (no balconies,
 * signs or roofs), a tree is its trunk, street lamps are posts 6 m tall. A
 * bridge deck over your head is not there; its parapet is.
 */
import * as THREE from 'three';

export const COLS = 48, ROWS = 27, FAR = 600;
const CELL = 32, PARAPET = 1.0;
const TALL = { van: 2.1, suv: 1.75, pickup: 1.8, wagon: 1.5, sedan: 1.45, hatch: 1.5 };
/** An upright box, `lo`..`hi` in metres of height. +X of it is (cos a, sin a) in x, z: collision.js's way round. */
const slab = (x, z, angle, hw, hd, lo, hi, kind, name, of = null) => ({ x, z, c: Math.cos(angle), s: Math.sin(angle), hw, hd, lo, hi, kind, name, of, r: Math.hypot(hw, hd) });
export const carBox = (x, z, yaw, y, L = 4.6, W = 1.86, H = 1.4, kind = 'car', of = null) => slab(x, z, -yaw, L / 2, W / 2, y + 0.12, y + H, kind, kind === 'me' ? 'your car' : 'car', of);
/** Your own car as the lens sees it: a body and a narrower cabin. One brick covered nearly twice the car's real share of a frame (docs/SENSES.md). */
export const heroBoxes = (x, z, yaw, y) => [slab(x, z, -yaw, 2.2, 0.9, y + 0.2, y + 0.92, 'me', 'your car'), slab(x - Math.cos(yaw) * 0.3, z + Math.sin(yaw) * 0.3, -yaw, 1.0, 0.68, y + 0.9, y + 1.3, 'me', 'your car')];
export const solidBox = (b, name = 'building') => slab(b.x, b.z, b.angle || 0, b.hw, b.hd, b.baseY ?? 0, b.baseY !== undefined ? b.baseY + (b.height ?? PARAPET) : b.height ?? 10, b.baseY !== undefined ? 'parapet' : 'building', name);

/** Metres along the ray (o + d t) to where it enters the box, Infinity if it does not before `max`; 0 when it starts inside. */
export function rayBox(ox, oy, oz, dx, dy, dz, b, max = Infinity) {
  const px = ox - b.x, pz = oz - b.z, lx = px * b.c + pz * b.s, lz = -px * b.s + pz * b.c, ex = dx * b.c + dz * b.s, ez = -dx * b.s + dz * b.c;
  let t0 = 0, t1 = max;
  for (const [p, d, lo, hi] of [[lx, ex, -b.hw, b.hw], [lz, ez, -b.hd, b.hd], [oy, dy, b.lo, b.hi]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return Infinity; continue; }
    const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 > t1) return Infinity;
  }
  return t0;
}

export class Eye {
  /** `city`: buildCity()'s, or anything with { world: { solidsByChunk, parkedByChunk }, district, groundHeightAt }. `name(b)` names a solid. */
  constructor(city, { name = () => 'building' } = {}) {
    this.city = city; this.grid = new Map(); this.stamp = 0;
    const put = (b) => { b.seen = 0; for (let i = Math.floor((b.x - b.r) / CELL); i <= Math.floor((b.x + b.r) / CELL); i++) for (let j = Math.floor((b.z - b.r) / CELL); j <= Math.floor((b.z + b.r) / CELL); j++) { const k = i * 4096 + j; (this.grid.get(k) ?? this.grid.set(k, []).get(k)).push(b); } };
    for (const b of new Set([...(city.world.solidsByChunk?.values() ?? [])].flat())) put(solidBox(b, name(b)));
    for (const q of new Set([...(city.world.parkedByChunk?.values() ?? [])].flat())) {
      const y = city.groundHeightAt(q.x, q.z);
      put(q.tag === 'parked' ? carBox(q.x, q.z, q.yaw, y, 4.6, 1.86, TALL[q.body] ?? 1.45) : slab(q.x, q.z, 0, q.radius * 0.8, q.radius * 0.8, y, y + (q.radius > 1.4 ? 2.6 : 6), 'prop', 'post or trunk'));
    }
  }
  /** The first thing on the ray: { d, kind, name }. `extra`: boxes that move. */
  cast(ox, oy, oz, dx, dy, dz, extra = [], far = FAR) {
    let d = far, hit = null; const stamp = ++this.stamp;
    for (const b of extra) { const t = rayBox(ox, oy, oz, dx, dy, dz, b, d); if (t < d) { d = t; hit = b; } }
    /* Cell by cell along the ray; a hit nearer than the next cell ends it. */
    let i = Math.floor(ox / CELL), j = Math.floor(oz / CELL); const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ti = Math.abs(CELL / dx), tj = Math.abs(CELL / dz);
    let ni = Math.abs(((dx > 0 ? i + 1 : i) * CELL - ox) / dx), nj = Math.abs(((dz > 0 ? j + 1 : j) * CELL - oz) / dz), at = 0;
    if (!Number.isFinite(ni)) ni = Infinity; if (!Number.isFinite(nj)) nj = Infinity;
    while (at < d) {
      for (const b of this.grid.get(i * 4096 + j) ?? []) { if (b.seen === stamp) continue; b.seen = stamp; const t = rayBox(ox, oy, oz, dx, dy, dz, b, d); if (t < d) { d = t; hit = b; } }
      if (ni === Infinity && nj === Infinity) break;
      if (ni < nj) { at = ni; ni += ti; i += si; } else { at = nj; nj += tj; j += sj; }
    }
    if (dy < -1e-4) {                                                     // the ground: walk down to it, never more than 8 m at a time
      const G = this.city.groundHeightAt;
      for (let t = 0.2, was = 0; t < d; ) {
        const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t, h = y - G(x, z, y + 0.3);
        if (h <= 0.02) { if (h < -0.1 && t - was > 0.3) { t = (t + was) / 2; continue; } return { d: t, ...this.ground(x, z) }; }
        was = t; t += Math.max(0.15, Math.min(8, (h / -dy) * 0.98));
      }
    }
    if (hit) return { d, kind: hit.kind, name: hit.name, of: hit.of };
    return { d: Infinity, kind: dy < -0.002 ? 'haze' : 'sky', name: 'sky' };
  }
  ground(x, z) {
    const D = this.city.district;
    if (D.inWater?.(x, z)) return { kind: 'water', name: 'water' };
    const r = D.roadDepth(x, z); return r <= 0 ? { kind: 'road', name: 'road' } : r < 4 ? { kind: 'pavement', name: 'pavement' } : { kind: 'ground', name: 'open ground' };
  }
  /** The frame. `camera` is a THREE camera as the game left it. */
  look(camera, extra = [], cols = COLS, rows = ROWS) {
    camera.updateMatrixWorld(true); const o = camera.position, v = new THREE.Vector3(), cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { v.set(((c + 0.5) / cols) * 2 - 1, 1 - ((r + 0.5) / rows) * 2, 0.5).unproject(camera).sub(o).normalize(); cells.push(this.cast(o.x, o.y, o.z, v.x, v.y, v.z, extra)); }
    const n = cells.length, share = {}; for (const q of cells) share[q.kind] = (share[q.kind] ?? 0) + 1 / n;
    let near = null; for (const q of cells) if (q.kind !== 'me' && !['road', 'pavement', 'ground', 'water', 'sky', 'haze'].includes(q.kind) && (!near || q.d < near.d)) near = q;
    return { cols, rows, cells, share, near };
  }
}

/* Two letters a cell, so the picture keeps the frame's own proportions. Denser is nearer. */
const INK = { building: ['██', '▓▓', '▒▒', '░░'], road: ['==', '--', '. ', ' .'], pavement: ['::', '::', '.:', ' :'], ground: [',,', ',,', ', ', ' ,'], me: ['@@', '@@', '@@', '@@'], police: ['PP', 'PP', 'Pp', 'pp'], car: ['CC', 'CC', 'Cc', 'cc'], prop: ['||', '||', '| ', '| '], parapet: ['##', '##', '# ', '# '], water: ['~~', '~~', '~ ', '~ '], haze: ['  ', '  ', '  ', '  '], sky: ['  ', '  ', '  ', '  '] };
export const KEY = '@ you  C car  P police  █▓▒░ building at <12 / <35 / <90 m / further  = - . road likewise  : pavement  , ground  | post  # parapet  ~ water  blank sky';
const band = (d) => (d < 12 ? 0 : d < 35 ? 1 : d < 90 ? 2 : 3);
export const picture = (f) => [`+${'-'.repeat(f.cols * 2)}+`, ...Array.from({ length: f.rows }, (_, r) => `|${f.cells.slice(r * f.cols, (r + 1) * f.cols).map((q) => INK[q.kind][band(q.d)]).join('')}|`), `+${'-'.repeat(f.cols * 2)}+`].join('\n');

const pc = (v) => `${Math.round((v ?? 0) * 100)}%`;
export const shares = (f) => { const s = f.share; return `sky ${pc((s.sky ?? 0) + (s.haze ?? 0))}  building ${pc(s.building)}  road ${pc(s.road)}  pavement ${pc(s.pavement)}  cars ${pc((s.car ?? 0) + (s.police ?? 0))}  you ${pc(s.me)}  other ${pc((s.ground ?? 0) + (s.prop ?? 0) + (s.parapet ?? 0) + (s.water ?? 0))}`; };
/** A sentence for each third of the frame, and one for the way ahead. */
export function inWords(f) {
  const third = (k) => {
    const c = f.cells.filter((_, i) => Math.floor(((i % f.cols) / f.cols) * 3) === k && f.cells[i].kind !== 'me'), n = {}; for (const q of c) n[q.kind] = (n[q.kind] ?? 0) + 1;
    const wall = c.filter((q) => q.kind === 'building'), d = wall.map((q) => q.d).sort((a, b) => a - b), sky = ((n.sky ?? 0) + (n.haze ?? 0)) / c.length;
    if (wall.length / c.length > 0.45) return `a wall of building from ${Math.round(d[0])} m, ${pc(wall.length / c.length)} of that third`;
    if (wall.length / c.length > 0.12) return `buildings from ${Math.round(d[0])} m (most ${Math.round(d[d.length >> 1])} m) ${sky > 0.02 ? `under ${pc(sky)} sky` : 'and no sky'}`;
    return sky > 0.35 ? `open, ${pc(sky)} sky` : `mostly ${Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]}`;
  };
  const mid = f.cells.filter((q, i) => Math.abs((i % f.cols) - f.cols / 2 + 0.5) < 1 && q.kind !== 'me'), road = mid.filter((q) => q.kind === 'road').map((q) => q.d), stop = mid.filter((q) => !['road', 'sky', 'haze', 'me'].includes(q.kind)).sort((a, b) => a.d - b.d)[0];
  return `Left: ${third(0)}. Middle: ${third(1)}. Right: ${third(2)}. Straight ahead ${road.length ? `the road shows to ${Math.round(Math.max(...road))} m` : 'no road shows'}${stop ? `, then ${stop.name} at ${Math.round(stop.d)} m` : ''}.${f.near ? ` Nearest thing in frame: ${f.near.name}, ${f.near.d.toFixed(1)} m from the lens.` : ''}`;
}
