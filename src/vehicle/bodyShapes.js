import { line, cell, groove, round as rounded, grow, eased } from './skin.js';

/* How each body in bodySpecs.js is drawn: the lines its section follows, and
   what is cut into the skin. The order of the cuts matters: the first to claim
   a piece of metal keeps it, so glass comes before the black frame round it
   and lamps before the panel they sit in.

   Buckets: paint, under, glass, lens (clear cover), head, tail, amber, white
   (reversing lamp), chrome, black, gap (the dark in a slot), bowl, cloth. */
let corner = 4;   // facets a rounded corner may have at the level being drawn
const round = (pts, r, n = 4) => rounded(pts, r, Math.min(n, corner));
const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
const circle = (cx, cy, r, n = 20, ry = r) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i * 2 * Math.PI / n), cy + ry * Math.sin(i * 2 * Math.PI / n)]);
const FACE = [1, 0, 0], BACK = [-1, 0, 0], IN = [0, 0, -1], DOWN = [0, -1, 0];

/** What every car has: arches, doors, glass and shut lines, from a few outlines. */
function basics(spec, b, seg) {
  const c = [], tyre = spec.tyre, archAt = (x, r, g) => { const R = r + g; return [...Array.from({ length: seg + 1 }, (_, i) => [x + R * Math.cos(Math.PI * i / seg), r + R * Math.sin(Math.PI * i / seg)]), [x - R, -1], [x + R, -1]]; };
  const gapOf = b.archGap ?? 0.05;
  for (const [x, r] of [[spec.front, tyre[0]], [spec.rear, tyre[1]]]) c.push({ cells: [cell('side', archAt(x, r, gapOf), spec.half - 0.4)], to: null, wall: b.clad ? 'black' : 'paint', wallDepth: 0.035, lift: b.clad ? 0.012 : 0, dir: IN, lv: 3 });
  for (const [x, r] of [[spec.front, tyre[0]], [spec.rear, tyre[1]]]) if (b.clad) c.push({ cells: [cell('side', archAt(x, r, gapOf + b.clad), 0.45)], to: 'black', sink: -0.012, wall: 'black', dir: IN, only: ['paint'], lv: 2 });
  if (b.door) c.push({ cells: [cell('side', b.door, 0.4)], tag: 'door', wall: 'jamb', wallDepth: 0.07, dir: IN, only: ['paint'], lv: 0 });
  if (b.door) c.push({ cells: groove('side', b.door, 0.007, 0.4, 9, true), to: 'gap', lv: 0 }, { cells: groove('side', b.door, 0.012, 0.4, 9, true), to: 'gap', lv: 1 });
  for (const [view, pts, w, ...range] of b.shut ?? []) {
    const p = pts.map((q) => (view === 'side' ? q : view === 'top' ? [q[0], q[1] || -0.05] : [q[0] || -0.05, q[1]]));   // a line that starts in the middle runs on into the other half
    const q = eased(p, 0.13, corner);
    c.push({ cells: groove(view, q, w, ...range), to: 'gap', lv: 0 }, { cells: groove(view, q, 0.012, ...range), to: 'gap', lv: 1 });
  }
  if (b.open) { c.push({ cells: [cell('top', round(b.well, 0.09), 0.7)], to: null, wall: 'jamb', wallDepth: 0.1, dir: DOWN, lv: 3 }); return c; }   // no roof: a hole to climb into, its screen stands on top (bodies.js)
  // glass: flush, a thin black edge printed round it
  c.push({ cells: [cell('side', round(b.dlo, b.dloR ?? 0.05), 0.3)], to: 'glass', sink: 0.003, wall: 'gap', lv: 3 });
  c.push({ cells: [cell('side', grow(round(b.dlo, b.dloR ?? 0.05), b.frame ?? 0.02), 0.3)], to: b.frameOf ?? 'black', lv: 1 });
  for (const [view, s] of [['front', b.screen], ['rear', b.back]]) if (s) {
    const k = seg < 6 ? 0.92 : 1, o = round([[-s.z[0] * k, s.y[0]], [s.z[0] * k, s.y[0]], [s.z[1] * k, s.y[1]], [-s.z[1] * k, s.y[1]]], 0.05);   // far off, the pillars must outlast the coarse cut
    c.push({ cells: [cell(view, o, ...s.x)], to: 'glass', lv: 3 }, { cells: [cell(view, grow(o, 0.022), ...s.x)], to: 'black', lv: 1 });
  }
  return c;
}
/** Post cuts only make sense inside the side glass: clip their outline to it. */
const posts = (list, dlo) => list.map(([x0, x1]) => { const at = (x, top) => { let v = top ? -9 : 9; dlo.forEach((p, i) => { const q = dlo[(i + 1) % dlo.length]; if ((p[0] - x) * (q[0] - x) <= 0 && p[0] !== q[0]) { const y = p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); v = top ? Math.max(v, y) : Math.min(v, y); } }); return v; }; return [[x0, at(x0)], [x1, at(x1)], [x1, at(x1, true)], [x0, at(x0, true)]]; });

/** Section lines -> the function skin.js sweeps. */
function sections(l) {
  const F = Object.fromEntries(Object.entries(l).map(([k, v]) => [k, line(v, k === 'railY' || k === 'topY' ? 0.04 : 0.09)]));
  return (x) => {
    const w = F.w(x), fl = F.floor(x), low = F.lowY(x), t = F.topY(x), rz = F.railZ(x);
    return [[0, fl], [w - 0.13, fl], [w - F.lowIn(x), low], [w, F.midY(x)], [w - F.shIn(x), F.shY(x)], [w - F.beltIn(x), F.beltY(x)], [rz, Math.min(F.railY(x), t)], [rz * 0.55, t], [0, t]];
  };
}
/** Arches that swell out of the side round each wheel. */
const flares = (spec, amp, wid, top) => (x, y) => {
  let o = 0;
  for (const [c, r] of [[spec.front, spec.tyre[0]], [spec.rear, spec.tyre[1]]]) { const d = Math.max(0, Math.hypot(x - c, y - r) - r - 0.05); o += amp * Math.exp(-((d / wid) ** 2)); }
  const k = Math.max(0, Math.min(1, (top - y) / 0.16));
  return o * k * k * (3 - 2 * k);
};
const lean = (k) => line(k, 0.03);
/** Slots across a panel: `n` of them from y0 to y1, `f` of each pitch open. */
const slots = (view, z0, z1, y0, y1, n, f, ...range) => Array.from({ length: n }, (_, i) => { const p = (y1 - y0) / n, a = y0 + p * (i + (1 - f) / 2); return cell(view, rect(z0, a, z1, a + p * f), ...range); });
const plateOf = (view, y, ...range) => ({ cells: [cell(view, rect(-0.27, y - 0.07, 0.27, y + 0.07), ...range)], to: 'plate', sink: 0.008, wall: 'black', dir: view === 'front' ? FACE : BACK, lv: 1, plate: [view, y] });
/** The maker's strip over a rear plate: there the boot is opened, and there the name stands. */
const nameOf = (y, ...range) => ({ cells: [cell('rear', rect(-0.27, y - 0.025, 0.27, y + 0.025), ...range)], to: 'name', sink: 0.003, wall: 'black', dir: BACK, lv: 1, name: y });
/** A door handle: a dished cut with a bar left at the surface. */
const handle = (x, y, bar = 'chrome', w = 0.2) => [{ cells: [cell('side', round(rect(x, y, x + w, y + 0.026), 0.012, 2), 0.4)], to: bar, sink: -0.012, wall: bar, dir: IN, lv: 1, mark: ['handle', x, y, w] }, { cells: [cell('side', round(rect(x - 0.012, y - 0.028, x + w * 0.62, y + 0.034), 0.02, 3), 0.4)], to: 'gap', sink: 0.014, wall: 'paint', dir: IN, lv: 0 }];
const filler = (x, y) => ({ cells: groove('side', round(rect(x, y, x + 0.17, y + 0.16), 0.03), 0.005, 0.4, 9, true), to: 'gap', lv: 0, mark: ['flap', x, y] });

/* ------------------------------------------------- the saloon and the estate */
function hale(spec, seg, estate) {
  const L = spec.length, w = spec.half, N = [-1, 0.6], R = [L - 0.55, 9];
  const lines = {
    floor: [[0, 0.21], [0.6, 0.19], [L - 0.6, 0.19], [L, 0.27]], w: [[0, w - 0.05], [0.7, w - 0.008], [1.5, w], [3.3, w], [4.1, w - 0.012], [L, w - 0.05]],
    lowIn: 0.03, lowY: [[0, 0.32], [1.2, 0.3], [3.4, 0.3], [L, 0.38]], midY: [[0, 0.5], [1.4, 0.52], [L, 0.6]], shIn: [[0, 0.03], [1.5, 0.022], [L, 0.03]], shY: [[0, 0.645], [0.7, 0.735], [1.6, 0.8], [3.4, 0.85], [L, 0.86]],
    beltIn: [[0, 0.14], [1.2, 0.11], [2, 0.085], [3.6, 0.09], [L, 0.13]], beltY: [[0, 0.7], [0.4, 0.785], [1.3, 0.9], [2.2, 0.945], [3.6, 0.965], [L, 0.945]],
    railZ: estate ? [[0, 0.6], [1.3, 0.665], [2.1, 0.605], [3.6, 0.59], [L, 0.565]] : [[0, 0.6], [1.3, 0.665], [2.1, 0.605], [3.1, 0.575], [3.95, 0.64], [L, 0.64]],
    railY: estate ? [[0, 0.725], [0.4, 0.82], [1.3, 0.945], [1.98, 1.335], [2.4, 1.405], [3.4, 1.425], [L, 1.37]] : [[0, 0.725], [0.4, 0.82], [1.3, 0.945], [1.98, 1.32], [2.4, 1.38], [3.0, 1.365], [3.62, 1.12], [3.98, 1.01], [L, 0.965]],
    topY: estate ? [[0, 0.735], [0.4, 0.835], [1.15, 0.965], [1.9, 1.385], [2.4, 1.465], [3.4, 1.485], [L, 1.42]] : [[0, 0.735], [0.4, 0.835], [1.15, 0.965], [1.9, 1.375], [2.35, 1.44], [2.95, 1.43], [3.7, 1.13], [4.05, 1.03], [L, 0.985]],
  };
  const dlo = estate ? [[1.6, 0.985], [4.34, 1.01], [4.12, 1.36], [2.5, 1.365], [2.06, 1.31]] : [[1.6, 0.985], [3.52, 1.0], [3.0, 1.31], [2.48, 1.335], [2.04, 1.285]];
  const door = [[1.42, 0.3], [2.5, 0.285], [2.505, 1.357], [2.36, 1.352], [2.0, 1.3], [1.42, 0.93]];
  const b = { door, dlo,
    screen: { y: [0.985, 1.36], z: [0.6, 0.53], x: [1.0, 2.5] }, back: estate ? { y: [0.995, 1.36], z: [0.6, 0.5], x: [L - 0.75, 9] } : { y: [1.045, 1.37], z: [0.545, 0.49], x: [2.9, 4.2] },
    shut: [['side', [[2.51, 0.285], [3.18, 0.285], [3.24, 0.52], [3.4, 0.68], [3.56, 0.76], [3.6, 0.98]], 0.007, 0.4, 9],
      ['top', [[0.2, 0], [0.22, 0.45], [0.36, 0.7], [0.9, 0.735], [1.36, 0.745]], 0.006, 0.7, 1.1],
      ['side', [[0.02, 0.6], [0.3, 0.6], [0.44, 0.56]], 0.006, 0.4, 9],
      estate ? ['rear', [[0, 0.52], [0.5, 0.52], [0.66, 0.6], [0.645, 0.97], [0.545, 1.355], [0.49, 1.388], [0, 1.395]], 0.007, L - 0.42, 9] : ['rear', [[0, 0.7], [0.41, 0.7], [0.43, 0.76]], 0.007, L - 0.5, 9],
      ...(estate ? [] : [['top', [[3.93, 0], [3.93, 0.5], [4.02, 0.645], [L + 0.05, 0.6]], 0.006, 0.86, 1.2]])] };
  const H = [[0.44, 0.6], [0.96, 0.655], [0.96, 0.745], [0.7, 0.73], [0.46, 0.672]], T = [[0.4, 0.755], [0.96, 0.735], [0.96, 0.865], [0.44, 0.86]];
  const cuts = [
    ...posts([[2.47, 2.55], ...(estate ? [[3.5, 3.56]] : [[3.2, 3.23]])], dlo).map((p) => ({ cells: [cell('side', p, 0.3)], to: 'black', lv: 2 })),
    // lamps: a light blade over two projectors, behind one cover
    { cells: [cell('front', [[0.45, 0.655], [0.96, 0.72], [0.96, 0.737], [0.7, 0.72], [0.46, 0.669]], ...N)], to: 'head', sink: 0.01, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 },
    ...[0.6, 0.74].map((z) => ({ cells: [cell('front', circle(z, 0.65 + (z - 0.6) * 0.12, 0.026, seg), ...N)], to: 'head', sink: 0.03, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 })),
    { cells: [cell('front', round(H, 0.02), ...N)], to: 'bowl', sink: 0.05, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', H, ...N)], to: 'head', lv: 2 },
    { cells: slots('front', -0.4, 0.4, 0.605, 0.69, 4, 0.6, ...N), to: 'gap', sink: 0.03, wall: 'black', dir: FACE, lv: 0 }, { cells: [cell('front', round([[-0.42, 0.6], [0.42, 0.6], [0.44, 0.69], [-0.44, 0.69]], 0.02), ...N)], to: 'black', sink: 0.006, wall: 'chrome', dir: FACE, lv: 2 },
    plateOf('front', 0.475, ...N),
    { cells: slots('front', -0.52, 0.52, 0.29, 0.41, 5, 0.62, ...N), to: 'gap', sink: 0.035, wall: 'black', dir: FACE, lv: 0 }, { cells: [cell('front', round([[-0.62, 0.275], [0.62, 0.275], [0.56, 0.42], [-0.56, 0.42]], 0.03), ...N)], to: 'black', sink: 0.008, wall: 'paint', dir: FACE, lv: 2 },
    { cells: [cell('front', round([[0.68, 0.33], [0.82, 0.35], [0.82, 0.375], [0.68, 0.37]], 0.01, 2), -1, 0.4)], to: 'head', sink: 0.012, wall: 'black', dir: FACE, lv: 0 }, { cells: [cell('front', round([[0.66, 0.29], [0.85, 0.32], [0.85, 0.46], [0.7, 0.43]], 0.03), -1, 0.4)], to: 'black', sink: 0.02, wall: 'paint', dir: FACE, lv: 1 },
    // tail: a red light line in a smoked cover
    { cells: [cell('rear', [[0.42, 0.815], [0.96, 0.81], [0.96, 0.835], [0.43, 0.84]], ...R)], to: 'tail', sink: 0.006, wall: 'gap', dir: BACK, lv: 2 }, { cells: [cell('rear', [[0.42, 0.768], [0.55, 0.764], [0.55, 0.79], [0.425, 0.794]], ...R)], to: 'white', sink: 0.006, wall: 'gap', dir: BACK, lv: 1 },
    { cells: [cell('rear', round(T, 0.02), ...R)], to: 'smoke', sink: 0.002, wall: 'gap', dir: BACK, lv: 2 }, plateOf('rear', 0.6, ...R), nameOf(0.706, ...R),
    { cells: [cell('rear', round(rect(-0.6, 0.29, 0.6, 0.4), 0.03), ...R)], to: 'black', sink: 0.012, wall: 'paint', dir: BACK, lv: 1 },
    ...handle(2.24, 0.83, 'paint', 0.17), ...handle(3.32, 0.85, 'paint', 0.15), filler(3.86, 0.72),
  ];
  return { sweep: { L, half: w, section: sections(lines), sharp: [0.45, 0.35, 0.5, 0.1, 0.22, 0.24, 0.5], bulge: flares(spec, 0.02, 0.075, 0.8), xs: [1.25, 1.95, 2.4, ...(estate ? [3.4] : [3.0, 3.65, 4.0])],
    nose: { r: 0.075, bow: 0.3, pow: 2.6, reach: 1.1, lean: lean([[0.2, 0.05], [0.42, 0.0], [0.6, 0.02], [0.74, 0.12], [1, 0.2]]) }, tail: { r: 0.06, bow: 0.17, pow: 2.6, reach: 0.9, lean: lean(estate ? [[0.2, 0.05], [0.5, 0], [0.92, 0.04], [1.42, 0.3]] : [[0.2, 0.07], [0.5, 0.0], [0.72, 0.03], [0.92, 0.0], [1.0, 0.02]]) } }, b, cuts };
}

/* ------------------------------------------------------------- the small car */
function pip(spec, seg) {
  const L = spec.length, w = spec.half, N = [-1, 0.6], R = [L - 0.6, 9];
  const lines = {
    floor: [[0, 0.21], [0.5, 0.18], [L - 0.5, 0.18], [L, 0.28]], w: [[0, w - 0.05], [0.6, w - 0.008], [1.3, w], [3.2, w], [L, w - 0.03]],
    lowIn: 0.03, lowY: [[0, 0.32], [1, 0.3], [3, 0.3], [L, 0.38]], midY: [[0, 0.52], [L, 0.6]], shIn: 0.024, shY: [[0, 0.68], [0.6, 0.76], [1.5, 0.82], [L, 0.9]],
    beltIn: [[0, 0.14], [1, 0.105], [2, 0.08], [L, 0.1]], beltY: [[0, 0.73], [0.35, 0.82], [1.05, 0.93], [2, 0.97], [3.2, 1.0], [L, 1.01]],
    railZ: [[0, 0.57], [1.05, 0.64], [1.8, 0.585], [3.2, 0.57], [L, 0.55]], railY: [[0, 0.755], [0.35, 0.86], [1.05, 0.98], [1.72, 1.36], [2.15, 1.42], [3.2, 1.4], [L, 1.33]], topY: [[0, 0.765], [0.35, 0.875], [0.92, 1.0], [1.64, 1.41], [2.1, 1.475], [3.2, 1.455], [L, 1.385]],
  };
  const dlo = [[1.34, 1.005], [3.2, 1.05], [3.05, 1.345], [2.2, 1.37], [1.8, 1.32]];
  const b = { door: [[1.16, 0.3], [2.42, 0.29], [2.43, 1.392], [2.14, 1.388], [1.76, 1.338], [1.16, 0.95]], dlo,
    screen: { y: [1.02, 1.4], z: [0.575, 0.515], x: [0.8, 2.2] }, back: { y: [1.04, 1.34], z: [0.56, 0.48], x: [L - 0.8, 9] },
    shut: [['top', [[0.17, 0], [0.19, 0.42], [0.32, 0.66], [0.8, 0.7], [1.12, 0.71]], 0.006, 0.7, 1.15], ['side', [[0.02, 0.62], [0.28, 0.62], [0.36, 0.57]], 0.006, 0.4, 9], ['rear', [[0, 0.52], [0.46, 0.52], [0.6, 0.6], [0.605, 0.99], [0.525, 1.33], [0.47, 1.365], [0, 1.372]], 0.007, L - 0.45, 9]] };
  const O = circle(0.62, 0.705, 0.1, seg);
  const cuts = [
    ...posts([[2.38, 2.47]], dlo).map((p) => ({ cells: [cell('side', p, 0.3)], to: 'black', lv: 2 })),
    { cells: groove('front', circle(0.62, 0.705, 0.082, seg), 0.014, ...N, true), to: 'head', sink: 0.012, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', circle(0.62, 0.705, 0.034, seg), ...N)], to: 'head', sink: 0.03, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 },
    { cells: [cell('front', O, ...N)], to: 'bowl', sink: 0.05, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', O, ...N)], to: 'head', lv: 2 }, { cells: [cell('front', circle(0.62, 0.705, 0.113, seg), ...N)], to: 'black', sink: 0.004, wall: 'gap', dir: FACE, lv: 1 },
    { cells: [cell('front', round(rect(-0.4, 0.69, 0.4, 0.712), 0.01, 2), ...N)], to: 'chrome', sink: -0.004, wall: 'chrome', dir: FACE, lv: 1 },
    plateOf('front', 0.55, ...N), { cells: slots('front', -0.48, 0.48, 0.29, 0.45, 6, 0.62, ...N), to: 'gap', sink: 0.035, wall: 'black', dir: FACE, lv: 0 }, { cells: [cell('front', round([[-0.64, 0.27], [0.64, 0.27], [0.55, 0.465], [-0.55, 0.465]], 0.05), ...N)], to: 'black', sink: 0.008, wall: 'paint', dir: FACE, lv: 2 },
    ...[0.93, 0.8].map((y) => ({ cells: [cell('rear', circle(0.71, y, 0.052, seg), L - 0.2, 9)], to: 'tail', sink: 0.012, wall: 'chrome', dir: BACK, lv: 2 })), { cells: [cell('rear', circle(0.71, 0.69, 0.036, seg), L - 0.2, 9)], to: 'white', sink: 0.012, wall: 'chrome', dir: BACK, lv: 1 }, { cells: [cell('rear', round(rect(0.64, 0.635, 0.79, 1.0), 0.07), L - 0.2, 9)], to: 'black', sink: 0.004, wall: 'gap', dir: BACK, lv: 1 },
    plateOf('rear', 0.66, ...R), nameOf(0.76, ...R), { cells: [cell('rear', round(rect(-0.56, 0.3, 0.56, 0.42), 0.03), ...R)], to: 'black', sink: 0.012, wall: 'paint', dir: BACK, lv: 1 },
    ...handle(2.16, 0.86, 'paint', 0.17), filler(3.3, 0.78),
  ];
  return { sweep: { L, half: w, section: sections(lines), sharp: [0.45, 0.35, 0.5, 0.14, 0.26, 0.28, 0.5], bulge: flares(spec, 0.022, 0.075, 0.84), xs: [1.0, 1.7, 2.15, 3.2],
    nose: { r: 0.09, bow: 0.3, pow: 2.4, reach: 0.95, lean: lean([[0.2, 0.05], [0.45, 0], [0.62, 0.02], [0.78, 0.12], [1, 0.22]]) }, tail: { r: 0.075, bow: 0.16, pow: 2.6, reach: 0.95, lean: lean([[0.2, 0.05], [0.5, 0], [0.95, 0.05], [1.4, 0.3]]) } }, b, cuts };
}

/* ---------------------------------------------------------- the tall estate */
function tarn(spec, seg) {
  const L = spec.length, w = spec.half, N = [-1, 0.6], R = [L - 0.55, 9];
  const lines = {
    floor: [[0, 0.32], [0.6, 0.28], [L - 0.6, 0.28], [L, 0.38]], w: [[0, w - 0.05], [0.7, w - 0.006], [1.4, w], [3.6, w], [L, w - 0.03]],
    lowIn: 0.02, lowY: [[0, 0.42], [1.2, 0.4], [L, 0.46]], midY: [[0, 0.64], [L, 0.7]], shIn: 0.022, shY: [[0, 0.87], [0.7, 0.955], [1.6, 1.0], [L, 1.03]],
    beltIn: [[0, 0.13], [1.2, 0.1], [2, 0.08], [L, 0.1]], beltY: [[0, 0.93], [0.35, 1.02], [1.25, 1.11], [2.2, 1.145], [L, 1.17]],
    railZ: [[0, 0.62], [1.25, 0.7], [2, 0.65], [3.8, 0.63], [L, 0.61]], railY: [[0, 0.955], [0.35, 1.06], [1.25, 1.155], [1.9, 1.62], [2.3, 1.695], [3.8, 1.69], [L, 1.63]], topY: [[0, 0.965], [0.35, 1.075], [1.1, 1.18], [1.82, 1.68], [2.25, 1.765], [3.8, 1.755], [L, 1.69]],
  };
  const dlo = [[1.52, 1.185], [4.3, 1.215], [4.14, 1.62], [2.36, 1.645], [1.97, 1.585]];
  const b = { clad: 0.055, door: [[1.36, 0.45], [2.5, 0.45], [2.505, 1.672], [2.28, 1.668], [1.92, 1.605], [1.36, 1.13]], dlo,
    screen: { y: [1.2, 1.67], z: [0.63, 0.575], x: [1.0, 2.4] }, back: { y: [1.21, 1.62], z: [0.62, 0.54], x: [L - 0.7, 9] },
    shut: [['side', [[2.51, 0.45], [3.2, 0.45], [3.26, 0.66], [3.42, 0.86], [3.6, 0.95], [3.62, 1.2]], 0.007, 0.4, 9], ['top', [[0.17, 0], [0.19, 0.48], [0.32, 0.72], [0.8, 0.765], [1.3, 0.775]], 0.006, 0.9, 1.3], ['side', [[0.02, 0.76], [0.3, 0.76], [0.42, 0.72]], 0.006, 0.4, 9], ['rear', [[0, 0.62], [0.52, 0.62], [0.67, 0.7], [0.675, 1.15], [0.585, 1.63], [0.53, 1.665], [0, 1.672]], 0.007, L - 0.4, 9]] };
  const H = [[0.52, 0.86], [0.98, 0.875], [0.98, 0.965], [0.52, 0.945]];
  const cuts = [
    ...posts([[2.47, 2.56], [3.58, 3.65]], dlo).map((p) => ({ cells: [cell('side', p, 0.3)], to: 'black', lv: 2 })),
    ...[0.6, 0.72, 0.84].map((z) => ({ cells: [cell('front', round(rect(z - 0.045, 0.882, z + 0.045, 0.94), 0.012, 2), ...N)], to: 'head', sink: 0.025, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 })),
    { cells: [cell('front', round(H, 0.02), ...N)], to: 'bowl', sink: 0.05, wall: 'black', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', H, ...N)], to: 'head', lv: 2 },
    { cells: Array.from({ length: 12 }, (_, i) => cell('front', round(rect(-0.46 + i * 0.0785, 0.715, -0.46 + i * 0.0785 + 0.052, 0.925), 0.016, 2), ...N)), to: 'gap', sink: 0.04, wall: 'black', dir: FACE, lv: 0 }, { cells: [cell('front', round([[-0.5, 0.69], [0.5, 0.69], [0.5, 0.945], [-0.5, 0.945]], 0.03), ...N)], to: 'black', sink: 0.006, wall: 'chrome', dir: FACE, lv: 2 },
    plateOf('front', 0.585, ...N), { cells: slots('front', -0.5, 0.5, 0.4, 0.49, 3, 0.62, ...N), to: 'gap', lift: 0.008, sink: 0.03, wall: 'black', dir: FACE, lv: 0 },
    { cells: [cell('front', rect(-2, 0, 2, 0.505), -1, 0.34)], to: 'black', sink: -0.008, wall: 'black', only: ['paint', 'under'], lv: 2 }, { cells: [cell('rear', rect(-2, 0, 2, 0.56), L - 0.34, 9)], to: 'black', sink: -0.008, wall: 'black', only: ['paint', 'under'], lv: 2 }, { cells: [cell('side', rect(1.3, 0, 3.35, 0.44), 0.4)], to: 'black', sink: -0.01, wall: 'black', only: ['paint'], lv: 2 },
    { cells: [cell('rear', round(rect(0.77, 0.9, 0.86, 1.3), 0.02), L - 0.2, 9)], to: 'tail', sink: 0.01, wall: 'gap', dir: BACK, lv: 2 }, { cells: [cell('rear', round(rect(0.72, 0.9, 0.762, 1.02), 0.01, 2), L - 0.2, 9)], to: 'white', sink: 0.01, wall: 'gap', dir: BACK, lv: 1 }, { cells: [cell('rear', round(rect(0.71, 0.86, 1.0, 1.34), 0.03), L - 0.2, 9)], to: 'smoke', sink: 0.003, wall: 'gap', dir: BACK, lv: 1 },
    plateOf('rear', 0.8, ...R), nameOf(0.9, ...R), ...handle(2.22, 1.02, 'paint', 0.18), ...handle(3.32, 1.035, 'paint', 0.18), filler(3.98, 0.92),
  ];
  return { sweep: { L, half: w, section: sections(lines), sharp: [0.4, 0.3, 0.5, 0.1, 0.2, 0.22, 0.5], bulge: flares(spec, 0.018, 0.08, 0.98), xs: [1.2, 1.9, 2.3, 3.8],
    nose: { r: 0.075, bow: 0.2, pow: 3, reach: 1.0, lean: lean([[0.3, 0.06], [0.55, 0], [0.8, 0.015], [0.95, 0.06], [1.1, 0.12]]) }, tail: { r: 0.07, bow: 0.12, pow: 3, reach: 0.9, lean: lean([[0.3, 0.06], [0.6, 0], [1.15, 0.03], [1.7, 0.24]]) } }, b, cuts };
}

/* ------------------------------------------------------------------ the van */
function porter(spec, seg) {
  const L = spec.length, w = spec.half, N = [-1, 0.6], R = [L - 0.45, 9];
  const lines = {
    floor: [[0, 0.28], [0.6, 0.25], [L - 0.5, 0.25], [L, 0.33]], w: [[0, w - 0.04], [0.8, w - 0.004], [1.5, w], [L, w - 0.01]],
    lowIn: 0.02, lowY: [[0, 0.4], [L, 0.42]], midY: [[0, 0.62], [L, 0.72]], shIn: [[0, 0.02], [L, 0.012]], shY: [[0, 0.9], [0.8, 1.02], [1.6, 1.08], [L, 1.1]],
    beltIn: [[0, 0.12], [0.8, 0.08], [1.6, 0.06], [2.4, 0.035], [L, 0.035]], beltY: [[0, 0.98], [0.4, 1.09], [0.85, 1.16], [1.6, 1.2], [L, 1.22]],
    railZ: [[0, 0.64], [0.85, 0.74], [1.6, 0.76], [2.6, 0.8], [L, 0.79]], railY: [[0, 1.0], [0.4, 1.12], [0.85, 1.2], [1.6, 1.8], [2.05, 1.96], [2.6, 1.985], [L, 1.96]], topY: [[0, 1.01], [0.4, 1.135], [0.72, 1.215], [1.5, 1.86], [2.0, 2.04], [2.6, 2.075], [L, 2.05]],
  };
  const dlo = [[1.1, 1.24], [2.3, 1.24], [2.28, 1.82], [1.86, 1.82], [1.68, 1.76]];
  const b = { clad: 0.05, door: [[1.42, 0.42], [2.4, 0.42], [2.4, 1.87], [1.86, 1.87], [1.62, 1.775], [1.24, 1.42], [1.3, 0.9]], dlo,
    screen: { y: [1.235, 1.88], z: [0.68, 0.66], x: [0.6, 2.1] }, back: { y: [1.3, 1.85], z: [0.68, 0.66], x: [L - 0.4, 9] },
    shut: [['side', [[2.62, 0.42], [2.62, 1.88], [3.7, 1.88], [3.74, 1.0], [3.5, 0.84], [3.36, 0.62], [3.34, 0.42], [2.62, 0.42]], 0.007, 0.4, 9], ['side', [[3.74, 1.16], [L - 0.12, 1.16]], 0.012, 0.4, 9], ['top', [[0.14, 0], [0.16, 0.5], [0.3, 0.74], [0.86, 0.8]], 0.006, 0.95, 1.3], ['rear', [[0, 0.5], [0, 1.95]], 0.007, ...R], ['rear', [[0, 0.5], [0.8, 0.5], [0.8, 1.93], [0, 1.95]], 0.007, ...R], ['side', [[0.02, 0.74], [0.32, 0.74], [0.42, 0.7]], 0.006, 0.4, 9]] };
  const H = [[0.56, 0.86], [0.98, 0.88], [0.98, 1.06], [0.62, 0.99]];
  const cuts = [
    { cells: [cell('rear', rect(-0.035, 1.2, 0.035, 1.95), L - 0.4, 9)], to: 'paint2', lv: 1 },
    { cells: groove('front', round(grow(H, -0.022), 0.03), 0.012, ...N, true), to: 'head', sink: 0.01, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', circle(0.76, 0.945, 0.042, seg), ...N)], to: 'head', sink: 0.03, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 },
    { cells: [cell('front', round(H, 0.03), ...N)], to: 'bowl', sink: 0.05, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', H, ...N)], to: 'head', lv: 2 },
    { cells: slots('front', -0.48, 0.48, 0.8, 0.94, 3, 0.62, ...N), to: 'gap', sink: 0.035, wall: 'black', dir: FACE, lv: 0 }, { cells: [cell('front', round([[-0.52, 0.77], [0.52, 0.77], [0.56, 0.96], [-0.56, 0.96]], 0.03), ...N)], to: 'black', sink: 0.006, wall: 'gap', dir: FACE, lv: 2 },
    { ...plateOf('front', 0.56, ...N), lift: 0.01 }, { cells: slots('front', -0.6, 0.6, 0.36, 0.47, 3, 0.62, ...N), to: 'gap', lift: 0.01, sink: 0.03, wall: 'black', dir: FACE, lv: 0 },
    { cells: [cell('front', rect(-2, 0, 2, 0.64), -1, 0.4)], to: 'black', sink: -0.01, wall: 'black', only: ['paint', 'under'], lv: 2 }, { cells: [cell('rear', rect(-2, 0, 2, 0.48), L - 0.36, 9)], to: 'black', sink: -0.01, wall: 'black', only: ['paint', 'under'], lv: 2 }, { cells: [cell('side', rect(1.24, 0.5, spec.rear - 0.36, 0.62), 0.4)], to: 'black', sink: -0.01, wall: 'black', only: ['paint'], lv: 1 },
    { cells: [cell('rear', round(rect(0.835, 0.98, 1.0, 1.32), 0.015, 2), L - 0.2, 9)], to: 'tail', sink: 0.008, wall: 'gap', dir: BACK, lv: 2 }, { cells: [cell('rear', round(rect(0.835, 0.87, 1.0, 0.965), 0.015, 2), L - 0.2, 9)], to: 'white', sink: 0.008, wall: 'gap', dir: BACK, lv: 1 }, { cells: [cell('rear', rect(0.825, 0.86, 1.0, 1.335), L - 0.21, 9)], to: 'black', lv: 1 },
    plateOf('rear', 0.66, ...R), nameOf(0.76, ...R), ...handle(2.14, 1.06, 'black', 0.18), ...handle(2.7, 1.06, 'black', 0.18), filler(2.44, 0.7),
  ];
  return { sweep: { L, half: w, section: sections(lines), sharp: [0.4, 0.3, 0.5, 0.14, 0.3, 0.2, 0.5], bulge: flares(spec, 0.012, 0.07, 1.0), xs: [0.8, 1.5, 2.0, 2.6],
    nose: { r: 0.09, bow: 0.22, pow: 2.8, reach: 0.95, lean: lean([[0.25, 0.05], [0.5, 0], [0.8, 0.03], [1.0, 0.12], [1.2, 0.18]]) }, tail: { r: 0.05, bow: 0.03, pow: 4, reach: 0.7, lean: lean([[0.25, 0.03], [0.6, 0], [1.2, 0.01], [2.05, 0.07]]) } }, b, cuts };
}

/* --------------------------------------------------------------- the pickup */
function drayman(spec, seg) {
  const L = spec.length, w = spec.half, N = [-1, 0.5], R = [L - 0.3, 9], CAB = 3.1, BED = 0.76;
  const lines = {
    floor: [[0, 0.42], [0.6, 0.36], [L - 0.7, 0.38], [L, 0.46]], w: [[0, w - 0.045], [0.6, w - 0.006], [1.4, w], [4.6, w], [L, w - 0.02]],
    lowIn: 0.025, lowY: [[0, 0.5], [L, 0.52]], midY: [[0, 0.72], [L, 0.76]], shIn: 0.022, shY: [[0, 0.95], [0.6, 1.02], [1.6, 1.05], [L, 1.07]],
    beltIn: [[0, 0.1], [1.2, 0.085], [2, 0.075], [CAB - 0.05, 0.08], [CAB + 0.12, 0.045], [L, 0.045]], beltY: [[0, 1.02], [0.3, 1.09], [1.4, 1.135], [2.2, 1.15], [CAB - 0.04, 1.155], [CAB + 0.1, 1.17], [L, 1.17]],
    railZ: [[0, 0.66], [1.4, 0.725], [2.2, 0.66], [CAB - 0.12, 0.655], [CAB + 0.02, 0.8], [L, 0.8]], railY: [[0, 1.05], [0.3, 1.125], [1.42, 1.175], [2.12, 1.63], [2.45, 1.7], [2.84, 1.7], [2.98, 1.66], [CAB + 0.04, 1.195], [CAB + 0.16, 1.185], [L, 1.185]], topY: [[0, 1.06], [0.3, 1.14], [1.26, 1.2], [2.02, 1.69], [2.4, 1.775], [2.82, 1.775], [2.96, 1.73], [CAB + 0.04, 1.2], [CAB + 0.16, 1.185], [L, 1.185]],
  };
  const dlo = [[1.72, 1.2], [2.83, 1.2], [2.79, 1.65], [2.48, 1.65], [2.16, 1.595]];
  const b = { clad: 0.06, door: [[1.56, 0.53], [2.88, 0.53], [2.88, 1.16], [2.835, 1.677], [2.46, 1.678], [2.11, 1.618], [1.56, 1.16]], dlo,
    screen: { y: [1.215, 1.685], z: [0.645, 0.58], x: [1.1, 2.6] }, back: { y: [1.26, 1.62], z: [0.52, 0.5], x: [2.9, CAB + 0.1] },
    shut: [['side', [[CAB + 0.07, 0.36], [CAB + 0.07, 1.3]], 0.02, 0.3, 9], ['top', [[0.13, 0], [0.15, 0.5], [0.26, 0.74], [0.8, 0.79], [1.5, 0.8]], 0.007, 1.0, 1.3], ['side', [[0.02, 0.86], [0.24, 0.86], [0.34, 0.82]], 0.006, 0.4, 9], ['rear', [[0, 0.68], [0.7, 0.68], [0.7, 1.2]], 0.008, ...R]] };
  const H = rect(0.56, 0.86, 1.0, 1.02);
  const cuts = [
    // the bed: a hole in the top of the same skin, lined
    { cells: [cell('top', round([[CAB + 0.2, -0.74], [L - 0.075, -0.74], [L - 0.075, 0.74], [CAB + 0.2, 0.74]], 0.05), 1.1)], to: 'bed', sink: 1.185 - BED, wall: 'bed', dir: DOWN, lv: 2 },
    { cells: [cell('top', [[CAB + 0.16, -2], [L - 0.012, -2], [L - 0.012, 2], [CAB + 0.16, 2]], 1.176)], to: 'black', sink: -0.006, wall: 'black', lv: 1 },
    // the front: a square block of lamp each side of three bars
    ...[0.655, 0.8].map((z) => ({ cells: [cell('front', round(rect(z - 0.058, 0.885, z + 0.058, 0.995), 0.015, 2), ...N)], to: 'head', sink: 0.03, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 })), { cells: [cell('front', rect(0.875, 0.885, 1.0, 0.995), ...N)], to: 'amber', sink: 0.006, wall: 'gap', dir: FACE, lv: 1 },
    { cells: [cell('front', round(H, 0.015, 2), ...N)], to: 'black', sink: 0.05, wall: 'black', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', rect(0.58, 0.87, 0.87, 1.01), ...N)], to: 'head', lv: 2 },
    { cells: slots('front', -0.5, 0.5, 0.75, 1.005, 3, 0.7, ...N), to: 'gap', sink: 0.045, wall: 'black', dir: FACE, lv: 1 }, { cells: [cell('front', round(rect(-0.53, 0.73, 0.53, 1.02), 0.02), ...N)], to: 'chrome', sink: 0.006, wall: 'gap', dir: FACE, lv: 2 },
    { ...plateOf('front', 0.585, ...N), lift: 0.014 }, ...[0.62].map((z) => ({ cells: [cell('front', circle(z, 0.585, 0.045, seg), ...N)], to: 'head', lift: 0.014, sink: 0.02, wall: 'black', dir: FACE, lv: 0 })),
    { cells: slots('front', -0.44, 0.44, 0.455, 0.505, 1, 0.8, ...N), to: 'gap', lift: 0.014, sink: 0.03, wall: 'black', dir: FACE, lv: 1 },
    { cells: [cell('front', rect(-2, 0, 2, 0.68), -1, 0.42)], to: 'black', sink: -0.014, wall: 'black', only: ['paint', 'under'], lv: 2 }, { cells: [cell('rear', rect(-2, 0, 2, 0.645), L - 0.3, 9)], to: 'black', sink: -0.014, wall: 'black', only: ['paint', 'under'], lv: 2 }, { cells: [cell('side', rect(1.4, 0, 3.7, 0.52), 0.4)], to: 'black', sink: -0.014, wall: 'black', only: ['paint'], lv: 2 },
    { cells: [cell('rear', round(rect(0.77, 0.95, 0.88, 1.12), 0.015, 2), L - 0.18, 9)], to: 'tail', sink: 0.01, wall: 'gap', dir: BACK, lv: 2 }, { cells: [cell('rear', round(rect(0.77, 0.86, 0.88, 0.94), 0.015, 2), L - 0.18, 9)], to: 'white', sink: 0.01, wall: 'gap', dir: BACK, lv: 1 }, { cells: [cell('rear', round(rect(0.752, 0.84, 1.0, 1.14), 0.02), L - 0.19, 9)], to: 'smoke', sink: 0.003, wall: 'gap', dir: BACK, lv: 1 },
    { cells: [cell('rear', round(rect(-0.14, 1.04, 0.14, 1.1), 0.02), ...R)], to: 'black', sink: 0.02, wall: 'black', dir: BACK, lv: 1 }, { ...plateOf('rear', 0.555, L - 0.3, 9), sink: 0.004, lift: 0.014 },
    ...handle(2.62, 1.03, 'black', 0.18), filler(3.3, 0.92),
  ];
  // plate and lamps in the bumpers must be cut before the cladding claims them: they are, by order
  return { sweep: { L, half: w, section: sections(lines), sharp: [0.35, 0.28, 0.5, 0.1, 0.2, 0.2, 0.45], bulge: flares(spec, 0.022, 0.085, 1.0), xs: [1.35, 2.1, 2.4, 2.82, 2.95, 3.0, 3.05, CAB, CAB + 0.06, CAB + 0.16],
    nose: { r: 0.07, bow: 0.13, pow: 3, reach: 0.9, lean: lean([[0.35, 0.05], [0.55, 0.0], [0.7, 0.03], [1.0, 0.05], [1.2, 0.1]]) }, tail: { r: 0.045, bow: 0.05, pow: 3.4, reach: 0.7, lean: lean([[0.35, 0.05], [0.55, 0], [0.7, 0.03], [1.2, 0.03]]) } }, b, cuts, bed: [CAB + 0.2, L - 0.075, BED] };
}

/* ------------------------------------------------------------------ the 4x4 */
function bracken(spec, seg) {
  const L = spec.length, w = spec.half, N = [-1, 0.5], R = [L - 0.4, 9];
  const lines = {
    floor: [[0, 0.46], [0.5, 0.42], [L - 0.5, 0.42], [L, 0.5]], w: [[0, w - 0.03], [0.5, w - 0.004], [1.3, w], [L, w - 0.004]],
    lowIn: 0.012, lowY: [[0, 0.54], [L, 0.55]], midY: [[0, 0.76], [L, 0.78]], shIn: 0.012, shY: [[0, 0.985], [0.5, 1.02], [L, 1.04]],
    beltIn: [[0, 0.07], [1.3, 0.055], [L, 0.045]], beltY: [[0, 1.03], [0.3, 1.07], [1.3, 1.1], [L, 1.115]],
    railZ: [[0, 0.6], [1.36, 0.66], [1.8, 0.72], [L, 0.72]], railY: [[0, 1.04], [0.3, 1.095], [1.34, 1.14], [1.74, 1.72], [1.9, 1.77], [L, 1.775]], topY: [[0, 1.045], [0.3, 1.105], [1.28, 1.16], [1.68, 1.76], [1.9, 1.835], [2.4, 1.845], [2.75, 1.828], [3.1, 1.845], [3.5, 1.828], [3.9, 1.842], [L, 1.82]],
  };
  const dlo = [[1.56, 1.165], [2.5, 1.165], [2.5, 1.69], [1.93, 1.69]];
  const b = { clad: 0.075, archGap: 0.07, frame: 0.024, dloR: 0.04, door: [[1.5, 0.56], [2.56, 0.56], [2.56, 1.725], [1.9, 1.725], [1.5, 1.14]], dlo,
    screen: { y: [1.19, 1.72], z: [0.6, 0.62], x: [1.0, 2.0] },
    shut: [['top', [[0.1, 0], [0.12, 0.56], [0.4, 0.62], [1.32, 0.68]], 0.008, 1.0, 1.25], ['front', [[0, 1.17], [0, 1.74]], 0.024, 1.0, 2.0], ['rear', [[0, 0.68], [0.62, 0.68], [0.62, 1.1], [0, 1.1]], 0.008, L - 0.2, 9], ['side', [[2.62, 1.0], [L - 0.06, 1.0]], 0.012, 0.4, 9]] };
  const cloth = { to: 'cloth', wall: 'cloth', lv: 2 };
  const O = circle(0.68, 0.92, 0.09, seg);
  const cuts = [
    // soft windows, then the hood itself: one cloth from the screen's top rail to the tail, a finger proud of the tub
    { cells: [cell('side', round(rect(2.78, 1.24, 3.94, 1.64), 0.05), 0.3)], to: 'glass', sink: 0.004, wall: 'cloth', lv: 3 }, { cells: [cell('rear', round(rect(-0.52, 1.24, 0.52, 1.64), 0.05), L - 0.3, 9)], to: 'glass', sink: 0.004, wall: 'cloth', lv: 3 },
    ...[2.67, 3.4, 4.05].map((x) => ({ cells: groove('side', [[x, 1.16], [x, 1.75]], 0.006, 0.3, 9), to: 'gap', sink: 0.003, lv: 0 })),
    { cells: [cell('side', rect(2.585, 1.112, 9, 9), 0)], sink: -0.012, ...cloth }, { cells: [cell('side', [[1.96, 1.735], [2.585, 1.735], [2.585, 9], [1.96, 9]], 0)], sink: -0.012, ...cloth },
    { cells: [cell('front', circle(0.68, 0.92, 0.05, seg), ...N)], to: 'head', sink: 0.02, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', O, ...N)], to: 'bowl', sink: 0.045, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', O, ...N)], to: 'head', lv: 2 }, { cells: [cell('front', circle(0.68, 0.92, 0.105, seg), ...N)], to: 'black', sink: -0.008, wall: 'black', dir: FACE, lv: 1 },
    { cells: [cell('front', circle(0.68, 0.765, 0.034, seg), ...N)], to: 'amber', sink: 0.006, wall: 'black', dir: FACE, lv: 1 },
    { cells: [0.79, 0.86, 0.93].map((y) => cell('front', round(rect(-0.5, y, 0.5, y + 0.044), 0.02, 3), ...N)), to: 'gap', sink: 0.05, wall: 'paint', dir: FACE, lv: 1 }, { cells: [cell('front', rect(-0.5, 0.79, 0.5, 0.974), ...N)], to: 'gap', lv: 2 },
    { cells: slots('front', -0.34, 0.34, 0.56, 0.62, 1, 0.9, ...N), to: 'gap', lift: 0.03, sink: 0.05, wall: 'black', dir: FACE, lv: 1 },
    { cells: [cell('front', rect(-2, 0, 2, 0.69), -1, 0.4)], to: 'black', sink: -0.03, wall: 'black', only: ['paint', 'under'], lv: 2 }, { cells: [cell('rear', rect(-2, 0, 2, 0.655), L - 0.32, 9)], to: 'black', sink: -0.02, wall: 'black', only: ['paint', 'under'], lv: 2 }, { cells: [cell('side', rect(1.3, 0, 2.95, 0.545), 0.4)], to: 'black', sink: -0.02, wall: 'black', only: ['paint'], lv: 2 },
    ...[[0.96, 'tail'], [0.86, 'tail'], [0.765, 'white']].map(([y, m]) => ({ cells: [cell('rear', circle(0.78, y, 0.042, seg), ...R)], to: m, sink: 0.008, wall: 'black', dir: BACK, lv: m === 'tail' ? 2 : 1 })), { cells: [cell('rear', round(rect(0.725, 0.71, 0.835, 1.015), 0.02), ...R)], to: 'black', sink: -0.006, wall: 'black', dir: BACK, lv: 1 },
    { cells: Array.from({ length: 5 }, (_, i) => cell('side', round([[0.98 + i * 0.055, 0.93], [1.01 + i * 0.055, 0.93], [1.04 + i * 0.055, 1.01], [1.01 + i * 0.055, 1.01]], 0.01, 2), 0.5)), to: 'gap', sink: 0.02, wall: 'black', dir: IN, lv: 1 },
    ...handle(2.33, 0.95, 'black', 0.16),
  ];
  return { sweep: { L, half: w, section: sections(lines), sharp: [0.3, 0.16, 0.4, 0.12, 0.2, 0.2, 0.45], bulge: flares(spec, 0.03, 0.09, 1.0), xs: [1.3, 1.7, 1.85, 2.0],
    nose: { r: 0.05, bow: 0.07, pow: 4, reach: 0.7, lean: lean([[0.4, 0.03], [0.6, 0], [0.74, 0.03], [1.1, 0.04]]) }, tail: { r: 0.05, bow: 0.02, pow: 4, reach: 0.7, lean: lean([[0.4, 0.03], [0.6, 0], [1.1, 0], [1.84, 0.06]]) } }, b, cuts, spare: true };
}

/* ---------------------------------------------------------------- the coupe */
function morrow(spec, seg) {
  const L = spec.length, w = spec.half, N = [-1, 0.5], R = [L - 0.4, 9];
  const lines = {
    floor: [[0, 0.26], [0.6, 0.19], [L - 0.7, 0.2], [L, 0.32]], w: [[0, w - 0.05], [0.8, w - 0.006], [1.6, w - 0.004], [2.6, w - 0.014], [3.6, w], [4.2, w - 0.01], [L, w - 0.06]],
    lowIn: 0.045, lowY: [[0, 0.36], [1.4, 0.31], [3.3, 0.31], [L, 0.42]], midY: [[0, 0.58], [1.6, 0.56], [L, 0.62]], shIn: [[0, 0.01], [2.4, 0.014], [L, 0.012]],
    shY: [[0, 0.75], [0.5, 0.8], [1.7, 0.82], [2.4, 0.815], [2.9, 0.835], [3.5, 0.9], [4.1, 0.915], [L, 0.89]],   // the hip: a dip behind the door and a rise over the rear wheel
    beltIn: [[0, 0.09], [1.5, 0.085], [2.4, 0.1], [3.1, 0.1], [3.8, 0.12], [L, 0.13]], beltY: [[0, 0.8], [0.5, 0.852], [1.7, 0.895], [2.5, 0.9], [3.1, 0.93], [3.7, 0.985], [L, 0.955]],
    railZ: [[0, 0.62], [1.7, 0.665], [2.5, 0.575], [3.0, 0.545], [3.7, 0.56], [4.1, 0.63], [L, 0.63]], railY: [[0, 0.815], [0.5, 0.875], [1.78, 0.935], [2.42, 1.2], [2.75, 1.245], [3.1, 1.225], [3.75, 1.055], [4.15, 0.985], [L, 0.965]], topY: [[0, 0.825], [0.5, 0.895], [1.62, 0.96], [2.34, 1.245], [2.72, 1.3], [3.05, 1.285], [3.8, 1.075], [4.2, 0.995], [L, 0.985]],
  };
  const dlo = [[2.08, 0.955], [3.38, 0.985], [3.12, 1.165], [2.78, 1.2], [2.5, 1.165]];
  const b = { door: [[1.92, 0.31], [3.08, 0.3], [3.12, 0.92], [3.1, 1.196], [2.78, 1.217], [2.46, 1.178], [1.92, 0.91]], dlo, frameOf: 'chrome', frame: 0.013,
    screen: { y: [0.972, 1.235], z: [0.6, 0.51], x: [1.4, 2.75] }, back: { y: [1.03, 1.24], z: [0.5, 0.47], x: [2.95, 4.05] },
    shut: [['top', [[0.12, 0], [0.13, 0.55], [0.22, 0.735], [1.0, 0.75], [1.86, 0.735]], 0.007, 0.78, 1.05], ['top', [[4.02, 0], [4.02, 0.52], [4.1, 0.655], [L - 0.04, 0.64]], 0.007, 0.88, 1.1]] };
  const cuts = [
    // four lamps in a full-width recess with fine bars; the bumper blade is a bright band of the same skin
    ...[0.555, 0.735].flatMap((z) => [{ cells: [cell('front', circle(z, 0.685, 0.034, seg), ...N)], to: 'head', sink: 0.02, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', circle(z, 0.685, 0.07, seg), ...N)], to: 'bowl', sink: 0.05, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', circle(z, 0.685, 0.07, seg), ...N)], to: 'head', lv: 2 }, { cells: [cell('front', circle(z, 0.685, 0.08, seg), ...N)], to: 'chrome', sink: 0.004, wall: 'chrome', dir: FACE, lv: 1 }]),
    { cells: slots('front', -0.455, 0.455, 0.612, 0.758, 6, 0.6, ...N), to: 'gap', sink: 0.05, wall: 'black', dir: FACE, lv: 0 }, { cells: [cell('front', round(rect(-0.85, 0.595, 0.85, 0.775), 0.03), -1, 0.2)], to: 'black', sink: 0.03, wall: 'black', dir: FACE, lv: 2 },
    { cells: [cell('front', rect(0.62, 0.42, 0.78, 0.455), ...N)], to: 'amber', sink: 0.01, wall: 'black', dir: FACE, lv: 1 }, { cells: slots('front', -0.5, 0.5, 0.37, 0.46, 3, 0.6, ...N), to: 'gap', sink: 0.03, wall: 'black', dir: FACE, lv: 1 },
    { cells: [cell('front', rect(-2, 0.505, 2, 0.565), -1, 0.32)], to: 'chrome', sink: -0.022, wall: 'chrome', lv: 1 }, { cells: [cell('rear', rect(-2, 0.545, 2, 0.605), L - 0.34, 9)], to: 'chrome', sink: -0.022, wall: 'chrome', lv: 1 },
    // tail: two long bars a side in a dark panel
    ...[0, 1].map((i) => ({ cells: [cell('rear', round(rect(0.42, 0.695 + i * 0.078, 0.8, 0.757 + i * 0.078), 0.02, 3), ...R)], to: 'tail', sink: 0.012, wall: 'chrome', dir: BACK, lv: 2 })), { cells: [cell('rear', rect(0.3, 0.725, 0.385, 0.805), ...R)], to: 'white', sink: 0.012, wall: 'chrome', dir: BACK, lv: 1 },
    { cells: [cell('rear', round(rect(-0.82, 0.665, 0.82, 0.865), 0.03), L - 0.2, 9)], to: 'black', sink: 0.02, wall: 'paint', dir: BACK, lv: 1 }, plateOf('rear', 0.455, ...R),
    ...[0.5, 0.6].map((z) => ({ cells: [cell('rear', circle(z, 0.4, 0.036, seg), ...R)], to: 'gap', sink: 0.09, wall: 'chrome', dir: BACK, lv: 0 })),
    // bonnet: a raised centre with two slots, and gills behind the front wheel
    ...[0.13, 0.19, 0.25].map((z) => ({ cells: [cell('top', round([[1.12, z], [1.5, z], [1.5, z + 0.026], [1.12, z + 0.026]], 0.01, 2), 0.9)], to: 'gap', sink: 0.02, wall: 'black', dir: DOWN, lv: 1 })),
    ...[0, 1, 2].map((i) => ({ cells: [cell('side', round([[1.52 + i * 0.075, 0.55], [1.55 + i * 0.075, 0.55], [1.6 + i * 0.075, 0.71], [1.57 + i * 0.075, 0.71]], 0.012, 2), 0.5)], to: 'gap', sink: 0.025, wall: 'chrome', dir: IN, lv: 1 })),
    { cells: [cell('side', rect(1.36, 0, 3.3, 0.268), 0.5)], to: 'black', only: ['paint'], lv: 1 },
    ...handle(2.86, 0.79, 'chrome', 0.16), filler(3.96, 0.74),
  ];
  const f = flares(spec, 0.02, 0.09, 0.86), S = sections(lines);
  return { sweep: { L, half: w, section: (x) => { const s = S(x), k = Math.max(0, Math.min(1, (x - 0.35) / 0.8)) * Math.max(0, Math.min(1, (1.72 - x) / 0.2)); s[7] = [0.33, s[7][1] + 0.028 * k]; s[8] = [0, s[7][1]]; return s; }, sharp: [0.4, 0.3, 0.5, 0.12, 0.3, 0.26, 0.24], bulge: f, xs: [1.7, 2.35, 2.72, 3.08, 3.75, 4.15],
    nose: { r: 0.045, bow: 0.12, pow: 2.6, reach: 0.9, lean: lean([[0.2, 0.13], [0.45, 0.05], [0.6, 0.03], [0.8, 0.0], [1, 0.0]]) }, tail: { r: 0.05, bow: 0.09, pow: 2.8, reach: 0.8, lean: lean([[0.2, 0.12], [0.5, 0.05], [0.7, 0.03], [0.93, 0.0], [1.05, 0.0]]) } }, b, cuts };
}

/* ------------------------------------------------- the car you start with */
function riva(spec, seg) {
  const few = Math.min(seg, 12);
  const L = spec.length, w = spec.half, N = [-1, 0.75], R = [L - 0.5, 9];
  const lines = {
    floor: [[0, 0.17], [0.5, 0.15], [L - 0.7, 0.16], [L, 0.26]], w: [[0, w - 0.075], [0.45, w - 0.03], [0.96, w], [1.7, w - 0.024], [2.4, w - 0.034], [3.1, w - 0.014], [3.68, w], [4.2, w - 0.02], [L, w - 0.075]],
    lowIn: [[0, 0.03], [1.4, 0.03], [2.4, 0.012], [3.3, 0.03], [L, 0.06]], lowY: [[0, 0.3], [1.4, 0.25], [3.2, 0.27], [L, 0.4]], midY: [[0, 0.47], [1.6, 0.5], [2.6, 0.53], [L, 0.62]],
    shIn: [[0, 0.03], [0.96, 0.012], [2.2, 0.03], [3.68, 0.01], [L, 0.03]], shY: [[0, 0.635], [0.45, 0.72], [0.96, 0.77], [1.7, 0.775], [2.5, 0.79], [3.1, 0.83], [3.68, 0.885], [4.2, 0.885], [L, 0.865]],   // one line over both wheels, low through the door
    beltIn: [[0, 0.15], [0.96, 0.115], [1.7, 0.105], [2.4, 0.12], [3.1, 0.135], [3.68, 0.13], [L, 0.14]], beltY: [[0, 0.695], [0.45, 0.795], [0.96, 0.855], [1.7, 0.885], [2.5, 0.905], [3.1, 0.925], [3.68, 0.965], [4.2, 0.95], [L, 0.925]],
    railZ: [[0, 0.58], [0.96, 0.63], [1.6, 0.66], [2.3, 0.565], [2.9, 0.525], [3.6, 0.53], [4.05, 0.61], [L, 0.62]], railY: [[0, 0.71], [0.45, 0.808], [0.96, 0.868], [1.6, 0.915], [2.22, 1.165], [2.6, 1.212], [2.95, 1.195], [3.6, 1.05], [4.05, 0.965], [4.35, 0.948], [L, 0.955]],
    topY: [[0, 0.715], [0.45, 0.82], [0.96, 0.89], [1.5, 0.94], [2.16, 1.205], [2.56, 1.268], [2.92, 1.256], [3.6, 1.09], [4.08, 0.98], [4.35, 0.962], [L, 0.985]],   // the tail turns up into a lip
  };
  const dlo = [[1.9, 0.938], [3.42, 0.982], [3.2, 1.092], [2.84, 1.158], [2.56, 1.17], [2.3, 1.128]];
  const b = { archGap: 0.04, dloR: 0.03, frame: 0.014, door: [[1.72, 0.27], [2.98, 0.28], [3.06, 0.6], [3.02, 0.94], [2.94, 1.158], [2.56, 1.19], [2.27, 1.146], [1.72, 0.9]], dlo,
    screen: { y: [0.972, 1.188], z: [0.6, 0.49], x: [1.2, 2.6] }, back: { y: [1.03, 1.19], z: [0.485, 0.45], x: [2.8, 4.1] },
    shut: [['top', [[0.34, 0], [0.36, 0.42], [0.5, 0.66], [1.0, 0.745], [1.62, 0.74]], 0.007, 0.7, 1.05], ['top', [[3.98, 0], [3.98, 0.5], [4.06, 0.655], [L - 0.09, 0.64]], 0.007, 0.88, 1.1],
      ['side', [[0.42, 0.655], [0.6, 0.67], [0.7, 0.67]], 0.006, 0.4, 9], ['side', [[3.98, 0.62], [4.3, 0.6], [L, 0.6]], 0.006, 0.4, 9]] };
  // a lamp drawn like an eye: thin at the grille, open at the corner
  const H = [[0.43, 0.575], [0.7, 0.572], [0.93, 0.625], [0.93, 0.718], [0.72, 0.682], [0.46, 0.612]];
  const G = [[-0.58, 0.405], [-0.5, 0.262], [0.5, 0.262], [0.58, 0.405], [0.42, 0.5], [-0.42, 0.5]], inG = (y, top) => (y < 0.405 ? 0.5 + (y - 0.262) * 0.56 : 0.58 - (y - 0.405) * 1.68) - 0.02 - (top ? 0 : 0);
  const mesh = Array.from({ length: 6 }, (_, i) => { const y = 0.274 + i * 0.037, z = Math.min(inG(y), inG(y + 0.023)); return cell('front', rect(-z, y, z, y + 0.023), ...N); });
  const ring = (z, y, r, to, sink, lv = 0) => ({ cells: [cell('rear', circle(z, y, r, r > 0.05 ? seg : few), ...R)], to, sink, wall: 'gap', dir: BACK, lv });
  const cuts = [
    { cells: [cell('front', [[0.45, 0.586], [0.7, 0.583], [0.93, 0.634], [0.93, 0.647], [0.7, 0.596], [0.455, 0.597]], ...N)], to: 'head', sink: 0.006, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 },
    ...[[0.665, 0.622, 0.019], [0.745, 0.64, 0.022], [0.832, 0.662, 0.024]].map(([z, y, r]) => ({ cells: [cell('front', circle(z, y, r, r > 0.05 ? seg : few), ...N)], to: 'head', sink: 0.035, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 })),
    ...[[0.665, 0.622, 0.025], [0.745, 0.64, 0.028], [0.832, 0.662, 0.03]].map(([z, y, r]) => ({ cells: [cell('front', circle(z, y, r, r > 0.05 ? seg : few), ...N)], to: 'chrome', sink: 0.03, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 })),
    { cells: [cell('front', round(H, 0.018), ...N)], to: 'bowl', sink: 0.05, wall: 'black', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', H, ...N)], to: 'head', lv: 2 },
    // the mouth: a mesh in a dark frame, the plate across it, and an intake under each lamp
    plateOf('front', 0.44, ...N), { cells: mesh, to: 'gap', sink: 0.05, wall: 'black', dir: FACE, lv: 0 }, { cells: [cell('front', round(G, 0.03), ...N)], to: 'black', sink: 0.02, wall: 'paint', dir: FACE, lv: 2 },
    { cells: [0, 1, 2].map((i) => cell('front', [[0.7, 0.3 + i * 0.045], [0.87, 0.32 + i * 0.045], [0.87, 0.348 + i * 0.045], [0.7, 0.328 + i * 0.045]], -1, 0.5)), to: 'gap', sink: 0.05, wall: 'black', dir: FACE, lv: 0 }, { cells: [cell('front', round([[0.66, 0.27], [0.9, 0.295], [0.9, 0.475], [0.76, 0.455]], 0.03), -1, 0.5)], to: 'black', sink: 0.028, wall: 'paint', dir: FACE, lv: 1 },
    { cells: [cell('front', circle(0, 0.6, 0.026, few), ...N)], to: 'gap', sink: 0.002, wall: 'chrome', dir: FACE, lv: 0 }, { cells: [cell('front', circle(0, 0.6, 0.036, few), ...N)], to: 'chrome', sink: -0.003, wall: 'chrome', dir: FACE, lv: 0 },   // the maker's ring
    { cells: [cell('front', rect(-2, 0, 2, 0.222), -1, 0.5)], to: 'black', sink: -0.012, wall: 'black', only: ['paint', 'under'], lv: 1 },
    // tail: four rings in a dark band from corner to corner
    ...[0.52, 0.735].flatMap((z) => [ring(z, 0.765, 0.026, 'tail', 0.012), ring(z, 0.765, 0.042, 'gap', 0.02), ring(z, 0.765, 0.066, 'tail', 0.012, 2), ring(z, 0.765, 0.076, 'chrome', 0.002, 1)]),
    { cells: [cell('rear', round(rect(0.3, 0.735, 0.4, 0.795), 0.01, 2), ...R)], to: 'white', sink: 0.012, wall: 'gap', dir: BACK, lv: 1 },
    { cells: [cell('rear', circle(0, 0.765, 0.026, few), ...R)], to: 'gap', sink: 0.01, wall: 'chrome', dir: BACK, lv: 0 }, { cells: [cell('rear', circle(0, 0.765, 0.036, few), ...R)], to: 'chrome', sink: 0.004, wall: 'chrome', dir: BACK, lv: 0 },
    { cells: [cell('rear', round([[-0.86, 0.682], [0.86, 0.682], [0.84, 0.85], [-0.84, 0.85]], 0.03), L - 0.4, 9)], to: 'black', sink: 0.014, wall: 'paint', dir: BACK, lv: 1 },
    plateOf('rear', 0.555, ...R), { cells: [cell('rear', round(rect(-0.33, 0.47, 0.33, 0.64), 0.025), ...R)], to: 'paint', sink: 0.014, wall: 'paint', dir: BACK, lv: 0 },
    { cells: [cell('rear', rect(0.66, 0.44, 0.84, 0.462), ...R)], to: 'tail', sink: 0.006, wall: 'black', dir: BACK, lv: 1 },
    // under it a diffuser: deep bays between upright fins, a pair of pipes a side
    ...[0.53, 0.655].flatMap((z) => [{ cells: [cell('rear', circle(z, 0.335, 0.042, few), ...R)], to: 'gap', sink: 0.1, wall: 'chrome', dir: BACK, lv: 0 }, { cells: [cell('rear', circle(z, 0.335, 0.05, few), ...R)], to: 'chrome', sink: -0.02, wall: 'chrome', dir: BACK, lv: 0 }]),
    { cells: [-0.42, -0.252, -0.084, 0.084, 0.252].map((z) => cell('rear', rect(z + 0.014, 0, z + 0.154, 0.365), L - 0.45, 9)), to: 'gap', sink: 0.07, wall: 'black', dir: BACK, only: ['paint', 'under'], lv: 0 },
    { cells: [cell('rear', round([[-0.8, 0], [0.8, 0], [0.74, 0.4], [-0.74, 0.4]], 0.03), L - 0.45, 9)], to: 'black', sink: 0.004, wall: 'paint', dir: BACK, only: ['paint', 'under'], lv: 1 },
    // a dark sill under the door and a gill behind the front wheel
    { cells: [cell('side', [[1.3, 0], [3.35, 0], [3.3, 0.235], [1.36, 0.22]], 0.5)], to: 'black', sink: -0.01, wall: 'black', only: ['paint'], lv: 1 },
    { cells: [cell('side', round([[1.42, 0.52], [1.6, 0.55], [1.63, 0.6], [1.41, 0.6]], 0.012, 2), 0.5)], to: 'gap', sink: 0.03, wall: 'black', dir: IN, lv: 0 },
    ...handle(2.74, 0.8, 'paint', 0.17), filler(3.9, 0.7),
  ];
  const f = flares(spec, 0.026, 0.1, 0.84), S = sections(lines), on = (x, a, c, e, g) => { const t = Math.max(0, Math.min(1, (x - a) / (c - a))), u = Math.max(0, Math.min(1, (g - x) / (g - e))), k = Math.min(t, u); return k * k * (3 - 2 * k); };
  // the bonnet: a raised middle with an edge you can see from the seat
  return { sweep: { L, half: w, section: (x) => { const s = S(x), k = on(x, 0.3, 0.9, 1.3, 1.62); s[7] = [s[7][0] + (0.4 - s[7][0]) * k, s[7][1] + 0.02 * k]; s[8] = [0, s[7][1] + 0.004 * k]; return s; },
    sharp: [0.35, 0.35, 0.5, 0.1, 0.34, 0.26, 0.34], bulge: f, xs: [0.6, 1.35, 1.62, 2.2, 2.56, 2.95, 3.6, 4.08, 4.35],
    nose: { r: 0.06, bow: 0.34, pow: 2.3, reach: 1.15, lean: lean([[0.14, 0.02], [0.24, 0.0], [0.42, 0.045], [0.56, 0.04], [0.66, 0.1], [0.76, 0.22], [1, 0.3]]) }, tail: { r: 0.03, bow: 0.2, pow: 2.5, reach: 0.95, lean: lean([[0.15, 0.17], [0.4, 0.07], [0.62, 0.025], [0.7, 0.035], [0.86, 0.045], [0.97, 0.0], [1.05, 0.0]]) } }, b, cuts };
}

/* ------------------------------------------------- the one with the engine behind you (2026-12-24) */
function kestrel(spec, seg) {
  const few = Math.min(seg, 12), L = spec.length, w = spec.half, N = [-1, 0.8], R = [L - 0.45, 9];
  const lines = {
    floor: [[0, 0.145], [0.5, 0.135], [L - 0.8, 0.14], [L, 0.3]], w: [[0, w - 0.1], [0.45, w - 0.035], [0.96, w - 0.012], [1.6, w - 0.045], [2.3, w - 0.05], [2.95, w - 0.016], [3.6, w], [4.1, w - 0.016], [L, w - 0.075]],
    lowIn: [[0, 0.03], [1.4, 0.035], [2.4, 0.01], [3.2, 0.03], [L, 0.05]], lowY: [[0, 0.24], [1.4, 0.22], [3.2, 0.24], [L, 0.4]], midY: [[0, 0.38], [1.6, 0.42], [2.8, 0.52], [L, 0.62]],
    shIn: [[0, 0.03], [0.96, 0.01], [2.0, 0.035], [3.6, 0.008], [L, 0.03]], shY: [[0, 0.5], [0.45, 0.605], [0.96, 0.725], [1.6, 0.7], [2.3, 0.72], [2.95, 0.785], [3.6, 0.845], [4.1, 0.85], [L, 0.835]],
    beltIn: [[0, 0.16], [0.96, 0.12], [1.7, 0.125], [2.4, 0.15], [3.1, 0.15], [3.6, 0.125], [L, 0.14]], beltY: [[0, 0.555], [0.45, 0.665], [0.96, 0.805], [1.6, 0.8], [2.3, 0.82], [2.95, 0.86], [3.6, 0.91], [4.1, 0.9], [L, 0.885]],
    railZ: [[0, 0.56], [0.96, 0.62], [1.4, 0.645], [2.05, 0.54], [2.5, 0.5], [3.1, 0.49], [3.7, 0.57], [L, 0.62]], railY: [[0, 0.565], [0.45, 0.67], [0.96, 0.815], [1.4, 0.84], [2.0, 1.04], [2.35, 1.09], [2.75, 1.075], [3.3, 0.985], [3.8, 0.925], [L, 0.915]],
    topY: [[0, 0.57], [0.45, 0.66], [0.96, 0.775], [1.3, 0.84], [1.95, 1.08], [2.3, 1.142], [2.65, 1.135], [3.3, 1.02], [3.85, 0.94], [4.2, 0.925], [L, 0.955]],   // cab forward, one line from the nose over the roof to the lip
  };
  const dlo = [[1.62, 0.838], [3.0, 0.905], [2.86, 0.985], [2.6, 1.045], [2.34, 1.052], [2.06, 1.01]];
  const b = { archGap: 0.035, dloR: 0.025, frame: 0.014, door: [[1.5, 0.25], [2.74, 0.27], [2.86, 0.56], [2.82, 0.9], [2.62, 1.05], [2.34, 1.072], [2.02, 1.026], [1.5, 0.79]], dlo,
    screen: { y: [0.865, 1.075], z: [0.59, 0.465], x: [1.0, 2.35] }, back: { y: [0.99, 1.09], z: [0.4, 0.42], x: [2.6, 3.6] },
    shut: [['top', [[0.3, 0], [0.33, 0.36], [0.62, 0.55], [1.02, 0.7], [1.36, 0.66], [1.4, 0]], 0.007, 0.6, 1.05], ['top', [[3.0, 0], [3.0, 0.42], [3.12, 0.56], [3.9, 0.6], [4.14, 0.5], [4.16, 0]], 0.007, 0.88, 1.2],
      ['side', [[4.08, 0.55], [4.3, 0.56], [L, 0.58]], 0.006, 0.4, 9]] };
  // a blade of light over a dark slit, and all of the nose under it is mouth
  const H = [[0.5, 0.492], [0.72, 0.5], [0.92, 0.572], [0.92, 0.625], [0.7, 0.572], [0.52, 0.53]];
  const wing = [[0.36, 0.2], [0.86, 0.225], [0.88, 0.4], [0.7, 0.425], [0.44, 0.33]];
  const inlet = [[2.98, 0.47], [3.12, 0.5], [3.16, 0.76], [3.06, 0.79], [2.95, 0.68]];
  const cuts = [
    { cells: [cell('front', [[0.51, 0.52], [0.7, 0.553], [0.92, 0.607], [0.92, 0.62], [0.7, 0.568], [0.52, 0.529]], ...N)], to: 'head', sink: 0.006, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 },
    ...[[0.63, 0.522, 0.016], [0.715, 0.537, 0.018], [0.8, 0.557, 0.02]].map(([z, y, r]) => ({ cells: [cell('front', circle(z, y, r, few), ...N)], to: 'head', sink: 0.03, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 })),
    { cells: [cell('front', round(H, 0.014), ...N)], to: 'bowl', sink: 0.045, wall: 'black', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', H, ...N)], to: 'head', lv: 2 },
    { cells: Array.from({ length: 4 }, (_, i) => cell('front', [[0.47 + (3 - i) * 0.004, 0.225 + i * 0.045], [0.84, 0.243 + i * 0.042], [0.84, 0.264 + i * 0.042], [0.47 + (3 - i) * 0.004, 0.246 + i * 0.045]].map(([z, y]) => [Math.max(z, 0.4 + Math.max(0, y - 0.3) * 1.6), y]), -1, 0.6)), to: 'gap', sink: 0.07, wall: 'black', dir: FACE, lv: 0 },
    { cells: [cell('front', round(wing, 0.03), -1, 0.6)], to: 'black', sink: 0.03, wall: 'paint', dir: FACE, lv: 2 },
    plateOf('front', 0.36, ...N), { cells: slots('front', -0.28, 0.28, 0.2, 0.27, 2, 0.6, ...N), to: 'gap', sink: 0.03, wall: 'black', dir: FACE, lv: 1 },
    { cells: [cell('front', circle(0, 0.53, 0.024, few), ...N)], to: 'gap', sink: 0.002, wall: 'chrome', dir: FACE, lv: 0 }, { cells: [cell('front', circle(0, 0.53, 0.033, few), ...N)], to: 'chrome', sink: -0.003, wall: 'chrome', dir: FACE, lv: 0 },
    { cells: [cell('front', rect(-2, 0, 2, 0.178), -1, 0.5)], to: 'black', sink: -0.014, wall: 'black', only: ['paint', 'under'], lv: 1 },
    // two vents in the bonnet, the air of the front wheels
    { cells: [cell('top', round([[0.72, 0.2], [1.0, 0.24], [1.06, 0.5], [0.9, 0.5]], 0.03), 0.5)], to: 'gap', sink: 0.03, wall: 'black', dir: DOWN, lv: 1 },
    // the flank: the intake the engine breathes through, and a blade of sill
    { cells: [0, 1].map((i) => cell('side', [[3.0 + i * 0.075, 0.52 + i * 0.03], [3.035 + i * 0.075, 0.53 + i * 0.03], [3.05 + i * 0.055, 0.74], [3.02 + i * 0.05, 0.72]], 0.5)), to: 'gap', sink: 0.09, wall: 'black', dir: IN, lv: 0 },
    { cells: [cell('side', round(inlet, 0.02), 0.5)], to: 'black', sink: 0.045, wall: 'paint', dir: IN, lv: 2 },
    { cells: [cell('side', [[1.3, 0], [3.25, 0], [3.2, 0.225], [1.36, 0.19]], 0.5)], to: 'black', sink: -0.016, wall: 'black', only: ['paint'], lv: 1 },
    { cells: [cell('side', round([[1.36, 0.42], [1.47, 0.45], [1.47, 0.62], [1.4, 0.6]], 0.012, 2), 0.5)], to: 'gap', sink: 0.035, wall: 'black', dir: IN, lv: 0 },
    // the engine cover: slats you see the heat through
    { cells: Array.from({ length: 5 }, (_, i) => cell('top', [[3.44 + i * 0.09, -0.3], [3.49 + i * 0.09, -0.3], [3.49 + i * 0.09, 0.3], [3.44 + i * 0.09, 0.3]], 0.85)), to: 'gap', sink: 0.03, wall: 'black', dir: DOWN, lv: 1 },
    // tail: one line of light from corner to corner in a dark panel, mesh under it
    { cells: [cell('rear', [[-0.88, 0.775], [0.88, 0.775], [0.88, 0.796], [-0.88, 0.796]], ...R)], to: 'tail', sink: 0.008, wall: 'gap', dir: BACK, lv: 1 },
    ...[0.62].map((z) => ({ cells: [cell('rear', [[z - 0.1, 0.725], [0.88, 0.725], [0.88, 0.8], [z - 0.06, 0.8]], ...R)], to: 'tail', sink: 0.008, wall: 'gap', dir: BACK, lv: 2 })),
    { cells: slots('rear', -0.46, 0.46, 0.665, 0.755, 4, 0.55, ...R), to: 'gap', sink: 0.05, wall: 'black', dir: BACK, lv: 0 },
    { cells: [cell('rear', round([[-0.9, 0.655], [0.9, 0.655], [0.88, 0.815], [-0.88, 0.815]], 0.025), L - 0.4, 9)], to: 'black', sink: 0.016, wall: 'paint', dir: BACK, lv: 1 },
    plateOf('rear', 0.555, ...R), { cells: [cell('rear', rect(0.5, 0.565, 0.6, 0.6), ...R)], to: 'white', sink: 0.006, wall: 'gap', dir: BACK, lv: 1 },
    ...[0.13, 0.27].flatMap((z) => [{ cells: [cell('rear', circle(z, 0.4, 0.046, few), ...R)], to: 'gap', sink: 0.1, wall: 'chrome', dir: BACK, lv: 0 }, { cells: [cell('rear', circle(z, 0.4, 0.056, few), ...R)], to: 'chrome', sink: -0.02, wall: 'chrome', dir: BACK, lv: 0 }]),
    { cells: [-0.6, -0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45].map((z) => cell('rear', rect(z + 0.014, 0, z + 0.136, 0.3), L - 0.45, 9)), to: 'gap', sink: 0.08, wall: 'black', dir: BACK, only: ['paint', 'under'], lv: 0 },
    { cells: [cell('rear', round([[-0.84, 0], [0.84, 0], [0.76, 0.34], [0.36, 0.47], [-0.36, 0.47], [-0.76, 0.34]], 0.03), L - 0.45, 9)], to: 'black', sink: 0.004, wall: 'paint', dir: BACK, only: ['paint', 'under'], lv: 1 },
    ...handle(2.6, 0.74, 'paint', 0.15), filler(3.72, 0.7),
  ];
  const S = sections(lines);
  return { sweep: { L, half: w, section: (x) => { const s = S(x), k = Math.max(0, Math.min(1, (x - 0.4) / 0.5)) * Math.max(0, Math.min(1, (1.4 - x) / 0.3)); s[7] = [s[7][0], s[7][1] - 0.012 * k]; s[8] = [0, s[7][1] - 0.006 * k]; return s; },   // the bonnet dips between its two wings
    sharp: [0.35, 0.35, 0.5, 0.16, 0.36, 0.28, 0.34], bulge: flares(spec, 0.03, 0.1, 0.82), xs: [0.6, 1.3, 1.95, 2.3, 2.65, 3.3, 3.85, 4.2],
    nose: { r: 0.05, bow: 0.4, pow: 2.2, reach: 1.2, lean: lean([[0.12, 0.0], [0.2, 0.01], [0.34, 0.075], [0.46, 0.11], [0.56, 0.19], [0.68, 0.34], [1, 0.5]]) }, tail: { r: 0.03, bow: 0.16, pow: 2.6, reach: 0.9, lean: lean([[0.15, 0.2], [0.4, 0.07], [0.64, 0.03], [0.72, 0.04], [0.86, 0.045], [0.94, 0.0], [1.05, 0.0]]) } }, b, cuts };
}

/* ------------------------------------------------- the open one, for the seafront (2026-12-24) */
function lumen(spec, seg) {
  const m = morrow({ ...spec }, seg), L = spec.length, w = spec.half, few = Math.min(seg, 12), N = [-1, 0.5], R = [L - 0.4, 9];
  const lines = {
    floor: [[0, 0.24], [0.6, 0.18], [L - 0.7, 0.19], [L, 0.3]], w: [[0, w - 0.07], [0.8, w - 0.008], [1.6, w - 0.006], [2.6, w - 0.018], [3.6, w], [4.2, w - 0.014], [L, w - 0.09]],
    lowIn: 0.04, lowY: [[0, 0.34], [1.4, 0.3], [3.3, 0.3], [L, 0.4]], midY: [[0, 0.55], [1.6, 0.54], [L, 0.58]], shIn: [[0, 0.02], [2.4, 0.016], [L, 0.02]],
    shY: [[0, 0.7], [0.5, 0.775], [1.7, 0.8], [2.5, 0.79], [3.0, 0.81], [3.6, 0.865], [4.2, 0.85], [L, 0.79]],
    beltIn: [[0, 0.1], [1.5, 0.09], [2.4, 0.1], [3.8, 0.13], [L, 0.15]], beltY: [[0, 0.76], [0.5, 0.83], [1.7, 0.87], [2.5, 0.865], [3.1, 0.88], [3.7, 0.925], [4.2, 0.9], [L, 0.835]],
    railZ: [[0, 0.6], [1.7, 0.665], [3.6, 0.66], [L, 0.6]], railY: [[0, 0.78], [0.5, 0.855], [1.7, 0.91], [2.5, 0.905], [3.1, 0.915], [3.7, 0.95], [4.2, 0.92], [L, 0.85]], topY: [[0, 0.79], [0.5, 0.875], [1.62, 0.935], [1.95, 0.935], [3.3, 0.94], [3.75, 0.965], [4.2, 0.935], [L, 0.86]],
  };
  const dlo = [[2.0, 0.9], [2.9, 0.9], [2.5, 1.2]];
  const b = { ...m.b, open: true, dlo, well: [[1.98, -0.72], [3.36, -0.7], [3.36, 0.7], [1.98, 0.72]], door: [[1.92, 0.31], [3.06, 0.3], [3.12, 0.6], [3.1, 0.95], [1.92, 0.95]], screen: { y: [0.94, 1.35], z: [0.62, 0.52], x: [1.72, 2.24] }, back: null,
    shut: [['top', [[0.14, 0], [0.15, 0.5], [0.24, 0.69], [1.0, 0.73], [1.78, 0.72]], 0.007, 0.74, 1.05], ['top', [[3.72, 0], [3.72, 0.5], [3.82, 0.63], [L - 0.05, 0.6]], 0.007, 0.8, 1.1]] };
  const T = [[0.36, 0.615], [0.86, 0.6], [0.86, 0.72], [0.4, 0.735]];
  const cuts = [
    // one round lamp a side in a bright ring, and a low wide mouth of fine bars
    { cells: [cell('front', circle(0.665, 0.655, 0.045, seg), ...N)], to: 'head', sink: 0.02, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', circle(0.665, 0.655, 0.092, seg), ...N)], to: 'bowl', sink: 0.055, wall: 'chrome', dir: FACE, keep: 'lens', lv: 0 }, { cells: [cell('front', circle(0.665, 0.655, 0.092, seg), ...N)], to: 'head', lv: 2 }, { cells: [cell('front', circle(0.665, 0.655, 0.107, seg), ...N)], to: 'chrome', sink: -0.006, wall: 'chrome', dir: FACE, lv: 1 },
    { cells: slots('front', -0.42, 0.42, 0.59, 0.7, 5, 0.6, ...N), to: 'gap', sink: 0.05, wall: 'chrome', dir: FACE, lv: 0 }, { cells: [cell('front', round(rect(-0.45, 0.575, 0.45, 0.715), 0.06), ...N)], to: 'black', sink: 0.025, wall: 'chrome', dir: FACE, lv: 2 }, { cells: [cell('front', round(rect(-0.465, 0.56, 0.465, 0.73), 0.07), ...N)], to: 'chrome', sink: -0.004, wall: 'chrome', dir: FACE, lv: 1 },
    { cells: [cell('front', rect(-2, 0.465, 2, 0.52), -1, 0.32)], to: 'chrome', sink: -0.024, wall: 'chrome', lv: 1 }, { cells: [cell('rear', rect(-2, 0.47, 2, 0.525), L - 0.34, 9)], to: 'chrome', sink: -0.024, wall: 'chrome', lv: 1 },
    { cells: [cell('front', round(rect(0.6, 0.37, 0.78, 0.405), 0.015, 2), ...N)], to: 'amber', sink: 0.008, wall: 'chrome', dir: FACE, lv: 1 }, plateOf('front', 0.385, ...N),
    { cells: [cell('rear', round(T, 0.04), ...R)], to: 'tail', sink: 0.006, wall: 'chrome', dir: BACK, lv: 2 }, { cells: [cell('rear', grow(round(T, 0.04), 0.014), ...R)], to: 'chrome', sink: -0.004, wall: 'chrome', dir: BACK, lv: 1 },
    plateOf('rear', 0.655, ...R), { cells: [cell('rear', rect(0.6, 0.4, 0.74, 0.435), ...R)], to: 'white', sink: 0.006, wall: 'chrome', dir: BACK, lv: 1 },
    ...[0.46, 0.55].map((z) => ({ cells: [cell('rear', circle(z, 0.36, 0.034, few), ...R)], to: 'gap', sink: 0.09, wall: 'chrome', dir: BACK, lv: 0 })),
    // a bright line along the flank, and the sill dark
    { cells: [cell('side', rect(1.42, 0.598, 3.26, 0.614), 0.5)], to: 'chrome', sink: -0.006, wall: 'chrome', lv: 0 }, { cells: [cell('side', rect(1.36, 0, 3.3, 0.258), 0.5)], to: 'chrome', sink: -0.006, wall: 'chrome', only: ['paint'], lv: 1 },
    ...handle(2.84, 0.72, 'chrome', 0.17), filler(3.96, 0.68),
  ];
  return { sweep: { ...m.sweep, section: sections(lines), sharp: [0.4, 0.3, 0.5, 0.16, 0.3, 0.3, 0.4], bulge: flares(spec, 0.022, 0.1, 0.84), xs: [1.7, 1.98, 2.4, 2.9, 3.36, 3.7, 4.2],
    nose: { r: 0.06, bow: 0.22, pow: 2.4, reach: 1.0, lean: lean([[0.2, 0.12], [0.45, 0.04], [0.6, 0.02], [0.8, 0.03], [1, 0.08]]) }, tail: { r: 0.06, bow: 0.22, pow: 2.4, reach: 1.0, lean: lean([[0.2, 0.14], [0.5, 0.04], [0.65, 0.02], [0.8, 0.05], [1.05, 0.12]]) } }, b, cuts };
}

/** The Aerons and the Vela: a shape of the street, dressed for speed. Mouth, sills, diffuser and four pipes are cut before the street's own bumper is. */
function tuned(base, { mouth, sill, pipes, lip = 0, drop = 0 }) {
  return (spec, seg) => {
    const m = base(spec, seg), L = spec.length, few = Math.min(seg, 12), N = [-1, 0.6], R = [L - 0.5, 9], [z0, y0, z1, y1] = mouth, S = m.sweep.section;
    const more = [
      ...pipes.flatMap((z) => [{ cells: [cell('rear', circle(z, 0.31, 0.036, few), ...R)], to: 'gap', sink: 0.09, wall: 'chrome', dir: BACK, lv: 0 }, { cells: [cell('rear', circle(z, 0.31, 0.045, few), ...R)], to: 'chrome', sink: -0.018, wall: 'chrome', dir: BACK, lv: 0 }]),
      { cells: [-0.3, -0.15, 0, 0.15].map((z) => cell('rear', rect(z + 0.014, 0, z + 0.136, 0.335), ...R)), to: 'gap', sink: 0.06, wall: 'black', dir: BACK, only: ['paint', 'under'], lv: 0 },
      { cells: [cell('rear', round([[-0.78, 0], [0.78, 0], [0.72, 0.4], [-0.72, 0.4]], 0.03), L - 0.45, 9)], to: 'black', sink: 0.004, wall: 'paint', dir: BACK, only: ['paint', 'under'], lv: 1 },
      { cells: slots('front', -z0 + 0.03, z0 - 0.03, y0 + 0.02, y1 - 0.02, 5, 0.62, ...N), to: 'gap', sink: 0.05, wall: 'black', dir: FACE, lv: 0 }, { cells: [cell('front', round([[-z0, y0], [z0, y0], [z1, y1], [-z1, y1]], 0.03), ...N)], to: 'black', sink: 0.02, wall: 'paint', dir: FACE, lv: 2 },
      { cells: [cell('front', rect(-2, 0, 2, 0.235), -1, 0.5)], to: 'black', sink: -0.014, wall: 'black', only: ['paint', 'under'], lv: 1 },
      { cells: [cell('side', [[sill[0], 0], [sill[1], 0], [sill[1] - 0.05, 0.265], [sill[0] + 0.05, 0.25]], 0.5)], to: 'black', sink: -0.014, wall: 'black', only: ['paint'], lv: 1 },
    ];
    const plate = m.cuts.find((c) => c.plate?.[0] === 'front'), cuts = [...(plate ? [plate] : []), ...more, ...m.cuts.filter((c) => c !== plate)];
    const crown = spec.roof - 0.4;
    return { ...m, sweep: { ...m.sweep, bulge: flares(spec, 0.036, 0.11, 0.84), section: (x) => { const s = S(x); if (lip || drop) { const k = Math.max(0, Math.min(1, (x - L + 0.35) / 0.3)); for (const i of [6, 7, 8]) s[i] = [s[i][0], s[i][1] + lip * k * k]; } void crown; return s; } }, cuts };
  };
}

const DRAW = { 'kestrel-r': kestrel, 'lumen-t': lumen, 'riva-6': riva, 'h-saloon': (s, n) => hale(s, n, false), 'h-estate': (s, n) => hale(s, n, true), 'h-hatch': pip, 'h-suv': tarn, 'h-van': porter, 'drayman': drayman, 'bracken': bracken, 'morrow-v8': morrow,
  'alpine-rs': tuned((s, n) => hale(s, n, false), { mouth: [0.66, 0.262, 0.5, 0.41], sill: [1.32, 3.3], pipes: [0.5, 0.61], lip: 0.03 }), 'alpine-s': tuned((s, n) => hale(s, n, true), { mouth: [0.64, 0.262, 0.52, 0.41], sill: [1.32, 3.36], pipes: [0.5, 0.61] }),
  'vela-gt': tuned(pip, { mouth: [0.6, 0.25, 0.48, 0.4], sill: [1.2, 2.96], pipes: [0.1] }) };
/** @returns { sweep, cuts, b, bed?, spare? } for skin.js */
export function shapeOf(id, spec, level) {
  corner = [4, 2, 1, 0][level];
  const s = DRAW[spec.shape ?? id](spec, [22, 10, 6, 5][level]);
  s.sweep.loose = id === 'riva-6' || id === 'kestrel-r' ? 1.7 : level === 0 && id.startsWith('alpine') ? 1.6 : id === 'h-suv' ? (level === 1 ? 2 : 1.8) : spec.dress === 'police' || level === 1 ? 1.35 : level === 2 && id === 'h-van' ? 1.03 : 1;   // a body with more cut into it takes fewer rings, for the same bill
  // slots, lamps and handles first; then the arches, doors and glass that claim what is left round them
  const base = basics(spec, s.b, [28, 14, 8, 5][level]);
  const arches = base.filter((c) => c.to === null), door = base.filter((c) => c.tag), rest = base.filter((c) => c.to !== null && !c.tag);
  // the lettered band of a cruiser: the skin of the doors itself, a hair proud, so it follows every curve and stops at every gap
  if (spec.dress === 'police') { s.livery = [1.46, 3.42, 0.37, 0.8]; const [a, y, c, d] = [s.livery[0], s.livery[2], s.livery[1], s.livery[3]]; rest.push({ cells: [cell('side', rect(a, y, c, d), 0.5)], to: 'livery', keep: 'paint', sink: -0.002, only: ['paint'], lv: 2 }); }
  s.cuts = [...arches, ...door, ...s.cuts, ...rest];
  return s;
}
/** What of a body is a line on its flank, for the picture the kerb and the traffic wear (streetArt.js). */
export function flankOf(id, spec) { const s = shapeOf(id, spec, 0); return { spec, b: s.b, floor: s.sweep.section(spec.length / 2)[1][1], marks: s.cuts.filter((c) => c.mark).map((c) => c.mark) }; }
