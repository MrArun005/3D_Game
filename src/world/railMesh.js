import * as THREE from 'three';

/**
 * Mesh builder for the railway's rolling stock and stations: smooth lofts,
 * chamfered boxes, bent tubes, panels with rounded openings.
 *
 * Every vertex carries colour, atlas uv, `fx` = (glow, roughness, metalness,
 * kind) and `slide` (how far it moves along x when the doors on the -z / +z
 * side open), so one car is one mesh and one draw. Kinds: railLook.js.
 */
const C = new THREE.Color(), lin = new Map();
const rgb = (h) => { let v = lin.get(h); if (!v) { C.set(h); lin.set(h, (v = [C.r, C.g, C.b])); } return v; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Shape3 {
  /** `cell(name)` -> [u0, v0, u1, v1] of the texture sheet; `white` is the plain texel. */
  constructor(cell) { this.cell = cell; this.P = []; this.N = []; this.U = []; this.K = []; this.F = []; this.S = []; this.I = []; this.m = null; }
  /** Everything built inside `fn` is moved by `matrix` (nests). */
  in(matrix, fn) { const was = this.m; this.m = was ? was.clone().multiply(matrix) : matrix; fn(this); this.m = was; return this; }
  at(x, y, z, turn, fn) { return this.in(new THREE.Matrix4().makeRotationY(-turn).setPosition(x, y, z), fn); }      // turn: +x towards +z
  get tris() { return this.I.length / 3; }

  vert(p, n, uv, o) {
    if (this.m) { const e = this.m.elements, [x, y, z] = p, [a, b, c] = n; p = [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; n = unit([e[0] * a + e[4] * b + e[8] * c, e[1] * a + e[5] * b + e[9] * c, e[2] * a + e[6] * b + e[10] * c]); }
    this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]);
    const r = this.cell(o.t ?? 'white'), u = o.t ? uv ?? [0.5, 0.5] : [0.5, 0.5]; this.U.push(r[0] + (r[2] - r[0]) * u[0], r[1] + (r[3] - r[1]) * u[1]);
    const c = rgb(o.c ?? 0xffffff), k = o.k ?? 1; this.K.push(c[0] * k, c[1] * k, c[2] * k); this.F.push(o.g ?? 0, o.r ?? 0.6, o.m ?? 0, o.w ?? 0);
    const s = o.s ?? 0, left = o.left ?? p[2] < 0; this.S.push(left ? s : 0, left ? 0 : s);
    return this.P.length / 3 - 1;
  }
  tri(a, b, c) { this.I.push(a, b, c); }
  /** Flat face, corners anticlockwise as you look at it. */
  face(pts, o = {}, uvs = null) {
    const n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))), std = [[0, 0], [1, 0], [1, 1], [0, 1]], w = o.uv ?? [0, 0, 1, 1];
    const k = pts.map((p, i) => { const q = uvs?.[i] ?? std[i] ?? [0, 0]; return this.vert(p, n, [w[0] + (w[2] - w[0]) * q[0], w[1] + (w[3] - w[1]) * q[1]], o); });
    for (let i = 1; i < k.length - 1; i++) this.tri(k[0], k[i], k[i + 1]);
    return this;
  }
  /** Smooth surface f(u, v) -> [x, y, z], front where u x v points at you; uv(u, v, p) optional. */
  patch(nu, nv, f, o = {}, uv = null) {
    const e = 1e-3, k = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v), du = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), dv = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e)));
      let n = cross(du, dv); if (Math.hypot(...n) < 1e-13) { const w = v < 0.5 ? v + 0.02 : v - 0.02; n = cross(sub(f(Math.min(1, u + e), w), f(Math.max(0, u - e), w)), sub(f(u, w + e), f(u, w - e))); }
      const q = typeof o === 'function' ? o(u, v, p) : o; k.push(this.vert(p, unit(n), uv ? uv(u, v, p) : [u, v], q));
    }
    const W = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; this.tri(k[a], k[a + 1], k[a + W + 1]); this.tri(k[a], k[a + W + 1], k[a + W]); }
    return this;
  }
  /** Box with chamfered edges, by centre and size. `t` puts a picture on the face `on` (x X y Y z Z). */
  box(x, y, z, sx, sy, sz, b = 0.01, o = {}, on = null, pic = null) {
    const h = [sx / 2, sy / 2, sz / 2]; b = Math.min(b, h[0] * 0.98, h[1] * 0.98, h[2] * 0.98);
    const ax = [[0, 1, 2], [1, 2, 0], [2, 0, 1]], c = [x, y, z], P = (a, s, i, si, di, j, sj, dj) => { const p = [...c]; p[a] += s * h[a]; p[i] += si * (h[i] - di); p[j] += sj * (h[j] - dj); return p; };
    for (const [a, i, j] of ax) for (const s of [-1, 1]) {
      const key = s < 0 ? 'xyz'[a] : 'XYZ'[a], q = on && on.includes(key) ? { ...o, ...pic } : o, B = b;
      const r = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, n]) => P(a, s, i, m, B, j, n, B)); if (s < 0) r.reverse();
      /* the picture's own axes: along the ground, then up */
      const across = a === 0 ? 2 : 0, up = a === 1 ? 2 : 1, sg = a === 0 ? -s : a === 2 ? s : 1, su = a === 1 ? -1 : 1;
      this.face(r, q, r.map((p) => [0.5 + (sg * (p[across] - c[across])) / (2 * (h[across] - B)), 0.5 + (su * (p[up] - c[up])) / (2 * (h[up] - B))]));
    }
    if (b > 0) {
      for (const [a, i, j] of ax) for (const m of [-1, 1]) for (const n of [-1, 1]) {          // the twelve edges run along a
        const A = (s, k) => { const p = [...c]; p[a] += s * (h[a] - b); p[i] += m * (h[i] - (k ? b : 0)); p[j] += n * (h[j] - (k ? 0 : b)); return p; };
        const r = [A(-1, 0), A(1, 0), A(1, 1), A(-1, 1)]; if (m * n > 0) r.reverse(); this.face(r, o);
      }
      for (const m of [-1, 1]) for (const n of [-1, 1]) for (const s of [-1, 1]) { const r = [[0, 1, 1], [1, 0, 1], [1, 1, 0]].map((d) => [c[0] + m * (h[0] - d[0] * b), c[1] + n * (h[1] - d[1] * b), c[2] + s * (h[2] - d[2] * b)]); if (m * n * s < 0) r.reverse(); this.face(r, o); }
    }
    return this;
  }
  /** Round bar through points; `bend` rounds the corners. */
  tube(pts, r, o = {}, sides = 7, bend = 0, cap = false) {
    let q = pts;
    if (bend) { q = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const a = unit(sub(pts[i - 1], pts[i])), b = unit(sub(pts[i + 1], pts[i])), l = Math.min(bend, Math.hypot(...sub(pts[i - 1], pts[i])) * 0.49, Math.hypot(...sub(pts[i + 1], pts[i])) * 0.49); for (let k = 0; k <= 4; k++) { const t = k / 4, A = (1 - t) * (1 - t) * l, B = t * t * l; q.push([0, 1, 2].map((d) => pts[i][d] + a[d] * A + b[d] * B)); } } q.push(pts.at(-1)); }
    let up = null; const rings = q.map((p, i) => {
      const d = unit(sub(q[Math.min(q.length - 1, i + 1)], q[Math.max(0, i - 1)])); if (!up) up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; if (Math.hypot(...cross(up, d)) < 1e-3) up = Math.abs(d[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1];
      const s = unit(cross(up, d)), t = cross(d, s); up = t; const R = typeof r === 'function' ? r(i / (q.length - 1)) : r;
      return Array.from({ length: sides + 1 }, (_, k) => { const a = (k / sides) * Math.PI * 2, n = [0, 1, 2].map((e) => s[e] * Math.cos(a) + t[e] * Math.sin(a)); return this.vert([0, 1, 2].map((e) => p[e] + n[e] * R), n, [k / sides, i / (q.length - 1)], o); });
    });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) { this.tri(rings[i][k], rings[i][k + 1], rings[i + 1][k + 1]); this.tri(rings[i][k], rings[i + 1][k + 1], rings[i + 1][k]); }
    if (cap) for (const [i, w] of [[0, -1], [q.length - 1, 1]]) { const d = unit(sub(q[Math.min(q.length - 1, i + 1)], q[Math.max(0, i - 1)])).map((v) => v * w), c = this.vert(q[i], d, [0.5, 0.5], o), e = rings[i].map((id) => { const p = this.P.slice(id * 3, id * 3 + 3); this.P.push(...p); this.N.push(...d); this.U.push(...this.U.slice(id * 2, id * 2 + 2)); this.K.push(...this.K.slice(id * 3, id * 3 + 3)); this.F.push(...this.F.slice(id * 4, id * 4 + 4)); this.S.push(...this.S.slice(id * 2, id * 2 + 2)); return this.P.length / 3 - 1; }); for (let k = 0; k < sides; k++) w > 0 ? this.tri(c, e[k], e[k + 1]) : this.tri(c, e[k + 1], e[k]); }
    return this;
  }
  /** Turned part: profile [[radius, along], ...] about an axis through `c`; hard corners. */
  lathe(c, axis, prof, o = {}, sides = 16) {
    const [i, j, k] = { x: [0, 1, 2], y: [1, 2, 0], z: [2, 0, 1] }[axis];
    for (let q = 0; q < prof.length - 1; q++) {
      const [r0, a0] = prof[q], [r1, a1] = prof[q + 1], n0 = unit([a1 - a0, -(r1 - r0), 0]), W = [];
      for (let s = 0; s <= sides; s++) { const t = (s / sides) * Math.PI * 2, C2 = Math.cos(t), S = Math.sin(t), put = (r, a) => { const p = [...c], n = [0, 0, 0]; p[i] += a; p[j] += r * C2; p[k] += r * S; n[i] = n0[1]; n[j] = n0[0] * C2; n[k] = n0[0] * S; return this.vert(p, n, [0.5 + (r * C2) / (2 * Math.max(r0, r1)), 0.5 + (r * S) / (2 * Math.max(r0, r1))], prof[q][2] ?? o); }; W.push([put(r0, a0), put(r1, a1)]); }
      for (let s = 0; s < sides; s++) { this.tri(W[s][0], W[s + 1][0], W[s + 1][1]); this.tri(W[s][0], W[s + 1][1], W[s][1]); }
    }
    return this;
  }
  /** A flat outline [x, y] pushed from z0 to z1, corners chamfered by b; faces and rim. Anticlockwise. */
  plate(out, z0, z1, o = {}, holes = []) {
    const v2 = (a) => a.map(([x, y]) => new THREE.Vector2(x, y)), cn = v2(out), hs = holes.map(v2), all = [...out, ...holes.flat()], T = THREE.ShapeUtils.triangulateShape(cn, hs);
    for (const [z, n, f] of [[z1, 1, 0], [z0, -1, 1]]) { const k = all.map(([x, y]) => this.vert([x, y, z], [0, 0, n], null, o)); for (const [a, b, c] of T) f ? this.tri(k[a], k[c], k[b]) : this.tri(k[a], k[b], k[c]); }
    for (const [ring, w] of [[out, 1], ...holes.map((h) => [h, -1])]) ring.forEach(([x, y], i) => { const [X, Y] = ring[(i + 1) % ring.length]; const r = [[x, y, z1], [x, y, z0], [X, Y, z0], [X, Y, z1]]; this.face(w > 0 ? r : r.reverse(), o); });
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)), n = this.P.length / 3;
    f('position', this.P, 3); f('normal', this.N, 3); f('uv', this.U, 2); f('color', this.K, 3); f('fx', this.F, 4); f('slide', this.S, 2);
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/** Rounded rectangle, anticlockwise from the bottom left, n points a corner. */
export function rounded(x0, x1, y0, y1, r, n = 4, sides = 0) {
  const out = []; for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]]) for (let i = 0; i <= n; i++) { const t = ((a + (i / n) * 90) * Math.PI) / 180; out.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
  if (sides) for (const k of [n * 3 + 2, n]) { const a = out[k], b = out[k + 1]; out.splice(k + 1, 0, ...Array.from({ length: sides - 1 }, (_, i) => { const t = (i + 1) / sides; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; })); }      // the upright edges in steps, to follow a curved wall
  return out;
}

/**
 * One long side of a car: a skin that follows z(y) with rounded openings cut
 * into it. `q` is the side (-1, 1), `d` how far inside the outer skin it lies
 * and `inner` turns it to face the inside.
 */
export class Side {
  constructor(sh, z, q) { this.sh = sh; this.z = z; this.q = q; }
  at(x, y, d) { return [x, y, this.q * (this.z(y) - d)]; }
  n(y, f = 1) { const e = 0.004, s = (this.z(y + e) - this.z(y - e)) / (2 * e), l = Math.hypot(1, s); return [0, (-s / l) * f, (this.q / l) * f]; }
  #put(x, y, d, f, o, uv) { return this.sh.vert(this.at(x, y, d), this.n(y, f), uv, { left: this.q < 0, ...o }); }
  #tri(f, a, b, c) { if (this.q * f > 0) this.sh.tri(a, b, c); else this.sh.tri(a, c, b); }
  /** The skin between x0..x1 over the heights `ys`; o may be a function of the row's middle height. */
  skin(x0, x1, ys, holes, d, o, inner = false) {
    const f = inner ? -1 : 1, X = [...new Set([x0, x1, ...holes.flatMap((h) => [h.x0, h.x1])])].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b);
    const lo = ys[0], hi = ys.at(-1), Y = [...new Set([...ys, ...holes.flatMap((h) => [h.y0, h.y1])])].filter((y) => y >= lo && y <= hi).sort((a, b) => a - b);
    for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < X.length - 1; i++) {
      const mx = (X[i] + X[i + 1]) / 2, my = (Y[j] + Y[j + 1]) / 2; if (holes.some((h) => mx > h.x0 && mx < h.x1 && my > h.y0 && my < h.y1)) continue;
      const m = typeof o === 'function' ? o(my, mx) : o, k = [[X[i], Y[j]], [X[i + 1], Y[j]], [X[i + 1], Y[j + 1]], [X[i], Y[j + 1]]].map(([x, y]) => this.#put(x, y, d, f, m)); this.#tri(f, k[0], k[1], k[2]); this.#tri(f, k[0], k[2], k[3]);
    }
    for (const h of holes) if (h.r) for (const [cx, cy, sx, sy] of [[h.x0, h.y0, 1, 1], [h.x1, h.y0, -1, 1], [h.x1, h.y1, -1, -1], [h.x0, h.y1, 1, -1]]) {
      const m = typeof o === 'function' ? o(cy, cx) : o, c = this.#put(cx, cy, d, f, m), arc = [0, 1, 2, 3, 4].map((i) => { const t = (i / 4) * Math.PI / 2; return this.#put(cx + sx * h.r * (1 - Math.sin(t)), cy + sy * h.r * (1 - Math.cos(t)), d, f, m); });
      for (let i = 0; i < 4; i++) this.#tri(f * sx * sy, c, arc[i], arc[i + 1]);
    }
    return this;
  }
  /** The band between the outline grown by e0 at depth d0 and by e1 at depth d1. */
  band(h, e0, d0, e1, d1, o, flip = false) {
    const R = (e) => rounded(h.x0 - e, h.x1 + e, h.y0 - e, h.y1 + e, Math.max(0.004, h.r + e), 4, 7), A = R(e0), B = R(e1);
    A.forEach((a, i) => { const j = (i + 1) % A.length, P = [this.at(...a, d0), this.at(...A[j], d0), this.at(...B[j], d1), this.at(...B[i], d1)]; if (Math.hypot(a[0] - A[j][0], a[1] - A[j][1]) < 1e-5) return; if ((this.q > 0) === flip) P.reverse(); this.sh.face(P, { left: this.q < 0, ...o }); });
    return this;
  }
  /** The pane (or a painted panel) that fills an opening. */
  pane(h, d, o, e = 0, back = false) {
    const f = back ? -1 : 1, R = rounded(h.x0 - e, h.x1 + e, h.y0 - e, h.y1 + e, Math.max(0.004, h.r + e), 4, 7), uv = (x, y) => [((x - h.x0) / (h.x1 - h.x0) - 0.5) * this.q * f + 0.5, (y - h.y0) / (h.y1 - h.y0)];
    // rungs from the left edge to the right one, so that it bends with the wall
    const n = R.length, half = n / 2, rung = Array.from({ length: half }, (_, i) => [R[(n - 1 - i + n) % n], R[i]]).map((p) => p.map(([x, y]) => this.#put(x, y, d, f, o, uv(x, y))));
    for (let i = 0; i < half - 1; i++) { const [a, b] = rung[i], [e2, c] = rung[i + 1]; this.#tri(f, a, b, c); this.#tri(f, a, c, e2); }
    return this;
  }
}
