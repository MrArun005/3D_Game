/**
 * The people as numbers: the shipped meshes, skinned in node by the game's own
 * arithmetic (world/humanSkeleton.js). No browser, no GPU.
 *
 *   const { people } = await bodies();
 *   const V = pose(people[0], q, hips);          // every vertex, metres, +X ahead, right at +Z
 *   nearest(people[0].lods[1], V, tris, x, y, z) // -> { d, sd, n, tri }: sd < 0 is inside
 */
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { NB, NJ, restPositions, writePalette } from '../../src/world/humanSkeleton.js';

const DIR = new URL('../../public/models/humans/', import.meta.url).pathname;

export async function bodies() {
  await MeshoptDecoder.ready;
  const meta = JSON.parse(readFileSync(DIR + 'skeleton.json'));
  const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(DIR + 'humans.glb');
  const nodes = Object.fromEntries(doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => [n.getName(), n]));
  const people = meta.people.map((p) => ({ ...p, rest: restPositions(p.offsets), lods: [0, 1].map((l) => read(nodes[`${p.name}_l${l}`])) }));
  return { meta, people };
}

function read(node) {
  const p = node.getMesh().listPrimitives()[0], m = node.getWorldMatrix(), A = (s) => p.getAttribute(s), n = A('POSITION').getCount(), e = [];
  const pos = new Float32Array(n * 3), joints = new Uint8Array(n * 4), weights = new Float32Array(n * 4), main = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    A('POSITION').getElement(i, e);
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = m[k] * e[0] + m[4 + k] * e[1] + m[8 + k] * e[2] + m[12 + k];
    joints.set(A('JOINTS_0').getElement(i, []), i * 4); weights.set(A('WEIGHTS_0').getElement(i, []), i * 4);
    main[i] = joints[i * 4];                                    // strongest first: the generator sorts them
  }
  return { n, pos, joints, weights, main, index: Uint32Array.from(p.getIndices().getArray()) };
}

const PAL = new Float32Array(NB * 12);
/** Posed vertices of one mesh. `joints` (NJ*3) gets the joint positions. */
export function pose(person, mesh, q, h, joints = null, out = new Float32Array(mesh.n * 3)) {
  writePalette(q, person.offsets, person.rest, h[0], h[1], h[2], PAL, 0, joints);
  out.fill(0);
  for (let i = 0; i < mesh.n; i++) for (let k = 0; k < 4; k++) {
    const w = mesh.weights[i * 4 + k], b = mesh.joints[i * 4 + k] * 12;
    if (w) for (let r = 0; r < 3; r++) out[i * 3 + r] += w * (PAL[b + r * 4] * mesh.pos[i * 3] + PAL[b + r * 4 + 1] * mesh.pos[i * 3 + 1] + PAL[b + r * 4 + 2] * mesh.pos[i * 3 + 2] + PAL[b + r * 4 + 3]);
  }
  return out;
}

export const restPose = () => { const q = new Float32Array(NJ * 4); for (let i = 3; i < q.length; i += 4) q[i] = 1; return q; };
/* which bones make up what (humanSkeleton.js SIDE) */
export const HAND = { L: [9, 22], R: [13, 23] }, ARM = { L: [7, 8, 9, 22, 24, 26, 28, 30], R: [11, 12, 13, 23, 25, 27, 29, 31] };
/** Triangles whose three corners all pass `keep(main bone)`. */
export function trianglesOf(mesh, keep) {
  const t = [], I = mesh.index;
  for (let i = 0; i < I.length; i += 3) if (keep(mesh.main[I[i]]) && keep(mesh.main[I[i + 1]]) && keep(mesh.main[I[i + 2]])) t.push(i);
  return Uint32Array.from(t);
}
export const verticesOf = (mesh, bones) => Uint32Array.from([...mesh.main.keys()].filter((i) => bones.includes(mesh.main[i])));

/** First hit of a ray on `tris`: { t, x, y, z, n } or null. */
export function cast(mesh, V, tris, o, d) {
  let best = null;
  for (const t of tris) {
    const a = mesh.index[t] * 3, b = mesh.index[t + 1] * 3, c = mesh.index[t + 2] * 3;
    const e1 = [V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]], e2 = [V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]];
    const p = cross(d, e2), det = dot(e1, p);
    if (Math.abs(det) < 1e-12) continue;
    const s = [o[0] - V[a], o[1] - V[a + 1], o[2] - V[a + 2]], u = dot(s, p) / det, q = cross(s, e1), v = dot(d, q) / det, k = dot(e2, q) / det;
    if (u < 0 || v < 0 || u + v > 1 || k < 0 || (best && k > best.t)) continue;
    const n = cross(e1, e2), l = Math.hypot(...n) || 1, f = dot(n, d) > 0 ? -1 / l : 1 / l;
    best = { t: k, p: [o[0] + d[0] * k, o[1] + d[1] * k, o[2] + d[2] * k], n: n.map((x) => x * f) };
  }
  return best;
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const R = { d: 0, sd: 0, tri: -1 };
/** Closest point of `tris` to (x,y,z). `sd` is negative behind the surface. One shared result. */
export function nearest(mesh, V, tris, x, y, z) {
  let bd = Infinity, bs = 0, bt = -1;
  const I = mesh.index;
  for (const t of tris) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ax = V[a], ay = V[a + 1], az = V[a + 2], px = x - ax, py = y - ay, pz = z - az, far = px * px + py * py + pz * pz;
    if (far > 0.09 && far > bd * 4 + 0.09) continue;                            // no triangle here is over 0.3 m across
    const ux = V[b] - ax, uy = V[b + 1] - ay, uz = V[b + 2] - az, vx = V[c] - ax, vy = V[c + 1] - ay, vz = V[c + 2] - az;
    const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, pu = px * ux + py * uy + pz * uz, pv = px * vx + py * vy + pz * vz;
    const D = uu * vv - uv * uv; if (D < 1e-14) continue;
    let s = (vv * pu - uv * pv) / D, w = (uu * pv - uv * pu) / D;
    if (s < 0 || w < 0 || s + w > 1) {                                          // the best of the three edges
      const e = [[Math.min(1, Math.max(0, pu / uu)), 0], [0, Math.min(1, Math.max(0, pv / vv))]];
      const k = Math.min(1, Math.max(0, (uu - uv - pu + pv) / Math.max(1e-12, uu - 2 * uv + vv))); e.push([1 - k, k]);
      let m = Infinity;
      for (const [i, j] of e) { const dx = px - ux * i - vx * j, dy = py - uy * i - vy * j, dz = pz - uz * i - vz * j, q = dx * dx + dy * dy + dz * dz; if (q < m) { m = q; s = i; w = j; } }
    }
    const dx = px - ux * s - vx * w, dy = py - uy * s - vy * w, dz = pz - uz * s - vz * w, q = dx * dx + dy * dy + dz * dz;
    if (q < bd) { bd = q; bt = t; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; bs = dx * nx + dy * ny + dz * nz; }
  }
  R.d = Math.sqrt(bd); R.sd = bs < 0 ? -R.d : R.d; R.tri = bt;
  return R;
}
