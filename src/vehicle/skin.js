import * as T from 'three';

/* A car body as ONE surface with everything cut into it.

   The skin is a section swept from nose to tail: nine points a half section,
   each following its own line along the car (floor, sill, waist, shoulder,
   belt, roof rail, crown), joined by a curve whose sharpness is set point by
   point, so a shoulder line is a crease in the metal and a roof is not. The
   normals come from the surface itself, not from the triangles, which is why
   the highlights stay smooth on the coarse levels too. Nose and tail are
   rounded over and closed by the same surface.

   Then `cut` takes convex cells out of it, the first to claim a piece of skin
   keeping it: glass, lamps, grille slots, shut lines, wheel arches. A cell may
   sink its piece (a lamp well, a panel gap) or raise it (cladding), and the
   edge that leaves is closed by a wall. Nothing is laid on top of the metal,
   so nothing can float over it or show through it.

   Metres from the nose back (+x), up (+y), the driver's side is +z. One half
   is made and mirrored. */

/** A line drawn through its knots, monotone between them, then softened over `soft` metres so that light runs along it without a step. */
export function line(knots, soft = 0.05) {
  if (typeof knots === 'number') return () => knots;
  const n = knots.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((knots[i + 1][1] - knots[i][1]) / (knots[i + 1][0] - knots[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  const f = (x) => {
    if (x <= knots[0][0]) return knots[0][1] + m[0] * (x - knots[0][0]);
    if (x >= knots[n - 1][0]) return knots[n - 1][1] + m[n - 1] * (x - knots[n - 1][0]);
    let i = 0; while (i < n - 2 && knots[i + 1][0] < x) i++;
    const h = knots[i + 1][0] - knots[i][0], t = (x - knots[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return knots[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + knots[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
  return soft ? (x) => (f(x - soft) + 4 * f(x - soft / 2) + 6 * f(x) + 4 * f(x + soft / 2) + f(x + soft)) / 16 : f;
}

/* ------------------------------------------------------------- the surface */
/** What each level of detail spends: samples per section corner, metres per station, stations round the nose, columns across it. */
const LEVEL = [{ k: 4, step: 0.115, end: 4, cap: 6 }, { k: 2, step: 0.23, end: 2, cap: 3 }, { k: 1, step: 0.9, end: 1, cap: 1 }, { k: 0, step: 1.1, end: 1, cap: 1 }];

/**
 * @param s { L, section(x) -> nine [z, y], sharp: seven fractions, nose, tail:
 *   { r, bow, pow, lean(y), reach }, bulge?(x, y, z) -> outward metres, xs }
 * @returns triangles: { p: [[x, y, z, nx, ny, nz, u, v] x 3] } of the +z half
 */
export const sweep = (s, level) => run(sweeping(s, level));
/** The same with places to stop, see `cutting`. */
export function* sweeping(s, level) {
  const q = LEVEL[level], { L, nose, tail } = s;
  // one half section: [z, y, dz, dy] at a fixed list of parameters
  const samples = [];
  for (let i = 1; i <= 7; i++) for (let j = 0, k = Math.min(q.k, s.sharp[i - 1] < 0.17 ? 2 : 9); j <= k; j++) samples.push([i, k ? j / k : 0.5]);
  const ring = (x) => {
    const V = s.section(x), out = [[V[0][0], V[0][1], V[1][0] - V[0][0], V[1][1] - V[0][1]]];
    for (const [i, t] of samples) {
      const f = s.sharp[i - 1], a = V[i], b = V[i - 1], c = V[i + 1], A = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], C = [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f];
      const r = 1 - t;
      out.push([r * r * A[0] + 2 * r * t * a[0] + t * t * C[0], r * r * A[1] + 2 * r * t * a[1] + t * t * C[1], r * (a[0] - A[0]) + t * (C[0] - a[0]), r * (a[1] - A[1]) + t * (C[1] - a[1])]);
    }
    out.push([0, V[8][1], V[8][0] - V[7][0], V[8][1] - V[7][1]]);
    return out;
  };
  const fr = nose.r * Math.PI / 2, tr = tail.r * Math.PI / 2, W = s.half, end = L - nose.r - tail.r + fr + tr;
  /** Distance along the skin -> the plane it is in and how far the section has drawn in. */
  const at = (t) => t < fr ? [nose.r * (1 - Math.cos(t / nose.r)), nose.r * (1 - Math.sin(t / nose.r))]
    : t > end - tr ? [L - tail.r * (1 - Math.cos((end - t) / tail.r)), tail.r * (1 - Math.sin((end - t) / tail.r))] : [nose.r + t - fr, 0];
  const shift = (x, y, z) => {
    let o = x;
    if (x < nose.reach) { const f = (1 - x / nose.reach) ** 2; o += f * (nose.bow * (Math.abs(z) / W) ** nose.pow + nose.lean(y)); }
    if (x > L - tail.reach) { const f = (1 - (L - x) / tail.reach) ** 2; o -= f * (tail.bow * (Math.abs(z) / W) ** tail.pow + tail.lean(y)); }
    return o;
  };
  const place = (x, inset, R) => {
    const lo = R[0][1], hi = R[R.length - 1][1], mid = (lo + hi) / 2, ky = 1 - inset / ((hi - lo) / 2), kz = 1 - inset / W;
    return R.map(([z, y]) => {
      let Z = z * kz; const Y = mid + (y - mid) * ky;
      if (s.bulge && z > 0.3) Z += s.bulge(x, Y, z);
      return [shift(x, Y, Z), Y, Z];
    });
  };
  const rows = [], uvs = [], e = 0.0015;
  const row = (P, N, u) => { rows.push(P.map((p, j) => [...p, ...N[j]])); uvs.push(u); };
  const norm = (n) => { const l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
  const station = (t) => {
    const [x, inset] = at(t), R = ring(x), P = place(x, inset, R);
    const a = Math.max(0, t - e), b = Math.min(end, t + e), A = at(a), B = at(b), Pa = place(A[0], A[1], ring(A[0])), Pb = place(B[0], B[1], ring(B[0]));
    const N = P.map((p, j) => {
      const T0 = Pb[j].map((v, k) => v - Pa[j][k]), o = ringTangent(x, inset, R[j]);
      return norm([T0[1] * o[2] - T0[2] * o[1], T0[2] * o[0] - T0[0] * o[2], T0[0] * o[1] - T0[1] * o[0]]);
    });
    N[0][2] = N[N.length - 1][2] = 0; N[0] = norm(N[0]); N[N.length - 1] = norm(N[N.length - 1]);
    return [P, N];
  };
  /** The way the ring runs at one of its points, bulge and drawn-in ends included. */
  const ringTangent = (x, inset, R) => {
    const h = 0.0008, l = Math.hypot(R[2], R[3]) || 1, z = R[0], y = R[1];
    const two = [-1, 1].map((g) => { const zz = z + g * h * R[2] / l, yy = y + g * h * R[3] / l; let Z = zz * (1 - inset / W); if (s.bulge && z > 0.3) Z += s.bulge(x, yy, zz); return [shift(x, yy, Z), yy, Z]; });
    return [two[1][0] - two[0][0], two[1][1] - two[0][1], two[1][2] - two[0][2]];
  };
  // stations: round the nose, along the car (a knot where the shape turns), round the tail
  const ts = [];
  for (let i = 0; i <= q.end; i++) ts.push(fr * i / q.end);
  const inner = [], a0 = fr, b0 = end - tr, keys = (level < 3 ? s.xs : s.xs.filter((_, i) => i % 2 === 0)).map((x) => x - nose.r + fr).filter((t) => t > a0 + 0.02 && t < b0 - 0.02).sort((a, b) => a - b);
  for (const [a, b] of [a0, ...keys].map((v, i) => [v, [...keys, b0][i]])) { const n = Math.max(1, Math.round((b - a) / (q.step * (s.loose ?? 1)))); for (let i = 1; i <= n; i++) inner.push(a + (b - a) * i / n); }
  ts.push(...inner);
  for (let i = 1; i <= q.end; i++) ts.push(b0 + tr * i / q.end);
  // the closed ends: the end section's own points drawn straight across
  const face = (T0, tailEnd) => {
    const [x, inset] = at(T0), R = ring(x), P = place(x, inset, R), out = [];
    for (let c = 0; c < q.cap; c++) {
      const k = tailEnd ? 1 - (c + 1) / q.cap : c / q.cap, g = 1e-3;
      const Q = P.map((p) => [shift(x, p[1], p[2] * k), p[1], p[2] * k]);
      const N = Q.map((p) => { const xy = (shift(x, p[1] + g, p[2]) - shift(x, p[1] - g, p[2])) / (2 * g), xz = (shift(x, p[1], p[2] + g) - shift(x, p[1], Math.max(0, p[2] - g))) / (p[2] > g ? 2 * g : g + p[2]); return tailEnd ? norm([1, -xy, k ? -xz : 0]) : norm([-1, xy, k ? xz : 0]); });
      out.push([Q, N, (tailEnd ? end : 0) + (tailEnd ? 1 - k : k - 1) * W]);
    }
    return out;
  };
  for (const [P, N, u] of face(0, false)) row(P, N, u);
  for (const [i, t] of ts.entries()) { row(...station(t), t); if (i % 8 === 7) yield; }
  for (const [P, N, u] of face(end, true)) row(P, N, u);
  const mid = ring(L * 0.45), vs = [0]; for (let j = 1; j < mid.length; j++) vs.push(vs[j - 1] + Math.hypot(mid[j][0] - mid[j - 1][0], mid[j][1] - mid[j - 1][1]));
  const tris = [], vert = (i, j) => [...rows[i][j], uvs[i], vs[j]];
  for (let i = 0; i < rows.length - 1; i++) { if (i % 16 === 15) yield; for (let j = 0; j < rows[0].length - 1; j++) {
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1);
    // split along the shorter diagonal
    const ac = dist(a, c), bd = dist(b, d);
    for (const t of ac <= bd ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) if (area(t) > 1e-8) tris.push({ p: t, tag: '', to: j === 0 ? 'under' : 'paint' });
  } }
  return tris;
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const area = ([a, b, c]) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };

/* ------------------------------------------------------------- the cutters */
/** Points as seen in the view, any winding, corners rounded by `r` (one number or one each). */
export function round(pts, r = 0, n = 4) {
  if (!r || n < 1) return pts;
  return pts.flatMap((p, i) => {
    const q = Array.isArray(r) ? r[i] : r, a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    if (!q) return [p];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), d = Math.min(q, la * 0.48, lb * 0.48);
    const A = [p[0] + (a[0] - p[0]) * d / la, p[1] + (a[1] - p[1]) * d / la], B = [p[0] + (b[0] - p[0]) * d / lb, p[1] + (b[1] - p[1]) * d / lb];
    return Array.from({ length: n + 1 }, (_, k) => { const t = k / n, s = 1 - t; return [s * s * A[0] + 2 * s * t * p[0] + t * t * B[0], s * s * A[1] + 2 * s * t * p[1] + t * t * B[1]]; });
  });
}
/** An open line with its corners turned over `r` metres. */
export const eased = (pts, r, n = 4) => (n < 2 ? pts : [pts[0], ...pts.slice(1, -1).flatMap((p, i) => {
  const a = pts[i], b = pts[i + 2], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), d = Math.min(r, la * 0.48, lb * 0.48);
  return Array.from({ length: n + 1 }, (_, k) => { const t = k / n, s = 1 - t, q = (j) => s * s * (p[j] + (a[j] - p[j]) * d / la) + 2 * s * t * p[j] + t * t * (p[j] + (b[j] - p[j]) * d / lb); return [q(0), q(1)]; });
}), pts[pts.length - 1]]);
const signed = (p) => p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0);
/** The same outline `d` further out (in, when negative). */
export function grow(pts, d) {
  const p = signed(pts) < 0 ? pts.slice().reverse() : pts, n = p.length;
  const E = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  return p.map((a, i) => { const u = E[(i + n - 1) % n], v = E[i], k = d / Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1]); return [a[0] + (u[0] + v[0]) * k, a[1] + (u[1] + v[1]) * k]; });
}
/* The three views: which two coordinates a drawing is in, and the sign that makes a counter-clockwise outline's normals point out. */
const VIEW = { side: [0, 1, 2], front: [2, 1, 0], rear: [2, 1, 0], top: [0, 2, 1] };
/** A cell: the outline seen in `view`, pushed through the car between `lo` and `hi` of the third coordinate. `open`: outline edges that get no wall. */
export function cell(view, pts, lo = -9, hi = 9, open = null) {
  const [a, b, c] = VIEW[view], p = signed(pts) < 0 ? pts.slice().reverse() : pts, planes = [], box = [9, 9, 9, -9, -9, -9];
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]);
    if (l < 1e-7) return;
    const n = [0, 0, 0]; n[a] = (r[1] - q[1]) / l; n[b] = -(r[0] - q[0]) / l;
    planes.push([...n, n[a] * q[0] + n[b] * q[1], open?.includes(i) ? 0 : 1]);
  });
  for (const [u, v] of p) { box[a] = Math.min(box[a], u); box[a + 3] = Math.max(box[a + 3], u); box[b] = Math.min(box[b], v); box[b + 3] = Math.max(box[b + 3], v); }
  box[c] = lo; box[c + 3] = hi;
  if (lo > -9) { const n = [0, 0, 0]; n[c] = -1; planes.push([...n, -lo, 1]); }
  if (hi < 9) { const n = [0, 0, 0]; n[c] = 1; planes.push([...n, hi, 1]); }
  return { planes, box, pts: p };
}
/** A groove `w` wide along a drawn line: a row of cells that meet on their mitres. */
export function groove(view, pts, w, lo, hi, closed = false) {
  const n = pts.length, dir = (i) => { const a = pts[i % n], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const side = pts.map((p, i) => {
    const u = closed || i ? dir((i + n - 1) % n) : dir(0), v = closed || i < n - 1 ? dir(i) : dir(n - 2), k = (w / 2) / Math.max(0.4, 1 + u[0] * v[0] + u[1] * v[1]);
    const m = [-(u[1] + v[1]) * k, (u[0] + v[0]) * k]; return [[p[0] + m[0], p[1] + m[1]], [p[0] - m[0], p[1] - m[1]]];
  });
  return Array.from({ length: closed ? n : n - 1 }, (_, i) => {
    const A = side[i], B = side[(i + 1) % n];
    return cell(view, [A[1], B[1], B[0], A[0]], lo, hi, [closed || i < n - 2 ? 1 : -1, closed || i > 0 ? 3 : -1]);   // edges 1 and 3 are the mitres, whichever way round it is wound
  });
}

const EPS = 1e-6;
/** Cut one convex piece by a cell: [inside, edge walls, outside pieces], or null when it lies clear of it. */
function split(p, { planes }) {
  let poly = p, tags = p.map(() => 0); const outside = [];
  for (const [nx, ny, nz, c, wall] of planes) {
    const d = poly.map((v) => { const k = nx * v[0] + ny * v[1] + nz * v[2] - c; return Math.abs(k) < EPS ? 0 : k; });
    if (d.every((k) => k >= 0)) return null;
    if (d.every((k) => k <= 0)) { for (let i = 0; i < d.length; i++) if (!d[i] && !d[(i + 1) % d.length] && wall) tags[i] = 1; continue; }
    const I = [], It = [], O = [];
    for (let i = 0; i < poly.length; i++) {
      const j = (i + 1) % poly.length, a = poly[i], b = poly[j];
      if (d[i] <= 0) { I.push(a); It.push(d[i] === 0 && d[j] > 0 ? wall : tags[i]); }
      if (d[i] >= 0) O.push(a);
      if (d[i] * d[j] < 0) {
        const t = d[i] / (d[i] - d[j]), m = a.map((v, k) => v + (b[k] - v) * t);
        I.push(m); It.push(d[i] < 0 ? wall : tags[i]); O.push(m);
      }
    }
    if (O.length > 2) outside.push(O);
    if (I.length < 3) return null;
    poly = I; tags = It;
  }
  return [poly, tags, outside];
}
/**
 * Give pieces of the skin to the cuts, in order. A cut: { cells, to: bucket or
 * null (a hole), tag: name (marks the piece and leaves it in play), sink:
 * metres along `dir` (default: against the normal), wall: bucket, keep: bucket
 * for a copy left at the surface, lift: how far the panel round it will be
 * raised, so that the wall reaches it, wallDepth, lv: last level it is made at }.
 * @returns Map 'tag|bucket' -> list of convex pieces
 */
export function cut(tris, cuts, level) { return run(cutting(tris, cuts, level)); }
/** A generator run to its end, for whoever cannot wait. */
export function run(g) { let r = g.next(); while (!r.done) r = g.next(); return r.value; }
/** The same work with a place to stop after every cut (bodies.js `paced`). */
export function* cutting(tris, cuts, level) {
  const done = []; let open = tris.map((t, src) => ({ p: t.p, tag: t.tag, to: t.to, src, box: undefined }));
  for (const c of cuts) {
    if ((c.lv ?? 1) < level) continue;
    for (const cl of c.cells) {
      const next = [], B = cl.box;
      for (const t of open) {
        const p = t.p, b = t.box ??= boxOf(p), hit = b[3] > B[0] && b[0] < B[3] && b[4] > B[1] && b[1] < B[4] && b[5] > B[2] && b[2] < B[5];
        if (!hit || (c.only && !c.only.includes(t.to)) || (c.tag && t.tag)) { next.push(t); continue; }
        const r = split(p, cl);
        if (!r) { next.push(t); continue; }
        const [inside, tags, outside] = r;
        for (const o of outside) next.push({ p: o, tag: t.tag, to: t.to, src: t.src });
        const d = c.sink ?? 0, off = (v) => { const q = v.slice(); for (let k = 0; k < 3; k++) q[k] += c.dir ? c.dir[k] * d : -v[3 + k] * d; return q; };
        const deep = c.wallDepth ?? d, up = (v) => { const q = v.slice(); if (c.lift) for (let k = 0; k < 3; k++) q[k] += v[3 + k] * c.lift; return q; };
        if (c.wall && deep) inside.forEach((a, i) => {
          if (!tags[i]) return;
          const b = inside[(i + 1) % inside.length];
          if (dist(a, b) < 1e-5) return;
          const far = (v) => { const q = v.slice(); for (let k = 0; k < 3; k++) q[k] += c.dir ? c.dir[k] * deep : -v[3 + k] * deep; return q; };
          const w = [up(a), up(b), far(b), far(a)], n = normalOf(w);
          for (const v of w) { v[3] = n[0]; v[4] = n[1]; v[5] = n[2]; }
          w[2][7] += deep; w[3][7] += deep;
          done.push({ p: w, tag: c.tag ? '' : t.tag, to: c.wall });
        });
        if (c.tag) next.push({ p: inside, tag: c.tag, to: t.to, src: t.src });
        else {
          if (c.keep) done.push({ p: inside, tag: t.tag, to: c.keep, src: t.src });
          if (c.to) done.push({ p: d ? inside.map(off) : inside, tag: t.tag, to: c.to, src: t.src });
        }
      }
      open = next;
      yield;
    }
  }
  // every plane that went through a triangle left it in slices: put back together what belongs together
  const out = new Map(), groups = new Map(), into = (t, p) => { const k = t.tag + '|' + t.to; (out.get(k) ?? out.set(k, []).get(k)).push(p); };
  for (const t of [...done, ...open]) {
    if (t.src === undefined) { into(t, t.p); continue; }
    const k = t.src + '|' + t.tag + '|' + t.to; (groups.get(k) ?? groups.set(k, { t, list: [] }).get(k)).list.push(t.p);
  }
  let k = 0;
  for (const { t, list } of groups.values()) { for (const p of joined(list)) into(t, p); if (++k % 60 === 0) yield; }
  return out;
}
const boxOf = (p) => { const b = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]; for (const v of p) for (let k = 0; k < 3; k++) { if (v[k] < b[k]) b[k] = v[k]; if (v[k] > b[k + 3]) b[k + 3] = v[k]; } return b; };
const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 3e-6;
/** Convex pieces of one flat triangle, joined along whole edges for as long as the result stays convex. */
function joined(list) {
  if (list.length < 2) return list;
  const n = normalOf(widest(list));
  const turn = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - b[0], c[1] - b[1], c[2] - b[2]]; return ((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2]) / ((Math.hypot(...u) * Math.hypot(...v)) || 1); };
  const clean = (p) => { let q = p.filter((v, i) => !same(v, p[(i + 1) % p.length])); q = q.filter((v, i) => turn(q[(i + q.length - 1) % q.length], v, q[(i + 1) % q.length]) > 1e-4); return q; };
  const work = list.map(clean).filter((p) => p.length > 2);
  for (let i = 0; i < work.length; i++) for (let j = i + 1; j < work.length; j++) {
    const A = work[i], B = work[j]; let m = null;
    for (let a = 0; a < A.length && !m; a++) for (let b = 0; b < B.length && !m; b++) {
      if (!same(A[a], B[(b + 1) % B.length]) || !same(A[(a + 1) % A.length], B[b])) continue;
      const q = []; for (let k = 1; k <= A.length; k++) q.push(A[(a + k) % A.length]); for (let k = 2; k < B.length; k++) q.push(B[(b + k) % B.length]);
      if (q.every((v, k) => turn(q[(k + q.length - 1) % q.length], v, q[(k + 1) % q.length]) > -1e-4)) m = clean(q);
    }
    if (m && m.length > 2) { work[i] = m; work.splice(j, 1); i = -1; break; }
  }
  return work;
}
const widest = (list) => { let best = null, k = -1; for (const p of list) for (let i = 1; i < p.length - 1; i++) { const a = area([p[0], p[i], p[i + 1]]); if (a > k) { k = a; best = [p[0], p[i], p[i + 1]]; } } return best; };
const normalOf = (p) => { const u = [0, 1, 2].map((k) => p[1][k] - p[0][k]), v = [0, 1, 2].map((k) => p[2][k] - p[0][k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map((k) => k / l); };

/** Pieces of one half as an indexed geometry: `half` 1 as made, -1 mirrored, 0 both. */
export function meshOf(pieces, half = 0) {
  const pos = [], nor = [], uv = [], ix = [], seen = new Map();
  const vert = (v, s) => {
    // one vertex for one place and one normal: the place packed in a number, the few normals there in a list
    const l = Math.hypot(v[3], v[4], v[5]) || 1, place = (Math.round(v[0] * 2e4) + 65536) * 2 ** 34 + (Math.round(v[1] * 2e4) + 65536) * 2 ** 17 + Math.round(v[2] * s * 2e4) + 65536;
    const way = (Math.round(v[3] / l * 60) + 64) * 16384 + (Math.round(v[4] / l * 60) + 64) * 128 + Math.round(v[5] / l * s * 60) + 64;
    let here = seen.get(place); if (!here) seen.set(place, here = []);
    let i; for (let k = 0; k < here.length; k += 2) if (here[k] === way) { i = here[k + 1]; break; }
    if (i === undefined) { i = pos.length / 3; here.push(way, i); pos.push(v[0], v[1], v[2] * s); nor.push(v[3] / l, v[4] / l, v[5] / l * s); uv.push(v[6], v[7]); }
    return i;
  };
  for (const s of half ? [half] : [1, -1]) for (const p of pieces) {
    const id = p.map((v) => vert(v, s));
    for (let i = 1; i < id.length - 1; i++) {
      const [a, b, c] = s > 0 ? [id[0], id[i], id[i + 1]] : [id[0], id[i + 1], id[i]];
      if (a === b || b === c || a === c) continue;
      if (area([p[0], p[i], p[i + 1]]) < 2e-9) continue;
      ix.push(a, b, c);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return g;
}
