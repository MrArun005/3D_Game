import * as THREE from 'three';

/**
 * Plywood kickers to jump a bicycle off (2026-12-23), on open ground round Little Tokyo. Authored
 * places, held to the plan by test/bikeStunts.test.js: off the road, out of every wall and lane,
 * with a clear run up and a clear landing. All of them are one mesh, one draw, and none past 170 m.
 * A bicycle's wheels stand on `at(x, z)`; to your feet a kicker is a solid; a car does not know it.
 *
 * { x, z } is the middle of the foot of it, `yaw` the way you go up it.
 */
export const KICKER = { L: 2.7, W: 1.5, H: 0.95, bend: 1.55 };
export const RAMPS = [
  { x: 2557.5, z: 1174.1, yaw: -0.0300 },   // block 297: the empty lot by the spawn
  { x: 2580.5, z: 1210.4, yaw: 3.1116 },   // block 297: and back again
  { x: 2289.5, z: 1058.8, yaw: -0.0300 },   // block 292: the empty lot to the north-west
  { x: 2713.8, z: 1094.1, yaw: -0.0300 },   // block 294: the park to the north-east
  { x: 2146.0, z: 1645.6, yaw: 3.1116 },   // block 310: the park to the south-west
];

const rise = (u) => KICKER.H * Math.pow(u / KICKER.L, KICKER.bend);

export class BikeRamps {
  constructor(scene, ground = () => 0, list = RAMPS) {
    this.list = list.map((r) => ({ ...r, c: Math.cos(r.yaw), s: Math.sin(r.yaw), y: ground(r.x, r.z) })); this.mesh = null;
    for (const r of this.list) r.body = { x: r.x + r.c * KICKER.L * 0.72, z: r.z - r.s * KICKER.L * 0.72, yaw: r.yaw + Math.PI / 2, offsets: [-0.45, 0, 0.45], radius: 0.6, reach: 1.1, tag: 'ramp' };
    if (scene && list.length) { this.mesh = new THREE.Mesh(kickers(this.list), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 })); this.mesh.name = 'bike-ramps'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh); }
  }
  /** How high the plywood stands over the ground here: 0 beside it. */
  at = (x, z) => {
    for (const r of this.list) { const dx = x - r.x, dz = z - r.z; if (dx * dx + dz * dz > 12) continue; const u = dx * r.c - dz * r.s, v = dx * r.s + dz * r.c; if (u > 0 && u < KICKER.L && Math.abs(v) < KICKER.W / 2) return rise(u); }
    return 0;
  };
  /** Riding at one, near enough: the touch of the bars (-1..1) that takes you up its middle. 0 when you are going somewhere else. */
  aim(x, z, yaw) {
    for (const r of this.list) {
      const dx = x - r.x, dz = z - r.z; if (dx * dx + dz * dz > 1000) continue; const u = dx * r.c - dz * r.s, v = dx * r.s + dz * r.c, off = Math.atan2(Math.sin(yaw - r.yaw), Math.cos(yaw - r.yaw));
      if (u > -0.6 || Math.abs(off) > 0.22 || Math.abs(v) > 2.2) continue;
      const want = Math.max(-0.12, Math.min(0.12, v / Math.max(5, -u * 0.7))); return Math.max(-0.4, Math.min(0.4, (want - off) * 1.3));
    }
    return 0;
  }
  /** The high end of it, for somebody walking. */
  solids(x, z, out) { for (const r of this.list) if (Math.abs(r.x - x) < 6 && Math.abs(r.z - z) < 6) out.push(r.body); return out; }
  see(x, z) { if (this.mesh) this.mesh.visible = this.list.some((r) => Math.hypot(r.x - x, r.z - z) < 170); }
  dispose() { this.mesh?.removeFromParent(); this.mesh?.geometry.dispose(); this.mesh?.material.dispose(); }
}

/** Every kicker as one geometry: a bent deck of eight boards on ribs, painted lip, open back. */
export function kickers(list) {
  const pos = [], nor = [], uv = [], col = [], A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), K = new THREE.Color(); let r = null;
  const put = (u, y, v) => [r.x + r.c * u + r.s * v, r.y + y, r.z - r.s * u + r.c * v];
  /* four corners, outward by `out` (a direction in the kicker's own frame) */
  const quad = (p, out, hex, w, h) => {
    const q = p.map((a) => put(...a)); A.set(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]); B.set(q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]); N.crossVectors(A, B).normalize();
    const o = [r.c * out[0] + r.s * out[2], out[1], -r.s * out[0] + r.c * out[2]], flip = N.x * o[0] + N.y * o[1] + N.z * o[2] < 0; if (flip) N.negate(); K.set(hex);
    for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]); nor.push(N.x, N.y, N.z); uv.push(i === 1 || i === 2 ? w : 0, i > 1 ? h : 0); col.push(K.r, K.g, K.b); }
  };
  const { L, W } = KICKER, n = 12, T = 0.022, WOOD = [0xb98d58, 0xc29a66, 0xae8350, 0xbd9460], EDGE = 0xd8b482, RIB = 0x9a7446;
  for (r of list) {
    for (let i = 0; i < n; i++) {
      const a = (L * i) / n, b = (L * (i + 1)) / n - 0.006, ya = rise(a), yb = rise(b), h = W / 2, last = i === n - 1;
      quad([[a, ya, -h], [b, yb, -h], [b, yb, h], [a, ya, h]], [-0.4, 1, 0], last ? 0xe2dfd6 : WOOD[(i * 7 + Math.round(r.x)) & 3], b - a, W);
      if (i > 1) quad([[a, ya - T, -h], [b, yb - T, -h], [b, yb - T, h], [a, ya - T, h]], [0.4, -1, 0], RIB, b - a, W);
      for (const s of [-1, 1]) quad([[a, Math.max(0, ya - T), s * h], [b, Math.max(0, yb - T), s * h], [b, yb, s * h], [a, ya, s * h]], [0, 0, s], EDGE, b - a, T);
      /* a red line up each side of the deck: it is seen from far enough to line up on */
      for (const s of [-1, 1]) quad([[a, ya + 0.003, s * (h - 0.09)], [b, yb + 0.003, s * (h - 0.09)], [b, yb + 0.003, s * (h - 0.03)], [a, ya + 0.003, s * (h - 0.03)]], [-0.4, 1, 0], 0xb5352a, b - a, 0.06);
    }
    /* three ribs cut from sheet, both faces of each */
    for (const v of [-W / 2 + 0.03, 0, W / 2 - 0.03]) for (const s of [-1, 1]) for (let i = 1; i < n; i++) { const a = (L * i) / n, b = (L * (i + 1)) / n, z = v + s * 0.009; quad([[a, 0, z], [b, 0, z], [b, Math.max(0.01, rise(b) - T), z], [a, Math.max(0.005, rise(a) - T), z]], [0, 0, s], s * v > 0.1 ? 0xa98050 : RIB, b - a, rise(b)); }
    /* the back: two posts, a rail top and bottom */
    const box = (u0, u1, y0, y1, v0, v1, hex) => { quad([[u1, y0, v0], [u1, y0, v1], [u1, y1, v1], [u1, y1, v0]], [1, 0, 0], hex, v1 - v0, y1 - y0); quad([[u0, y0, v0], [u0, y0, v1], [u0, y1, v1], [u0, y1, v0]], [-1, 0, 0], hex, v1 - v0, y1 - y0); quad([[u0, y1, v0], [u1, y1, v0], [u1, y1, v1], [u0, y1, v1]], [0, 1, 0], hex, u1 - u0, v1 - v0); quad([[u0, y0, v0], [u1, y0, v0], [u1, y0, v1], [u0, y0, v1]], [0, -1, 0], hex, u1 - u0, v1 - v0); for (const [v, s] of [[v0, -1], [v1, 1]]) quad([[u0, y0, v], [u1, y0, v], [u1, y1, v], [u0, y1, v]], [0, 0, s], hex, u1 - u0, y1 - y0); };
    for (const y of [0.0, 0.42, KICKER.H - 0.11]) box(L - 0.05, L - 0.012, y, y + 0.08, -W / 2 + 0.02, W / 2 - 0.02, 0xc7a473);
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g;
}
