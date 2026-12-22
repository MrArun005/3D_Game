/* Reads a car GLB into flat world-space triangle lists, one entry per primitive.
   Skins and the last key of every clip are baked, so a rigged car arrives posed. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as T from 'three';

export async function readCar(file, { pose = true } = {}) {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(file), root = doc.getRoot();
  if (pose) for (const a of root.listAnimations()) for (const c of a.listChannels()) {
    const s = c.getSampler(), out = s.getOutput(), n = c.getTargetNode(), v = out.getElement(out.getCount() - 1, []);
    if (!n) continue;
    ({ translation: () => n.setTranslation(v), rotation: () => n.setRotation(v), scale: () => n.setScale(v) })[c.getTargetPath()]?.();
  }
  const parts = [];
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const skin = node.getSkin(), W = new T.Matrix4().fromArray(node.getWorldMatrix());
    const bones = skin?.listJoints().map((j, i) => new T.Matrix4().fromArray(j.getWorldMatrix()).multiply(new T.Matrix4().fromArray(skin.getInverseBindMatrices().getElement(i, []))));
    for (const p of mesh.listPrimitives()) {
      const A = (s) => p.getAttribute(s), P = A('POSITION'), N = A('NORMAL'), U = A('TEXCOORD_0'), C = A('COLOR_0'), J = A('JOINTS_0'), Wt = A('WEIGHTS_0');
      const n = P.getCount(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = C ? new Float32Array(n * 3) : null, bone = J ? new Int16Array(n) : null;
      const v = new T.Vector3(), q = new T.Vector3(), M = new T.Matrix4(), NM = new T.Matrix3(), e = [];
      for (let i = 0; i < n; i++) {
        M.copy(W);
        if (J) {
          const j = J.getElement(i, []), w = Wt.getElement(i, []); M.elements.fill(0); let t = 0, best = 0;
          for (let k = 0; k < 4; k++) { if (w[k] > w[best]) best = k; t += w[k]; if (w[k]) for (let m = 0; m < 16; m++) M.elements[m] += bones[j[k]].elements[m] * w[k]; }
          if (t) for (let m = 0; m < 16; m++) M.elements[m] /= t;
          bone[i] = j[best];
        }
        v.fromArray(P.getElement(i, e)).applyMatrix4(M).toArray(pos, i * 3);
        if (N) q.fromArray(N.getElement(i, e)).applyMatrix3(NM.getNormalMatrix(M)).normalize().toArray(nor, i * 3);
        if (U) { U.getElement(i, e); uv[i * 2] = e[0]; uv[i * 2 + 1] = e[1]; }
        if (C) { C.getElement(i, e); col.set(e.slice(0, 3), i * 3); }
      }
      const I = p.getIndices(), idx = I ? Uint32Array.from({ length: I.getCount() }, (_, i) => I.getScalar(i)) : Uint32Array.from({ length: n }, (_, i) => i);
      if (new T.Matrix4().copy(W).determinant() < 0) for (let i = 0; i < idx.length; i += 3) { const a = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = a; }
      parts.push({ name: node.getName(), mat: p.getMaterial(), pos, nor, uv, col, idx, bone, joints: skin?.listJoints().map((j) => j.getName()), hasUv: !!U, hasNor: !!N });
    }
  }
  return { doc, parts };
}

/** A texture slot's own UV transform, as a function (the files flip or tile per slot). */
export function slotUv(info) {
  const t = info?.getExtension('KHR_texture_transform');
  if (!t) return (u, v) => [u, v];
  const [ox, oy] = t.getOffset(), [sx, sy] = t.getScale(), c = Math.cos(t.getRotation()), s = Math.sin(t.getRotation());
  return (u, v) => [c * u * sx + s * v * sy + ox, -s * u * sx + c * v * sy + oy];
}

/** Put a car in game axes: nose +X, ground y 0, 4.64 m long, centred. */
export function toCarSpace(parts, L = 4.64) {
  const b = new T.Box3(), v = new T.Vector3();
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) b.expandByPoint(v.fromArray(p.pos, i));
  const s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), k = L / Math.max(s.x, s.z);
  // nose on +Z in every one of these files: (x, z) -> (z, -x)
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) {
    const x = p.pos[i], y = p.pos[i + 1], z = p.pos[i + 2], a = p.nor[i], d = p.nor[i + 2];
    p.pos[i] = (z - c.z) * k; p.pos[i + 1] = (y - b.min.y) * k; p.pos[i + 2] = -(x - c.x) * k; p.nor[i] = d; p.nor[i + 2] = -a;
  }
  return { k, size: s.multiplyScalar(k), put: ([x, y, z]) => [(z - c.z) * k, (y - b.min.y) * k, -(x - c.x) * k] };
}

/** Connected pieces of a part (vertices welded by position). */
export function islands(p, eps = 5e-4) {
  const n = p.pos.length / 3, key = new Map(), w = new Int32Array(n), par = [];
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(p.pos[i * 3 + j] / eps)).join(); let q = key.get(k); if (q === undefined) { q = par.length; par.push(q); key.set(k, q); } w[i] = q; }
  const find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  for (let i = 0; i < p.idx.length; i += 3) { const a = find(w[p.idx[i]]), b = find(w[p.idx[i + 1]]), c = find(w[p.idx[i + 2]]); par[b] = a; par[find(c)] = a; }
  const out = new Map();
  for (let i = 0; i < p.idx.length; i += 3) {
    const r = find(w[p.idx[i]]); let o = out.get(r); if (!o) out.set(r, (o = { tris: [], min: [9, 9, 9], max: [-9, -9, -9] }));
    o.tris.push(i);
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { const v = p.pos[p.idx[i + k] * 3 + j]; o.min[j] = Math.min(o.min[j], v); o.max[j] = Math.max(o.max[j], v); }
  }
  return [...out.values()];
}
