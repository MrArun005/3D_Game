import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WHEELBASE } from './config.js';
import { doorLining, rigWheels } from './carRig.js';
import { drawn } from './bodySpecs.js';
import { shapeOf, flankOf } from './bodyShapes.js';
import { paintUV, artUV, paintSheet, detailSheet, drawPlate, LAMP, PLATES, SHAPES, row } from './streetArt.js';
import { sweeping, cutting, meshOf, run } from './skin.js';
import { liveryTexture } from './livery.js';
import { carGlass, carPaint, reflectStreet, slant } from './carLook.js';

/* The cars drawn as one skin (skin.js, bodyShapes.js), built twice over:
     playerKit(id, u)   what you drive: hinged doors, wheels that turn, clear
                        lamps, a cabin; the contract of sedanKit (sedans.js)
     streetKit(id, L)   what the traffic drives and the kerb is lined with: the
                        contract of vendorCars.js at three distances

   Kit frame: metres from the front bumper back (+x), up (+y), driver's side
   +z. A half turn at the end faces it down +X. */
const flat = (g) => {
  const o = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k);
  return o;
};
const rbox = (x, y, z, l, h, d, r = 0.02, rz = 0, ry = 0, seg = 1) => { const g = r ? new RoundedBoxGeometry(l, h, d, seg, Math.min(r, l * 0.49, h * 0.49, d * 0.49)) : new T.BoxGeometry(l, h, d); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };
const rod = (a, b, r, n = 10) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B); return new T.CylinderGeometry(r, r, L, n).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).divideScalar(L))).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); };
const pts = (list) => list.map(([a, b]) => new T.Vector2(a, b));

/* ------------------------------------------------------------------ wheels */
/** One wheel facing +z, hub at the origin: { tyre, metal, dark }. */
export function wheel(style, R, w, level) {
  const N = [32, 18, 14, 7][level], rim = R * (style === 'steel' ? 0.6 : 0.68), tyre = [], metal = [], dark = [];
  const lathe = (p, n = N) => new T.LatheGeometry(pts(p), n).rotateX(Math.PI / 2);
  if (level > 1) {
    tyre.push(lathe(level > 2 ? [[R, -w], [R, w], [rim, w]] : [[R, -w * 0.8], [R, w * 0.8], [rim, w]]));
    const face = new T.CircleGeometry(rim, N).translate(0, 0, w * 0.72); face.setIndex(Array.from({ length: N - 2 }, (_, i) => [1, i + 2, i + 3]).flat());   // rim to rim, no hub: two triangles less a wheel
    metal.push(face);
    return { tyre, metal, dark };
  }
  // the tyre, sidewall to sidewall, with its bead and the shoulder rounded over
  tyre.push(lathe(level ? [[R * 0.9, -w], [R * 0.985, -w * 0.82], [R, w * 0.5], [R * 0.985, w * 0.82], [R * 0.9, w], [rim, w * 0.86]]
    : [[rim, -w * 0.86], [rim * 1.05, -w * 0.96], [R * 0.86, -w * 1.02], [R * 0.95, -w * 0.96], [R * 0.985, -w * 0.84], [R, -w * 0.6], [R, w * 0.6], [R * 0.985, w * 0.84], [R * 0.95, w * 0.96], [R * 0.86, w * 1.02], [rim * 1.12, w * 0.99], [rim * 1.09, w * 0.97], [rim * 1.05, w * 0.96], [rim, w * 0.86]]));
  if (!level) for (const z of [-0.4, 0, 0.4]) dark.push(new T.CylinderGeometry(R + 0.0006, R + 0.0006, 0.009, N, 1, true).rotateX(Math.PI / 2).translate(0, 0, z * w));
  // the barrel is seen from within; the disc closes it
  const q = level ? 10 : 24;
  metal.push(lathe([[rim * 0.93, -w * 0.5], [rim * 0.95, w * 0.5], [rim * 0.985, w * 0.8], [rim, w * 0.93], [rim * 1.015, w * 0.93], [rim * 1.02, w * 0.86]].reverse(), q));
  dark.push(new T.CircleGeometry(rim * 0.95, q).translate(0, 0, -w * 0.3));
  if (!level) { metal.push(new T.CylinderGeometry(rim * 0.72, rim * 0.72, 0.024, 28).rotateX(Math.PI / 2).translate(0, 0, -w * 0.12)); dark.push(new T.CylinderGeometry(rim * 0.32, rim * 0.32, 0.03, 16).rotateX(Math.PI / 2).translate(0, 0, -w * 0.1)); }
  // spokes: one tapered, dished blade turned round the hub
  const seven = style === 'seven', blade = (n, w0, w1, z0, z1, pair = 0) => {
    const at = (t) => { const r = rim * (0.16 + 0.8 * t), b = w0 + (w1 - w0) * t, z = z0 + (z1 - z0) * t - Math.sin(t * Math.PI) * w * 0.08; return [r, b, z]; }, S = level ? 1 : seven ? 2 : 3, V = [], X = [], U = [];
    for (let i = 0; i <= S; i++) { const [r, b, z] = at(i / S), c = Math.min(b * 0.3, 0.008), d = 0.03; for (const [s, k] of [[-1, d], [-1, c], [-1 + (c / b) * 1.0, 0], [1 - (c / b) * 1.0, 0], [1, c], [1, d]]) { V.push(r, s * b, z - k); U.push(r, s * b); } }
    for (let i = 0; i < S; i++) for (let j = 0; j < 5; j++) { const a = i * 6 + j, e = a + 6; X.push(a, e, a + 1, a + 1, e, e + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(X); g.computeVertexNormals();
    for (let i = 0; i < n; i++) for (const p of pair ? [-pair, pair] : [0]) metal.push(g.clone().rotateZ(i * 2 * Math.PI / n + Math.PI / 2 + p));
  };
  const hub = (r, z, d = 0.05) => metal.push(lathe([[r, z - d], [r, z - 0.008], [r - 0.008, z], [0.0001, z + 0.003]], level ? 10 : 24));
  if (style === 'steel') {
    metal.push(lathe([[rim * 0.98, w * 0.2], [rim * 0.9, w * 0.34], [rim * 0.74, w * 0.5], [rim * 0.6, w * 0.5], [rim * 0.44, w * 0.34], [rim * 0.3, w * 0.34], [rim * 0.24, w * 0.62], [0.0001, w * 0.64]], q));
    for (let i = 0; i < 8; i++) dark.push(new T.CircleGeometry(rim * 0.06, level ? 6 : 14).translate(rim * 0.67, 0, w * 0.5 + 0.003).rotateZ(i * Math.PI / 4));
  } else {
    const five = style === 'five', six = style === 'six', n = seven ? 7 : five ? 5 : six ? 6 : 10;
    blade(n, rim * (seven ? 0.06 : five ? 0.085 : six ? 0.12 : 0.07), rim * (seven ? 0.036 : five ? 0.05 : six ? 0.1 : 0.05), w * 0.62, w * (five ? 0.62 : seven ? 0.9 : 0.82), five ? 0.12 : seven ? 0.1 : 0);
    hub(rim * 0.2, w * 0.68);
    metal.push(lathe([[rim * 0.34, w * 0.42], [rim * 0.33, w * 0.6], [rim * 0.2, w * 0.64]], level ? 10 : 30));
  }
  if (!level) for (let i = 0; i < 5; i++) metal.push(new T.CylinderGeometry(0.009, 0.009, 0.016, 6).rotateX(Math.PI / 2).translate(rim * 0.26, 0, w * (style === 'steel' ? 0.38 : 0.64)).rotateZ(i * Math.PI * 0.4 + 0.3));
  return { tyre, metal, dark };
}

/* -------------------------------------------- what is not skin, both kits */
/** Wheel houses, the cabin seen through the glass, mirrors and wipers. `add(bucket, geometry, tag)`. */
export function fittings(id, spec, s, level, add) {
  const L = spec.length, w = spec.half, f = spec.fit, tall = f.floor ?? 0.3, low = tall - 0.08, wide = level ? 1.08 : 9, van = id === 'h-van', truck = id === 'drayman', coupe = id === 'morrow-v8' || !!s.b.open, jeep = id === 'bracken';
  const n = [18, 9, 6][level] ?? 0;
  if (n) for (const [x, r] of [[spec.front, spec.tyre[0]], [spec.rear, spec.tyre[1]]]) for (const z of [1, -1]) {
    // a wheel house: half a drum, open below and to the side, seen from inside
    const R0 = r + (s.b.archGap ?? 0.05) + 0.004, q = Math.asin(Math.max(-0.4, Math.min(0.9, (r - s.sweep.section(x)[0][1] - 0.05) / R0))), R = R0 / Math.cos((Math.PI / 2 + q) / n);   // its flats clear the round of the arch
       // q: how far under the hub it reaches, down to the floor
    // the drum looks in, its end looks out through the arch
    const drum = flat(new T.CylinderGeometry(R, R, 0.36, n, 1, true, Math.PI / 2 - q, Math.PI + 2 * q).rotateX(Math.PI / 2)), P = drum.attributes.position.array, N = drum.attributes.normal.array;
    for (let i = 0; i < P.length; i++) N[i] *= -1;
    for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) [P[i + 3 + k], P[i + 6 + k]] = [P[i + 6 + k], P[i + 3 + k]];
    const end = new T.CircleGeometry(R, n, -q, Math.PI + 2 * q).translate(0, 0, -0.18); if (z < 0) end.rotateY(Math.PI);
    const g = mergeGeometries([drum, flat(end)]);
    add('under', g.translate(x, r, z * (w - 0.2)));
  }
  /* The sun must not shine through the car: a skin of one side casts only what
     is turned away from the light, and under a roof that is the floor. So the
     paint has a floor of its own, facing the road just above the dark one. */
  if (level < 3) {
    const X = [0.12, spec.front - spec.tyre[0] - 0.08, spec.front + spec.tyre[0] + 0.08, spec.rear - spec.tyre[1] - 0.08, spec.rear + spec.tyre[1] + 0.08, L - 0.12], g = new T.PlaneGeometry(1, 1, 5, 1).rotateX(Math.PI / 2), P = g.attributes.position;
    for (let j = 0; j < 12; j++) { const i = j % 6; P.setXYZ(j, X[i], s.sweep.section(X[i])[0][1] + 0.012, Math.sign(P.getZ(j)) * (spec.track / 2 - 0.14)); }
    for (const i of [0, 2, 4]) { const a = X[i], b = X[i + 1], q = new T.PlaneGeometry(b - a, w * 2 - 0.2).rotateX(Math.PI / 2).translate((a + b) / 2, Math.max(s.sweep.section(a)[0][1], s.sweep.section(b)[0][1]) + 0.014, 0); add('paint', q); }
    add('paint', g);
  }
  if (level > 1) return;
  const drop = spec.low ?? 0;   // under a low roof you sit low, and the back seat is a perch
  const seat = (x, z, wide, h = 0.62 - drop) => { add('trim', rbox(x, tall + 0.17 - drop, z, 0.5, 0.16, wide, 0.06, 0.06)); add('trim', rbox(x + 0.29, tall + 0.19 + h / 2 - drop, z, 0.13, h, wide, 0.055, -0.22)); if (wide < 0.6) add('trim', rbox(x + 0.39, tall + 0.25 + h - drop, z, 0.08, 0.15, 0.24, 0.035, -0.12)); };
  const sx = f.head[0] + (van ? -0.02 : 0.12), span = f.back - f.cowl[0];
  add('inside', rbox((f.cowl[0] + f.back) / 2, low, 0, span, 0.05, Math.min(wide, w * 2 - 0.36), 0)); add('inside', rbox(f.cowl[0] + 0.2, f.cowl[1] - 0.13, 0, 0.34, 0.2, Math.min(wide, f.half * 2 - 0.04), level ? 0 : 0.07));
  if (level) for (const z of [1, -1]) add('inside', new T.PlaneGeometry(span + 0.1, f.belt - low - 0.03).rotateY(z > 0 ? Math.PI : 0).translate((f.cowl[0] + f.back) / 2, (f.belt + low - 0.03) / 2, z * (w - 0.15)));   // the far side from within: door cards
  if (!level) for (const z of [0.36, -0.36]) seat(sx, z, 0.48); else for (const z of [0.36, -0.36]) { const d = drop * 1.5; add('trim', rbox(sx + 0.29, tall + 0.5 - d / 2, z * 0.92, 0.13, 0.62 - d, 0.4, 0, -0.22)); add('trim', rbox(sx + 0.4, tall + 0.87 - d, z * 0.92, 0.08, 0.15, 0.24, 0, -0.12)); }
  if (!van && !truck) { if (!level) seat(Math.min(f.back - 0.3, sx + 0.95), 0, f.half * 2 - 0.16 - drop * 2, 0.62 - drop * 2.6); }
  else if (!level) add('inside', rbox(f.back - 0.02, (low + f.belt) / 2 + 0.05, 0, 0.04, f.belt - low, f.half * 2 - 0.05, 0));
  if (!level) { add('inside', new T.TorusGeometry(0.178, 0.0145, 8, 28).rotateY(Math.PI / 2).rotateZ(-0.35).translate(sx - 0.42, f.cowl[1] + 0.0, 0.36)); add('inside', rod([sx - 0.42, f.cowl[1], 0.36], [sx - 0.62, f.cowl[1] - 0.09, 0.36], 0.03)); add('inside', rbox(sx, tall + 0.05, 0, 0.9, 0.2, 0.2, 0.04)); }
  // mirrors: a shell on a foot that grows out of the door's glass corner
  const mx = s.b.dlo[0][0] + (van ? 0.2 : coupe ? 0.24 : 0.17), my = s.b.dlo[0][1] + (coupe ? 0.03 : jeep || truck || van ? 0.13 : 0.045), big = jeep || truck || van, k = level ? 8 : 18;
  const mz = w + (big ? 0.075 : 0.055), rh = big ? 0.125 : 0.066, rw = big ? 0.075 : 0.092;
  for (const z of [1, -1]) {
    const tag = level ? '' : z > 0 ? 'doorL' : 'doorR', shell = new T.SphereGeometry(1, k, level ? 5 : 9, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(Math.PI / 2);
    // squared off a little, so it is a mirror and not an egg
    const P = shell.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), v = P.getZ(i), m = Math.max(Math.abs(y), Math.abs(v)), h = Math.hypot(y, v) || 1, q = 1 + 0.5 * (h / Math.max(m, 1e-6) - 1); P.setXYZ(i, P.getX(i), y * q, v * q); }
    shell.scale(big ? 0.075 : 0.085, rh, rw); shell.computeVertexNormals();
    add(coupe ? 'chrome' : big ? 'black' : 'paint2', shell.translate(mx, my, z * mz), tag);
    const glass = new T.CircleGeometry(1, k).rotateY(Math.PI / 2); { const Q = glass.attributes.position; for (let i = 0; i < Q.count; i++) { const y = Q.getY(i), v = Q.getZ(i), m = Math.max(Math.abs(y), Math.abs(v)), h = Math.hypot(y, v) || 1, q = 1 + 0.5 * (h / Math.max(m, 1e-6) - 1); Q.setXYZ(i, 0, y * q, v * q); } }
    add('black', glass.clone().scale(1, rh, rw).translate(mx, my, z * mz), tag); add('chrome', glass.scale(1, rh * 0.88, rw * 0.9).translate(mx + 0.002, my, z * mz), tag);
    add('black', rod([mx - 0.02, my - (big ? 0.06 : 0.04), z * (mz - 0.02)], [mx - 0.05, s.b.dlo[0][1] - (coupe ? 0.03 : 0.012), z * (w - (coupe ? 0.09 : 0.1))], big ? 0.017 : 0.014, level ? 5 : 12), tag);
  }
  if (s.b.open) {   // the open car: a raked screen in a bright frame, the hood folded behind the seats
    const F = s.b.screen, [y0, y1] = F.y, n = level ? 6 : 16, at = (u, v) => { const z = (F.z[0] + (F.z[1] - F.z[0]) * v) * u; return [F.x[0] + (F.x[1] - F.x[0]) * v + 0.16 * z * z, y0 + (y1 - y0) * v, z]; }, P = [], U = [];
    for (let i = 0; i < n; i++) { const a = -1 + 2 * i / n, b = -1 + 2 * (i + 1) / n; for (const [u, v] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) { P.push(...at(u, v)); U.push(u / 2 + 0.5, v); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); add('glass', g);
    const bar = (a, b, r) => add('chrome', rod(at(...a), at(...b), r, level ? 5 : 10)); for (const z of [-1, 1]) bar([z, -0.06], [z, 1], 0.016); for (let i = 0; i < n; i++) bar([-1 + 2 * i / n, 1], [-1 + 2 * (i + 1) / n, 1], 0.014);
    if (!level) add('gap', rbox(at(0, 0.9)[0] + 0.05, at(0, 0.9)[1], 0, 0.02, 0.055, 0.2, 0.015));
    add('trim', rbox(3.5, 0.965, 0, 0.34, 0.13, 1.4, level ? 0 : 0.055)); if (!level) for (const x of [3.42, 3.5, 3.58]) add('black', rbox(x, 1.027, 0, 0.012, 0.012, 1.18, 0));
  }
  if (!level && s.b.screen && !s.b.open) { // wipers lie along the foot of the screen
    const y = s.b.screen.y[0] + 0.012, S = s.sweep.section, foot = (z) => { let x = s.b.screen.x[0]; while (x < 3 && S(x)[7][1] < y + 0.012) x += 0.01; return x + 0.05 * (z / 0.6) ** 2 - 0.02; };
    for (const [a, b] of [[0.5, -0.08], [-0.12, -0.56]]) add('gap', rod([foot(a), y + 0.012, a], [foot(b) + 0.035, y + 0.05, b], 0.006, 6));
  }
  if (jeep) {   // the spare on the tail, half a hand clear of the cloth
    const t = wheel('steel', spec.tyre[0] * 0.95, 0.1, level && 1); for (const [m, l] of Object.entries(t)) for (const g of l) add(m === 'tyre' ? 'rubber' : m === 'metal' ? 'wheel' : 'gap', g.rotateY(Math.PI / 2).translate(L + 0.1, 0.98, -0.2));
    add('black', rod([L - 0.03, 0.98, -0.2], [L + 0.06, 0.98, -0.2], 0.09, 12));
  }
  if (truck && !level) for (const z of [-0.4, 0, 0.4]) add('black', rbox((s.bed[0] + s.bed[1]) / 2, s.bed[2] + 0.004, z, s.bed[1] - s.bed[0] - 0.1, 0.014, 0.05, 0.005));
}

/** What a taxi or a cruiser wears on its roof, standing on the crown of it. */
function roofGear(spec, level, add) {
  const x = spec.fit.head[0] + 0.32, y = spec.roof - 0.028, r = level ? 0 : 0.02;
  if (spec.dress === 'taxi') { add('lamp', rbox(x, y + 0.07, 0, 0.15, 0.11, 0.44, r && 0.03)); add('gear', rbox(x, y - 0.002, 0, 0.2, 0.05, 0.36, r && 0.015)); }
  if (spec.dress === 'police') {
    add('gear', rbox(x, y + 0.016, 0, 0.24, 0.05, 1.16, r)); add('gear', rbox(x, y + 0.075, 0, 0.17, 0.075, 0.2, r));
    if (level < 3) for (const z of [0.5, -0.5]) add('gear', rbox(x, y - 0.012, z, 0.09, 0.05, 0.05, 0));
    for (const z of [1, -1]) add(z > 0 ? 'red' : 'blue', rbox(x, y + 0.085, z * 0.34, 0.25, 0.095, 0.47, level > 1 ? 0 : 0.035, 0, 0, level ? 1 : 2));   // the driver's half is red
  }
}
/** Where the picture sits on the livery: read from the front on your left, from the front on your right. */
function letter(g, [x0, x1, y0, y1]) { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const k = (p.getX(i) - x0) / (x1 - x0); u.setXY(i, p.getZ(i) > 0 ? k : 1 - k, (p.getY(i) - y0) / (y1 - y0)); } return g; }

const kept = new Map();
/** The skin cut at `level`, bucket by bucket: calls add(bucket, geometry, tag). A generator, see `paced`. */
export function* skinInto(id, spec, level, add) {
  // the taxi is the saloon with a sign on: the street has both, so the cut is kept for whoever comes second
  const twin = level && (id === 'h-saloon' || id === 'h-taxi') ? level : 0, had = twin && kept.get(twin);
  const s = had ? had.s : shapeOf(id, spec, level);
  yield;
  const out = had ? had.out : yield* cutting(yield* sweeping(s.sweep, level), s.cuts, level);
  if (had) kept.delete(twin); else if (twin) kept.set(twin, { s, out });
  if (s.livery) { const real = add; add = (b, g, t) => real(b, b === 'livery' ? letter(g, s.livery) : g, t); }
  for (const [key, pieces] of out) {
    const [tag, bucket] = key.split('|');
    if (!pieces.length) continue;
    if (tag) { add(bucket, meshOf(pieces, 1), 'doorL'); yield; add(bucket, meshOf(pieces, -1), 'doorR'); } else add(bucket, meshOf(pieces), '');
    yield;
  }
  return s;
}

/* -------------------------------------------------------------- your car */
/** car x = X0 - x: the middle of its wheelbase over the middle of the simulation's. */
export const originOf = (s) => (s.front + s.rear) / 2 - WHEELBASE * 0.04 + 0.0888;   // 0.0888: where loadHeroSkin sets a kit down

/** Work of `g` done in slices of `slice` ms with a frame between them, so that changing cars never stops the game. */
export async function paced(g, slice = 5) {
  let t = performance.now(), r = g.next();
  while (!r.done) { if (performance.now() - t > slice) { await new Promise((ok) => setTimeout(ok)); t = performance.now(); } r = g.next(); }
  return r.value;
}
export const playerKit = (id, u) => paced(building(id, u));
function* building(id, u) {
  const spec = drawn[id], group = new T.Group(); group.name = id;
  const std = (o) => new T.MeshStandardMaterial(o), matt = (color) => new T.MeshLambertMaterial({ color });   // matt: no glancing shine. Black rubber edge-on to the low sun was a white wall tyre
  const finish = carPaint({ color: spec.color, roughness: spec.rough, metalness: spec.metal, clearcoat: spec.coat });
  const dark = std({ color: 0x101214, roughness: 0.55, metalness: 0.15 }), inside = std({ color: 0x1a1c1e, roughness: 0.8, metalness: 0.02 }), silver = reflectStreet(std({ color: 0xc2c8ce, roughness: 0.13, metalness: 0.95 }));
  reflectStreet(dark, 0.7);
  const M = {
    paint: finish, paint2: finish, jamb: finish, black: dark, chrome: silver, inside,
    gap: std({ color: 0x030405, roughness: 0.95, metalness: 0 }), trim: matt(spec.trim), head: u.headMat, tail: u.tailMat, white: u.reverseMat,
    glass: carGlass(),
    lens: carGlass({ color: 0x000000, tint: 0.04, reflect: 1.2 }),
  };
  M.under = M.gap; M.bowl = reflectStreet(std({ color: 0x3a3f45, roughness: 0.25, metalness: 0.85 }), 0.8); M.smoke = reflectStreet(std({ color: 0x2a0708, roughness: 0.08, metalness: 0 })); M.amber = std({ color: 0xd9730f, roughness: 0.25, emissive: 0x401c00 }); M.bed = M.plate = M.name = M.black;
  M.cloth = std({ color: 0x8b8060, roughness: 0.95, metalness: 0, side: T.DoubleSide }); M.rubber = matt(0x141618); M.wheel = wheelMetal(id);
  if (spec.dress) { M.gear = dark.clone(); const lit = (c, e) => std({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.2 }); M.lamp = lit(0xffc84a, 0.35); M.red = lit(0xff2a1c, 0.3); M.blue = lit(0x2f6dff, 0.3); M.livery = std({ map: typeof document === 'undefined' ? null : liveryTexture(), transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); }
  const parts = { '': new Map(), doorL: new Map(), doorR: new Map() };
  const edge = [];      // the painted edges of the door openings: a mesh of their own, for from the seat they were a sheet of bodywork across the pillar
  const add = (b, g, tag = '') => { if (b === 'jamb' && !tag) { edge.push(flat(g)); return; } const by = parts[tag], m = M[b]; (by.get(m) ?? by.set(m, []).get(m)).push(flat(g)); };
  const s = yield* skinInto(id, spec, 0, add);
  yield; fittings(id, spec, s, 0, add); roofGear(spec, 0, add);
  yield;
  // a door turns on its leading edge
  const hx = s.b.door[0][0], hy = s.b.door.at(-1)[1], sec = s.sweep.section(hx), hz = sec[4][0] - 0.03, doors = {}; void hy;
  let hull = null; const hides = [];
  const meshes = function* (by, into, at) {
    for (const [m, list] of by) {
      const o = new T.Mesh(mergeGeometries(at ? list.map((g) => g.translate(-at.x, 0, -at.z)) : list), m);
      o.receiveShadow = true; o.castShadow = m === finish || m === M.cloth || (!at && (m === dark || m === M.gap));   // the dark parts too: the sun drew every lamp and gap on the road
      into.add(o);
      if ([M.glass, inside, M.trim, M.cloth, M.gear].includes(m) || (at && m === M.gap)) hides.push(o);   // and the doors' shut lines: seen from the seat they were loose threads
      if (into === group && m === finish) hull = o;
      yield;
    }
  };
  yield* meshes(parts[''], group);
  if (edge.length) { const o = new T.Mesh(mergeGeometries(edge), finish); o.receiveShadow = true; o.name = 'door_edges'; group.add(o); hides.push(o); }
  for (const k of 'LR') {
    const side = k === 'L' ? 1 : -1, by = parts['door' + k], pivot = new T.Group(), at = new T.Vector3(hx + 0.012, 0, side * hz), panel = mergeGeometries(by.get(finish));
    pivot.position.copy(at); pivot.name = 'doorF' + k; group.add(pivot);
    by.set(dark, [...(by.get(dark) ?? []), doorLining(panel.translate(-at.x, 0, -at.z), side).translate(at.x, 0, at.z)]);
    yield* meshes(by, pivot, at);
    doors['doorF' + k] = { pivot, target: 0, open: -side * 1.08, speed: 5.5 };
  }
  const plate = plates(spec, s, group);
  yield;
  const x0 = originOf(spec);
  group.rotation.y = Math.PI; group.position.x = x0;
  const wrap = new T.Group(); wrap.add(group);
  hubs(spec, wrap, x0, M);
  const f = spec.fit;
  return {
    group: wrap, finish, hull, doors, driveRig: rigWheels(wrap), hides, trim: spec.trim, plate,
    fit: (shift) => ({ ...f, cowl: [x0 + shift - f.cowl[0], f.cowl[1]], head: [x0 + shift - f.head[0], f.head[1]], back: x0 + shift - f.back }),
  };
}
const wheelMetal = (id) => reflectStreet(new T.MeshStandardMaterial(id === 'bracken' ? { color: 0x4b5338, roughness: 0.55, metalness: 0.25 } : id === 'drayman' ? { color: 0x55595e, roughness: 0.3, metalness: 0.85 } : id === 'h-van' ? { color: 0x8b9197, roughness: 0.45, metalness: 0.6 } : { color: 0xb9c1c9, roughness: 0.22, metalness: 0.88 }), 0.9);

/** Which of the sixteen plates a street car carries: its own number, unless it was given one (`userData.plate`: a car you left standing). */
export const plateOf = (detail) => (detail.userData.plate ?? detail.id * 7) % PLATES;

/** Number plates in the two recesses cut for them. Returns { text, set(text) }: the car you took keeps its own. */
function plates(spec, s, group) {
  const own = { text: spec.plate, set(text) { this.text = text; } };
  if (typeof document === 'undefined') return own;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#e5e6db'; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#154ea3'; g.fillRect(0, 0, 88, 256); g.fillStyle = '#101822'; g.font = 'bold 206px monospace'; g.textAlign = 'center'; g.fillText(spec.plate, 540, 202);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 16;
  const mat = new T.MeshStandardMaterial({ map, roughness: 0.5 });
  for (const p of s.cuts) {
    if (!p.plate) continue;
    const front = p.plate[0] === 'front', y = p.plate[1], e = s.sweep[front ? 'nose' : 'tail'].lean(y), o = new T.Mesh(new T.PlaneGeometry(0.5, 0.115), mat);
    const slope = (s.sweep[front ? 'nose' : 'tail'].lean(y + 0.05) - s.sweep[front ? 'nose' : 'tail'].lean(y - 0.05)) / 0.1;
    o.rotation.set(0, front ? -Math.PI / 2 : Math.PI / 2, front ? -Math.atan(slope) : Math.atan(slope), 'YXZ'); o.rotation.set(0, 0, 0); o.lookAt(front ? -1 : 1, slope, 0);
    o.position.set(front ? e + p.sink - 0.004 : spec.length - e - p.sink + 0.004, y, 0); group.add(o);
  }
  own.set = function (text) { this.text = text; g.setTransform(4, 0, 0, 4, 0, 0); drawPlate(g, 0, text); g.setTransform(1, 0, 0, 1, 0, 0); map.needsUpdate = true; };
  return own;
}

/** Named as the light cars' are, so carRig.js spins, steers and flattens them. */
function hubs(spec, wrap, x0, M) {
  const make = (i) => { const g = wheel(spec.wheel, spec.tyre[i], spec.tread[i], 0); return [[g.tyre, M.rubber], [g.metal, M.wheel], [g.dark, M.gap]].map(([l, m]) => [mergeGeometries(l.map(flat)), m]); };
  const front = make(0), rear = make(1), clamp = flat(new T.TorusGeometry(spec.tyre[0] * 0.44, 0.026, 5, 9, Math.PI * 0.42).rotateZ(2.4));
  for (const h of ['FL', 'FR', 'RL', 'RR']) {
    const f = h[0] === 'F', left = h[1] === 'L', hub = new T.Vector3(x0 - (f ? spec.front : spec.rear), spec.tyre[f ? 0 : 1], (left ? -1 : 1) * spec.track / 2);
    const o = new T.Group(); o.name = 'Wheel_' + h; o.position.copy(hub);
    for (const [geo, mat] of f ? front : rear) { const m = new T.Mesh(left ? geo.clone().rotateY(Math.PI) : geo, mat); m.castShadow = mat === M.rubber; m.receiveShadow = true; o.add(m); }
    const c = new T.Mesh(clamp, M.chrome); c.name = 'Caliper_' + h; c.position.copy(hub);
    wrap.add(o, c);
  }
}

/* ------------------------------------------------------------- the traffic */
/* Colour, roughness, metalness of every bucket on a street car: one vertex-
   coloured mesh and one material for all that is not paint. */
const LOOK = {
  paint2: null, glass: [0x0a1013, 0.04, 0, 0.4], black: [0x121416, 0.55, 0.1], gear: [0x121416, 0.4, 0.1], chrome: [0xc0c6cc, 0.18, 0.9], gap: [0x030405, 0.95, 0], under: [0x060708, 0.95, 0], inside: [0x1a1c1e, 0.85, 0], trim: [0x34363a, 0.85, 0],
  head: [0xb4bec6, 0.08, 0.55], tail: [0x7a0f10, 0.12, 0], smoke: [0x2a0708, 0.14, 0.1], amber: [0xb8600c, 0.25, 0], white: [0xc9cdd0, 0.2, 0], bowl: [0x24282c, 0.3, 0.6], bed: [0x17191b, 0.8, 0], cloth: [0x8b8060, 0.95, 0], rubber: [0x141618, 0.92, 0], wheel: [0xa9b1b9, 0.28, 0.85], jamb: [0x101214, 0.6, 0], lamp: [0xffc84a, 0.4, 0], plate: [0x121416, 0.55, 0], name: [0x121416, 0.3, 0.3],
};
/* The same, where streetArt.js has a picture for it: white, and the sheet gives the colour. */
const DRAWN = { head: [0xffffff, 0.06, 0.1], tail: [0xffffff, 0.08, 0], plate: [0xffffff, 0.45, 0], name: [0xffffff, 0.2, 0.4], rubber: [0xffffff, 0.9, 0], disc: [0xffffff, 0.3, 0.7], grille: [0xffffff, 0.35, 0.3], pane: [0xffffff, 0.04, 0] };
/** The headlamp of a shape as it is cut: its outline, and what shines in it. */
function lampOf(s) {
  const front = (c) => c.cells.map((q) => q.pts).filter(Boolean), edge = front(s.cuts.find((c) => c.to === 'head' && c.lv === 2))[0], z = edge.map((q) => q[0]), y = edge.map((q) => q[1]);
  return { edge, box: [Math.min(...z), Math.max(...z), Math.min(...y), Math.max(...y)], lit: s.cuts.filter((c) => c.to === 'head' && c.keep === 'lens').flatMap(front) };
}
/** Give a piece of a street car its place on the two sheets. Kit frame: from the nose back, up, the driver's side +z. */
function onSheet(id, spec, s, level, bucket, g) {
  const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, put = (f) => { for (let i = 0; i < p.count; i++) u.setXY(i, ...f(p.getX(i), p.getY(i), p.getZ(i), i)); };
  if (bucket === 'paint' || bucket === 'jamb' || bucket === 'paint2') return put(bucket === 'paint2' ? () => paintUV(id, spec, spec.length / 2, 9) : (x, y) => paintUV(id, spec, x, y));
  if (bucket === 'rubber') { const skip = level > 1 ? 1 / 3 : 1 / 6; return put((x, y, z, i) => artUV('tyre', u.getX(i), skip + u.getY(i) * (1 - skip))); }   // the inner wall is not made: nobody sees it
  if (bucket === 'disc') return put((x, y, z, i) => artUV('wheel', u.getX(i), u.getY(i)));
  if (bucket === 'plate') { const y = Object.fromEntries(s.cuts.filter((c) => c.plate).map((c) => c.plate)); return put((x, v, z) => { const f = x < spec.length / 2; return artUV('plate', 0.5 + (f ? z : -z) / 0.54, 0.5 + (v - y[f ? 'front' : 'rear']) / 0.14); }); }
  if (bucket === 'name') { const y = s.cuts.find((c) => c.name).name; return put((x, v, z) => artUV('name', 0.5 - z / 0.54, (row(spec, id) + 0.04 + 0.92 * Math.max(0, Math.min(1, 0.5 + (v - y) / 0.05))) / SHAPES.length)); }
  const shape = row(spec, id);
  if (bucket === 'head' && shape >= 0) { const [a, b, c, d] = lampOf(s).box; return put((x, y, z) => artUV('head' + LAMP[shape], (Math.abs(z) - a) / (b - a), (y - c) / (d - c))); }
  if (bucket === 'head' || bucket === 'tail') {
    let a = 9, b = -9, c = 9, d = -9; for (let i = 0; i < p.count; i++) { const z = Math.abs(p.getZ(i)), y = p.getY(i); a = Math.min(a, z); b = Math.max(b, z); c = Math.min(c, y); d = Math.max(d, y); }
    return put((x, y, z) => artUV(bucket === 'head' ? 'head0' : bucket, (Math.abs(z) - a) / (b - a), (y - c) / (d - c)));
  }
  if (bucket === 'pane') {
    const D = s.b.dlo, xs = D.map((q) => q[0]), ys = D.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), F = s.b.screen, B = s.b.back ?? F;
    return put((x, y, z, i) => { if (Math.abs(n.getZ(i)) > 0.6) return artUV('side', (x - x0) / (x1 - x0), (y - y0) / (y1 - y0)); const q = n.getX(i) < 0 ? F : B; return artUV('screen', 0.5 + z / 2 / q.z[0], (y - q.y[0]) / (q.y[1] - q.y[0])); });
  }
  if (bucket === 'grille') { const mid = (i) => { const a = i - i % 3; return (p.getY(a) + p.getY(a + 1) + p.getY(a + 2)) / 3; }; return put((x, y, z, i) => artUV('grille', 0.5 + z / 1.6, (y - (mid(i) > 0.64 ? 0.6 : 0.25)) / 0.44)); }   // the intake below and the grille above, each from its own foot
  put(() => artUV('plain', 0.5, 0.5));
}
/** The dark panels a car shows you in front, taken out of their mesh: they wear the drawn slats. Same triangles, sorted. */
function grilles(by) {
  for (const b of ['black', 'gear', 'gap', 'smoke']) for (const g of by[b] ?? []) {
    const p = g.attributes.position, n = g.attributes.normal, ix = g.index, stay = [], go = [];
    for (let i = 0; i < ix.count; i += 3) { const t = [0, 1, 2].map((k) => ix.getX(i + k)); (t.every((v) => p.getX(v) < 0.42 && p.getY(v) > 0.3 && p.getY(v) < 1.15 && Math.abs(p.getZ(v)) < 0.75 && n.getX(v) < -0.6) ? go : stay).push(...t); }
    if (go.length < 6) continue;
    const q = g.clone(); q.setIndex(go); g.setIndex(stay); (by.grille ??= []).push(q.toNonIndexed()); indexed(by.grille.at(-1));
  }
}
let STREET = null;
/**
 * The one material of every street car's glass, trim, lamps, tyres and rims.
 * `seen` is for the traffic: glass you see the driver through, in the same draw
 * as all the rest (the glass is last in the index, over what lies behind it).
 * `shut` is for the kerb, where there is nobody to see and nothing to blend.
 */
export function streetMaterials(nodes) {
  if (STREET) return STREET;
  const Node = nodes && T.MeshStandardNodeMaterial, sheet = detailSheet((id) => lampOf(shapeOf(id, drawn[id], 0))), flank = paintSheet((id) => flankOf(id, drawn[id]));
  STREET = Object.fromEntries([['seen', true], ['shut', false]].map(([k, transparent]) => {
    const m = Node ? new Node({ vertexColors: true, transparent }) : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2, transparent });
    if (Node) {
      const { attribute, uv, vec2, vec4, float, texture, uniform, instanceIndex, varying } = nodes, surf = attribute('aSurf', 'vec4');
      m.roughnessNode = surf.x; m.metalnessNode = surf.y;
      // every car its own number: a plate says so in the third channel, and the row is the car's (its object in traffic, its place in the row at the kerb)
      const car = transparent ? uniform(0).onObjectUpdate(({ object }) => plateOf(object)) : float(instanceIndex.mul(7).mod(PLATES));
      if (sheet) m.colorNode = vec4(texture(sheet, varying(uv().sub(vec2(0, surf.z.mul(car).mul(64 / 1024))))).rgb, 1);
      if (transparent) m.opacityNode = slant(3.2).mul(1.35).add(1).min(attribute('color', 'vec4').a.reciprocal());   // the vertex colour carries the clear part; a pane turns to mirror along its length
    }
    m.depthWrite = true; m.name = 'street_car' + (transparent ? '' : '_parked');
    return [k, reflectStreet(m)];
  }));
  // the skin: the car's own colour, times what its flank keeps of the light
  const o = { color: 0xffffff, roughness: 0.2, metalness: 0.3 }, p = STREET.paint = reflectStreet(Node ? new Node(o) : new T.MeshStandardMaterial(o)); p.name = 'street_paint';
  if (Node && flank) p.colorNode = nodes.materialColor.mul(nodes.texture(flank, nodes.uv()).r);
  return STREET;
}
const _c = new T.Color();
const coloured = (g, [hex, r, m, alpha = 1], own = 0) => {   // four bytes each: WebGPU takes no vertex attribute of two or three
  const n = g.attributes.position.count, c = new Uint8Array(n * 4), s = new Uint8Array(n * 4); _c.setHex(hex);
  for (let i = 0; i < n; i++) { c.set([_c.r * 255, _c.g * 255, _c.b * 255, alpha * 255].map(Math.round), i * 4); s[i * 4] = Math.round(r * 255); s[i * 4 + 1] = Math.round(m * 255); s[i * 4 + 2] = own; }
  g.setAttribute('color', new T.BufferAttribute(c, 4, true)); g.setAttribute('aSurf', new T.BufferAttribute(s, 4, true));
  return g;
};
const indexed = (g) => { if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; };

/** One street car at one level: { paint, detail, head, tail, bar?, livery? }, nose to +X, centred, tyres on y = 0. */
function* streetLevel(id, level) {
  const spec = drawn[id], by = {}, art = level < 3, add = (b, g) => (by[b === 'glass' && level === 2 ? 'pane' : b] ??= []).push(indexed(g));
  const s = yield* skinInto(id, spec, level, add);
  fittings(id, spec, s, level, add); roofGear(spec, level, add);
  yield;
  for (const [i, x] of [spec.front, spec.rear].entries()) {
    const g = wheel(spec.wheel, spec.tyre[i], spec.tread[i], level);
    for (const [l, b] of [[g.tyre, 'rubber'], [g.metal, art && level === 2 && spec.wheel !== 'steel' ? 'disc' : 'wheel'], [g.dark, 'gap']]) for (const q of l) for (const z of [1, -1]) add(b, (z < 0 ? q.clone().rotateY(Math.PI) : q.clone()).translate(x, spec.tyre[i], z * spec.track / 2));
  }
  yield;
  // a parked car's plates are two flat sheets: no hole is cut for them this far down
  if (level === 2) for (const { plate: [view, y] } of s.cuts.filter((c) => c.plate)) {
    const front = view === 'front', { lean } = s.sweep[front ? 'nose' : 'tail'], at = (v) => { const d = lean(v) - 0.006; return front ? d : spec.length - d; }, q = new T.PlaneGeometry(0.54, 0.14), P = q.attributes.position, N = q.attributes.normal, f = front ? 1 : -1;
    for (let i = 0; i < 4; i++) { const v = y + P.getY(i); P.setXYZ(i, at(v), v, P.getX(i) * f); N.setXYZ(i, -f, 0, 0); }
    add('plate', q);
  }
  if (art) grilles(by);
  if (art) for (const [b, l] of Object.entries(by)) if (b !== 'livery') for (const g of l) onSheet(id, spec, s, level, b, g);
  const m = new T.Matrix4().makeRotationY(Math.PI).setPosition(spec.length / 2, 0, 0);
  const join = (list) => { if (!list?.length) return null; const g = list.length === 1 ? list[0] : mergeGeometries(list); g.applyMatrix4(m); return g; };
  const out = { paint: join([...by.paint, ...(by.paint2 ?? []), ...(by.jamb ?? [])]), head: join(by.head?.map((g) => g.clone())), tail: join(by.tail?.map((g) => g.clone())), livery: join(by.livery), bar: by.red ? [join(by.red), join(by.blue)] : null };
  // the glass goes last: it is drawn over the seats, the wheel and whoever sits there
  const rest = []; for (const [b, l] of Object.entries(by).sort((p, q) => (p[0] === 'glass') - (q[0] === 'glass'))) if (LOOK[b] || DRAWN[b]) for (const g of l) rest.push(coloured(g, art && DRAWN[b] ? DRAWN[b] : b === 'wheel' && level === 3 ? [0x4a4e52, 0.6, 0.3] : b === 'wheel' && spec.wheel === 'steel' ? [0x8b9197, 0.45, 0.6] : b === 'glass' && level > 1 ? LOOK[b].slice(0, 3) : LOOK[b], art && b === 'plate' ? 255 : 0));
  out.detail = join(rest);
  // the lamps that light up stand a hair in front of the ones drawn with the car
  const proud = [0, 0.004, 0.012, 0.04][level]; out.head?.translate(proud, 0, 0); out.tail?.translate(-proud, 0, 0);
  for (const g of [out.paint, out.detail, out.head, out.tail, out.livery, ...(out.bar ?? [])]) g?.computeBoundingSphere();
  out.s = s;
  return out;
}

/** Whoever drives: a head, shoulders and two arms to the wheel, sat under this roof. Four of them, in four coats. */
const COATS = [[0x2c3440, 0xc58c66, 0x1c1410], [0x6e2f2a, 0x7a4a30, 0x0d0b0a], [0x9a978c, 0xe0b18c, 0x5a3c22], [0x35503c, 0x4c2f20, 0x080706]];
/** The seat of the driver in kit space: { x, y: middle of the head, z }. */
export const headOf = (spec) => { const tall = spec.fit.floor ?? 0.3; return { x: spec.fit.head[0] + (spec === drawn['h-van'] ? -0.02 : 0.12) + 0.09, y: Math.min(tall + 0.98, spec.fit.head[1] - 0.15), z: 0.34 }; };
function driver(spec, [coat, skin, hair]) {
  const h = headOf(spec), L = [], add = (g, c) => { L.push(coloured(indexed(g), [c, 0.8, 0])); const u = g.attributes.uv, q = artUV('plain', 0.5, 0.5); for (let i = 0; i < u.count; i++) u.setXY(i, ...q); };
  add(new T.SphereGeometry(0.098, 12, 9).scale(1.02, 1.2, 0.86).translate(h.x, h.y, h.z), skin); add(new T.SphereGeometry(0.106, 12, 5, 0, Math.PI * 2, 0, Math.PI * 0.46).scale(1.02, 1.2, 0.88).rotateZ(-0.35).translate(h.x + 0.008, h.y + 0.006, h.z), hair);
  add(rod([h.x + 0.015, h.y - 0.17, h.z], [h.x, h.y - 0.06, h.z], 0.05, 8), skin);
  add(rbox(h.x + 0.03, h.y - 0.36, h.z, 0.21, 0.42, 0.38, 0.085, 0.1, 0, 2), coat);
  for (const s of [1, -1]) { const e = [h.x - 0.16, h.y - 0.44, h.z + s * 0.2], w = [h.x - 0.4, spec.fit.cowl[1] + 0.02, h.z + s * 0.14]; add(rod([h.x + 0.02, h.y - 0.23, h.z + s * 0.16], e, 0.045, 7), coat); add(rod(e, w, 0.036, 7), coat); add(new T.SphereGeometry(0.042, 7, 5).translate(...w), skin); }
  const g = mergeGeometries(L).applyMatrix4(new T.Matrix4().makeRotationY(Math.PI).setPosition(spec.length / 2, 0, 0)); g.computeBoundingSphere(); return g;
}

const made = new Map();
/**
 * A street car for vendorCars.js: near (what you walk up to), mid (from
 * about 35 m, and the kerb) and one plain far mesh. `far` is painted by its
 * vertex colour: white where the paint goes.
 */
export function* streetBuilding(id) {
  if (made.has(id)) return made.get(id);
  const near = yield* streetLevel(id, 1), mid = yield* streetLevel(id, 2), f = yield* streetLevel(id, 3), spec = drawn[id], L2 = spec.length / 2, b = near.s.b;
  const far = mergeGeometries([coloured(f.paint, [0xffffff, 0.35, 0.3]), f.detail]); far.computeBoundingSphere();
  // the driver's door as trafficDoor.js cuts it: this body's own shut lines, and the pillar it slopes along
  const D = b.door, ys = D.map((p) => p[1]), xs = D.map((p) => p[0]), p = D[D.length - 1], q = D[D.length - 2], n = [q[1] - p[1], q[0] - p[0]];
  const door = { x0: L2 - Math.max(...xs), x1: L2 - Math.min(...xs), y0: Math.min(...ys), y1: Math.max(...ys) + 0.004, z1: -(near.s.sweep.section(D[2][0])[6][0] - 0.05), pillar: [n[0], n[1], n[0] * (L2 - p[0]) + n[1] * p[1]] };
  const kit = { id, near, mid, far, drivers: COATS.map((c) => driver(spec, c)),
    spec: { L: spec.length, wMax: spec.half, axleF: spec.front, axleR: spec.rear, wheelR: spec.tyre[0], ride: spec.fit.floor ? 0.42 : 0.26, bonnetY: spec.fit.cowl[1] - 0.08, roofY: spec.roof, door } };
  for (const l of [near, mid]) delete l.s;
  near.paint.userData = { length: spec.length, width: spec.half * 2 };
  made.set(id, kit);
  return kit;
}
export const streetKit = (id) => run(streetBuilding(id));
