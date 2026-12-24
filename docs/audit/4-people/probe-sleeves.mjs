// Which piece of clothing does the mesh say each forearm is? Area in cm2 by region, left (z<0) and right (z>0), 5 to 20 cm above the wrist, every body and level. node docs/audit/4-people/probe-sleeves.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { REG } from '../../../src/world/humanParts.js';
const NAME = Object.fromEntries(Object.entries(REG).map(([k, v]) => [v, k])); await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(new URL('../../../public/models/humans/humans.glb', import.meta.url).pathname);
for (const node of doc.getRoot().listNodes().filter((n) => n.getMesh())) {
  const pr = node.getMesh().listPrimitives()[0], M = node.getWorldMatrix(), P0 = pr.getAttribute('POSITION'), L0 = pr.getAttribute('_LOOK'), m = { n: P0.getCount(), pos: [], look: [], index: pr.getIndices().getArray() }, e = [];
  for (let i = 0; i < m.n; i++) { P0.getElement(i, e); for (let k = 0; k < 3; k++) m.pos.push(M[k] * e[0] + M[4 + k] * e[1] + M[8 + k] * e[2] + M[12 + k]); L0.getElement(i, e); m.look.push(e[0], 0, 0, 0); }
  const reg = (i) => Math.round(m.look[i * 4]), z = (i) => m.pos[i * 3 + 2]; let wrist = 0; const S = [{}, {}];
  for (let i = 0; i < m.n; i++) wrist = Math.max(wrist, Math.abs(z(i))); wrist -= .19;      // fingertips to wrist
  const ix = m.index;
  for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]], mz = (z(a) + z(b) + z(c)) / 3; if (Math.abs(mz) > wrist - .05 || Math.abs(mz) < wrist - .2) continue;
    const p = (i, k) => m.pos[i * 3 + k], u = [0, 1, 2].map((k) => p(b, k) - p(a, k)), v = [0, 1, 2].map((k) => p(c, k) - p(a, k)), A = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2 * 1e4, s = S[mz > 0 ? 1 : 0], n = NAME[reg(a)] ?? reg(a); s[n] = (s[n] ?? 0) + A; }
  const f = (s) => Object.entries(s).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ');
  console.log(node.getName(), '| left:', f(S[0]), '| right:', f(S[1]));
}
