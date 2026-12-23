import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/rng.js';
import { TOKYO_KIT, SURF, PAINT_VARIANT } from './tokyo.js';
import { wallUV, roomSeed, roomAt, ROOM_SIGN } from './shopRooms.js';
import { KERB_H } from './metrics.js';

/**
 * The back lanes of Little Tokyo (2026-12-22, docs/REF-TOKYO-STREETS.md): the
 * small houses and bars that stand on them, and what lies on, stands beside and
 * hangs over the lane itself. Everything is painted geometry for the chunk's one
 * Tokyo mesh (tokyoFacadeMaterial: no draws), except the asphalt, which is one
 * mesh on the road's own material (+1 draw in a chunk that has a lane), and the
 * wires, which join the chunk's LineSegments.
 *
 * Local frame of a house as in tokyo.js: +X is the lane, 2hw deep, 2hd wide.
 */
const { Quads, fX, fZ, faces, wallFinish, WALLS, LIGHT, NEON, WARM, COOL } = TOKYO_KIT;
const S_WALL = SURF.WALL + 0.05, S_PAINT = SURF.PAINT + PAINT_VARIANT.PLAIN, S_RIBS = SURF.PAINT + PAINT_VARIANT.RIBS, S_SLATS = SURF.PAINT + PAINT_VARIANT.SLATS;
const G = 3.0, FL = 2.75;                 // storeys: a small old building's, lower than the street's
const _c = new THREE.Color(), hexOf = (e) => _c.setRGB(e[0], e[1], e[2]).getHex();

/* ------------------------------------------------------------ bare sides */
/** A pane of the shop atlas's rooms on face f, `r` from roomSeed(): two triangles. */
const shopFront = (Q, f, a0, a1, y0, y1, o, r, e) => Q.quad([[a1, y0], [a0, y0], [a0, y1], [a1, y1]].map(([a, y]) => [fX(f, a, o), y, fZ(f, a, o)]), [[0, 0], [1, 0], [1, 1], [0, 1]], [f.n[0], 0, f.n[1]], [0.6, 0.54, 0.48], e.map((v) => v * 0.7), 0, SURF.DISPLAY + 0.05 + 0.8 * r);
/** What stands at the foot of a wall with nothing on it: name, width, height, foot. */
const FOOT = [['doorSteel', 0.95, 2.1, 0.02], ['meters', 0.62, 1.86, 0.5], ['vent', 0.7, 1.3, 1.3], ['shutterA', 2.7, 2.45, 0.05], ['aircon', 0.86, 0.6, 0.12], ['posters', 1.3, 0.68, 1.2], ['doorWood', 0.95, 2.1, 0.02], ['boxes', 1.1, 0.72, 0.02], ['shutterB', 2.7, 2.45, 0.05]];
/**
 * A street building's kind dresses its front; its side is often on a street too
 * and was then a 20 m bare wall down to the pavement (the first one is beside
 * the spawn). A side that is not `hidden` and has nothing at its foot gets two
 * shops if it is long, back doors, meters and shutters if it is not; one with no
 * windows above gets the drawn ones (SURF.BLIND). 2 triangles a thing. Changes
 * `b` in place; returns the sides it dressed.
 */
export function dressBare(b, hw, hd, hidden, seed) {
  const F = faces(hw, hd), done = [], Q = new Quads(), g = b.geo, P = g.attributes.position.array, S = g.attributes.surf.array, I = g.index.array, rnd = mulberry32((seed ^ 0xba5e) >>> 0);
  for (const [side, f] of [['-x', F[1]], ['+z', F[2]], ['-z', F[3]]]) {
    if (hidden.includes(side) || f.w < 3) continue;
    /* The first 2.4 m behind the front belong to the front: a colonnade is open
       there, and its posts and signs seen from the side are not a dressed foot. */
    const a0 = -f.w / 2 + (side === '+z' ? 2.4 : 0), a1 = f.w / 2 - (side === '-z' ? 2.4 : 0), long = a1 - a0;
    let foot = 0, glass = 0, wall = 0; const big = [];
    for (let t = 0; t < I.length; t += 3) {
      const [a, q, r] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], mx = (P[a] + P[q] + P[r]) / 3, mz = (P[a + 2] + P[q + 2] + P[r + 2]) / 3, my = (P[a + 1] + P[q + 1] + P[r + 1]) / 3;
      const o = mx * f.n[0] + mz * f.n[1] - f.off; if (o < -0.6 || o > 2) continue;
      const ux = P[q] - P[a], uy = P[q + 1] - P[a + 1], uz = P[q + 2] - P[a + 2], vx = P[r] - P[a], vy = P[r + 1] - P[a + 1], vz = P[r + 2] - P[a + 2];
      const area = ((uy * vz - uz * vy) * f.n[0] + (ux * vy - uy * vx) * f.n[1]) / 2; if (area < 0.02) continue;
      const k = Math.floor(S[I[t]]), plain = k === SURF.WALL && Math.abs(o) < 0.02;
      if (my < 3.2 && !(plain && area > 4) && (side === '-x' || mx < hw - 2.4)) foot += area;
      if (k === SURF.GLASS && my > 4) glass += area;
      if (plain) { wall += area; if (area > 12) big.push(t); }
    }
    if (foot < 1.5 && long > 1.5) {
      done.push(side);
      if (long >= 8) {
        const w = long / 2 - 1;
        for (const k of [-1, 1]) {
          const a = (a0 + a1) / 2 + k * long / 4, r = roomSeed(Math.floor(rnd() * 8), Math.floor(rnd() * 8)), cloth = [0x7c2b26, 0x24445c, 0x2f5a45, 0x6b5a3c][Math.floor(rnd() * 4)];
          shopFront(Q, f, a - w / 2, a + w / 2, 0.12, 2.75, 0.05, r, WARM);
          Q.fbox(f, a - w / 2 - 0.1, a + w / 2 + 0.1, 2.8, 2.92, 0, 0.85, cloth, S_SLATS, 'FLRTD');                 // the awning
          const bw = Math.min(w, 4.4);
          b.boards.push({ x: fX(f, a, 0.06), y: 3.5, z: fZ(f, a, 0.06), yaw: f.yaw, w: bw, h: bw / 4.6, kind: 'h', tile: ROOM_SIGN[roomAt(r, w, 0.5)] });
        }
        TOKYO_KIT.picture(Q, f, 'meters', (a0 + a1) / 2, 0.6, 0.6, 1.8, 0.04);
      } else {
        const k = Math.floor(rnd() * 9); let a = a0 + 0.4;
        for (let i = 0; i < 9; i++) { const [name, w, h, y] = FOOT[(k + i * 4) % 9]; if (a + w > a1 - 0.3) continue; TOKYO_KIT.picture(Q, f, name, a + w / 2, y, w, h, 0.04); a += w + 0.4 + 0.8 * rnd(); }
      }
    }
    if (big.length && glass < wall * 0.04) for (const t of big) for (let j = 0; j < 3; j++) { const v = I[t + j]; if (Math.floor(S[v]) === SURF.WALL) S[v] += SURF.BLIND - SURF.WALL; }
  }
  const add = Q.build();
  if (add.index?.count) { TOKYO_KIT.stampPanes(add); const m = mergeGeometries([g, add], false); m.computeBoundingSphere(); g.dispose(); b.geo = m; b.tris = m.index.count / 3; }
  add.dispose();
  return done;
}

/* ------------------------------------------------------------ hidden sides */
/** Block side codes (tokyoPlan.js) -> the building's own: '+z' | '-z' | '-x'. */
export function localBlind(face, blind) {
  const plusZ = [3, 2, 0, 1][face], opp = [1, 0, 3, 2];
  return (blind ?? []).map((s) => (s === plusZ ? '+z' : s === opp[plusZ] ? '-z' : s === opp[face] ? '-x' : null)).filter(Boolean);
}
/**
 * Take off a building what stands in a 0.6 m gap: every face, pipe and sign on
 * a hidden side goes, and one plain wall closes it. Two thirds of a Tokyo
 * building's sides are like that, and it is what pays for four times as many
 * buildings. Where the neighbour is lower the plain wall shows above it, as it
 * does there. Changes `b` in place.
 */
export function stripBlind(b, hw, hd, sides) {
  if (!sides.length) return b;
  const g = b.geo, P = g.attributes.position.array, S = g.attributes.surf.array, C = g.attributes.color.array, I = g.index.array;
  const keep = [], walls = sides.map((s) => ({ ax: s === '-x' ? 0 : 2, sg: s === '+z' ? 1 : -1, at: s === '-x' ? hw : hd, top: 0, area: 0, rgb: [0.4, 0.4, 0.4], surf: S_WALL }));
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, q = I[t + 1] * 3, r = I[t + 2] * 3;
    const ux = P[q] - P[a], uy = P[q + 1] - P[a + 1], uz = P[q + 2] - P[a + 2], vx = P[r] - P[a], vy = P[r + 1] - P[a + 1], vz = P[r + 2] - P[a + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], len = Math.hypot(...n) || 1;
    let drop = false;
    for (const w of walls) {
      const d0 = P[a + w.ax] * w.sg - w.at, d1 = P[q + w.ax] * w.sg - w.at, d2 = P[r + w.ax] * w.sg - w.at, facing = (n[w.ax] * w.sg) / len;
      const mid = (d0 + d1 + d2) / 3;
      if (mid > 0.015) { drop = true; if (facing < 0.9) continue; }
      if (facing > 0.9 && mid > -0.75) {
        drop = true;
        if (mid > -0.3 && mid < 0.3) w.top = Math.max(w.top, P[a + 1], P[q + 1], P[r + 1]);
        if (Math.floor(S[I[t]]) === SURF.WALL && len > w.area) { w.area = len; w.rgb = [C[a], C[a + 1], C[a + 2]]; w.surf = S[I[t]]; }
      }
    }
    if (!drop) keep.push(I[t], I[t + 1], I[t + 2]);
  }
  const Q = new Quads();
  for (const w of walls) {
    if (w.top < 1) continue;
    const n = w.ax ? [0, 0, w.sg] : [-1, 0, 0], e = w.at * w.sg, half = w.ax ? hw : hd;
    const c = w.ax ? [[-half, 0, e], [half, 0, e], [half, w.top, e], [-half, w.top, e]] : [[e, 0, -half], [e, 0, half], [e, w.top, half], [e, w.top, -half]];
    Q.quad(c, c.map((p) => [p[0] * n[2] - p[2] * n[0], p[1]]), n, w.rgb, null, 0, w.top > 5 ? SURF.BLIND + (w.surf - Math.floor(w.surf)) : w.surf);
  }
  // only the vertices still used
  const map = new Map(), order = [];
  const idx = keep.map((i) => { let k = map.get(i); if (k === undefined) { k = order.length; map.set(i, k); order.push(i); } return k; });
  const add = Q.build(), out = new THREE.BufferGeometry(), base = order.length;
  for (const [name, attr] of Object.entries(g.attributes)) {
    const s = attr.itemSize, src = attr.array, ext = add.attributes[name].array, arr = new Float32Array(base * s + ext.length);
    order.forEach((i, k) => { for (let j = 0; j < s; j++) arr[k * s + j] = src[i * s + j]; });
    arr.set(ext, base * s);
    out.setAttribute(name, new THREE.BufferAttribute(arr, s));
  }
  if (add.index) for (const i of add.index.array) idx.push(i + base);
  out.setIndex(idx); out.computeBoundingSphere();
  g.dispose(); add.dispose();
  b.geo = out; b.tris = idx.length / 3;
  const gone = (x, z) => walls.some((w) => (w.ax ? z : x) * w.sg - w.at > 0.015);
  b.boards = b.boards.filter((d) => !gone(d.x, d.z)); b.lamps = (b.lamps ?? []).filter((d) => !gone(d.x, d.z));
  return b;
}

/* ------------------------------------------------------------ a lane house */
const TIMBER = [0x4a3526, 0x5b4332, 0x33261d, 0x6a5138], CLOTH = [0x1d2f55, 0x8c1f1f, 0x2d4a34, 0x6b2f5a, 0x3a3a3c, 0xb8862e];
const SHOPS = ['izakaya', 'izakaya', 'bar', 'bar', 'ramen', 'shop', 'house', 'shutter'];
/**
 * Two to six storeys, one shop at the foot, 300-600 triangles. Returns the
 * record buildTokyoBuilding does. `ctx.open`: sides ('+z', '-z') that look onto
 * another lane and so get windows.
 */
export function buildLaneHouse(seed, hw, hd, h, ctx = {}) {
  const rnd = mulberry32((seed * 2654435761 + 0x51ed) >>> 0), pick = (a) => a[Math.floor(rnd() * a.length)];
  const Q = new Quads(), boards = [], lamps = [], F = faces(hw, hd), f = F[0], W = 2 * hd;
  const n = Math.max(1, Math.round((h - G) / FL)) + 1, H = G + (n - 1) * FL;
  const [wall, band] = rnd() < 0.45 ? pick(LIGHT) : pick(WALLS), timber = pick(TIMBER);
  const kind = ctx.kind ?? pick(SHOPS), cloth = pick(CLOTH), neon = pick(NEON);
  const lit = kind !== 'shutter';
  const slope = n <= 3 && rnd() < 0.5;

  // ---- the shell: sides and back flat, the front above the shop, a roof
  Q.box(-hw, hw, 0, H, -hd, hd, wall, S_WALL, 'xZz');
  Q.fbox(f, -W / 2, W / 2, G, H, 0, 0, wall, S_WALL, 'F');
  Q.fbox(f, -W / 2, W / 2, G - 0.18, G + 0.02, 0, 0.12, band, S_WALL, 'FTD');
  let top = H;
  if (slope) {
    // a tiled roof falling to the lane, its eave 0.5 m out over it
    const y1 = H + Math.min(1.7, hw * 0.42), tile = pick([0x3b4148, 0x4a4f55, 0x5b4038, 0x2f3b46]), rgb = new THREE.Color(tile);
    const c3 = [rgb.r, rgb.g, rgb.b];
    for (const s of [1, -1]) {
      const l = Math.hypot(hw + 0.5, y1 - H), c = [[s * (hw + 0.5), H - 0.05, -hd - 0.02], [s * (hw + 0.5), H - 0.05, hd + 0.02], [0, y1, hd + 0.02], [0, y1, -hd - 0.02]];
      Q.quad(c, [[0, 0], [0, W], [l, W], [l, 0]], [s * (y1 - H) / l, (hw + 0.5) / l, 0], c3, null, 0, S_SLATS);
      Q.fbox({ ...F[s > 0 ? 0 : 1] }, -W / 2, W / 2, H - 0.17, H - 0.05, 0, 0.5, 0x2a2c30, S_PAINT, 'FD');
    }
    for (const s of [1, -1]) {   // the gables
      const w3 = new THREE.Color(wall);
      Q.quad([[-hw, H, s * hd], [hw, H, s * hd], [0.01, y1 - 0.06, s * hd], [-0.01, y1 - 0.06, s * hd]], [[0, 0], [2 * hw, 0], [hw + 0.01, y1 - H], [hw - 0.01, y1 - H]], [0, 0, s], [w3.r, w3.g, w3.b], null, 0, S_WALL);
    }
    top = y1;
  } else {
    Q.box(-hw, hw, 0, H, -hd, hd, 0x55585a, S_WALL, 'Y');
    Q.ring(0, 0, hw + 0.04, hd, hw - 0.14, hd - 0.14, H, H + 0.55, band, S_WALL, 'TOI');
    top = H + 0.55;
    if (rnd() < 0.7) Q.box(-hw * 0.6, -hw * 0.6 + 0.9, H, H + 0.95, -0.5, 0.5, 0xb9bec4, S_RIBS, 'XxZzY');
    if (rnd() < 0.4 && hd > 2.2) { Q.box(-0.6, 0.6, H + 0.6, H + 1.9, hd - 2, hd - 0.7, 0xb8c0c4, SURF.PAINT + PAINT_VARIANT.PANEL, 'XxZzY'); top = H + 1.9; }
    if (rnd() < 0.5) Q.beam([hw - 0.8, H, -hd + 0.5], [hw - 0.8, H + 2.4, -hd + 0.5], 0.05, 0x5a5e64);
  }

  // ---- windows, an air-con unit under one in two, a railing or a balcony
  const m = Math.max(1, Math.round((W - 0.9) / 2)), bay = (W - 0.9) / m, balc = rnd() < 0.4;
  for (let s = 1; s < n; s++) {
    const y = G + (s - 1) * FL;
    for (let i = 0; i < m; i++) {
      const a = -W / 2 + 0.45 + bay * (i + 0.5), ww = Math.min(bay - 0.45, 1.5) / 2, on = rnd() < 0.4;
      const door = balc && i === 0;
      Q.glass(f, a - ww, a + ww, y + (door ? 0.35 : 0.95), y + 2.15, 0.015, 0x2a333b, on ? (rnd() < 0.7 ? WARM : COOL) : null, 0.2, rnd());
      if (!door) Q.fbox(f, a - ww - 0.06, a + ww + 0.06, y + 0.87, y + 0.95, 0.01, 0.11, band, S_PAINT, 'FT');
      if (!door && rnd() < 0.45) {   // the unit hangs under the sill, its pipe down the wall
        const u = a + (rnd() - 0.5) * 0.5;
        Q.fbox(f, u - 0.39, u + 0.39, y + 0.2, y + 0.76, 0.08, 0.36, 0xc4c8ca, S_RIBS, 'FLRTD');
        Q.fbox(f, u + 0.42, u + 0.48, y - 0.35 > G ? y - 0.35 : G + 0.05, y + 0.5, 0.0, 0.06, 0xd6d2c6, S_PAINT, 'FLR');
      }
    }
    if (balc) {
      const a0 = -W / 2 + 0.4, a1 = a0 + Math.max(1.6, bay);
      Q.fbox(f, a0, a1, y + 0.12, y + 0.24, 0, 0.8, band, S_WALL, 'FLRTD');
      Q.fbox(f, a0, a1, y + 0.24, y + 1.15, 0.74, 0.79, rnd() < 0.5 ? 0x8f9498 : timber, S_RIBS, 'FBLRT');
      if (rnd() < 0.6) for (let k = 0; k < 3; k++) { const a = a0 + 0.25 + k * 0.42; if (a + 0.34 < a1) Q.fbox(f, a, a + 0.34, y + 1.15, y + 1.85, 0.6, 0.61, pick([0xf2f2ee, 0x9fc2e0, 0xe8a0b4, 0x6f8fb0]), S_PAINT, 'FB'); }
    }
  }
  for (const side of ctx.open ?? []) {
    const g = F[side === '+z' ? 2 : 3];
    for (let s = 0; s < n; s++) for (const a of [-hw * 0.5, hw * 0.35]) {
      const y = s ? G + (s - 1) * FL : 0.2;
      Q.glass(g, a - 0.45, a + 0.45, y + 1.0, y + 2.05, 0.015, 0x2a333b, rnd() < 0.35 ? WARM : null, 0.2, rnd());
    }
    const a = hw * 0.75 * (side === '+z' ? -1 : 1);
    Q.fbox(g, a - 0.39, a + 0.39, 0.12, 0.68, 0.06, 0.34, 0xc4c8ca, S_RIBS, 'FLRT');
  }
  { const a = (rnd() < 0.5 ? -1 : 1) * (W / 2 - 0.16); Q.fbox(f, a - 0.045, a + 0.045, 0.1, H, 0.01, 0.1, 0x8a8f92, S_PAINT, 'FLR'); }   // the drainpipe

  // ---- the foot
  const w0 = -W / 2 + 0.22, w1 = W / 2 - 0.22, span = w1 - w0;
  const dark = kind === 'izakaya' || kind === 'bar', skin = dark ? timber : kind === 'house' ? wall : 0x8d8f8c;
  const flip = rnd() < 0.5, A = (s) => (flip ? w1 - s * span : w0 + s * span);            // 0..1 along the front, either way round
  const seg = (p, q) => [Math.min(A(p), A(q)), Math.max(A(p), A(q))];
  Q.fbox(f, -W / 2, W / 2, 0, G - 0.18, 0, 0, skin, dark ? S_SLATS : S_WALL, 'F');
  Q.fbox(f, -W / 2, W / 2, 0, 0.16, 0, 0.05, 0x6c6c68, S_WALL, 'FT');
  const door = (p, q, glow, k) => { const [a, b] = seg(p, q); Q.fbox(f, a - 0.07, b + 0.07, 0.02, 2.2, 0.01, 0.05, 0x26221e, S_PAINT, 'FLRT'); const c = (a + b) / 2; Q.glass(f, a, c, 0.1, 2.12, 0.06, 0x8a7a60, glow, k, rnd()); Q.glass(f, c, b, 0.1, 2.12, 0.06, 0x8a7a60, glow, k, rnd()); };
  const noren = (p, q) => { const [a, b] = seg(p, q), k = Math.max(2, Math.round((b - a) / 0.45)); for (let i = 0; i < k; i++) Q.fbox(f, a + ((b - a) * i) / k + 0.015, a + ((b - a) * (i + 1)) / k - 0.015, 1.5, 2.15, 0.2, 0.21, cloth, S_PAINT, 'FB', [_c.setHex(cloth).r * 0.35, _c.g * 0.35, _c.b * 0.35]); Q.fbox(f, a - 0.1, b + 0.1, 2.15, 2.19, 0.18, 0.23, 0x6a5138, S_PAINT, 'FBT'); };
  const lantern = (s, y, r = 0.19) => { const a = A(s); Q.fbox(f, a - r, a + r, y - r * 1.35, y + r * 1.35, 0.3 - r, 0.3 + r, 0xc4231c, S_RIBS, 'FBLRTD', [1.1, 0.16, 0.08]); };
  const glowAt = (s, y, e, k, range = 20) => lamps.push({ x: fX(f, A(s), 0.7), y, z: fZ(f, A(s), 0.7), colour: hexOf(e), neon: true, intensity: k, range, glare: 1.2 });
  if (kind === 'izakaya') {
    door(0.08, 0.42, WARM, 0.75); noren(0.05, 0.45);
    const [a, b] = seg(0.5, 0.95); Q.glass(f, a, b, 0.95, 2.05, 0.03, 0xb08a50, WARM, 0.6, rnd());
    Q.fbox(f, a - 0.05, b + 0.05, 0.85, 0.93, 0, 0.3, 0x6a5138, S_PAINT, 'FLRTD');
    const k = Math.max(2, Math.floor(span / 0.8)); for (let i = 0; i < k; i++) lantern((i + 0.5) / k, 2.5);
    glowAt(0.5, 2.1, [1.0, 0.55, 0.3], 60);
  } else if (kind === 'bar') {
    door(0.1, 0.36, neon, 0.35);
    const [a, b] = seg(0.55, 0.9); Q.fbox(f, a, b, 1.1, 1.9, 0.01, 0.12, 0x141418, S_PAINT, 'FLRTD', neon.map((v) => v * 0.5));
    boards.push({ x: fX(f, (a + b) / 2, 0.135), y: 1.5, z: fZ(f, (a + b) / 2, 0.135), yaw: f.yaw, w: (b - a) * 0.94, h: Math.min(0.72, ((b - a) * 0.94) / 2.9), kind: 'h' });
    glowAt(0.4, 1.9, neon, 55);
  } else if (kind === 'ramen' || kind === 'shop') {
    const sv = rnd();
    const [a, b] = seg(0.04, 0.66), e = kind === 'ramen' ? WARM : COOL;
    Q.quad([[fX(f, b, 0.04), 0.5, fZ(f, b, 0.04)], [fX(f, a, 0.04), 0.5, fZ(f, a, 0.04)], [fX(f, a, 0.04), 2.25, fZ(f, a, 0.04)], [fX(f, b, 0.04), 2.25, fZ(f, b, 0.04)]], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 0, 0], [0.62, 0.52, 0.38], e.map((v) => v * 0.8), 0, SURF.DISPLAY + 0.05 + 0.8 * roomSeed(kind === 'ramen' ? 'ramen' : ['books', 'konbini', 'clothes', 'pharmacy', 'cafe'][Math.floor(sv * 5)], Math.floor(sv * 64)));
    door(0.72, 0.96, e, 0.7);
    if (kind === 'ramen') noren(0.7, 0.98);
    Q.fbox(f, w0, w1, 2.4, 2.46, 0, 0.9, cloth, S_SLATS, 'FLRTD');                            // the awning
    glowAt(0.4, 2.0, e, 70, 24);
  } else if (kind === 'house') {
    door(0.12, 0.34, null, 0); const [a, b] = seg(0.52, 0.9); Q.glass(f, a, b, 1.0, 2.1, 0.02, 0x2a333b, rnd() < 0.5 ? WARM : null, 0.3, rnd());
    Q.fbox(f, a, b, 0.98, 2.12, 0.08, 0.1, 0x9a9f9f, S_RIBS, 'F');                             // the shutter-box lattice in front of the glass
    const [c, d] = seg(0.4, 0.46); Q.fbox(f, c, d, 1.2, 1.7, 0, 0.12, 0xb8bcbc, S_PAINT, 'FLRT');   // the meter
  } else {
    const [a, b] = seg(0.03, 0.97); Q.fbox(f, a, b, 0.05, 2.4, 0.0, 0.03, pick([0x9aa0a2, 0x7f8a8c, 0xa39e8e, 0x5f6f78]), S_RIBS, 'F'); Q.fbox(f, a, b, 2.4, 2.72, 0, 0.3, 0x8a8f92, S_PAINT, 'FLRTD');
  }

  // ---- the signs: a board over the shop, a lightbox out over the lane, one more up the wall
  if (kind !== 'house') {
    const bw = Math.min(span, 3.4) * 0.9, bh = Math.max(0.42, Math.min(0.62, bw / 4.2));
    if (bw / bh >= 2.8 && kind !== 'izakaya') { Q.fbox(f, -bw / 2 - 0.05, bw / 2 + 0.05, G + 0.06, G + 0.16 + bh, 0.0, 0.16, 0x1b1c20, S_PAINT, 'FLRTD', lit ? [0.25, 0.25, 0.25] : null); boards.push({ x: hw + 0.175, y: G + 0.11 + bh / 2, z: 0, yaw: f.yaw, w: bw, h: bh, kind: 'h' }); }
    if (n > 1 && rnd() < 0.72) {
      const pw = 0.56, sh = Math.min(H - G - 0.5, 1.7 + rnd() * 1.1), zc = (rnd() < 0.5 ? -1 : 1) * (hd - 0.35), y = G + 0.9 + sh / 2 + rnd() * Math.max(0, H - G - sh - 1.0), c = pick(NEON);
      if (y + sh / 2 < H + 0.3) {
        Q.box(hw + 0.12, hw + 0.12 + pw + 0.1, y - sh / 2 - 0.05, y + sh / 2 + 0.05, zc - 0.1, zc + 0.1, 0x17181c, S_PAINT, 'XZzYy', c.map((v) => v * 0.8), rnd() < 0.12 ? 0.5 + rnd() * 6 : 0);
        Q.box(hw, hw + 0.13, y + sh / 2 - 0.3, y + sh / 2 - 0.24, zc - 0.03, zc + 0.03, 0x4a4d52, S_PAINT, 'ZzYy');
        for (const s of [-1, 1]) boards.push({ x: hw + 0.17 + pw / 2, y, z: zc + s * 0.115, yaw: s > 0 ? 0 : Math.PI, w: pw, h: Math.min(sh, pw * 5.2), vertical: true, kind: 'v' });
      }
    }
  }
  const geo = Q.build();
  wallFinish(geo, rnd() < 0.35 ? 0.45 + rnd() * 0.4 : 0.05 + rnd() * 0.38);
  geo.computeBoundingSphere();
  return { geo, boards, lamps, height: top, floors: n, tris: geo.index.count / 3, type: 'lane-' + kind, style: { kind } };
}

/* ------------------------------------------------------------ the lane itself */
export const LANE_Y = KERB_H + 0.02, POLE = 11;
const POLE_R = 0.17;
/**
 * One block's lanes. `lanes` are tokyoPlan.js records; `inWall(x, z, pad)` is
 * frontage.js inBuilding; `offRoad(x, z)` the tarmac depth.
 *   road    { pos, nor, uv, lane }  the asphalt, for the road material
 *   parts   painted geometry for the Tokyo mesh, in the world
 *   counts  how many of each thing, for the table in the doc
 *   lines   wire segments; heads: lamps for the light pool; solids: poles and machines
 */
export function buildLanes(lanes, { inWall, offRoad, seed = 1 }) {
  const rnd = mulberry32((seed * 3266489917) >>> 0), pick = (a) => a[Math.floor(rnd() * a.length)];
  const road = { pos: [], nor: [], uv: [], lane: [] }, Q = new Quads(), lines = [], heads = [], solids = [], boards = [], things = [], counts = {}, tally = (k) => { counts[k] = (counts[k] ?? 0) + 1; };
  const flat = (c, hex, y, surf = S_PAINT) => { _c.setHex(hex); const q = c.map((p) => [p[0], y, p[1]]); Q.quad(q, q.map((p) => [p[0], -p[2]]), [0, 1, 0], [_c.r, _c.g, _c.b], null, 0, surf); };
  for (const l of lanes) {
    const dx = l.bx - l.ax, dz = l.bz - l.az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux, h = l.half;
    const at = (t, o) => [l.ax + ux * t + nx * o, l.az + uz * t + nz * o];
    const strip = (t0, t1, o0, o1, hex, dy = 0.012, surf) => flat([at(t0, o0), at(t1, o0), at(t1, o1), at(t0, o1)], hex, LANE_Y + dy, surf);
    const quad = (c, v) => {   // c: four [x, y, z] corners, t0/-h t1/-h t1/+h t0/+h
      const e1 = [c[1][0] - c[0][0], c[1][2] - c[0][2]], e2 = [c[2][0] - c[0][0], c[2][2] - c[0][2]], up = e1[1] * e2[0] - e1[0] * e2[1] > 0, o = up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const i of o) { road.pos.push(...c[i]); road.nor.push(0, 1, 0); road.uv.push(v[i < 1 || i > 2 ? 0 : 1], i < 2 ? 0 : (2 * h) / 18.4); road.lane.push(i < 2 ? 0 : 1, h); }
    };
    const P = (t, o, y) => { const [x, z] = at(t, o); return [x, y, z]; };
    const a = l.ends[0] === null ? 0 : 0.02, b = l.ends[1] === null ? L : L - 0.02;
    quad([P(a, -h, LANE_Y), P(b, -h, LANE_Y), P(b, h, LANE_Y), P(a, h, LANE_Y)], [0, L / 18.4]);
    // the dropped kerb: a ramp out to the road, over the kerb face the wheels climb
    for (const e of [0, 1]) if (l.ends[e] !== null) { const t0 = e ? L - 0.02 : 0.02, t1 = e ? L + 0.5 : -0.5; quad(e ? [P(t0, -h, LANE_Y), P(t1, -h, 0.012), P(t1, h, 0.012), P(t0, h, LANE_Y)] : [P(t1, -h, 0.012), P(t0, -h, LANE_Y), P(t0, h, LANE_Y), P(t1, h, 0.012)], [0, 0.03]); }

    const m0 = l.ends[0] ?? 0, m1 = L - (l.ends[1] ?? 0), mall = l.kind === 'mall';
    // ---- on the ground
    if (mall) {
      strip(m0, m1, -h + 0.45, h - 0.45, 0x8a8278, 0.012, S_WALL);
      for (let t = m0 + 2; t < m1; t += 4) strip(t, Math.min(m1, t + 0.4), -h + 0.45, h - 0.45, 0x6f665e, 0.016);   // the paved street of a shopping lane: block, with a darker course every 4 m
      for (const s of [-1, 1]) strip(m0, m1, s * (h - 0.45), s * (h - 0.12), 0x5f6162);
    } else {
      /* The walking edge a lane has instead of a pavement: a green strip and a
         white line, on one side; a plain white line on the other. */
      const g = l.block % 2 ? 1 : -1, wide = l.kind === 'cut' ? 0.75 : 1.05;
      strip(m0, m1, g * (h - 0.32), g * (h - wide), 0x3f7d5a); strip(m0, m1, g * (h - wide), g * (h - wide - 0.14), 0xdadad2, 0.016);
      strip(m0, m1, -g * (h - 0.5), -g * (h - 0.62), 0xd2d2ca, 0.016);
      for (const s of [-1, 1]) strip(m0, m1, s * (h - 0.3), s * h, 0x8c8c86);                                                   // the concrete gutter
    }
    for (let t = m0 + 6 + rnd() * 6; t < m1 - 3; t += 11 + rnd() * 9) {   // covers and grates, patches of newer asphalt
      const r = rnd(), o = (rnd() - 0.5) * h;
      if (r < 0.4) { const [x, z] = at(t, o), c = []; for (let k = 0; k < 8; k++) c.push([x + Math.cos((k * Math.PI) / 4) * 0.31, z + Math.sin((k * Math.PI) / 4) * 0.31]); for (const q of [[0, 1, 2, 3], [0, 3, 4, 7], [4, 5, 6, 7]]) flat(q.map((i) => c[i]), 0x4b4a47, LANE_Y + 0.016, S_RIBS); }
      else if (r < 0.7) strip(t, t + 0.6, h - 0.32, h - 0.02, 0x3c3d3e, 0.018);
      else if (!mall) strip(t, t + 1.5 + rnd() * 3, o - 0.45, o + 0.45, 0x34363a, 0.008);
    }
    // ---- 止まれ and the stop line where it comes out (you keep right here: the paint is on the right of whoever is leaving)
    if (!mall) for (const e of [0, 1]) {
      if (l.ends[e] === null) continue;
      const dir = e ? 1 : -1, T = e ? m1 : m0, across = (t, o) => at(T - dir * t, dir * o);      // t metres back from the building line, o to the right of the leaving driver
      flat([across(0.1, 0.05), across(0.1, h - 0.4), across(0.5, h - 0.4), across(0.5, 0.05)], 0xe2e2da, LANE_Y + 0.02);
      tomare((x0, y0, x1, y1, w) => {
        const ddx = x1 - x0, ddy = y1 - y0, dl = Math.hypot(ddx, ddy) || 1, px = (-ddy / dl) * (w / 2), py = (ddx / dl) * (w / 2);
        flat([across(y0 + py, x0 + px), across(y1 + py, x1 + px), across(y1 - py, x1 - px), across(y0 - py, x0 - px)], 0xe2e2da, LANE_Y + 0.02);
      }, 0.12, h - 1.2);
    }

    // ---- what stands along it: poles every 25 m or so on one side, wires between them, a lamp on each
    const side = l.block % 2 ? -1 : 1, off = h - 0.32;
    let prev = null;
    for (let t = m0 + 4 + rnd() * 5; t < m1 - 1.5; t += 21 + rnd() * 8) {
      const [x, z] = at(t, side * off);
      if (offRoad(x, z) < 0.6) continue;
      tally('pole');
      pole(Q, x, z, nx * side, nz * side, ux, uz, rnd, l.kind !== 'cut' && rnd() < 0.55);
      solids.push({ x, z, yaw: 0, offsets: [0], radius: 0.2, reach: 0.6, tag: 'prop' });
      const lx = x - nx * side * 0.95, lz = z - nz * side * 0.95;
      heads.push({ x: lx, y: KERB_H + 5.05, z: lz, colour: 0xdfe8ff, intensity: 70, range: 22, glare: 1.4 });
      const tops = [[0, 10.5], [-0.75, 9.9], [0.75, 9.9], [0, 9.9], [0, 8.2], [0.18, 7.3], [-0.16, 6.5]].map(([o, y]) => [x + nx * o, KERB_H + y, z + nz * o]);
      if (prev) tops.forEach((p, i) => sag(lines, prev[i], p, i < 4 ? 0.45 : 0.75));
      // the drops to the houses either side
      for (let k = 0; k < 4; k++) { const s = k < 2 ? side : -side, [ex, ez] = at(t + (rnd() - 0.5) * 13, s * (h + 0.05)); sag(lines, tops[4 + (k % 3)], [ex, KERB_H + 5.2 + rnd() * 2.2, ez], 0.3); }
      prev = tops;
    }
    // ---- and the clutter, against the walls
    const spots = [];
    const put = (t, s, r) => { if (t < m0 + r || t > m1 - r) return null; if (spots.some((q) => q.s === s && Math.abs(q.t - t) < q.r + r)) return null; const [x, z] = at(t, s * (h - 0.42)); if (!inWall(...at(t, s * (h + 0.9)), 0) || heads.some((q) => Math.hypot(q.x - x, q.z - z) < r + 0.7)) return null; spots.push({ t, s, r }); return [x, z]; };
    // what lies there is something to walk round: its own size against the wall (along the lane, across it, height)
    const solidThing = (p, w, d, top) => things.push({ x: p[0], z: p[1], angle: Math.atan2(uz, ux), hw: w / 2, hd: d / 2, top: LANE_Y + top, thing: 'lane' });
    const box = (x, z, u, o, y0, w, d, tall, hex, surf = S_PAINT, emit = null, mask = 'FLRTB') => orient(Q, x + ux * u + nx * o, z + uz * u + nz * o, ux, uz, nx, nz, w, d, y0, tall, hex, surf, emit, mask);
    for (let t = m0 + 1; t < m1 - 1; t += 1.6 + rnd() * (mall ? 3.6 : 2.2)) {
      const s = rnd() < 0.5 ? 1 : -1, r = rnd(), y = LANE_Y;
      if (r < 0.1) {   // a vending machine, its face to the lane, lit day and night
        const p = put(t, s, 0.62); if (!p) continue;
        tally('vending machine'); const [x, z] = p, body = pick([0xd9dcdc, 0xb3282d, 0x24559c, 0xe6e4dc]), o = s * 0.05;
        box(x, z, 0, o, y, 1.0, 0.68, 1.83, body);
        const fx = x + nx * (o - s * 0.345), fz = z + nz * (o - s * 0.345), n = [-nx * s, 0, -nz * s];
        // the machine's painted face (shopRooms.js): cans in rows, buttons, the slot -- one quad for what was two
        const [u0, v0, u1, v1] = wallUV(rnd() < 0.5 ? 'vendA' : 'vendB'), flipU = (ux * n[2] - uz * n[0]) < 0;
        Q.quad([[-0.46, 0.03], [0.46, 0.03], [0.46, 1.8], [-0.46, 1.8]].map(([u, yy]) => [fx + ux * u + n[0] * 0.008, y + yy, fz + uz * u + n[2] * 0.008]), flipU ? [[u1, v0], [u0, v0], [u0, v1], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], n, [1, 1, 1], [0.6, 0.65, 0.68], 0, SURF.PICTURE + 0.05);
        solids.push({ x: x + nx * o, z: z + nz * o, yaw: 0, offsets: [0], radius: 0.46, reach: 0.8, tag: 'prop' });
        heads.push({ x: fx + n[0] * 0.5, y: y + 1.3, z: fz + n[2] * 0.5, colour: 0xdfeeff, intensity: 45, range: 14, glare: 0.9 });
      } else if (r < 0.32) {   // plants: polystyrene troughs, pots, whatever grows
        const p = put(t, s, 0.6); if (!p) continue;
        tally('plants'); solidThing(p, 1.05, 0.4, 0.5); for (let k = 0; k < 3; k++) { const u = (k - 1) * 0.36, g = 0.25 + rnd() * 0.5; box(p[0], p[1], u, s * 0.12, y, 0.28, 0.26, 0.24, pick([0xb5653c, 0xe4e4de, 0x7a5a48, 0x5e6a70])); box(p[0], p[1], u, s * 0.12, y + 0.22, 0.32, 0.3, g, pick([0x3f6b34, 0x4f7a3a, 0x2f5a30, 0x5d7f3f])); }
      } else if (r < 0.48) {   // beer crates
        const p = put(t, s, 0.5); if (!p) continue;
        tally('crates'); solidThing(p, 0.6, 0.45, 0.6); const c = pick([0xd8b21c, 0xb3282d, 0x2f62ad, 0xd07a22]), k = 1 + Math.floor(rnd() * 4);
        for (let i = 0; i < k; i++) box(p[0], p[1], -0.2 + (rnd() - 0.5) * 0.04, s * 0.06, y + i * 0.31, 0.44, 0.36, 0.3, c, S_RIBS);
        if (rnd() < 0.6) box(p[0], p[1], 0.28, s * 0.06, y, 0.44, 0.36, 0.3, c, S_RIBS);
      } else if (r < 0.6) {   // bins
        const p = put(t, s, 0.5); if (!p) continue;
        tally('bins'); solidThing(p, 0.95, 0.5, 0.68); for (const u of [-0.24, 0.26]) { box(p[0], p[1], u, s * 0.08, y, 0.4, 0.4, 0.62, 0x4f86a8); box(p[0], p[1], u, s * 0.08, y + 0.62, 0.44, 0.44, 0.06, 0x3b6d8b); }
      } else if (r < 0.72) {   // a condenser on the ground, its pipe up the wall
        const p = put(t, s, 0.5); if (!p) continue;
        tally('condenser'); solidThing(p, 0.85, 0.5, 0.68); box(p[0], p[1], 0, s * 0.18, y + 0.08, 0.8, 0.3, 0.6, 0xc9cccb, S_RIBS); box(p[0], p[1], 0.36, s * 0.34, y, 0.07, 0.07, 2.6, 0xd6d2c6);
      } else if (r < 0.83) {   // a board on legs, lit from inside
        const p = put(t, s, 0.4); if (!p) continue;
        tally('sign on the ground'); solidThing(p, 0.3, 0.55, 1.1); const c = pick(NEON); box(p[0], p[1], 0, -s * 0.02, y + 0.12, 0.12, 0.5, 1.0, 0xe8e6de, S_PAINT, c.map((v) => v * 0.45)); box(p[0], p[1], 0, -s * 0.02, y, 0.3, 0.46, 0.12, 0x33363a);
        for (const e of [-1, 1]) boards.push({ x: p[0] + ux * e * 0.066 - nx * s * 0.02, y: y + 0.62, z: p[1] + uz * e * 0.066 - nz * s * 0.02, yaw: Math.atan2(ux * e, uz * e), w: 0.4, h: 0.94, vertical: true, kind: 'v' });
      } else if (r < 0.9 && !mall) {   // cones: nobody parks here
        const p = put(t, s, 0.3); if (!p) continue;
        tally('cone'); solidThing(p, 0.3, 0.3, 0.65); box(p[0], p[1], 0, 0, y, 0.34, 0.34, 0.04, 0xc8401c); cone(Q, p[0], p[1], y + 0.04, 0.12, 0.64, 0xd8481e);
      }
    }
  }
  return { road, parts: Q.n ? [Q.build()] : [], lines, heads, solids, boards, things, counts };
}

/** The three letters 止まれ as strokes: x to the right of the reader, y back from the stop line, laid out from x0 to x1. The far end is the top. */
function tomare(stroke, x0, x1) {
  const W = Math.min(x1 - x0, 1.7), cx = (x0 + x1) / 2, w = 0.15;
  const G3 = [
    // 止
    [[0.5, 0, 0.5, 1], [0.5, 0.42, 0.88, 0.42], [0.18, 0.4, 0.18, 1], [0, 1, 1, 1]],
    // ま
    [[0.08, 0.2, 0.92, 0.2], [0.14, 0.44, 0.86, 0.44], [0.55, 0, 0.55, 0.86], [0.55, 0.86, 0.2, 1], [0.2, 1, 0.12, 0.8], [0.12, 0.8, 0.55, 0.74], [0.55, 0.74, 0.95, 0.96]],
    // れ
    [[0.22, 0, 0.22, 1], [0.02, 0.28, 0.4, 0.28], [0.4, 0.28, 0.04, 0.8], [0.3, 0.55, 0.62, 0.26], [0.62, 0.26, 0.7, 0.4], [0.7, 0.4, 0.62, 0.9], [0.62, 0.9, 0.78, 1], [0.78, 1, 1, 0.82]],
  ];
  G3.forEach((g, i) => {
    const y = 1.3 + i * 2.05;                                      // written downwards, as in Japan: 止 is the far one, by the stop line
    for (const [ax, ay, bx, by] of g) stroke(cx - W / 2 + ax * W, y + ay * 1.65, cx - W / 2 + bx * W, y + by * 1.65, w);
  });
}
const sag = (out, a, b, d) => {
  const N = 4;
  for (let i = 0; i < N; i++) for (const t of [i / N, (i + 1) / N]) out.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - d * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t);
};
/** A box turned to the lane: `w` along it, `d` across, standing at y0. */
function orient(Q, x, z, ux, uz, nx, nz, w, d, y0, tall, hex, surf = S_PAINT, emit = null, mask = 'FBLRT') {
  _c.setHex(hex); const rgb = [_c.r, _c.g, _c.b], a = w / 2, b = d / 2, P = (u, o, y) => [x + ux * u + nx * o, y, z + uz * u + nz * o];
  const up = [[0, 0], [w, 0], [w, tall], [0, tall]], sd = [[0, 0], [d, 0], [d, tall], [0, tall]], y1 = y0 + tall;
  if (mask.includes('F')) Q.quad([P(-a, -b, y0), P(a, -b, y0), P(a, -b, y1), P(-a, -b, y1)], up, [-nx, 0, -nz], rgb, emit, 0, surf);
  if (mask.includes('B')) Q.quad([P(-a, b, y0), P(a, b, y0), P(a, b, y1), P(-a, b, y1)], up, [nx, 0, nz], rgb, emit, 0, surf);
  if (mask.includes('L')) Q.quad([P(-a, -b, y0), P(-a, b, y0), P(-a, b, y1), P(-a, -b, y1)], sd, [-ux, 0, -uz], rgb, emit, 0, surf);
  if (mask.includes('R')) Q.quad([P(a, -b, y0), P(a, b, y0), P(a, b, y1), P(a, -b, y1)], sd, [ux, 0, uz], rgb, emit, 0, surf);
  if (mask.includes('T')) Q.quad([P(-a, -b, y1), P(a, -b, y1), P(a, b, y1), P(-a, b, y1)], [[0, 0], [w, 0], [w, d], [0, d]], [0, 1, 0], rgb, emit, 0, surf);
}
function tube(Q, x, z, y0, y1, r0, r1, hex, seg = 6, surf = S_PAINT) {
  _c.setHex(hex); const rgb = [_c.r, _c.g, _c.b];
  for (let i = 0; i < seg; i++) {
    const a = (i * 2 * Math.PI) / seg, b = ((i + 1) * 2 * Math.PI) / seg, m = (a + b) / 2;
    Q.quad([[x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0], [x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1], [x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1]],
      [[(i * r0 * 6.28) / seg, 0], [((i + 1) * r0 * 6.28) / seg, 0], [((i + 1) * r0 * 6.28) / seg, y1 - y0], [(i * r0 * 6.28) / seg, y1 - y0]], [Math.cos(m), 0, Math.sin(m)], rgb, null, 0, surf);
  }
}
const cone = (Q, x, z, y, r, h, hex) => { tube(Q, x, z, y, y + h * 0.45, r, r * 0.62, hex, 6); tube(Q, x, z, y + h * 0.45, y + h * 0.7, r * 0.62, r * 0.42, 0xeeeeea, 6); tube(Q, x, z, y + h * 0.7, y + h, r * 0.42, r * 0.2, hex, 6); };
/** A concrete pole: arms, insulators, on some a transformer; the yellow and black sleeve at its foot, a plate, and the lane's lamp. (nx, nz) is towards the wall. */
function pole(Q, x, z, nx, nz, ux, uz, rnd, transformer) {
  const y = KERB_H, arm = (yy, w) => orient(Q, x, z, nx, nz, ux, uz, w, 0.09, y + yy, 0.09, 0x5c6063, S_PAINT, null, 'FBLRT');
  tube(Q, x, z, y, y + POLE, POLE_R, 0.11, 0x8d8c86, 8, S_WALL);
  tube(Q, x, z, y + 0.35, y + 1.55, POLE_R + 0.012, POLE_R + 0.004, 0xd9b019, 8, S_RIBS);
  arm(9.8, 1.9); arm(8.1, 0.9);
  for (const o of [-0.75, 0, 0.75]) tube(Q, x + nx * o, z + nz * o, y + 9.88, y + 10.02, 0.05, 0.04, 0xe6e4da, 5);
  if (transformer) for (const s of [-1, 1]) { tube(Q, x + ux * 0.42 * s, z + uz * 0.42 * s, y + 7.35, y + 8.3, 0.27, 0.27, 0x9ba0a0, 8); orient(Q, x + ux * 0.42 * s, z + uz * 0.42 * s, ux, uz, nx, nz, 0.38, 0.38, y + 8.28, 0.03, 0x9ba0a0, S_PAINT, null, 'T'); }
  // the block's name plate, then the lamp on its bracket, over the lane
  orient(Q, x - nx * 0.18, z - nz * 0.18, ux, uz, nx, nz, 0.16, 0.02, y + 1.8, 0.7, 0x1f7a4a);
  orient(Q, x - nx * 0.5, z - nz * 0.5, nx, nz, ux, uz, 0.9, 0.05, y + 5.2, 0.05, 0x7a7d80, S_PAINT, null, 'FBLRT');
  orient(Q, x - nx * 0.95, z - nz * 0.95, nx, nz, ux, uz, 0.42, 0.2, y + 5.1, 0.12, 0xe8ecec, S_PAINT, [1.5, 1.6, 1.75], 'FBLRT');
}

/**
 * The pavement of a street that was narrowed (district.js #narrowTokyo): the
 * yellow line of raised blocks a blind person follows, and white pipe rails at
 * the kerb between the lane mouths and the crossings. `segments` are road
 * segments with `narrow`; `clear(x, z, pad)` false where something must stay
 * open. Returns { parts, boxes }: boxes are solid, 0.85 m high.
 */
export const TACTILE = 2.9, RAIL_OUT = 0.4, RAIL_TOP = 0.82;
export function buildKerbside(segments, { trim, clear, pieces }) {
  const Q = new Quads(), boxes = [];
  const flat = (c, hex, y, surf) => { _c.setHex(hex); const q = c.map((p) => [p[0], y, p[1]]); Q.quad(q, q.map((p) => [p[0], -p[2]]), [0, 1, 0], [_c.r, _c.g, _c.b], null, 0, surf); };
  for (const s of segments) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    if (L < 40) continue;
    const at = (t, o) => [s.ax + ux * t + nx * o, s.az + uz * t + nz * o], has = (t) => !pieces?.(s) || pieces(s).some(([a, b]) => t >= a && t < b);
    for (const side of [-1, 1]) {
      let from = null;
      const lay = (t) => { if (from !== null && t - from > 1) flat([at(from, side * (s.half + TACTILE - 0.15)), at(t, side * (s.half + TACTILE - 0.15)), at(t, side * (s.half + TACTILE + 0.15)), at(from, side * (s.half + TACTILE + 0.15))], 0xd9ae1e, KERB_H + 0.012, S_SLATS); from = null; };
      for (let t = trim; t < L - trim; t += 1.5) { const [x, z] = at(t, side * (s.half + TACTILE)); if (has(t) && clear(x, z, 0.3)) { if (from === null) from = t; } else lay(t); }
      lay(L - trim);
      const r = mulberry32(Math.floor(Math.abs(s.ax * 7.3 + s.az * 3.1 + side * 11)) >>> 0);
      for (let t = trim + 5 + r() * 6; t < L - trim - 10;) {
        const n = 3 + Math.floor(r() * 4), len = n * 2, mid = t + len / 2;
        let ok = r() < 0.72 && has(mid);
        for (let q = -1; ok && q <= len + 1; q += 1) ok = clear(...at(t + q, side * (s.half + RAIL_OUT)), 1.2);
        if (ok) {
          const [x, z] = at(mid, side * (s.half + RAIL_OUT)), W = 0xe9ebea;
          for (const y of [RAIL_TOP - 0.05, 0.5, 0.24]) orient(Q, x, z, ux, uz, nx, nz, len, 0.05, KERB_H + y, 0.05, W, S_PAINT, null, 'FBT');
          for (let k = 0; k <= n; k++) { const [px, pz] = at(t + k * 2, side * (s.half + RAIL_OUT)); orient(Q, px, pz, ux, uz, nx, nz, 0.06, 0.06, KERB_H, RAIL_TOP, W, S_PAINT, null, 'FBLRT'); }
          boxes.push({ x, z, angle: Math.atan2(uz, ux), hw: len / 2 + 0.05, hd: 0.06, height: RAIL_TOP, district: 'LITTLE TOKYO', art: true, rail: true });
        }
        t += len + 3 + r() * 9;
      }
    }
  }
  return { parts: Q.n ? [Q.build()] : [], boxes };
}
