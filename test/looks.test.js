import * as THREE from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { restPositions } from '../src/world/humanSkeleton.js';
import { buildParts, measure, packParts, overHairline, coverMap, COVER_W, COVER_H, HEADWEAR, MAKERS, OPEN, REG, STYLES } from '../src/world/humanParts.js';
import { BODIES, CAST, HAIRS, crowdLook, fits, suits, uniform, wear } from '../src/world/looks.js';
import { MotionLibrary } from '../src/game/humanMotion.js';
import { HumanOfficers } from '../src/world/officerHuman.js';
import { placePerson } from '../src/game/castPeople.js';
import { TOPS, BOTTOMS, SHOES } from '../src/world/humanLook.js';

const DIR = new URL('../public/models/humans/', import.meta.url).pathname, people = JSON.parse(readFileSync(DIR + 'skeleton.json')).people;
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(DIR + 'humans.glb');
const nodes = new Map(doc.getRoot().listNodes().map((n) => [n.getName(), n]));
/** What humans.js unpack() makes of a mesh. */
const mesh = (name) => {
  const node = nodes.get(name), p = node.getMesh().listPrimitives()[0], m = node.getWorldMatrix(), A = (s) => p.getAttribute(s), n = A('POSITION').getCount(), e = [], o = { n, pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), uv: new Float32Array(n * 2), joints: new Uint8Array(n * 4), weights: new Uint8Array(n * 4), look: new Uint8Array(n * 4), index: p.getIndices().getArray() };
  const look = p.listSemantics().find((s) => /LOOK/i.test(s));
  for (let i = 0; i < n; i++) {
    A('POSITION').getElement(i, e); for (let k = 0; k < 3; k++) o.pos[i * 3 + k] = m[k] * e[0] + m[4 + k] * e[1] + m[8 + k] * e[2] + m[12 + k];
    o.nrm.set(A('NORMAL').getElement(i, []), i * 3); o.uv.set(A('TEXCOORD_0').getElement(i, []), i * 2);
    o.joints.set(A('JOINTS_0').getElement(i, []), i * 4); o.weights.set(A('WEIGHTS_0').getElement(i, []).map((w) => Math.round(w * 255)), i * 4); o.look.set(A(look).getElement(i, []), i * 4);
  }
  return o;
};
const lods = [0, 1, 2].map((l) => people.map((p) => mesh(`${p.name}_l${l}`))), at = people.map((p, v) => measure(lods[0][v], restPositions(p.offsets), p.sex)), parts = buildParts(people, lods, at);
const tris = (name, l) => (parts[name]?.[l].index.length ?? 0) / 3;

test('looks: every look names a body, a hair, clothes and things that exist', () => {
  const check = (body, w, who) => {
    assert.ok(BODIES[body], who); assert.ok(!w.hairStyle || HAIRS.includes(w.hairStyle) && fits(body, w.hairStyle), `${who}: ${w.hairStyle}`);
    for (const [k, list] of [['topKind', TOPS], ['bottomKind', BOTTOMS], ['shoeKind', SHOES]]) assert.ok(!w[k] || list.includes(w[k]), `${who}: ${w[k]}`);
    assert.ok(!w.hat || HEADWEAR.has(w.hat), `${who}: ${w.hat}`); assert.ok(!w.gear || MAKERS[w.gear] && !HEADWEAR.has(w.gear), `${who}: ${w.gear}`);
    for (const k of ['skin', 'top', 'bottom', 'hair', 'shoe', 'accent', 'trim']) assert.ok(!w[k] || /^#[0-9a-f]{6}$/.test(w[k]), `${who}: ${k} ${w[k]}`);
  };
  assert.deepEqual(Object.keys(CAST), ['mika', 'teddy', 'oda', 'pip', 'vale', 'strake']);
  for (const [n, l] of Object.entries(CAST)) check(l.body, wear(n), n);
  for (const n of Object.keys(BODIES)) for (let s = 0; s < 60; s++) check(n, crowdLook(n, s), `${n} ${s}`);
  assert.throws(() => wear('nobody'));
});

test('looks: the same seed is the same person, and a street is not twelve people', () => {
  assert.deepEqual(crowdLook('leo', 7), crowdLook('leo', 7));
  const names = Object.keys(BODIES), seen = new Set(); for (let i = 1; i <= 90; i++) { const w = crowdLook(names[i % 12], i); seen.add([names[i % 12], w.hairStyle, w.topKind, w.top, w.bottom, w.gear, w.hat].join()); }
  assert.ok(seen.size >= 88, `${seen.size} of 90 differ`);
  const u = uniform('marcus', 9, { top: '#26375c' }); assert.ok(u.fixed && !u.gear && !u.hat && !u.topKind, 'a uniform takes nothing out of the wardrobe by chance');
});

test('looks: bodies come without hair, every hair fits the skull box, hats sit on the crown', () => {
  for (const p of people) assert.ok(!parts['body:' + p.name][0].look.some((v, i) => i % 4 === 0 && v === REG.hair), p.name);
  for (const h of HAIRS.slice(2)) for (const l of [0, 1, 2]) { const g = parts['hair:' + h][l]; assert.ok(g.index.length > 90, h); let top = 0; for (let i = 0; i < g.n; i++) top = Math.max(top, g.pos[i * 3 + 1]); assert.ok(top > (l === 2 ? 0.8 : 0.95) && top < 2.1, `${h} ${l}: ${top.toFixed(2)}`); }
  for (const h of ['policeCap', 'fieldCap', 'helmet', 'baseballCap', 'beanie', 'sunHat', 'dressCap']) { const g = parts['head:' + h][0]; let lo = 9, hi = 0; for (let i = 0; i < g.n; i++) { lo = Math.min(lo, g.pos[i * 3 + 1]); hi = Math.max(hi, g.pos[i * 3 + 1]); } assert.ok(hi > 1 && lo > -0.2, `${h}: ${lo.toFixed(2)}..${hi.toFixed(2)}`); }
  assert.ok(overHairline(1, 0, 0) < 0 && overHairline(0, 1, 0) > 0 && overHairline(-1, 0, 0) > 0);
});

test('looks: pieces wind outwards, are whole numbers in bounds and carry UVs', () => {
  for (const [name, levels] of Object.entries(parts)) levels.forEach((g, l) => {
    assert.ok(g.index.every((i) => i < g.n), name);
    assert.ok([...g.pos, ...g.nrm, ...g.uv].every(Number.isFinite), `${name} ${l}`);
  });
  for (let l = 0; l < 3; l++) { const k = packParts(parts, l), total = Object.values(k.range).reduce((s, r) => s + r[1], 0); assert.ok(total <= k.index.length && k.verts.length === k.vertRows * 1024 * 4); for (const [name, [a, n]] of Object.entries(k.range)) assert.equal(n, parts[name][l].index.length, name + a); }
});

test('looks: nobody costs more than before from 11 m on once the fleet has dropped what it may', () => {
  const src = readFileSync(new URL('../src/world/humans.js', import.meta.url), 'utf8'), [mid, far] = src.match(/MOST = \[Infinity, (\d+) \* 3, (\d+) \* 3\]/).slice(1).map(Number);
  assert.ok(mid <= 2453 && far <= 993, 'the longest body there was before');
  for (const p of people) for (const [l, most] of [[1, 2453], [2, 993]]) for (const h of ['policeCap', 'helmet', 'baseballCap', 'beanie', 'sunHat', 'fieldCap']) {
    const covers = fits(p.name, 'crew') ? 'crew' : 'bob2', worst = tris('body:' + p.name, l) + Math.max(tris('hair:' + covers, l), tris('under:short', l) + tris('head:' + h, l));
    assert.ok(worst <= most, `${p.name} ${l} ${h}: ${worst}`);
  }
});

test('looks: one of the cast is placed, walks to a point, faces you and gives the body back', () => {
  const bin = readFileSync(DIR + 'motion.bin'), lib = new MotionLibrary(JSON.parse(readFileSync(DIR + 'motion.json')), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)), seen = {};
  const fleet = { ready: true, variants: people, n: 0, spawn() { return this.n++ ? -1 : 0; }, dress(id, v, seed, over) { Object.assign(seen, { body: people[v].name, over }); }, release() { seen.back = true; }, hide() {}, setHook() {}, setHands() {}, setPose() {}, sizeOf: () => 1, jointsOf: () => new Float32Array(66) };
  const pool = new HumanOfficers(new THREE.Scene(), { fleet, lib, clips: lib.clips });
  const mika = placePerson(pool, 'mika', { x: 1, y: 0, z: 2, yaw: 0 });
  assert.equal(seen.body, CAST.mika.body); assert.equal(seen.over.topKind, 'jacket');
  assert.equal(placePerson(pool, 'pip', { x: 0, z: 0 }), null, 'a full fleet says so');
  mika.goTo(5, 2); for (let i = 0; i < 600; i++) mika.update(1 / 60);
  assert.ok(Math.hypot(mika.p.x - 5, mika.p.z - 2) < 0.3, `${mika.p.x.toFixed(2)}, ${mika.p.z.toFixed(2)}`);
  mika.look(5, -8); for (let i = 0; i < 120; i++) mika.update(1 / 60);
  assert.ok(Math.abs(mika.yaw - Math.PI / 2) < 0.05, 'towards -Z is a quarter turn');
  mika.leave(); assert.ok(seen.back);
});

/** Directions out of a skull (24 round, 6 from the brow up) with skin of this body in them. */
const skinRound = (name) => {
  const g = parts['body:' + name][0], { c, h } = at[people.findIndex((p) => p.name === name)].skull, seen = new Set();
  for (let t = 0; t < g.index.length; t += 3) {
    const v = [0, 1, 2].map((k) => g.index[t + k]); if (g.look[v[0] * 4] !== REG.skin) continue;
    for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24 - i; j++) {
      const w = [i / 24, j / 24, 1 - (i + j) / 24], p = [0, 1, 2].map((k) => v.reduce((s, a, n) => s + w[n] * (g.pos[a * 3 + k] - c[k]) / h[k], 0)), r = Math.hypot(...p), lat = Math.asin(p[1] / r);
      if (r > 0.5 && r < 1.8 && lat > 0) seen.add(Math.min(5, Math.floor(lat / Math.PI * 12)) * 24 + Math.floor((Math.atan2(p[2], p[0]) / 2 / Math.PI + 0.5) * 24) % 24);
    }
  }
  return seen.size;
};

test('looks: no head is open under somebody else\'s hair', () => {
  for (const p of people) assert.ok(skinRound(p.name) >= 138, `${p.name}: skin in ${skinRound(p.name)} of 144 directions${OPEN.has(p.name) ? ' with a skull put in' : ''}`);
});

test('looks: the hair map covers the crown for every style and never the chin', () => {
  const map = coverMap(parts); assert.equal(map.length, COVER_W * COVER_H * STYLES.length);
  STYLES.forEach((s, k) => {
    const row = (y) => map.subarray((k * COVER_H + y) * COVER_W, (k * COVER_H + y + 1) * COVER_W), front = COVER_W / 2;
    assert.ok(row(COVER_H - 3).every((v) => v > 200), `${s}: the crown`); assert.ok(row(COVER_H * 0.3 | 0)[front] === 0, `${s}: hair on the chin`);
  });
});

test('looks: a drawn garment is not put over an opening of the body\'s own', () => {
  assert.ok(!suits('omar', 'suit') && !suits('kenji', 'hoodie') && suits('emma', 'jacket'));
  for (const [n, l] of Object.entries(CAST)) assert.ok(suits(l.body, l.top[0]), n);
  for (const { name } of people) for (let s = 0; s < 200; s++) { const k = crowdLook(name, s).topKind; assert.ok(!k || suits(name, k), `${name}: ${k}`); }
});
