import { mulberry32 } from '../core/rng.js';

/**
 * How Little Tokyo's blocks are cut up (2026-12-22, docs/REF-TOKYO-STREETS.md;
 * Arun: "read a real map from Tokyo streets, understand things, try
 * replicating"). Pure: no three, no DOM; test/tokyoPlan.test.js.
 *
 * Measured in Shibuya and Shimokitazawa: a plot is about 10 m wide and 12 m
 * deep, the next one stands 0.6 m away, the back of a block is reached by
 * lanes 4 to 8 m wide with no pavement, and a building is as tall as its street
 * is wide lets it be. Ours were 112 x 82 m blocks with a ring of 10-27 m plots
 * round an empty middle. Here each block gets one lane right through it, two
 * short ones off that (T junctions, one to each long side), a row of plots on
 * every street and a row of small ones on every lane.
 *
 * NOT a copy of any real place: the numbers are what we took, the plan is ours.
 *
 * A plot is an ordinary footprint (x, y = min corner, block-local) plus
 *   plan   'street' | 'lane'
 *   face   the side its front is on: 0 -y, 1 +y, 2 -x, 3 +x
 *   planH  metres; districtWorld plotHeight() reads it
 *   blind  sides with another wall against them, the same codes: nothing there is ever seen
 * A lane is { ax, az, bx, bz, half, kind, block, ends: [m, m] } in the world.
 * `ends` is how far the building line is from that end when it opens on a
 * street (the pavement it crosses), or null where it meets another lane.
 * Lanes are NOT road segments: no traffic, and tarmacDepth does not know them.
 * They lie at pavement height; ask district.laneAt(x, z).
 */

/** What we take from the measurements. Metres. */
export const TOKYO_STREET_W = 18;            // a side street's carriageway: was 26 (district.js narrows them)
export const LANE_W = 5, CUT_W = 4.2, MALL_W = 7.4;
const LEAVE = new Set([292, 294, 297, 309, 310, 313]);        // parks, vacant lots, the garage
const MALL = 306;                                             // the pedestrian street off the scramble
const FIXED_V = { 301: 0, 306: 0 };
const SIDE_YAW = [Math.PI / 2, -Math.PI / 2, Math.PI, 0];     // turns a +X front onto side 0..3
export const faceRotation = (face) => SIDE_YAW[face];

/**
 * Ground inside a block that is already taken: the shops you can rob
 * (world/stores.js STORES) and the station's strip (world/railPlan.js). Held
 * together with those files by the test.
 */
export const RESERVED = {
  311: [{ x: 9, y: -32.5, hw: 7.4, hd: 5.6 }],
  312: [{ x: -25, y: -32.5, hw: 7.4, hd: 5.6 }],
  307: [{ x: 47.5, y: 18, hw: 5.6, hd: 7.4 }],
};
const STATION = { block: 300, strip: 11.2 };
/** The viaduct's legs, along the south pavement of these blocks (block-local x of rail u = 0). */
const RAIL_U0 = { 299: 69, 301: -207, 302: -345 };

/** `district` needs data.blocks, buildingsByBlock and tarmacDepth. Rewrites the plots in place and returns the lanes. */
export function planTokyo(district, bents = []) {
  const lanes = [];
  const near = district.shibuya?.node ?? { x: 2354, y: 1456 };
  const gone = new Set();
  for (const bl of district.data.blocks) {
    if (bl.district !== 'LITTLE TOKYO' || LEAVE.has(bl.id) || !['row', 'mid', 'tower'].includes(bl.type)) continue;
    const list = district.buildingsByBlock.get(bl.id);
    if (!list) continue;
    const heroes = list.filter((g) => g.hero);
    for (const g of list) if (!g.hero) gone.add(g);
    list.length = 0; list.push(...heroes);
    planBlock(district, bl, list, lanes, near, bents);
  }
  district.data.buildings = district.data.buildings.filter((g) => !gone.has(g));
  return lanes;
}

function planBlock(district, bl, list, lanes, near, bents) {
  const rnd = mulberry32((bl.id * 2654435761) >>> 0);
  const ca = Math.cos(bl.angle || 0), sa = Math.sin(bl.angle || 0);
  const W = (u, v) => [bl.x + u * ca - v * sa, bl.y + u * sa + v * ca];
  const depth = (u, v) => district.tarmacDepth(...W(u, v));
  const hu = bl.w / 2, hv = bl.h / 2;
  const taken = [...list.map((g) => ({ x0: g.x - 0.5, x1: g.x + g.w + 0.5, y0: g.y - 0.5, y1: g.y + g.d + 0.5 })),
    ...(RESERVED[bl.id] ?? []).map((s) => ({ x0: s.x - s.hw - 0.6, x1: s.x + s.hw + 0.6, y0: s.y - s.hd - 0.6, y1: s.y + s.hd + 0.6 }))];
  const hits = (x0, x1, y0, y1) => taken.some((t) => x0 < t.x1 && x1 > t.x0 && y0 < t.y1 && y1 > t.y0);

  // the building line on each side: at the block's edge where the street has a pavement of its own, set back where the kerb IS the edge
  const inset = [0, 1, 2, 3].map((side) => {
    let d = Infinity;
    for (const k of [-0.6, -0.3, 0, 0.3, 0.6]) d = Math.min(d, side < 2 ? depth(k * hu, side ? hv : -hv) : depth(side === 3 ? hu : -hu, k * hv));
    return Math.min(4, Math.max(0.15, 3.3 - d));
  });
  if (bl.id === STATION.block) inset[1] = STATION.strip;
  const x0 = -hu + inset[2], x1 = hu - inset[3], y0 = -hv + inset[0], y1 = hv - inset[1];

  // the lane through the middle, then one to each long side
  const w = bl.id === MALL ? MALL_W : LANE_W + rnd() * 0.8, half = w / 2;
  let v = FIXED_V[bl.id] ?? null;
  for (let i = 0; v === null && i < 60; i++) { const c = (rnd() - 0.5) * (6 + i * 0.3); if (!hits(-hu, hu, c - half - 0.3, c + half + 0.3)) v = c; }
  if (v === null) v = 0;
  const out = (u, w2, du, dv) => { let o = 0; while (o > -16 && depth(u + du * o, w2 + dv * o) < -0.02) o -= 0.05; while (o < 9 && depth(u + du * o, w2 + dv * o) > 0.02) o += 0.05; return o; };   // back where a road cuts into the block
  const lane = (u0, v0, u1, v1, h, kind, e0, e1) => {
    // out over the pavement to the kerb, wherever it opens on a street
    const L = Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) / L, dv = (v1 - v0) / L, ends = [null, null];
    if (e0 !== null) { const o = out(u0, v0, -du, -dv); if (o < 9) { u0 -= du * o; v0 -= dv * o; ends[0] = Math.max(0.6, o + e0); } }
    if (e1 !== null) { const o = out(u1, v1, du, dv); if (o < 9) { u1 += du * o; v1 += dv * o; ends[1] = Math.max(0.6, o + e1); } }
    const [ax, az] = W(u0, v0), [bx, bz] = W(u1, v1);
    lanes.push({ ax, az, bx, bz, half: h, kind, block: bl.id, ends });
  };
  lane(-hu, v, hu, v, half, bl.id === MALL ? 'mall' : 'lane', inset[2], inset[3]);
  const cutHalf = CUT_W / 2, cuts = [null, null];
  const legs = (bents.length && bl.id in RAIL_U0) ? bents.map((b) => b + RAIL_U0[bl.id]) : [];
  for (const side of [0, 1]) {
    if (side === 1 && bl.id === STATION.block) continue;
    const a = side ? v + half : -hv, b = side ? hv : v - half;
    for (let i = 0; i < 80 && cuts[side] === null; i++) {
      const c = (side ? 1 : -1) * (rnd() < 0.5 ? 1 : -1) * (7 + rnd() * 24);
      if (hits(c - cutHalf - 0.3, c + cutHalf + 0.3, a, b)) continue;
      if (side === 1 && legs.some((l) => Math.abs(l - c) < cutHalf + 1.6)) continue;
      if (side === 1 && cuts[0] !== null && Math.abs(cuts[0] - c) < 14) continue;      // never a crossroads: a lane you can see right through is not one
      cuts[side] = c;
    }
    if (cuts[side] === null) continue;
    if (side) lane(cuts[1], v + half, cuts[1], hv, cutHalf, 'cut', null, inset[1]);
    else lane(cuts[0], -hv, cuts[0], v - half, cutHalf, 'cut', inset[0], null);
  }

  // ---- the plots
  const R = (g) => ({ x: g.x + g.w / 2, y: g.y + g.d / 2 });
  const add = (px0, px1, py0, py1, face, plan, corner) => {
    // a street that is not quite square to its block takes the corner off a plot: step back until it stands clear
    const wet = (x, y) => depth(x, y) < 0.3;
    for (let i = 0; i < 12 && px1 - px0 > 3 && py1 - py0 > 3; i++) {
      const my = (py0 + py1) / 2, mx = (px0 + px1) / 2, W0 = wet(px0, py0) || wet(px0, my) || wet(px0, py1), W1 = wet(px1, py0) || wet(px1, my) || wet(px1, py1), H0 = wet(px0, py0) || wet(mx, py0) || wet(px1, py0), H1 = wet(px0, py1) || wet(mx, py1) || wet(px1, py1);
      if (!W0 && !W1 && !H0 && !H1) break;
      if (wet(px0, my)) px0 += 0.5; else if (wet(px1, my)) px1 -= 0.5; else if (wet(mx, py0)) py0 += 0.5; else if (wet(mx, py1)) py1 -= 0.5;
      else if (face === 0) py0 += 0.5; else if (face === 1) py1 -= 0.5; else if (W0) px0 += 0.5; else px1 -= 0.5;
      if (i === 11) return;
    }
    if (px1 - px0 < 3.2 || py1 - py0 < 3.2 || hits(px0, px1, py0, py1)) return;
    const g = { blockId: bl.id, block: [bl.x, bl.y], angle: bl.angle, x: px0, y: py0, w: px1 - px0, d: py1 - py0, type: bl.type, infill: true, plan, face };
    const c = R(g), [wx, wz] = W(c.x, c.y), far = Math.hypot(wx - near.x, wz - near.y);
    const r = rnd(), front = face < 2 ? g.w : g.d;
    if (plan === 'lane') g.planH = r < 0.25 ? 6.4 + rnd() : r < 0.6 ? 9.4 + rnd() : r < 0.85 ? 12.4 + rnd() * 1.5 : 15.4 + rnd() * 2;
    else {
      // street by street: 24-35 m is the middle half on a 16-26 m street; one in seven never got rebuilt
      g.planH = r < 0.14 ? 9 + rnd() * 5 : 19 + rnd() * 17 + (corner ? 4 : 0);
      if (front < 7) g.planH = Math.min(g.planH, 27);
    }
    if (far < 160) g.capH = 40;
    list.push(g);
  };
  /* A row: from a0 to a1 along the front, b0..b1 deep, cut into plots, broken
     round whatever already stands there. `corner` 0 none, -1 first, 1 last. */
  const row = (a0, a1, b0, b1, face, plan, corners = [false, false]) => {
    const alongX = face < 2, rect = (p, q) => (alongX ? [p, q, b0, b1] : [b0, b1, p, q]);
    const holes = taken.filter((t) => (alongX ? t.y0 < b1 && t.y1 > b0 : t.x0 < b1 && t.x1 > b0)).map((t) => (alongX ? [t.x0, t.x1] : [t.y0, t.y1])).sort((p, q) => p[0] - q[0]);
    const runs = []; let s = a0;
    for (const [p, q] of holes) { if (p > s) runs.push([s, Math.min(p, a1)]); s = Math.max(s, q); }
    if (s < a1) runs.push([s, a1]);
    for (const [p, q] of runs) {
      let at = p;
      while (q - at > 3.6) {
        const r = rnd(), lo = plan === 'lane' ? 4.6 : 6;
        let wd = plan === 'lane' ? 4.6 + r * r * 5 : r < 0.35 ? 6 + rnd() * 3 : r < 0.78 ? 9 + rnd() * 4 : 13 + rnd() * 5;
        if (at === a0 && corners[0] || q === a1 && corners[1] && q - at < wd + lo) wd = Math.max(wd, 10);
        if (q - at - wd < lo + 0.6) wd = q - at > 2 * lo + 1 && q - at > (plan === 'lane' ? 10 : 19) ? (q - at) / 2 : q - at;
        const gap = 0.35 + rnd() * 0.5, end = Math.min(q, at + wd), last = end >= q - 0.01;
        // the fronts keep the line within a hand or two
        const back = (plan === 'lane' ? 0.05 + rnd() * 0.35 : rnd() * 0.25), [e0, e1, f0, f1] = rect(at, last ? end : end - gap);
        const set = [e0, e1, f0, f1];
        if (face === 0) set[2] += back; else if (face === 1) set[3] -= back; else if (face === 2) set[0] += back; else set[1] -= back;
        add(...set, face, plan, at === a0 && corners[0] || last && q === a1 && corners[1]);
        at = end;
      }
    }
  };
  for (const side of [0, 1]) {
    const outer = side ? y1 : y0, inner = side ? v + half : v - half, D = Math.abs(outer - inner);
    const cut = cuts[side];
    const parts = cut === null ? [[x0, x1, true, true]] : [[x0, cut - cutHalf, true, false], [cut + cutHalf, x1, false, true]];
    for (const [u0, u1, west, east] of parts) {
      const sd = Math.min(D - 9, Math.max(12, D - 17 + rnd() * 4));                // the street row's depth; the lane's row takes the rest
      const m = side ? outer - sd : outer + sd;
      row(u0, u1, Math.min(outer, m), Math.max(outer, m), side, 'street', [west, east]);
      const lb = side ? [inner, m - 0.6] : [m + 0.6, inner];
      // the lane's row, and at the avenue's end two or three plots that face the avenue
      let p = u0, q = u1;
      const deep = 11 + rnd() * 4;
      if (west && u1 - u0 > 26) { row(lb[0], lb[1], u0, u0 + deep, 2, 'street'); p = u0 + deep + 0.5; }
      if (east && u1 - u0 > 26) { row(lb[0], lb[1], u1 - deep, u1, 3, 'street'); q = u1 - deep - 0.5; }
      row(p, q, lb[0], lb[1], side ? 0 : 1, 'lane');
    }
  }
  /* The skyline: on the big blocks away from the scramble one corner is an
     office tower, as beside every real station. */
  if (bl.type === 'tower') {
    const [wx, wz] = W(0, 0);
    if (Math.hypot(wx - near.x, wz - near.y) > 170) {
      const big = list.filter((g) => g.plan === 'street' && Math.min(g.w, g.d) >= 12).sort((a, b) => b.w * b.d - a.w * a.d).slice(0, 2);
      for (const g of big) g.planH = 72 + rnd() * 20;
    }
  }
  // sides nobody can see: another plot's wall runs along at least nine tenths of them, a metre and a half off or less
  for (const g of list) {
    if (!g.plan) continue;
    g.blind = [0, 1, 2, 3].filter((side) => {
      if (side === g.face) return false;
      const alongX = side < 2, a = alongX ? g.x : g.y, b = alongX ? g.x + g.w : g.y + g.d;
      const plane = side === 0 ? g.y : side === 1 ? g.y + g.d : side === 2 ? g.x : g.x + g.w;
      let cover = 0;
      for (const o of list) {
        if (o === g) continue;
        const op = side === 0 ? o.y + o.d : side === 1 ? o.y : side === 2 ? o.x + o.w : o.x, gap = (side % 2 ? 1 : -1) * (op - plane);
        if (gap < -0.01 || gap > 1.6) continue;
        const oa = alongX ? o.x : o.y, ob = alongX ? o.x + o.w : o.y + o.d;
        cover += Math.max(0, Math.min(b, ob) - Math.max(a, oa));
      }
      return cover > (b - a) * 0.8;
    });
  }
}

/** The lane under (x, z) within `pad` of its edge, or null. `grid` is laneGrid(lanes). */
export function laneNear(grid, x, z, pad = 0) {
  for (const l of grid.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32)) ?? []) {
    const dx = l.bx - l.ax, dz = l.bz - l.az, L = Math.hypot(dx, dz), t = ((x - l.ax) * dx + (z - l.az) * dz) / L;
    if (t < -pad || t > L + pad) continue;
    if (Math.abs((x - l.ax) * dz - (z - l.az) * dx) / L <= l.half + pad) return l;
  }
  return null;
}
export function laneGrid(lanes) {
  const grid = new Map();
  for (const l of lanes) {
    const r = l.half + 6;
    for (let i = Math.floor((Math.min(l.ax, l.bx) - r) / 32); i <= Math.floor((Math.max(l.ax, l.bx) + r) / 32); i++)
      for (let j = Math.floor((Math.min(l.az, l.bz) - r) / 32); j <= Math.floor((Math.max(l.az, l.bz) + r) / 32); j++) { const k = i * 4096 + j; (grid.get(k) ?? grid.set(k, []).get(k)).push(l); }
  }
  return grid;
}
