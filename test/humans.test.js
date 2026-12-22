import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { JOINTS, PARENTS, NB, NJ, prepareClip, restPositions, samplePose, writePalette } from '../src/world/humanSkeleton.js';
import { DEMO, EXTREME } from '../tools/humans/demo-clips.mjs';

const DIR = new URL('../public/models/humans/', import.meta.url).pathname;
const meta = JSON.parse(readFileSync(DIR + 'skeleton.json'));
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(DIR + 'humans.glb');

/** Every mesh in metres: { name, lod, n, pos, nrm, uv, joints, weights, index } */
const meshes = doc.getRoot().listNodes().filter(n => n.getMesh()).map((node) => {
  const p = node.getMesh().listPrimitives()[0], m = node.getWorldMatrix(), A = (s) => p.getAttribute(s), n = A('POSITION').getCount(), e = [];
  const pos = new Float64Array(n * 3), nrm = new Float64Array(n * 3), uv = new Float64Array(n * 2), joints = new Uint8Array(n * 4), weights = new Float64Array(n * 4);
  for (let i = 0; i < n; i++) {
    A('POSITION').getElement(i, e); for (let k = 0; k < 3; k++) pos[i * 3 + k] = m[k] * e[0] + m[4 + k] * e[1] + m[8 + k] * e[2] + m[12 + k];
    nrm.set(A('NORMAL').getElement(i, []), i * 3); uv.set(A('TEXCOORD_0').getElement(i, []), i * 2);
    joints.set(A('JOINTS_0').getElement(i, []), i * 4); weights.set(A('WEIGHTS_0').getElement(i, []), i * 4);
  }
  const [, name, lod] = node.getName().match(/^(.*)_l(\d)$/);
  return { name, lod: +lod, n, pos, nrm, uv, joints, weights, index: p.getIndices().getArray() };
});
const near = meshes.filter(m => m.lod === 0), person = (n) => meta.people.find(p => p.name === n);

const clip = (n) => prepareClip([...Object.values(DEMO), ...Object.values(EXTREME)].find(c => c.name === n));
function skin(m, name, t = 0) {
  const p = person(m.name), q = new Float32Array(NJ * 4), h = new Float32Array(3), pal = new Float32Array(NB * 12);
  for (let i = 3; i < NJ * 4; i += 4) q[i] = 1;
  samplePose(clip(name), t, null, 0, 0, q, h);
  writePalette(q, p.offsets, restPositions(p.offsets), ...h.map(x => x * p.hipHeight), pal);
  const out = new Float64Array(m.n * 3);
  for (let i = 0; i < m.n; i++) for (let k = 0; k < 4; k++) {
    const w = m.weights[i * 4 + k], b = m.joints[i * 4 + k] * 12; if (!w) continue;
    for (let r = 0; r < 3; r++) out[i * 3 + r] += w * (pal[b + r * 4] * m.pos[i * 3] + pal[b + r * 4 + 1] * m.pos[i * 3 + 1] + pal[b + r * 4 + 2] * m.pos[i * 3 + 2] + pal[b + r * 4 + 3]);
  }
  return out;
}

test('humans: twelve people, three LODs each, men and women', () => {
  assert.equal(meta.people.length, 12);
  assert.equal(meshes.length, 36);
  assert.ok(meta.people.filter(p => p.sex === 'f').length >= 4 && meta.people.filter(p => p.sex === 'm').length >= 4);
});

test('humans: skeleton contract with the clips', () => {
  assert.deepEqual(meta.joints, JOINTS);
  assert.deepEqual(meta.parents, PARENTS);
  assert.equal(meta.bones.length, NB);
  assert.ok(person(meta.reference.man) && person(meta.reference.woman));
  for (const p of meta.people) {
    const r = restPositions(p.offsets), at = (n) => [0, 1, 2].map(k => r[JOINTS.indexOf(n) * 3 + k]);
    assert.ok(Math.abs(p.hipHeight - p.offsets[0][1]) < 1e-6 && p.hipHeight > .8 && p.hipHeight < 1.15, p.name);
    for (const [s, z] of [['Left', -1], ['Right', 1]]) {
      const [a, f, h] = [at(s + 'Arm'), at(s + 'ForeArm'), at(s + 'Hand')];
      assert.ok(Math.sign(h[2]) === z, `${p.name}: ${s} is at ${z}Z`);
      assert.ok(Math.abs(a[1] - h[1]) < 1e-4 && Math.abs(a[0] - f[0]) < 1e-4 && Math.abs(a[0] - h[0]) < 1e-4, `${p.name}: arms horizontal along Z`);
      assert.ok(at(s + 'ToeBase')[0] > at(s + 'Foot')[0] + .08, `${p.name}: faces +X`);
    }
  }
});

test('humans: finite positions, normals and UVs, UVs inside the atlas', () => {
  for (const m of meshes) {
    for (const a of [m.pos, m.nrm, m.uv]) assert.ok(a.every(Number.isFinite), m.name);
    assert.ok(m.uv.every(x => x >= -.001 && x <= 1.001), `${m.name} l${m.lod} uv range`);
    for (let i = 0; i < m.n; i++) assert.ok(Math.abs(Math.hypot(m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2]) - 1) < .03);
  }
});

test('humans: weights sum to one, strongest first, on bones that exist', () => {
  for (const m of meshes) for (let i = 0; i < m.n; i++) {
    const w = m.weights.subarray(i * 4, i * 4 + 4);
    assert.ok(Math.abs(w[0] + w[1] + w[2] + w[3] - 1) < 1e-6);
    // 8-bit rounding may swap near-equals, nothing more (mid and far read only the first ones)
    assert.ok(w[0] >= w[1] - .02 && w[1] >= w[2] - .02 && w[2] >= w[3] - .02, `${m.name} l${m.lod} v${i} ${[...w]}`);
    for (let k = 0; k < 4; k++) assert.ok(m.joints[i * 4 + k] < NB);
  }
});

test('humans: triangles wind outward', () => {
  for (const m of meshes) {
    let vol = 0, good = 0, all = 0; const P = m.pos, N = m.nrm;
    for (let i = 0; i < m.index.length; i += 3) {
      const [a, b, c] = [m.index[i] * 3, m.index[i + 1] * 3, m.index[i + 2] * 3];
      const u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[c + k] - P[a + k]);
      const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      vol += (P[a] * x[0] + (P[a + 1] - 1) * x[1] + P[a + 2] * x[2]) / 6;
      const s = Math.hypot(...x); all += s; if ([0, 1, 2].reduce((t, k) => t + x[k] * (N[a + k] + N[b + k] + N[c + k]), 0) > 0) good += s;
    }
    assert.ok(vol > .03, `${m.name} l${m.lod}: volume ${vol.toFixed(3)}`);
    assert.ok(good / all > [.95, .9, .82][m.lod], `${m.name} l${m.lod}: ${(good / all * 100).toFixed(1)} % agree with their normals`);
  }
});

test('humans: believable people -- height, feet on the ground', () => {
  for (const m of near) {
    const y = m.pos.filter((_, i) => i % 3 === 1), lo = Math.min(...y), hi = Math.max(...y);
    assert.ok(hi > 1.55 && hi < 1.98, `${m.name} ${hi.toFixed(2)} m`);
    assert.ok(Math.abs(lo) < .02, `${m.name} soles at ${lo.toFixed(3)}`);
  }
});

test('humans: no limb folds flat or tears in a squat, a reach or a stride', () => {
  for (const m of near) {
    const edge = (P, i, j) => Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]);
    for (const c of ['squat', 'overhead', 'stride']) {
      const P = skin(m, c); let long = 0, n = 0;
      for (let i = 0; i < m.index.length; i += 3) for (let k = 0; k < 3; k++) {
        const a = m.index[i + k], b = m.index[i + (k + 1) % 3], r = edge(m.pos, a, b); if (r < .01) continue;
        n++; if (edge(P, a, b) > r * 2.5 + .02) long++;
      }
      assert.ok(P.every(Number.isFinite));
      assert.ok(long / n < .012, `${m.name} ${c}: ${long}/${n} edges stretched`);
    }
  }
});

test('humans: budgets', () => {
  for (const p of meta.people) {
    assert.ok(p.tris[0] <= 8200, `${p.name} near ${p.tris[0]}`);
    assert.ok(p.tris[1] <= 2500, `${p.name} mid ${p.tris[1]}`);
    assert.ok(p.tris[2] <= 1000, `${p.name} far ${p.tris[2]}`);
    assert.deepEqual(p.tris, [0, 1, 2].map(l => meshes.find(m => m.name === p.name && m.lod === l).index.length / 3));
  }
  const sizes = ['humans.glb', 'skeleton.json', 'humans_color.ktx2', 'humans_data.ktx2'].map(f => statSync(DIR + f).size);
  assert.ok(sizes.every(b => b > 5000), `a file is missing its contents: ${sizes}`);
  const bytes = sizes.reduce((a, b) => a + b);
  assert.ok(bytes < 6e6, `download ${(bytes / 1e6).toFixed(2)} MB`);
});

test('humans: no skin comes through the shoulders of a shirt', () => {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (const m of near) for (const [act, t] of [['idle', 0], ['walk', .3], ['run', .2]]) {      // the arms come down: at rest in the T-pose Andre's shoulder was covered
    const at = skin(m, act, t), look = doc.getRoot().listNodes().find(n => n.getName() === `${m.name}_l0`).getMesh().listPrimitives()[0].getAttribute('_LOOK'), region = (i) => look.getElement(i, [])[0], P = (i) => [...at.subarray(i * 3, i * 3 + 3)];
    const cloth = [], bare = [], edges = new Map(), rim = [];
    for (let i = 0; i < m.index.length; i += 3) {
      const [a, b, c] = m.index.subarray(i, i + 3), r = region(a), A = P(a), u = sub(P(b), A), v = sub(P(c), A), n = cross(u, v), L = Math.hypot(...n); if (L < 1e-10) continue;
      const f = { A, u, v, n: n.map(x => x / L), at: A.map((x, k) => x + (u[k] + v[k]) / 3) }; f.r = Math.max(...[A, P(b), P(c)].map(q => Math.hypot(...sub(q, f.at))));
      if (r === meta.regions.top) { cloth.push(f); for (const [p, q] of [[a, b], [b, c], [c, a]]) { const k = [P(p), P(q)].map(x => x.map(y => y.toFixed(4)).join()).sort().join('|'); edges.set(k, edges.has(k) ? null : [P(p), P(q)]); } } else if (r === meta.regions.skin && f.n[1] > .5 && f.n[2] * A[2] > -.03 && Math.abs(m.pos[a * 3 + 2]) < .3) bare.push(f);      // facing up and out: in the armpit, arm and side cross unseen
    }
    for (const e of edges.values()) if (e) for (let t = 0; t <= 1; t += .125) rim.push(e[0].map((x, k) => x + (e[1][k] - x) * t));      // hems, cuffs, collars: skin may come out there
    let worst = 0; const spread = [[1 / 3, 1 / 3], [.6, .2], [.2, .6], [.2, .2], [.05, .05], [.9, .05], [.05, .9]];
    for (const s of bare) for (const [i, j] of spread) {
      const q = s.A.map((x, k) => x + s.u[k] * i + s.v[k] * j); let best = .01, h = -1;
      for (const f of cloth) {
        if (Math.abs(q[1] - f.at[1]) > f.r + .01 || dot(s.n, f.n) < .3) continue;
        const w = sub(q, f.A), d = dot(w, f.n); if (Math.abs(d) >= best) continue;
        const uu = dot(f.u, f.u), vv = dot(f.v, f.v), uv = dot(f.u, f.v), wu = dot(w, f.u), wv = dot(w, f.v), D = uu * vv - uv * uv, a = (vv * wu - uv * wv) / D, b = (uu * wv - uv * wu) / D;
        if (a >= 0 && b >= 0 && a + b <= 1) { best = Math.abs(d); h = d; }
      }
      if (h > worst && !rim.some(p => Math.hypot(...sub(p, q)) < .025)) worst = h;
    }
    assert.ok(worst < .001, `${m.name}, ${act}: skin ${(worst * 1000).toFixed(1)} mm outside the shirt`);
  }
});
