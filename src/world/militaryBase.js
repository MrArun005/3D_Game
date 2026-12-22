import * as THREE from 'three';
import { artMaterial } from './artBuildings.js';
import { cv, toTex } from './textures.js';
import { mulberry32 } from '../core/rng.js';
import { KERB_H } from './metrics.js';
import { BUILD_MS } from '../core/budgets.js';

/**
 * FORT HALSTEAD, the army base (2026-12-22): 132 x 100 m on the east of the
 * empty Harbour Point lot (block 498, 210 x 126 m, no buildings in the plan,
 * a street on every side). The gate faces the street towards the city.
 *
 * Everything is modelled here, nothing is downloaded. Local frame: x along the
 * block, z across it, the gate on -z, origin on the ground in the middle.
 * `baseSolids()` is what stops you and `baseParts()` is what you see; the test
 * holds one to the other.
 *
 * Nothing is modelled at boot: the solids are, and coming within BUILD_R builds
 * the rest a couple of milliseconds a frame (`baseSteps`, core/budgets.js), so
 * it stands before FAR_R, where it starts to be drawn. The spawn is 727 m off,
 * outside both. The wire, signs and crates go at NEAR_R. `lite` (the mobile and
 * low presets) is half the triangles and four draws fewer, seen from closer.
 */
export const BLOCK = 498;
const OFF_X = 28;                                 // the base's middle, in the block's frame: clear of the turbine (landmarks.js)
export const HW = 66, HD = 50, NAME = 'FORT HALSTEAD';
export const FAR_R = 500, NEAR_R = 220, BUILD_R = 660, LITE_R = { far: 320, near: 130, build: 440 };
const GX = -2, GH = 4, ARM_Z = -47.4, PIVOT = 2.95;      // the gate: middle, half width, the barrier's line, its hinge
const HG = { x: 2, z: 34, hw: 16, hd: 12, wall: 4.6, rise: 4.4, door: 12 };
const BK = { x: 46, z: 36, hw: 7, hd: 5.5, door: 1.4, h: 3.3 };
const PAD = { x: 40, z: 6, r: 9 };
const GATEHOUSE = { x: 5.7, z: -45.4, hw: 2, hd: 2.6 };
const BARRACKS = [{ x: -50, z: -20, hw: 5.5, hd: 16, floors: 2, name: 1 }, { x: -50, z: 22, hw: 5.5, hd: 15, floors: 1, name: 2 }];
const TOWERS = [[-60, -44], [60, 44]];
const TRUCKS = [[27, -38, 1], [33, -38, 1], [39, -38, 1], [51, -38, 1], [57, -38, 1], [-7, 36, -1], [-20.5, 30, -1]];      // x, z, nose towards +z or -z
const JEEPS = [[28, -21, -1], [32.2, -21, -1], [36.4, -21, -1], [44.8, -21, -1], [11, 36, -1], [11, -37, 1], [-9, 6, 1]];
const POSTS = [24, 36, 48, 60];                   // the motor pool's roof
const FLOODS = [[-38, -45], [17.5, -29], [-38, 44], [23, 18], [62, 16]];
const BAGS = [[-12, -45.5, 0], [11, -44, 0], [41.4, 27, 0], [50.6, 27, 0], [-17.6, 19.5, 0], [27.5, 6, 1], [-21, -14, 1]];      // x, z, turned
const CONTAINERS = [[-28, 40, 0], [-28, 43.2, 0], [-28, 41.6, 1]];
const CRATES = [[-11.5, 44, 0], [-10.2, 44, 0], [-10.9, 44, 1], [-1.5, 44.2, 0], [5, 44, 0], [6.3, 44.1, 0], [15.6, 28, 0], [15.6, 29.3, 0], [15.6, 28.6, 1],
  [35.6, 29.5, 0], [35.6, 30.8, 0], [35.6, 30.1, 1], [62, -30, 0], [62, -28.7, 0], [62, -29.4, 1], [20.6, 32, 0], [20.6, 33.4, 0]];
const FUEL = { x: 60, z: -11 }, MAST = { x: -36, z: 3 }, FLAG = { x: -26, z: -14 };

export const SPOTS = { gate: [GX, -41], yard: [GX, -8], hangar: [2, 33], armoury: [46, 35], motorpool: [40, -29], helipad: [PAD.x, PAD.z], tower: [-56.4, -41] };

/** Where the base stands, or null in a city without its lot. Pure. */
export function basePlan(district) {
  const b = district.blocks?.find((q) => q.id === BLOCK);
  if (!b) return null;
  const angle = b.angle || 0, ca = Math.cos(angle), sa = Math.sin(angle), x = b.x + OFF_X * ca, z = b.y + OFF_X * sa;
  const at = ([lx, lz]) => ({ x: x + lx * ca - lz * sa, z: z + lx * sa + lz * ca });
  return { x, z, angle, hw: HW, hd: HD, spots: Object.fromEntries(Object.entries(SPOTS).map(([k, p]) => [k, at(p)])) };
}
export function toWorld(p, lx, lz) { const c = Math.cos(p.angle), s = Math.sin(p.angle); return [p.x + lx * c - lz * s, p.z + lx * s + lz * c]; }
export function toLocal(p, x, z) { const c = Math.cos(p.angle), s = Math.sin(p.angle), dx = x - p.x, dz = z - p.z; return [dx * c + dz * s, -dx * s + dz * c]; }

/** The barrier's own solid, down and up. Up, it waits inside the gatehouse: its chunk never loses it. */
export const ARM_SHUT = { x: (PIVOT - 6.3) / 2, z: ARM_Z, hw: (PIVOT + 6.3) / 2, hd: 0.12, height: 1.15 };
export const ARM_OPEN = { x: GATEHOUSE.x, z: GATEHOUSE.z, hw: 0.2, hd: 0.2, height: 1.15 };

/** Everything that stops you but the barrier: { x, z, hw, hd, height, what } in the local frame. Pure. */
export function baseSolids() {
  const out = [], put = (what, x, z, hw, hd, height) => out.push({ what, x, z, hw, hd, height });
  const L = GX - GH, R = GX + GH;
  for (const s of [-1, 1]) put('wall', s * HW, 0, 0.15, HD, 2.6);
  put('wall', 0, HD, HW, 0.15, 2.6);
  put('fence', (-HW + L - 2.6) / 2, -HD, (HW + L - 2.6) / 2, 0.1, 2.5);
  put('fence', (HW + R + 0.6) / 2, -HD, (HW - R - 0.6) / 2, 0.1, 2.5);
  for (const x of [L - 2.3, L - 0.3, R + 0.3]) put('gate post', x, -HD, 0.3, 0.3, 6);
  put('gatehouse', GATEHOUSE.x, GATEHOUSE.z, GATEHOUSE.hw, GATEHOUSE.hd, 3.2);
  put('barrier post', PIVOT + 0.02, ARM_Z, 0.2, 0.2, 1.2);
  for (const b of BARRACKS) put('barracks', b.x, b.z, b.hw, b.hd, 0.5 + b.floors * 3.1 + 2);
  for (const [x, z] of TOWERS) for (const a of [-1.2, 1.2]) for (const b of [-1.2, 1.2]) put('tower leg', x + a, z + b, 0.14, 0.14, 6);
  for (const [x, z] of TOWERS) put('ladder', x, z - 1.55 * Math.sign(z), 0.28, 0.06, 6.9);
  put('barrier rest', GX - GH - 0.2, ARM_Z, 0.06, 0.06, 0.9);
  // the hangar: two sides, the back, a stub each side of the doors
  for (const s of [-1, 1]) put('hangar', HG.x + s * (HG.hw - 0.15), HG.z, 0.15, HG.hd, HG.wall + 1);
  put('hangar', HG.x, HG.z + HG.hd - 0.15, HG.hw, 0.15, HG.wall + HG.rise);
  for (const s of [-1, 1]) put('hangar', HG.x + s * (HG.hw + HG.door) / 2, HG.z - HG.hd, (HG.hw - HG.door) / 2, 0.4, HG.wall + 1);
  put('workbench', 11.5, 44.95, 2, 0.45, 1.7);
  // the bunker, with the earth against it
  for (const s of [-1, 1]) put('bunker', BK.x + s * (BK.hw + 0.5), BK.z, 1.1, BK.hd, BK.h);
  put('bunker', BK.x, BK.z + BK.hd + 0.5, BK.hw + 1.6, 1.1, BK.h);
  for (const s of [-1, 1]) put('bunker', BK.x + s * (BK.hw + BK.door) / 2, BK.z - BK.hd + 0.3, (BK.hw - BK.door) / 2, 0.3, BK.h);
  for (const s of [-1, 1]) put('gun rack', BK.x + s * (BK.hw - 0.95), BK.z + 0.6, 0.35, 3.2, 1.9);
  for (const x of POSTS) for (const z of [-44.5, -33]) put('roof post', x, z, 0.12, 0.12, 4.4);
  for (const [x, z] of TRUCKS) put('truck', x, z, 1.25, 3.55, 2.9);
  for (const [x, z] of JEEPS) put('jeep', x, z, 0.88, 1.95, 1.5);
  for (const [x, z] of FLOODS) put('floodlight', x, z, 0.35, 0.35, 9);
  for (const [x, z, t] of BAGS) put('sandbags', x, z, t ? 0.36 : 1.95, t ? 1.95 : 0.36, 1.05);
  put('container', -28, 41.6, 3.05, 2.85, 5.2);
  for (const [x, z, up] of CRATES) if (!up) put('crate', x, z, 0.58, 0.58, 1.1);
  put('fuel tank', FUEL.x, FUEL.z, 1.6, 3.6, 3.2);
  put('mast', MAST.x, MAST.z, 0.75, 0.75, 18);
  put('flagpole', FLAG.x, FLAG.z, 0.7, 0.7, 11);
  return out;
}

/* ------------------------------------------------------------------ the kit */
const _c = new THREE.Color();
function tint(g, hex) {
  _c.setHex(hex);
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!g.index) g.setIndex([...Array(n).keys()]);
  g.clearGroups();
  return g;
}
const scaleUv = (g, u, v) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; };
/** A box with its UVs in metres. */
function box(w, h, d, x, y, z, hex = 0xffffff) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.abs(n.getX(i)) > 0.5 ? d : w), uv.getY(i) * (Math.abs(n.getY(i)) > 0.5 ? d : h));
  return tint(g, hex).translate(x, y, z);
}
/** A side view [x, y] pushed out to width w about z = 0, edges bevelled. UVs in metres. */
function ext(pts, w, hex, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))),
    { depth: w - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 8 });
  return tint(g, hex).translate(0, 0, bevel - w / 2);
}
const cyl = (r0, r1, h, seg, hex) => tint(scaleUv(new THREE.CylinderGeometry(r0, r1, h, seg), Math.max(0.2, 6.28 * Math.max(r0, r1)), Math.max(0.2, h)), hex);
/** A bar from a to b. */
function bar(a, b, t, hex) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  return box(t, L, t, 0, 0, 0, hex).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...A.add(B).multiplyScalar(0.5));
}
/** A wheel about the z axis: tyre and dished rim, one lathe. */
function wheel(r, w, x, y, z, seg = 16) {      // under 10 sides: the lite one, no hub
  const h = w / 2, p = seg < 10 ? [[0.001, -h * 0.6], [r * 0.6, -h], [r, -h * 0.8], [r, h * 0.8], [r * 0.6, h], [0.001, h * 0.6]] : [[0.001, -h * 0.5], [r * 0.5, -h * 0.55], [r * 0.6, -h], [r * 0.9, -h], [r, -h * 0.7], [r, h * 0.7], [r * 0.9, h], [r * 0.6, h], [r * 0.5, h * 0.55], [0.001, h * 0.5]];
  const g = tint(scaleUv(new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), seg), 6.28 * r, w), 0x17181a), pos = g.attributes.position, c = g.attributes.color;
  _c.setHex(0x6b7350);
  for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i), pos.getZ(i)) < r * 0.55) c.setXYZ(i, _c.r, _c.g, _c.b);
  return [g, ...(seg < 10 ? [] : [cyl(r * 0.2, r * 0.24, w * 0.9, 10, 0x3c4130)])].map((q) => q.rotateX(Math.PI / 2).translate(x, y, z));
}
const OLIVE = 0x858d64, DRAB = 0x666e4e, STEEL = 0x3a4046, GALV = 0x9aa1a5, BLACK = 0x15171a, CREAM = 0xd8d2c2, CONC = 0xc3c4bf, RED = 0xb5281f, WHITE = 0xeeece4, YELLOW = 0xe0a81e;

/* The sign atlas, 1024 x 1024: [x, y, w, h] in pixels. */
export const CELLS = {
  name: [0, 0, 1024, 150], keep: [0, 150, 512, 256], stop: [512, 150, 256, 256], flag: [768, 150, 256, 160], barracks1: [0, 406, 512, 100], barracks2: [512, 406, 512, 100],
  hangar: [0, 506, 512, 128], armoury: [512, 506, 512, 128], motor: [0, 634, 512, 128], danger: [512, 634, 256, 256], fuel: [768, 634, 256, 256], stencil: [0, 762, 512, 128],
};
/** An open quad facing +z that shows one cell. */
function sign(w, h, cell) {
  const [px, py, pw, ph] = CELLS[cell], g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (px + 2 + uv.getX(i) * (pw - 4)) / 1024, 1 - (py + 2 + (1 - uv.getY(i)) * (ph - 4)) / 1024);
  return open(tint(g, 0xffffff));
}
const open = (g) => { g.userData.open = true; return g; };

/** A 2.5 t cargo truck, nose to +x, on the ground: 7.1 x 2.5 x 2.9 m. */
function truck(P) {
  const body = [], dark = [], glass = [], light = [];
  body.push(box(6.9, 0.22, 0.9, 0, 0.78, 0, DRAB));
  // bonnet, cab and wings in one side view
  body.push(ext([[1.2, 0.8], [3.4, 0.8], [3.5, 1.0], [3.45, 1.55], [2.55, 1.68], [2.3, 2.5], [2.2, 2.56], [1.25, 2.56], [1.2, 2.5]], 1.9, OLIVE, 0.05));
  for (const s of [-1, 1]) {
    const wing = [[1.7, 0.85], [1.95, 0.85], [2.06, 1.05], [2.3, 1.2], [2.7, 1.2], [2.95, 1.05], [3.05, 0.85], [3.5, 0.85], [3.45, 1.25], [1.7, 1.3]];
    body.push(ext(wing, 0.34, OLIVE, 0.03).translate(0, 0, s * 1.06), box(0.5, 0.05, 0.36, 1.5, 0.62, s * 1.05, BLACK), box(0.34, 0.34, 0.03, 1.72, 1.98, s * 0.955, BLACK));
    glass.push(box(0.72, 0.52, 0.03, 1.72, 2.08, s * 0.96));
    dark.push(box(0.05, 0.3, 0.2, 2.3, 1.95, s * 1.22, BLACK), box(0.25, 0.03, 0.03, 2.25, 1.95, s * 1.08, BLACK), box(0.14, 0.03, 0.03, 1.4, 1.62, s * 0.97, BLACK), box(1.1, 0.42, 0.34, 0.2, 0.62, s * 0.75, DRAB));
    light.push(cyl(0.11, 0.11, 0.05, 10, 0xffffff).rotateZ(Math.PI / 2).translate(3.5, 1.12, s * 0.72));
    dark.push(cyl(0.14, 0.14, 0.05, 10, BLACK).rotateZ(Math.PI / 2).translate(3.485, 1.12, s * 0.72), box(0.03, 0.12, 0.22, -3.52, 0.95, s * 0.95, RED));
    // the bed's boards
    body.push(box(4.55, 0.62, 0.07, -1.25, 1.42, s * 1.18, OLIVE));
    for (let i = 0; i < 6; i++) body.push(box(0.07, 0.66, 0.05, -3.4 + i * 0.86, 1.42, s * 1.235, DRAB));
  }
  glass.push(box(0.03, 0.62, 1.6, 0, 0, 0).rotateZ(0.296).translate(2.44, 2.08, 0));
  for (let i = 0; i < 7; i++) dark.push(box(0.03, 0.42, 0.06, 3.5, 1.2, -0.36 + i * 0.12, BLACK));
  dark.push(box(0.16, 0.2, 2.3, 3.58, 0.78, 0, DRAB), box(0.1, 0.14, 2.3, -3.55, 0.72, 0, BLACK));
  body.push(box(4.6, 0.1, 2.4, -1.25, 1.08, 0, DRAB), box(0.07, 0.62, 2.36, 1.0, 1.42, 0, OLIVE), box(0.07, 0.62, 2.36, -3.5, 1.42, 0, OLIVE));
  // the canvas: an arched tilt, its hoops showing through
  const arch = (w, y0, top, r) => { const p = [[-w, y0], [w, y0], [w, top - r]]; for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; p.push([Math.cos(a) * w, top - r + Math.sin(a) ** 0.8 * r]); } p.push([-w, top - r]); return p; };
  P.cloth.push(ext(arch(1.16, 1.74, 3.0, 0.3), 4.5, 0x8f9368, 0.03).rotateY(Math.PI / 2).translate(-1.25, 0, 0));
  if (!P.lite) for (let i = 0; i < 5; i++) P.cloth.push(ext(arch(1.19, 1.74, 3.04, 0.31), 0.07, 0x7d8159).rotateY(Math.PI / 2).translate(-3.3 + i * 1.02, 0, 0));
  for (const x of [2.5, -1.7, -2.85]) for (const s of [-1, 1]) dark.push(...wheel(0.5, 0.32, x, 0.5, s * 0.98, P.lite ? 8 : 16));
  dark.push(...[2.5, -1.7, -2.85].map((x) => cyl(0.09, 0.09, 1.8, 8, BLACK).rotateX(Math.PI / 2).translate(x, 0.5, 0)));
  P.camo.push(...body); P.plain.push(...dark); P.glass.push(...glass); P.light.push(...light);
}
/** A light utility car, nose to +x: 3.9 x 1.75 x 1.5 m to the windscreen's top. */
function jeep(P) {
  const camo = [], dark = [];
  const side = [[-1.75, 0.5], [-1.62, 0.5], [-1.56, 0.72], [-1.34, 0.88], [-0.96, 0.88], [-0.74, 0.72], [-0.68, 0.5], [0.66, 0.5], [0.74, 0.74], [0.96, 0.88], [1.4, 0.88], [1.62, 0.74], [1.68, 0.52], [1.8, 0.52], [1.78, 0.98], [0.62, 1.08], [0.55, 0.98], [0.42, 0.72], [-0.3, 0.72], [-0.45, 1.04], [-1.75, 1.04]];
  for (const s of [-1, 1]) camo.push(ext(side, 0.12, OLIVE, 0.02).translate(0, 0, s * 0.74));
  camo.push(box(3.4, 0.08, 1.4, 0, 0.55, 0, DRAB), ext([[0.6, 0.6], [1.76, 0.6], [1.76, 0.98], [1.66, 1.04], [0.6, 1.12]], 1.38, OLIVE, 0.03), box(0.06, 0.44, 1.4, -1.72, 0.82, 0, OLIVE), box(0.05, 0.1, 1.4, 0.6, 1.1, 0, OLIVE));
  for (let i = 0; i < 7; i++) dark.push(box(0.02, 0.26, 0.05, 1.77, 0.8, -0.27 + i * 0.09, BLACK));
  for (const s of [-1, 1]) {
    P.light.push(cyl(0.085, 0.085, 0.04, 12, 0xffffff).rotateZ(Math.PI / 2).translate(1.78, 0.84, s * 0.5));
    dark.push(box(0.02, 0.07, 0.1, -1.76, 0.86, s * 0.6, RED), box(0.42, 0.12, 0.44, -0.15, 0.78, s * 0.36, 0x33382a), ext([[-0.42, 0.8], [-0.3, 0.8], [-0.42, 1.32], [-0.52, 1.32]], 0.44, 0x33382a).translate(0, 0, s * 0.36));
    dark.push(bar([0.58, 1.1, s * 0.66], [0.42, 1.52, s * 0.66], 0.04, DRAB), bar([-0.75, 1.0, s * 0.7], [-0.75, 1.5, s * 0.7], 0.05, BLACK));
    for (const x of [1.18, -1.15]) dark.push(...wheel(0.38, 0.22, x, 0.38, s * 0.74, P.lite ? 8 : 16));
  }
  dark.push(bar([0.42, 1.52, -0.68], [0.42, 1.52, 0.68], 0.045, DRAB), bar([-0.75, 1.5, -0.72], [-0.75, 1.5, 0.72], 0.05, BLACK), box(0.12, 0.13, 1.6, 1.88, 0.56, 0, DRAB), box(0.1, 0.12, 1.5, -1.8, 0.55, 0, DRAB));
  P.glass.push(box(0.02, 0.38, 1.26, 0, 0, 0).rotateZ(0.36).translate(0.5, 1.31, 0));
  if (!P.lite) dark.push(tint(scaleUv(new THREE.TorusGeometry(0.17, 0.018, 6, 16), 1, 0.1), BLACK).rotateY(Math.PI / 2).rotateZ(-0.5).translate(0.32, 1.12, 0.36), bar([0.32, 1.12, 0.36], [0.55, 1.0, 0.36], 0.03, BLACK));
  dark.push(...wheel(0.36, 0.2, 0, 0, 0, P.lite ? 8 : 16).map((q) => q.rotateY(Math.PI / 2).translate(-1.86, 1.02, 0)), box(0.18, 0.42, 0.32, -1.6, 1.1, 0.5, DRAB));
  P.camo.push(...camo); P.plain.push(...dark);
}
/** Build something with its own lists, turn it and set it down. */
function place(P, make, x, z, yaw) {
  const q = lists(P.lite);
  make(q);
  for (const [k, l] of Object.entries(q)) for (const g of l) P[k].push(g.rotateY(yaw).translate(x, 0, z));
}
/** The materials' lists. Lite: cloth, turf and timber go in with the plain parts (not enumerable: they are that list). */
function lists(lite) {
  const o = { ground: [], concrete: [], brick: [], metal: [], camo: [], plain: [], cloth: [], grass: [], timber: [], glass: [], light: [], sign: [], wire: [] };
  if (lite) for (const k of ['cloth', 'grass', 'timber', 'wire']) { delete o[k]; Object.defineProperty(o, k, { value: k === 'wire' ? [] : o.plain }); }
  return Object.defineProperty(o, 'lite', { value: !!lite });
}

/* ------------------------------------------------------------------ the base */
/** Every part by material, before merging. A part marked userData.open is a sheet, not a body. No DOM. */
export function baseParts(lite = false) { const P = lists(lite); for (const _ of partSteps(P)); return P; }
/** The same, a small piece at a time. */
function* partSteps(P) {
  const r = mulberry32(498), lite = P.lite, GRASS = lite ? 0x5d6b3c : 0xb9c49a;
  const { ground, concrete, brick, metal, plain, cloth, grass, timber, glass, light, wire } = P;
  const L = GX - GH, R = GX + GH;
  const paint = (w, d, x, z, hex = WHITE, lift = 0) => plain.push(box(w, 0.012, d, x, 0.012 + lift, z, hex));

  /* ground: hardstanding, the darker drives on it, verges */
  ground.push(box(HW * 2, 0.2, HD * 2, 0, -0.1, 0, 0xa9aaa5), box(GH * 2, 0.2, 13.4, GX, -0.1, -HD - 6.7, 0x7d7f7e));
  const drive = (w, d, x, z) => ground.push(box(w, 0.1, d, x, -0.044, z, 0x6f7271));
  drive(GH * 2, 66, GX, -HD + 33); drive(58, 7, R + 29, -29); drive(8, 8, BK.x, 26);
  for (const [w, d, x, z] of [[3.2, 33, -42.7, -20], [3.2, 31, -42.7, 22], [8.4, 98, -61.2, 0], [80, 2.6, 0, 48.4]]) grass.push(box(w, 0.1, d, x, -0.036, z, GRASS));
  // the slabs' joints
  for (let x = -54; x < HW; x += 6) plain.push(box(0.05, 0.006, HD * 2 - 0.4, x, 0.001, 0, 0x6d6e69));
  for (let z = -45; z < HD; z += 6) plain.push(box(HW * 2 - 0.4, 0.006, 0.05, 0, 0.0005, z, 0x6d6e69));
  for (let z = -44; z < 14; z += 6) paint(0.14, 2.6, GX, z);
  paint(GH * 2 - 0.6, 0.4, GX, ARM_Z - 1.6);
  for (let i = 0; i <= 6; i++) paint(0.12, 7.4, 24 + i * 6, -38);
  for (let i = 0; i <= 5; i++) paint(0.12, 4.6, 25.9 + i * 4.2, -21);
  // the parade square
  for (const s of [-1, 1]) { paint(24, 0.14, -24, -14 + s * 12); paint(0.14, 24, -24 + s * 12, -14); }

  yield;
  /* walls: precast panels between posts on three sides, steel pales in front */
  const run = function* (ax, az, bx, bz) {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 4), along = Math.abs(bx - ax) > 1;
    for (let i = 0; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n, l = Math.hypot(bx - ax, bz - az) / n;
      concrete.push(box(0.3, 2.7, 0.3, x, 1.35, z, 0xb4b5af));
      metal.push(box(0.05, 0.75, 0.05, x, 3.05, z, GALV));
      if (i === n) continue;
      if (i % 3 === 2) yield;
      const mx = x + ((bx - ax) / n) / 2, mz = z + ((bz - az) / n) / 2, W = (w, h, t, y, hex) => box(along ? w : t, h, along ? t : w, mx, y, mz, hex);
      concrete.push(W(l, 2.45, 0.14, 1.225, i % 5 === 2 ? 0xbdbdb6 : CONC), W(l, 0.12, 0.22, 2.5, 0xb4b5af), W(l, 0.3, 0.24, 0.15, 0xa3a49e));
    }
  };
  yield* run(-HW, -HD, -HW, HD); yield* run(HW, -HD, HW, HD); yield* run(-HW, HD, HW, HD);
  yield;
  for (const [a, b] of [[-HW, L - 2.6], [R + 0.6, HW]]) {
    for (const y of [0.45, 2.05]) metal.push(box(b - a, 0.07, 0.06, (a + b) / 2, y, -HD + 0.03, STEEL));
    concrete.push(box(b - a, 0.22, 0.3, (a + b) / 2, 0.11, -HD, 0xa3a49e));
    const n = Math.round((b - a) / (lite ? 0.4 : 0.2));
    for (let i = 0; i <= n; i++) { if (i % 16 === 15) yield; metal.push(box(lite ? 0.1 : 0.07, 2.2, 0.025, a + ((b - a) * i) / n, 1.3, -HD - 0.02, STEEL)); }
    const m = Math.round((b - a) / 4);
    for (let i = 0; i <= m; i++) metal.push(box(0.1, 3.3, 0.1, a + ((b - a) * i) / m, 1.65, -HD + 0.1, STEEL));
  }
  yield;
  /* razor wire: a flat ribbon wound in a coil along the top (seen from both sides) */
  const coil = (ax, az, bx, bz, y) => {
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, turns = Math.round(len / 0.62), S = 9, n = turns * S, rad = 0.3;
    const pos = [], nor = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / S) * Math.PI * 2, t = (i / n) * len, c = Math.cos(a), s = Math.sin(a);
      for (const e of [-0.03, 0.03]) { pos.push(ax + ux * (t + e) - uz * c * rad, y + s * rad, az + uz * (t + e) + ux * c * rad); nor.push(-uz * c, s, ux * c); uv.push(t * 3, e > 0 ? 0.06 : 0); }
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    for (const [k, v, q] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, q));
    g.setIndex(idx); g.userData.sheet = true;
    wire.push(open(tint(g, 0xc4c9cc)));
  };
  if (!lite) for (const w of [[-HW, -HD, -HW, HD, 2.95], [HW, -HD, HW, HD, 2.95], [-HW, HD, HW, HD, 2.95], [-HW, -HD, L - 2.7, -HD, 2.75], [R + 0.7, -HD, HW, -HD, 2.75]]) { coil(...w); yield; }

  yield;
  /* the gate: posts, the name over it, the box, the barrier's stand */
  for (const x of [L - 2.3, L - 0.3, R + 0.3]) { const h = x === L - 0.3 ? 2.7 : 6; concrete.push(box(0.6, h, 0.6, x, h / 2, -HD, CONC), box(0.72, 0.12, 0.72, x, h + 0.06, -HD, 0xe2e1da)); for (let i = 0; i < 4; i++) plain.push(box(0.62, 0.16, 0.62, x, 0.3 + i * 0.32, -HD, i % 2 ? BLACK : YELLOW)); }
  metal.push(box(10.9, 0.16, 0.2, (L - 2.3 + R + 0.3) / 2, 4.62, -HD, STEEL), box(10.9, 0.16, 0.2, (L - 2.3 + R + 0.3) / 2, 5.94, -HD, STEEL), box(8.4, 1.22, 0.12, GX - 1, 5.28, -HD, 0x2c3327));
  for (const s of [-1, 1]) P.sign.push(sign(8.2, 1.2, 'name').rotateY(s > 0 ? 0 : Math.PI).translate(GX - 1, 5.28, -HD + s * 0.065));
  const g = GATEHOUSE;
  concrete.push(box(g.hw * 2, 0.16, g.hd * 2, g.x, 0.08, g.z, 0xa3a49e), box(g.hw * 2 + 0.9, 0.22, g.hd * 2 + 0.9, g.x, 3.0, g.z, 0xe2e1da));
  brick.push(box(g.hw * 2, 1.0, g.hd * 2, g.x, 0.66, g.z, CREAM));
  for (const a of [-1, 1]) for (const b of [-1, 1]) brick.push(box(0.36, 1.75, 0.36, g.x + a * (g.hw - 0.18), 2.02, g.z + b * (g.hd - 0.18), CREAM));
  glass.push(box(g.hw * 2 - 0.2, 1.74, g.hd * 2 - 0.2, g.x, 2.02, g.z, 0xffffff));
  metal.push(box(g.hw * 2 + 0.06, 0.07, g.hd * 2 + 0.06, g.x, 1.19, g.z, STEEL), box(0.05, 2.0, 0.95, g.x + g.hw + 0.02, 1.16, g.z + 0.8, DRAB), box(0.05, 1.74, 0.06, g.x - g.hw + 0.08, 2.02, g.z, STEEL), box(0.06, 1.74, 0.05, g.x, 2.02, g.z - g.hd + 0.08, STEEL));
  light.push(box(1.6, 0.05, 0.3, g.x, 2.87, g.z - g.hd - 0.2), box(0.3, 0.05, 1.6, g.x - g.hw - 0.2, 2.87, g.z));
  metal.push(box(0.36, 1.1, 0.36, PIVOT + 0.02, 0.55, ARM_Z, YELLOW), box(0.42, 0.06, 0.42, PIVOT + 0.02, 1.13, ARM_Z, BLACK), box(0.1, 0.85, 0.1, L - 0.2, 0.42, ARM_Z, YELLOW));
  P.sign.push(sign(1.0, 1.0, 'stop').rotateY(Math.PI).translate(R + 1.6, 1.75, -HD - 0.06), sign(2.4, 1.2, 'keep').rotateY(Math.PI).translate(L - 6, 1.6, -HD - 0.06), sign(2.4, 1.2, 'keep').rotateY(Math.PI).translate(28, 1.6, -HD - 0.06), sign(2.4, 1.2, 'keep').rotateY(Math.PI).translate(-48, 1.6, -HD - 0.06));
  for (const [x, w] of [[L - 6, 2.5], [28, 2.5], [-48, 2.5], [R + 1.6, 1.08]]) metal.push(box(w, w > 2 ? 1.3 : 1.08, 0.03, x, w > 2 ? 1.6 : 1.75, -HD - 0.042, STEEL));
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) P.sign.push(sign(1.6, 0.8, 'keep').rotateY((s * Math.PI) / 2).translate(s * (HW + 0.085), 1.55, -42 + i * 10.5));

  yield;
  /* barracks: brick on a plinth, sash windows, a pitched steel roof, a porch */
  for (const b of BARRACKS) {
    const H = 0.4 + b.floors * 3.1;
    concrete.push(box(b.hw * 2 + 0.12, 0.4, b.hd * 2 + 0.12, b.x, 0.2, b.z, 0xa3a49e));
    brick.push(box(b.hw * 2, H - 0.4, b.hd * 2, b.x, (H + 0.4) / 2, b.z, 0xe4d9c4));
    brick.push(ext([[-b.hw, H], [b.hw, H], [0, H + 2.0]], b.hd * 2, 0xe4d9c4).translate(b.x, 0, b.z));
    const t = 2.05 / (b.hw + 0.5);      // the roof: two sheets with real thickness, ribs down them, a ridge
    for (const s of [-1, 1]) {
      metal.push(ext(s < 0 ? [[-b.hw - 0.5, H - 0.16], [0, H + 1.9], [0, H + 2.05], [-b.hw - 0.5, H]] : [[0, H + 1.9], [b.hw + 0.5, H - 0.16], [b.hw + 0.5, H], [0, H + 2.05]], b.hd * 2 + 0.8, 0x76815f).translate(b.x, 0, b.z));
      yield;
      if (!lite) for (let z = -b.hd; z <= b.hd; z += 1) { if (z % 6 === 0) yield; metal.push(bar([b.x + s * (b.hw + 0.48), H + 0.02, b.z + z], [b.x, H + 0.02 + (b.hw + 0.48) * t, b.z + z], 0.05, 0x76815f)); }
      metal.push(box(0.14, 0.12, b.hd * 2 + 0.8, b.x + s * (b.hw + 0.56), H - 0.1, b.z, WHITE), box(0.09, H - 0.2, 0.09, b.x + s * (b.hw + 0.06), H / 2, b.z + b.hd - 0.4, WHITE));
    }
    metal.push(box(0.3, 0.1, b.hd * 2 + 0.8, b.x, H + 2.08, b.z, 0x76815f));
    for (let f = 0; f < b.floors; f++) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
      const z = b.z + (i - 4) * ((b.hd * 2 - 3) / 8), y = 0.4 + f * 3.1 + 1.65, x = b.x + s * b.hw;
      if (s > 0 && f === 0 && i === 4) continue;
      yield;
      concrete.push(box(0.2, 0.1, 1.44, x + s * 0.05, y - 0.72, z, 0xe2e1da), box(0.1, 0.2, 1.5, x + s * 0.01, y + 0.76, z, 0xe2e1da));
      glass.push(box(0.04, 1.32, 1.14, x + s * 0.01, y, z));
      for (const e of lite ? [0] : [-0.6, 0, 0.6]) metal.push(box(0.08, 1.36, 0.06, x + s * 0.03, y, z + e, WHITE));
      for (const e of lite ? [0.05] : [-0.65, 0.05, 0.65]) metal.push(box(0.08, 0.06, 1.2, x + s * 0.03, y + e, z, WHITE));
    }
    const x = b.x + b.hw;
    metal.push(box(0.08, 2.15, 1.7, x + 0.03, 1.48, b.z, 0x38442f), box(0.1, 2.15, 0.04, x + 0.045, 1.48, b.z, BLACK), box(1.6, 0.12, 2.8, x + 0.8, 2.85, b.z, 0x76815f));
    for (const s of [-1, 1]) metal.push(bar([x + 1.5, 2.8, b.z + s * 1.3], [x, 2.05, b.z + s * 1.3], 0.06, 0x76815f), box(0.03, 0.24, 0.04, x + 0.1, 1.45, b.z + s * 0.14, GALV));
    concrete.push(box(0.8, 0.13, 2.4, x + 0.4, 0.065, b.z, CONC));
    light.push(box(0.12, 0.14, 0.4, x + 0.08, 2.68, b.z));
    metal.push(box(0.04, 0.64, 3.1, x + 0.02, 3.3, b.z, STEEL));
    P.sign.push(sign(3, 0.56, 'barracks' + b.name).rotateY(Math.PI / 2).translate(x + 0.05, 3.3, b.z));
  }

  yield;
  /* watchtowers: four legs braced, a cabin you look up at, a lamp */
  for (const [x, z] of TOWERS) {
    yield;
    const c = [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]];
    c.forEach(([a, b], i) => {
      const [p, q] = c[(i + 1) % 4];
      metal.push(box(0.2, 6, 0.2, x + a, 3, z + b, DRAB)); concrete.push(box(0.27, 0.14, 0.27, x + a, 0.07, z + b, CONC));
      for (const y of [2.6, 4.3]) metal.push(bar([x + a, y, z + b], [x + p, y + 1.6, z + q], 0.07, DRAB), bar([x + p, y, z + q], [x + a, y + 1.6, z + b], 0.07, DRAB));
      metal.push(bar([x + a, 2.5, z + b], [x + p, 2.5, z + q], 0.09, DRAB), box(0.12, 2.3, 0.12, x + a * 1.35, 7.3, z + b * 1.35, DRAB));
      const ax = a !== p, mid = [x + ((a + p) / 2) * 1.35, z + ((b + q) / 2) * 1.35];
      metal.push(box(ax ? 3.4 : 0.09, 1.05, ax ? 0.09 : 3.4, mid[0], 6.7, mid[1], OLIVE), box(ax ? 3.4 : 0.14, 0.08, ax ? 0.14 : 3.4, mid[0], 7.25, mid[1], STEEL));
      glass.push(box(ax ? 3.1 : 0.03, 0.62, ax ? 0.03 : 3.1, mid[0], 8.12, mid[1]));
      metal.push(box(ax ? 3.3 : 0.08, 0.08, ax ? 0.08 : 3.3, mid[0], 7.8, mid[1], STEEL));
    });
    metal.push(box(3.7, 0.16, 3.7, x, 6.1, z, STEEL), tint(scaleUv(new THREE.ConeGeometry(2.9, 1.0, 4), 12, 2), 0x76815f).rotateY(Math.PI / 4).translate(x, 8.95, z));
    const side = -Math.sign(x), lz = z - 1.55 * Math.sign(z);
    yield;
    for (const s of [-0.24, 0.24]) metal.push(box(0.05, 6.9, 0.05, x + s, 3.45, lz, GALV));
    for (let y = 0.35; y < 6.8; y += 0.33) metal.push(box(0.48, 0.035, 0.035, x, y, lz, GALV));
    metal.push(box(0.1, 0.5, 0.1, x + side * 1.6, 9.0, z, STEEL), cyl(0.3, 0.36, 0.5, 12, STEEL).rotateZ(Math.PI / 2).translate(x + side * 1.75, 9.35, z));
    light.push(cyl(0.29, 0.29, 0.04, 14, 0xffffff).rotateZ(Math.PI / 2).translate(x + side * 2.02, 9.35, z));
  }

  yield;
  /* the hangar: a steel vault with ribs, a back wall, doors slid open */
  const arc = (hw, wall, rise, n = 22) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [Math.cos(a) * hw, wall + Math.sin(a) * rise]; });
  const band = (o, t, d, hex, z) => {
    const out = [[HG.hw + o, 0], ...arc(HG.hw + o, HG.wall, HG.rise + o), [-HG.hw - o, 0]], hw = HG.hw + o - t;
    return ext([...out, [-hw, 0], ...arc(hw, HG.wall, HG.rise + o - t).reverse(), [hw, 0]], d, hex).translate(HG.x, 0, z);
  };
  metal.push(band(0, 0.16, HG.hd * 2, 0xaab39c, HG.z));
  for (let i = 0; i <= 8; i++) { const z = HG.z - HG.hd + 0.2 + i * (HG.hd * 2 - 0.4) / 8; yield; metal.push(band(0.1, 0.1, 0.16, 0x8b9580, z)); yield; metal.push(band(-0.16, 0.24, 0.14, STEEL, z)); }
  metal.push(ext([[HG.hw - 0.1, 0], ...arc(HG.hw - 0.1, HG.wall, HG.rise - 0.1), [-HG.hw + 0.1, 0]], 0.2, 0xaab39c).translate(HG.x, 0, HG.z + HG.hd - 0.12));
  yield;
  // over the doors: from 5.4 m up to the vault
  const e = Math.asin((5.4 - HG.wall) / HG.rise), up = Array.from({ length: 19 }, (_, i) => { const a = e + ((Math.PI - 2 * e) * i) / 18; return [Math.cos(a) * (HG.hw - 0.1), HG.wall + Math.sin(a) * (HG.rise - 0.1)]; });
  metal.push(ext(up, 0.2, 0xaab39c).translate(HG.x, 0, HG.z - HG.hd + 0.12), box(HG.hw * 2 + 0.4, 0.3, 0.7, HG.x, 5.45, HG.z - HG.hd - 0.1, STEEL));
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {      // the leaves, one behind the other, clear of the opening
    const x = HG.x + s * (HG.hw + HG.door) / 2, z = HG.z - HG.hd - 0.28 + k * 0.3;
    metal.push(box(HG.hw - HG.door, 5.3, 0.1, x, 2.65, z, 0x7f8a6c));
    for (let i = 0; i < 6; i++) metal.push(box(0.06, 5.2, 0.05, x - 1.8 + i * 0.72, 2.65, z - 0.07, 0x69745a));
    metal.push(box(0.14, 5.3, 0.14, HG.x + s * (HG.door + 0.07), 2.65, z, YELLOW));
  }
  yield;
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) glass.push(box(0.04, 1.0, 2.2, HG.x + s * (HG.hw + 0.01), 3.3, HG.z - 8.9 + i * 4.45), box(0.04, 1.0, 2.2, HG.x + s * (HG.hw - 0.17), 3.3, HG.z - 8.9 + i * 4.45));
  for (const x of [-9, 0, 9]) for (const z of [-7.5, 0, 7.5]) { light.push(box(2.4, 0.06, 0.3, HG.x + x, 7.0, HG.z + z)); metal.push(box(2.5, 0.08, 0.4, HG.x + x, 7.08, HG.z + z, WHITE), box(0.03, 1.2, 0.03, HG.x + x, 7.7, HG.z + z, STEEL)); }
  ground.push(box(HG.hw * 2 - 0.4, 0.1, HG.hd * 2 - 0.4, HG.x, -0.04, HG.z, 0x9b978c));
  for (const x of [-9, 0, 9]) for (const s of [-1, 1]) paint(0.12, 19, HG.x + x + s * 2.6, HG.z, YELLOW);
  P.sign.push(sign(6, 1.5, 'hangar').rotateY(Math.PI).translate(HG.x, 6.9, HG.z - HG.hd - 0.0));
  // along its back wall: a bench, tool chests, drums
  metal.push(box(4, 0.08, 0.8, 11.5, 0.95, 44.9, GALV), box(3.8, 0.5, 0.05, 11.5, 1.7, 45.6, 0x38442f));
  for (const x of [9.7, 13.3]) metal.push(box(0.08, 0.92, 0.7, x, 0.46, 44.9, STEEL));

  yield;
  /* the armoury: thick walls, a slab, earth against three sides, racks inside */
  const B = BK, T = 0.6;
  for (const s of [-1, 1]) concrete.push(box(T, B.h, B.hd * 2, B.x + s * (B.hw - T / 2), B.h / 2, B.z, CONC), box(B.hw - B.door - T, B.h, T, B.x + s * (B.hw - T + B.door) / 2, B.h / 2, B.z - B.hd + T / 2, CONC));
  concrete.push(box(B.hw * 2 - T * 2, B.h, T, B.x, B.h / 2, B.z + B.hd - T / 2, CONC), box(B.hw * 2 + 0.6, 0.55, B.hd * 2 + 0.8, B.x, B.h + 0.27, B.z, 0xb4b5af), box(B.door * 2, 0.6, T, B.x, B.h - 0.3, B.z - B.hd + T / 2, CONC));
  ground.push(box(B.hw * 2 - T * 2, 0.1, B.hd * 2, B.x, -0.038, B.z, 0x8f918e));
  const EARTH = GRASS, slope = [[0, 0], [1.6, 0], [0.5, B.h - 0.15], [0, B.h - 0.15]];
  grass.push(ext(slope, B.hd * 2, EARTH).translate(B.x + B.hw, 0, B.z), ext(slope, B.hd * 2, EARTH).rotateY(Math.PI).translate(B.x - B.hw, 0, B.z), ext(slope, B.hw * 2 + 1.6, EARTH).rotateY(-Math.PI / 2).translate(B.x, 0, B.z + B.hd));
  for (const s of [-1, 1]) {
    metal.push(box(0.12, 2.68, 1.3, B.x + s * (B.door + 0.02), 1.34, B.z - B.hd - 0.55, 0x38442f), box(0.03, 0.5, 0.05, B.x + s * (B.door - 0.06), 1.3, B.z - B.hd - 0.95, GALV));
    yield;
    // racks: rails with rifles stood in them
    const x = B.x + s * (B.hw - 0.95), z = B.z + 0.6;
    metal.push(box(0.6, 0.08, 6.4, x, 0.12, z, STEEL), box(0.12, 0.08, 6.4, x, 1.1, z, STEEL), box(0.6, 0.06, 6.4, x, 1.86, z, STEEL));
    for (const q of [-3.16, 0, 3.16]) metal.push(box(0.6, 1.86, 0.06, x, 0.93, z + q, STEEL));
    for (let i = 0; i < 20; i++) {
      if (i % 4 === 3) yield;
      const a = z - 2.95 + i * 0.31, y = -s * 0.12;
      if (lite) { plain.push(box(0.05, 1.05, 0.05, x + y, 0.7, a, BLACK)); continue; }
      plain.push(box(0.05, 0.3, 0.045, x + y, 0.32, a, 0x26241f), box(0.055, 0.24, 0.05, x + y, 0.6, a, BLACK), box(0.04, 0.24, 0.045, x + y, 0.84, a, 0x26241f), box(0.018, 0.26, 0.018, x + y, 1.09, a, BLACK), bar([x + y, 0.6, a], [x + y - s * 0.16, 0.5, a], 0.035, BLACK));
    }
    for (let i = 0; i < 5; i++) plain.push(box(0.5, 0.3, 0.9, x, 2.04, z - 2.5 + i * 1.25, i % 2 ? OLIVE : DRAB));
  }
  yield;
  light.push(box(0.2, 0.06, 5, B.x, B.h - 0.05, B.z)); metal.push(box(3, 0.7, 0.05, B.x, 2.98, B.z - B.hd - 0.02, STEEL));
  P.sign.push(sign(2.8, 0.62, 'armoury').rotateY(Math.PI).translate(B.x, 2.98, B.z - B.hd - 0.055));
  for (const s of [-1, 1]) P.sign.push(sign(0.9, 0.9, 'danger').rotateY(Math.PI).translate(B.x + s * 3.6, 1.8, B.z - B.hd - 0.03));

  yield;
  /* the motor pool */
  metal.push(box(38.4, 0.14, 13, 42, 4.75, -38.8, 0x76815f), box(38.6, 0.4, 0.12, 42, 4.66, -32.3, STEEL), box(38.6, 0.4, 0.12, 42, 4.66, -45.3, STEEL));
  if (!lite) for (let x = 23.2; x < 61; x += 0.8) metal.push(box(0.07, 0.05, 13, x, 4.84, -38.8, 0x76815f));
  for (const x of POSTS) {
    for (const z of [-44.5, -33]) { metal.push(box(0.2, 4.4, 0.2, x, 2.2, z, STEEL)); plain.push(box(0.23, 1.0, 0.23, x, 0.5, z, YELLOW)); }
    metal.push(box(0.16, 0.3, 12.8, x, 4.54, -38.8, STEEL));
  }
  for (let i = 0; i < 6; i++) light.push(box(1.8, 0.05, 0.2, 27 + i * 6, 4.6, -36));
  metal.push(box(5.2, 1.36, 0.06, 42, 5.55, -32.3, STEEL)); for (const s of [-2, 2]) metal.push(box(0.08, 1.2, 0.08, 42 + s, 5.2, -32.4, STEEL));
  P.sign.push(sign(5, 1.25, 'motor').translate(42, 5.55, -32.26));
  for (const [x, z, s] of TRUCKS) { yield; place(P, truck, x, z, (-s * Math.PI) / 2); }
  for (const [x, z, s] of JEEPS) { yield; place(P, jeep, x, z, (-s * Math.PI) / 2); }

  yield;
  /* the helipad */
  ground.push(cyl(PAD.r, PAD.r, 0.1, 48, 0x5f6261).translate(PAD.x, -0.036, PAD.z));
  const ring = (a, b, hex) => plain.push(open(tint(scaleUv(new THREE.RingGeometry(a, b, 48), 2 * b, 2 * b), hex)).rotateX(-Math.PI / 2).translate(PAD.x, 0.03, PAD.z));
  ring(8.3, 8.7, YELLOW); ring(5.2, 5.5, WHITE);
  for (const s of [-1, 1]) paint(0.6, 4.6, PAD.x + s * 1.5, PAD.z, WHITE, 0.012);
  paint(2.4, 0.6, PAD.x, PAD.z, WHITE, 0.012);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; light.push(cyl(0.09, 0.11, 0.08, 8, 0xffffff).translate(PAD.x + Math.cos(a) * 8.95, 0.05, PAD.z + Math.sin(a) * 8.95)); }

  yield;
  /* floodlights, the flag, the mast */
  for (const [x, z] of FLOODS) {
    concrete.push(box(0.7, 0.5, 0.7, x, 0.25, z, CONC)); metal.push(cyl(0.08, 0.14, 8.6, 10, GALV).translate(x, 4.7, z), box(2.6, 0.1, 0.1, x, 8.9, z, GALV));
    const s = z < -20 ? 1 : -1;      // the lamps look into the base
    for (let i = 0; i < 4; i++) { const m = new THREE.Matrix4().makeTranslation(x - 1.05 + i * 0.7, 9.0, z + s * 0.12).multiply(new THREE.Matrix4().makeRotationX(s * 0.55)); metal.push(box(0.52, 0.42, 0.2, 0, 0, 0, STEEL).applyMatrix4(m)); light.push(box(0.46, 0.36, 0.02, 0, 0, s * 0.11).applyMatrix4(m)); }
  }
  yield;
  concrete.push(cyl(0.7, 0.75, 0.55, 16, 0xe2e1da).translate(FLAG.x, 0.27, FLAG.z));
  metal.push(cyl(0.05, 0.09, 10.8, 10, 0xe8e8e4).translate(FLAG.x, 5.5, FLAG.z), cyl(0.1, 0.1, 0.12, 10, YELLOW).translate(FLAG.x, 10.95, FLAG.z));
  for (const s of [0, 1]) {
    const f = new THREE.PlaneGeometry(3, 1.9, 14, 1), [px, py, pw, ph] = CELLS.flag, uv = f.attributes.uv, pos = f.attributes.position;
    for (let i = 0; i < uv.count; i++) { uv.setXY(i, (px + 2 + uv.getX(i) * (pw - 4)) / 1024, 1 - (py + 2 + (1 - uv.getY(i)) * (ph - 4)) / 1024); const d = s ? 1.5 - pos.getX(i) : pos.getX(i) + 1.5; pos.setZ(i, (s ? -1 : 1) * Math.sin(d * 2.4) * 0.16 * (d / 3) ** 0.7 + 0.004); pos.setY(i, pos.getY(i) - 0.05 * d * d * 0.5); }
    f.computeVertexNormals();
    P.sign.push(open(tint(f, 0xffffff)).rotateY(s * Math.PI).translate(FLAG.x + 1.56, 9.8, FLAG.z));
  }
  yield;
  const legs = [[-0.6, -0.4], [0.6, -0.4], [0, 0.65]];
  for (const [i, [a, b]] of legs.entries()) {
    yield;
    const [p, q] = legs[(i + 1) % 3], at = (u, v, y) => { const k = 1 - (y / 18) * 0.7; return [MAST.x + u * k, y, MAST.z + v * k]; };
    metal.push(bar(at(a, b, 0), at(a, b, 18), 0.08, GALV));
    for (let y = 0; y < 17.5; y += 1.8) { if (lite && !i) continue; if (y > 8 && y < 10) yield; metal.push(bar(at(a, b, y), at(p, q, y + 1.8), 0.04, GALV), bar(at(a, b, y), at(p, q, y), 0.04, GALV)); }
  }
  concrete.push(box(1.5, 0.3, 1.5, MAST.x, 0.15, MAST.z, CONC)); metal.push(bar([MAST.x, 18, MAST.z], [MAST.x, 21, MAST.z], 0.05, RED));
  light.push(cyl(0.12, 0.12, 0.2, 8, 0xff3020).translate(MAST.x, 21.1, MAST.z));

  yield;
  /* sandbags, containers, crates, fuel */
  for (const [x, z, t] of BAGS) for (let row = 0; row < 4; row++, yield) for (let i = 0; i < 6 - (row % 2); i++) {
    const u = (i - (5 - (row % 2)) / 2) * 0.63, b = tint(scaleUv(new THREE.SphereGeometry(0.5, lite ? 5 : 8, lite ? 3 : 6), 0.9, 0.5), [0xa79570, 0x9c8a66, 0xb09e7a][Math.floor(r() * 3)]);
    b.scale(0.7, 0.33, row ? 0.46 : 0.54).rotateY((r() - 0.5) * 0.18 + (t ? Math.PI / 2 : 0));
    cloth.push(b.translate(x + (t ? 0 : u), 0.15 + row * 0.25, z + (t ? u : 0)));
  }
  yield;
  CONTAINERS.forEach(([x, z, lvl], n) => {
    const hex = [0x4f5a3e, 0x6b6a4d, 0x545c46][n], y = 1.3 + lvl * 2.6;
    metal.push(box(5.9, 2.4, 2.3, x, y, z, hex));
    for (const s of [-1, 1]) {
      if (!lite) for (let i = 0; i < 19; i++) metal.push(box(0.15, 2.3, 0.05, x - 2.79 + i * 0.31, y, z + s * 1.17, hex));
      for (const q of [-1.22, 1.22]) metal.push(box(6.06, 0.14, 0.14, x, y + q, z + s * 1.15, hex));
      for (const q of [-1, 1]) metal.push(box(0.16, 2.58, 0.16, x + q * 2.95, y, z + s * 1.14, hex));
      metal.push(box(0.05, 2.2, 0.04, x + 3.0, y, z + s * 0.4, GALV));
    }
    P.sign.push(sign(2.4, 0.6, 'stencil').rotateY(Math.PI).translate(x, y + 0.3, z - 1.205));
  });
  yield;
  for (const [x, z, lvl] of CRATES) {
    const y = 0.5 + lvl * 1.0, yaw = lvl ? 0.2 : 0, q = [box(0.96, 0.92, 0.96, 0, 0, 0, lite ? 0x7d7250 : 0xb9b08c)];
    yield;
    if (!lite) for (const a of [-1, 1]) for (const b of [-1, 1]) q.push(box(0.1, 1.0, 0.1, a * 0.47, 0, b * 0.47, 0x9b9270), box(0.86, 0.1, 0.06, 0, a * 0.44, b * 0.49, 0x9b9270), box(0.06, 0.1, 0.86, b * 0.49, a * 0.44, 0, 0x9b9270));
    timber.push(...q.map((o) => o.rotateY(yaw).translate(x, y, z)));
  }
  yield;
  metal.push(cyl(1.15, 1.15, 5.6, 20, 0x8d966f).rotateX(Math.PI / 2).translate(FUEL.x, 1.95, FUEL.z));
  for (const s of [-1, 1]) { concrete.push(box(2.0, 1.1, 0.4, FUEL.x, 0.55, FUEL.z + s * 1.8, CONC), box(0.18, 0.5, 7.2, FUEL.x + s * 1.5, 0.25, FUEL.z, CONC), box(3.2, 0.5, 0.18, FUEL.x, 0.25, FUEL.z + s * 3.5, CONC)); metal.push(cyl(0.9, 1.15, 0.25, 20, 0x8d966f).rotateX((s * Math.PI) / 2).translate(FUEL.x, 1.95, FUEL.z + s * 2.92)); }
  P.sign.push(sign(1, 1, 'fuel').rotateY(-Math.PI / 2).translate(FUEL.x - 1.16, 1.95, FUEL.z));
}
/** The barrier's arm about its hinge, pointing at -x: red and white, a counterweight behind. */
export function armParts() {
  const L = PIVOT + 6.3, n = 10, out = [];
  for (let i = 0; i < n; i++) out.push(box(L / n, 0.13, 0.08, -((i + 0.5) * L) / n, 0, 0, i % 2 ? WHITE : RED));
  out.push(box(0.7, 0.3, 0.22, 0.42, -0.02, 0, BLACK), box(0.55, 0.55, 0.02, -L / 2, 0, -0.06, RED));
  return out;
}
/** One geometry from many, copied a few parts at a time: mergeGeometries does a whole material in one go, which is a dropped frame. */
function* weld(list) {
  let n = 0, m = 0;
  for (const g of list) { n += g.attributes.position.count; m += g.index.count; }
  const at = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2), color: new Float32Array(n * 3) }, index = n > 65535 ? new Uint32Array(m) : new Uint16Array(m), box3 = new THREE.Box3();
  let v = 0, i = 0;
  for (let k = 0; k < list.length; k++) {
    const g = list[k], ix = g.index.array;
    for (const [name, a] of Object.entries(at)) { const q = g.attributes[name]; a.set(q.array, v * q.itemSize); }
    for (let j = 0; j < ix.length; j++) index[i + j] = ix[j] + v;
    g.computeBoundingBox(); box3.union(g.boundingBox);
    v += g.attributes.position.count; i += ix.length;
    if (k % 12 === 11) yield;
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(at)) out.setAttribute(name, new THREE.BufferAttribute(a, name === 'uv' ? 2 : 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.boundingBox = box3; out.boundingSphere = box3.getBoundingSphere(new THREE.Sphere());
  return out;
}
/** Merged, one geometry a material, with the arm apart, in steps of well under a millisecond or two. Returns { material: geometry }. */
export function* baseSteps(lite = false) {
  const P = lists(lite), out = {};
  yield* partSteps(P);
  for (const [k, l] of Object.entries(P)) { out[k] = yield* weld(l); l.length = 0; yield; }
  out.arm = yield* weld(armParts());
  return out;
}
/** All of it at once, for the tests and tools. */
export function baseGeometry(lite = false) { const g = baseSteps(lite); for (;;) { const s = g.next(); if (s.done) return s.value; } }

/* ------------------------------------------------------------------ the look */
function* camoCanvas() {
  const c = cv(512, 512), g = c.getContext('2d'), r = mulberry32(77);
  g.fillStyle = '#c9ceb4'; g.fillRect(0, 0, 512, 512);
  for (const [hex, n, s] of [['#8f9a72', 26, 62], ['#7a6b50', 18, 50], ['#4d5145', 13, 38]]) {
    g.fillStyle = hex;
    for (let i = 0; i < n; i++) {
      const x = r() * 512, y = r() * 512, lobes = Array.from({ length: 5 }, () => [(r() - 0.5) * s * 1.9, (r() - 0.5) * s * 0.9, s * (0.3 + r() * 0.4)]);
      if (i % 4 === 3) yield;
      const R = s * 2.2;
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) if (x + ox > -R && x + ox < 512 + R && y + oy > -R && y + oy < 512 + R) for (const [a, b, q] of lobes) { g.beginPath(); g.ellipse(x + a + ox, y + b + oy, q * 1.3, q * 0.75, 0, 0, Math.PI * 2); g.fill(); }
    }
  }
  return c;
}
function* signCanvas() {
  const c = cv(1024, 1024), g = c.getContext('2d'), F = 'Helvetica, Arial, sans-serif';
  const cell = (k, bg) => { const [x, y, w, h] = CELLS[k]; g.fillStyle = bg; g.fillRect(x, y, w, h); return [x, y, w, h]; };
  const text = (k, t, size, fg, dy = 0.5) => { const [x, y, w, h] = CELLS[k]; g.fillStyle = fg; g.font = `800 ${size}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + w / 2, y + h * dy, w - 28); };
  const frame = (k, hex, t = 8) => { const [x, y, w, h] = CELLS[k]; g.strokeStyle = hex; g.lineWidth = t; g.strokeRect(x + t, y + t, w - 2 * t, h - 2 * t); };
  g.fillStyle = '#2c3327'; g.fillRect(0, 0, 1024, 1024);
  yield;
  cell('name', '#2c3327'); frame('name', '#d8c78a', 6); text('name', NAME, 104, '#f0e6c4');
  yield;
  cell('keep', '#f1efe6'); frame('keep', '#b5281f', 10); text('keep', 'RESTRICTED AREA', 52, '#b5281f', 0.3); text('keep', 'MILITARY PROPERTY', 40, '#1b1d1f', 0.56); text('keep', 'NO UNAUTHORISED ENTRY', 32, '#1b1d1f', 0.78);
  yield;
  cell('stop', '#b5281f'); frame('stop', '#ffffff', 10); text('stop', 'STOP', 86, '#ffffff', 0.4); text('stop', 'SHOW PASS', 34, '#ffffff', 0.72);
  yield;
  { const [x, y, w, h] = cell('flag', '#17305a'); g.fillStyle = '#eeece4'; g.fillRect(x, y + h * 0.38, w, h * 0.24); g.fillStyle = '#d9a520'; g.beginPath(); g.arc(x + w * 0.36, y + h / 2, h * 0.3, 0, 7); g.fill(); g.fillStyle = '#17305a'; g.beginPath(); g.arc(x + w * 0.36, y + h / 2, h * 0.2, 0, 7); g.fill(); }
  yield;
  for (const [k, t] of [['barracks1', 'BARRACKS A'], ['barracks2', 'MESS HALL']]) { cell(k, '#38442f'); text(k, t, 64, '#f0e6c4'); }
  yield;
  cell('hangar', '#38442f'); frame('hangar', '#f0e6c4', 5); text('hangar', 'HANGAR 1', 88, '#f0e6c4');
  yield;
  cell('armoury', '#1b1d1f'); text('armoury', 'ARMOURY', 88, '#e0a81e');
  yield;
  cell('motor', '#38442f'); frame('motor', '#f0e6c4', 5); text('motor', 'MOTOR POOL', 74, '#f0e6c4');
  yield;
  cell('danger', '#e0a81e'); frame('danger', '#1b1d1f', 10); text('danger', 'DANGER', 54, '#1b1d1f', 0.36); text('danger', 'EXPLOSIVES', 36, '#1b1d1f', 0.66);
  yield;
  cell('fuel', '#b5281f'); frame('fuel', '#ffffff', 10); text('fuel', 'DIESEL', 60, '#ffffff', 0.4); text('fuel', 'NO SMOKING', 34, '#ffffff', 0.7);
  yield;
  cell('stencil', '#4f5a3e'); text('stencil', 'HB ARMY 498', 62, '#e6e1cb');
  return c;
}

const MAPPED = new Set(['concrete', 'brick', 'metal', 'timber', 'glass']);      // drawn with the city's own library materials
const SMALL = new Set(['wire', 'sign', 'timber', 'arm']), CASTS = new Set(['concrete', 'brick', 'metal', 'camo', 'cloth', 'plain']);
export class MilitaryBase {
  /** `solids` go in before the first chunk builds its box list, so make it with the garage. */
  constructor(scene, district, world, { prepare = null, lite = false } = {}) {
    const p = this.plan = basePlan(district);
    this.open = 0; this.wait = 0; this.district = district; this.prepare = prepare; this.lite = lite; this.far = lite ? LITE_R.far : FAR_R; this.near = lite ? LITE_R.near : NEAR_R; this.reach = lite ? LITE_R.build : BUILD_R;
    if (!p) return;
    const block = district.blocks.find((q) => q.id === BLOCK);
    const list = (this.list = world.extraSolids ??= []), put = (o) => { const [x, z] = toWorld(p, o.x, o.z), b = { x, z, hw: o.hw, hd: o.hd, angle: p.angle, height: o.height, district: block.district, landmark: true, base: o.what }; list.push(b); return b; };
    this.solids = baseSolids().map(put);
    this.arm = put({ ...ARM_SHUT, what: 'barrier' }); this.solids.push(this.arm);

    // the lot's own clutter stays out, and off the way in from the street
    const before = district.landmarkKeepOut;
    this.keep = (x, z, pad = 1.5) => { const [lx, lz] = toLocal(p, x, z); return (Math.abs(lx) < HW + 1.5 + pad && Math.abs(lz) < HD + 1 + pad) || (Math.abs(lx - GX) < GH + 1 + pad && lz < 0 && lz > -HD - 15); };
    district.landmarkKeepOut = (x, z, pad) => this.keep(x, z, pad) || (before?.(x, z, pad) ?? false);
    district.base = { ...p, name: NAME };                    // world/placeNames.js
    // candidates for the night pool, as the garage's ceiling lights are: no light is made here
    (world.heroLightsByChunk ??= new Map()).set('base', [[GX, 4.3, -47, 60, 20], [HG.x, 6.5, HG.z, 120, 26], [BK.x, 2.9, BK.z, 24, 12], [42, 4.2, -34, 60, 22], ...FLOODS.map(([x, z]) => [x, 8.6, z + (z < -20 ? 1 : -1), 900, 60])].map(([lx, y, lz, intensity, range]) => { const [x, z] = toWorld(p, lx, lz); return { x, y: KERB_H + y, z, colour: 0xfff0d8, intensity, range }; }));

    this.group = new THREE.Group();
    this.group.name = 'military_base'; this.group.position.set(p.x, KERB_H + 0.012, p.z); this.group.rotation.y = -p.angle; this.group.visible = false;
    this.scene = scene; this.small = []; this.tex = []; this.own = {}; this.geos = {};
    this.state = 'idle';                                     // idle -> building -> compiling -> showing -> ready
    this.worst = 0;                                          // the longest single step so far, ms
  }

  /** Geometry, canvases and materials in steps; the meshes join the group at the end. */
  *#steps() {
    const lite = this.lite, geos = yield* baseSteps(lite), camo = toTex(yield* camoCanvas()); yield;
    const signs = toTex(yield* signCanvas());
    this.geos = geos; this.tex = [camo, signs];
    yield;
    camo.repeat.set(1 / 3, 1 / 3);                           // 3 m a repeat: the UVs are metres
    /* The library's own normal and roughness maps on everything you can walk
       up to; a map repeats at its real size. Lite keeps the colour maps only. */
    const loader = new THREE.TextureLoader(), metal = artMaterial('metal');
    const map = (name, tile, srgb = false) => { const t = loader.load(`/textures/${name}.png`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; this.tex.push(t); return t; };
    const set = (name, tile, colour = true) => {
      const o = { vertexColors: true, roughness: lite ? 0.9 : 1, metalness: 0 };
      if (!lite) { const orm = map(name + '_orm', tile); Object.assign(o, { normalMap: map(name + '_normal', tile), roughnessMap: orm, aoMap: orm }); }
      if (colour) o.map = map(name + '_albedo', tile, true);
      return new THREE.MeshStandardMaterial(o);
    };
    this.own = {
      ground: set('asphalt', 2),
      camo: new THREE.MeshStandardMaterial({ map: camo, vertexColors: true, roughness: lite ? 0.8 : 1, metalness: 0, ...(lite ? {} : { normalMap: metal.normalMap, roughnessMap: metal.roughnessMap, aoMap: metal.aoMap }) }),
      plain: set('asphalt', 2, false),
      light: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xfff1dc, emissiveIntensity: 1.3 }),
      sign: new THREE.MeshStandardMaterial({ map: signs, vertexColors: true, roughness: 0.6, emissive: 0xffffff, emissiveMap: signs, emissiveIntensity: 0.12 }),
    };
    if (!lite) Object.assign(this.own, { cloth: set('fabric_awning', 1, false), grass: set('grass', 1), wire: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide }) });
    this.own.ground.color.setScalar(5);                      // the set is dark tarmac; hardstanding is worn pale, the drives a little darker (the parts' tints)
    yield;
    for (const [k, geo] of Object.entries(geos)) {
      const m = new THREE.Mesh(geo, MAPPED.has(k) ? artMaterial(k) : this.own[k] ?? this.own.plain);
      m.name = `base_${k}`;
      m.castShadow = CASTS.has(k); m.receiveShadow = k !== 'light' && k !== 'glass';
      if (k === 'arm') { m.position.set(PIVOT, 1.0, ARM_Z); this.armMesh = m; this.#swing(); }
      if (SMALL.has(k)) this.small.push(m);
      this.group.add(m);
    }
  }

  /** Work for up to `ms`: at least one step. */
  #build(ms) {
    this.gen ??= this.#steps(); this.state = 'building';
    const t0 = performance.now(); let was = t0;
    for (;;) {
      const done = this.gen.next().done, now = performance.now();
      this.worst = Math.max(this.worst, now - was); was = now;
      if (done) break;
      if (now - t0 >= ms) return;
    }
    this.gen = null; this.state = 'compiling';
    const show = () => {
      if (this.gone) return;
      this.group.visible = false; this.scene.add(this.group); this.state = 'showing';
      this.queue = [...this.group.children]; for (const m of this.queue) m.visible = false;      // one a frame: a mesh's buffers and maps go to the GPU the frame it is first drawn
    };
    if (this.prepare) Promise.resolve(this.prepare(this.group)).catch((e) => console.warn('base', e?.message ?? e)).then(show);
    else show();
  }
  /** Build whatever is left now (tests, tools). */
  finish() { if (!this.plan) return; while (this.state === 'idle' || this.state === 'building') this.#build(Infinity); if (this.queue) { for (const m of this.queue) m.visible = true; this.queue = null; this.state = 'ready'; } }

  /** Inside the perimeter? World metres. */
  inside(x, z) {
    if (!this.plan) return false;
    const [lx, lz] = toLocal(this.plan, x, z);
    return Math.abs(lx) < HW && Math.abs(lz) < HD;
  }

  /** Every frame, with the player's position. Far away it is one distance test. */
  update(px, pz, dt = 1 / 60) {
    const p = this.plan;
    if (!p) return;
    const d = Math.hypot(px - p.x, pz - p.z);
    if (d > this.reach && this.open === 0) { if (this.group.visible) this.group.visible = false; return; }
    if (d < this.reach && (this.state === 'idle' || this.state === 'building')) this.#build(d < 200 ? 6 : BUILD_MS);      // put down at its gate: sooner
    if (this.state === 'showing' || this.state === 'ready') {
      this.group.visible = d < this.far;
      if (this.group.visible) {
        const near = d < this.near;
        if (this.queue) { const m = this.queue.shift(); if (m) m.visible = near || !SMALL.has(m.name.slice(5)); if (!this.queue.length) { this.queue = null; this.state = 'ready'; } }
        else if (near !== this.isNear) { this.isNear = near; for (const m of this.small) m.visible = near; }
      }
    }
    /* The barrier lifts for whoever comes up to it from either side (13 m: the
       kerb, so nobody driving past sets it off) and drops 2 s after they go. */
    const [lx, lz] = toLocal(p, px, pz);
    this.wait = Math.abs(lx - GX) < GH + 3 && Math.abs(lz - ARM_Z) < 16 ? 2 : Math.max(0, this.wait - dt);
    const open = Math.max(0, Math.min(1, this.open + (this.wait > 0 ? 1.6 : -0.8) * dt));
    if (open === this.open) return;
    this.open = open;
    this.#swing();
    const at = open > 0.4 ? ARM_OPEN : ARM_SHUT, [x, z] = toWorld(p, at.x, at.z);
    Object.assign(this.arm, { x, z, hw: at.hw, hd: at.hd });
  }

  /** Also when the arm is made: it may have been lifted for you already (/tp base). */
  #swing() { if (this.armMesh) this.armMesh.rotation.z = -1.42 * this.open * this.open * (3 - 2 * this.open); }

  dispose() {
    if (!this.plan) return;
    this.gone = true;
    this.group.removeFromParent();
    for (const g of Object.values(this.geos)) g.dispose();
    for (const m of Object.values(this.own)) m.dispose();
    for (const t of this.tex) t.dispose();
    for (const b of this.solids) { const i = this.list.indexOf(b); if (i >= 0) this.list.splice(i, 1); }
    this.keep = () => false;
    if (this.district.base?.name === NAME) this.district.base = null;
  }
}
