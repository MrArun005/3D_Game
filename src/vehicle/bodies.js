import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WHEELBASE } from './config.js';
import { doorLining, rigWheels } from './carRig.js';
import { drawn } from './bodySpecs.js';
import { shapeOf } from './bodyShapes.js';
import { sweep, cut, meshOf } from './skin.js';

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
  const N = [34, 16, 10, 7][level], rim = R * (style === 'steel' ? 0.6 : 0.68), tyre = [], metal = [], dark = [];
  const lathe = (p, n = N) => new T.LatheGeometry(pts(p), n).rotateX(Math.PI / 2);
  if (level > 1) {
    tyre.push(lathe(level > 2 ? [[R, -w], [R, w], [rim, w]] : [[rim, -w * 0.8], [R, -w * 0.8], [R, w * 0.8], [rim, w]]));
    metal.push(new T.CircleGeometry(rim, N).translate(0, 0, w * 0.72));
    return { tyre, metal, dark };
  }
  // the tyre, sidewall to sidewall, with its bead and the shoulder rounded over
  tyre.push(lathe(level ? [[rim, -w * 0.8], [R * 0.9, -w], [R * 0.985, -w * 0.82], [R, w * 0.5], [R * 0.985, w * 0.82], [R * 0.9, w], [rim, w * 0.86]]
    : [[rim, -w * 0.86], [rim * 1.05, -w * 0.96], [R * 0.86, -w * 1.02], [R * 0.95, -w * 0.96], [R * 0.985, -w * 0.84], [R, -w * 0.6], [R, w * 0.6], [R * 0.985, w * 0.84], [R * 0.95, w * 0.96], [R * 0.86, w * 1.02], [rim * 1.12, w * 0.99], [rim * 1.09, w * 0.97], [rim * 1.05, w * 0.96], [rim, w * 0.86]]));
  if (!level) for (const z of [-0.4, 0, 0.4]) dark.push(new T.CylinderGeometry(R + 0.0006, R + 0.0006, 0.009, N, 1, true).rotateX(Math.PI / 2).translate(0, 0, z * w));
  // the barrel is seen from within; the disc closes it
  const q = level ? 12 : 28;
  metal.push(lathe([[rim * 0.93, -w * 0.5], [rim * 0.95, w * 0.5], [rim * 0.985, w * 0.8], [rim, w * 0.93], [rim * 1.015, w * 0.93], [rim * 1.02, w * 0.86]].reverse(), q));
  dark.push(new T.CircleGeometry(rim * 0.95, q).translate(0, 0, -w * 0.3));
  if (!level) { metal.push(new T.CylinderGeometry(rim * 0.72, rim * 0.72, 0.024, 40).rotateX(Math.PI / 2).translate(0, 0, -w * 0.12)); dark.push(new T.CylinderGeometry(rim * 0.32, rim * 0.32, 0.03, 24).rotateX(Math.PI / 2).translate(0, 0, -w * 0.1)); }
  // spokes: one tapered, dished blade turned round the hub
  const blade = (n, w0, w1, z0, z1, pair = 0) => {
    const at = (t) => { const r = rim * (0.16 + 0.8 * t), b = w0 + (w1 - w0) * t, z = z0 + (z1 - z0) * t - Math.sin(t * Math.PI) * w * 0.08; return [r, b, z]; }, S = level ? 2 : 4, V = [], X = [], U = [];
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
    const five = style === 'five', six = style === 'six', n = five ? 5 : six ? 6 : 10;
    blade(n, rim * (five ? 0.085 : six ? 0.12 : 0.07), rim * (five ? 0.05 : six ? 0.1 : 0.05), w * 0.62, w * (five ? 0.62 : 0.82), five ? 0.12 : 0);
    hub(rim * 0.2, w * 0.68);
    metal.push(lathe([[rim * 0.34, w * 0.42], [rim * 0.33, w * 0.6], [rim * 0.2, w * 0.64]], level ? 10 : 30));
  }
  if (!level) for (let i = 0; i < 5; i++) metal.push(new T.CylinderGeometry(0.009, 0.009, 0.016, 6).rotateX(Math.PI / 2).translate(rim * 0.26, 0, w * (style === 'steel' ? 0.38 : 0.64)).rotateZ(i * Math.PI * 0.4 + 0.3));
  return { tyre, metal, dark };
}

/* -------------------------------------------- what is not skin, both kits */
/** Wheel houses, the cabin seen through the glass, mirrors and wipers. `add(bucket, geometry, tag)`. */
export function fittings(id, spec, s, level, add) {
  const L = spec.length, w = spec.half, f = spec.fit, tall = f.floor ?? 0.3, low = tall - 0.08, van = id === 'h-van', truck = id === 'drayman', coupe = id === 'morrow-v8', jeep = id === 'bracken';
  const n = [18, 9, 6][level] ?? 0;
  if (n) for (const [x, r] of [[spec.front, spec.tyre[0]], [spec.rear, spec.tyre[1]]]) for (const z of [1, -1]) {
    // a wheel house: half a drum, open below and to the side, seen from inside
    const R = r + (s.b.archGap ?? 0.05) + 0.004, q = Math.asin(Math.max(-0.4, Math.min(0.9, (r - s.sweep.section(x)[0][1] - 0.05) / R)));   // q: how far under the hub it reaches, down to the floor
    const drum = new T.CylinderGeometry(R, R, 0.36, n, 1, true, Math.PI / 2 - q, Math.PI + 2 * q).rotateX(Math.PI / 2), end = new T.CircleGeometry(R, n, -q, Math.PI + 2 * q);
    const g = mergeGeometries([flat(drum), flat(end.clone().translate(0, 0, -0.18)), flat(end.translate(0, 0, 0.18))]), P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i++) N[i] *= -1;
    for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) [P[i + 3 + k], P[i + 6 + k]] = [P[i + 6 + k], P[i + 3 + k]];
    // keep the wall on the car's side only
    const keep = []; for (let i = 0; i < P.length / 3; i += 3) { const mz = (P[i * 3 + 2] + P[i * 3 + 5] + P[i * 3 + 8]) / 3; if (mz * z < 0.17) keep.push(i, i + 1, i + 2); }
    g.setIndex(keep); add('under', g.translate(x, r, z * (w - 0.2)));
  }
  if (level > 1) return;
  const seat = (x, z, wide) => { add('trim', rbox(x, tall + 0.17, z, 0.5, 0.16, wide, 0.06, 0.06)); add('trim', rbox(x + 0.29, tall + 0.5, z, 0.13, 0.62, wide, 0.055, -0.22)); if (wide < 0.6) add('trim', rbox(x + 0.39, tall + 0.87, z, 0.08, 0.15, 0.24, 0.035, -0.12)); };
  const sx = f.head[0] + (van ? -0.02 : 0.12), span = f.back - f.cowl[0];
  add('inside', rbox((f.cowl[0] + f.back) / 2, low, 0, span, 0.05, w * 2 - 0.2, 0)); add('inside', rbox(f.cowl[0] + 0.2, f.cowl[1] - 0.13, 0, 0.34, 0.2, f.half * 2 - 0.04, 0.07));
  if (!level) for (const z of [0.36, -0.36]) seat(sx, z, 0.48); else for (const z of [0.36, -0.36]) add('trim', rbox(sx + 0.2, tall + 0.36, z, 0.36, 0.6, 0.46, 0, -0.1));
  if (!van && !truck) { if (!level) seat(Math.min(f.back - 0.3, sx + 0.95), 0, f.half * 2 - 0.16); }
  else add('inside', rbox(f.back - 0.02, (low + f.belt) / 2 + 0.05, 0, 0.04, f.belt - low, f.half * 2 - 0.05, 0));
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
  if (!level && s.b.screen) { // wipers lie along the foot of the screen
    const y = s.b.screen.y[0] + 0.012, S = s.sweep.section, foot = (z) => { let x = s.b.screen.x[0]; while (x < 3 && S(x)[7][1] < y + 0.012) x += 0.01; return x + 0.05 * (z / 0.6) ** 2 - 0.02; };
    for (const [a, b] of [[0.5, -0.08], [-0.12, -0.56]]) add('gap', rod([foot(a), y + 0.012, a], [foot(b) + 0.035, y + 0.05, b], 0.006, 6));
  }
  if (id === 'morrow-v8' || id === 'h-saloon' || id === 'h-estate' || id === 'h-hatch') add('under', rbox(L * 0.5, 0.2, 0, L - 1.2, 0.03, 1.2, 0));
  if (jeep) {   // the spare on the tail, half a hand clear of the cloth
    const t = wheel('steel', spec.tyre[0] * 0.95, 0.1, 1); for (const [m, l] of Object.entries(t)) for (const g of l) add(m === 'tyre' ? 'rubber' : m === 'metal' ? 'wheel' : 'gap', g.rotateY(Math.PI / 2).translate(L + 0.1, 0.98, -0.2));
    add('black', rod([L - 0.03, 0.98, -0.2], [L + 0.06, 0.98, -0.2], 0.09, 12));
  }
  if (truck && !level) for (const z of [-0.4, 0, 0.4]) add('black', rbox((s.bed[0] + s.bed[1]) / 2, s.bed[2] + 0.004, z, s.bed[1] - s.bed[0] - 0.1, 0.014, 0.05, 0.005));
}

/** The skin cut at `level`, bucket by bucket: calls add(bucket, geometry, tag). */
export function skinInto(id, spec, level, add) {
  const s = shapeOf(id, spec, level), out = cut(sweep(s.sweep, level), s.cuts, level);
  for (const [key, pieces] of out) {
    const [tag, bucket] = key.split('|');
    if (!pieces.length) continue;
    if (tag) { add(bucket, meshOf(pieces, 1), 'doorL'); add(bucket, meshOf(pieces, -1), 'doorR'); } else add(bucket, meshOf(pieces), '');
  }
  return s;
}

/* -------------------------------------------------------------- your car */
/** car x = X0 - x: the middle of its wheelbase over the middle of the simulation's. */
const originOf = (s) => (s.front + s.rear) / 2 - WHEELBASE * 0.04 + 0.0888;   // 0.0888: where loadHeroSkin sets a kit down

export function playerKit(id, u) {
  const spec = drawn[id], group = new T.Group(); group.name = id;
  const std = (o) => new T.MeshStandardMaterial(o);
  const finish = new T.MeshPhysicalMaterial({ color: spec.color, roughness: spec.rough, metalness: spec.metal, envMapIntensity: 1.25, clearcoat: spec.coat, clearcoatRoughness: 0.06 });
  const dark = std({ color: 0x101214, roughness: 0.55, metalness: 0.15 }), inside = std({ color: 0x1a1c1e, roughness: 0.8, metalness: 0.02 }), silver = std({ color: 0xc2c8ce, roughness: 0.16, metalness: 0.92 });
  const M = {
    paint: finish, paint2: finish, jamb: finish, black: dark, chrome: silver, inside,
    gap: std({ color: 0x030405, roughness: 0.95, metalness: 0 }), trim: std({ color: spec.trim, roughness: 0.82, metalness: 0 }), head: u.headMat, tail: u.tailMat, white: u.reverseMat,
    glass: std({ color: 0x0d1418, metalness: 0.2, roughness: 0.04, envMapIntensity: 1.5, transparent: true, opacity: 0.72 }),
    lens: std({ color: 0xffffff, metalness: 0, roughness: 0.03, envMapIntensity: 1.6, transparent: true, opacity: 0.16 }),
  };
  M.under = M.gap; M.bowl = M.black; M.smoke = std({ color: 0x2a0708, roughness: 0.12, metalness: 0.2 }); M.amber = std({ color: 0xd9730f, roughness: 0.25, emissive: 0x401c00 }); M.bed = M.black;
  M.cloth = std({ color: 0x8b8060, roughness: 0.95, metalness: 0, side: T.DoubleSide }); M.rubber = std({ color: 0x141618, roughness: 0.92 }); M.wheel = wheelMetal(id);
  const parts = { '': new Map(), doorL: new Map(), doorR: new Map() };
  const add = (b, g, tag = '') => { const by = parts[tag], m = M[b]; (by.get(m) ?? by.set(m, []).get(m)).push(flat(g)); };
  const s = skinInto(id, spec, 0, add);
  fittings(id, spec, s, 0, add);
  // a door turns on its leading edge
  const hx = s.b.door[0][0], hy = s.b.door.at(-1)[1], sec = s.sweep.section(hx), hz = sec[4][0] - 0.03, doors = {}; void hy;
  let hull = null; const hides = [];
  const meshes = (by, into, at) => {
    for (const [m, list] of by) {
      const o = new T.Mesh(mergeGeometries(at ? list.map((g) => g.translate(-at.x, 0, -at.z)) : list), m);
      o.receiveShadow = true; o.castShadow = m === finish || m === M.cloth;
      into.add(o);
      if ([M.glass, inside, M.trim, M.cloth].includes(m)) hides.push(o);
      if (into === group && m === finish) hull = o;
    }
  };
  meshes(parts[''], group);
  for (const k of 'LR') {
    const side = k === 'L' ? 1 : -1, by = parts['door' + k], pivot = new T.Group(), at = new T.Vector3(hx + 0.012, 0, side * hz), panel = mergeGeometries(by.get(finish));
    pivot.position.copy(at); pivot.name = 'doorF' + k; group.add(pivot);
    by.set(dark, [...(by.get(dark) ?? []), doorLining(panel.translate(-at.x, 0, -at.z), side).translate(at.x, 0, at.z)]);
    meshes(by, pivot, at);
    doors['doorF' + k] = { pivot, target: 0, open: -side * 1.08, speed: 5.5 };
  }
  plates(spec, s, group);
  const x0 = originOf(spec);
  group.rotation.y = Math.PI; group.position.x = x0;
  const wrap = new T.Group(); wrap.add(group);
  hubs(spec, wrap, x0, M);
  const f = spec.fit;
  return {
    group: wrap, finish, hull, doors, driveRig: rigWheels(wrap), hides, trim: spec.trim,
    fit: (shift) => ({ ...f, cowl: [x0 + shift - f.cowl[0], f.cowl[1]], head: [x0 + shift - f.head[0], f.head[1]], back: x0 + shift - f.back }),
  };
}
const wheelMetal = (id) => new T.MeshStandardMaterial(id === 'bracken' ? { color: 0x4b5338, roughness: 0.55, metalness: 0.25 } : id === 'drayman' ? { color: 0x55595e, roughness: 0.3, metalness: 0.85 } : id === 'h-van' ? { color: 0x8b9197, roughness: 0.45, metalness: 0.6 } : { color: 0xb9c1c9, roughness: 0.22, metalness: 0.88 });

/** Number plates in the two recesses cut for them. */
function plates(spec, s, group) {
  if (typeof document === 'undefined') return;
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
}

/** Named as the light cars' are, so carRig.js spins, steers and flattens them. */
function hubs(spec, wrap, x0, M) {
  const make = (i) => { const g = wheel(spec.wheel, spec.tyre[i], spec.tread[i], 0); return [[g.tyre, M.rubber], [g.metal, M.wheel], [g.dark, M.gap]].map(([l, m]) => [mergeGeometries(l.map(flat)), m]); };
  const front = make(0), rear = make(1), clamp = flat(new T.TorusGeometry(spec.tyre[0] * 0.44, 0.026, 8, 14, Math.PI * 0.42).rotateZ(2.4));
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
  paint2: null, glass: [0x0c1216, 0.05, 0.3], black: [0x121416, 0.55, 0.1], chrome: [0xc0c6cc, 0.18, 0.9], gap: [0x030405, 0.95, 0], under: [0x060708, 0.95, 0], inside: [0x1a1c1e, 0.85, 0], trim: [0x34363a, 0.85, 0],
  head: [0xe9eef2, 0.08, 0.1], tail: [0x7a0f10, 0.12, 0], smoke: [0x2a0708, 0.14, 0.1], amber: [0xb8600c, 0.25, 0], white: [0xc9cdd0, 0.2, 0], bowl: [0x24282c, 0.3, 0.6], bed: [0x17191b, 0.8, 0], cloth: [0x8b8060, 0.95, 0], rubber: [0x141618, 0.92, 0], wheel: [0xa9b1b9, 0.28, 0.85], jamb: [0x101214, 0.6, 0], lamp: [0xffc84a, 0.4, 0], checker: [0x111315, 0.4, 0],
};
let STREET = null;
/** The one material of every street car's glass, trim, lamps, tyres and rims. */
export function streetMaterial(nodes) {
  if (STREET) return STREET;
  const Node = T.MeshStandardNodeMaterial;
  STREET = Node && nodes ? new Node({ vertexColors: true }) : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2 });
  if (Node && nodes) { STREET.roughnessNode = nodes.attribute('aSurf', 'vec2').x; STREET.metalnessNode = nodes.attribute('aSurf', 'vec2').y; }
  STREET.name = 'street_car';
  return STREET;
}
const _c = new T.Color();
const coloured = (g, [hex, r, m]) => {
  const n = g.attributes.position.count, c = new Uint8Array(n * 3), s = new Uint8Array(n * 2); _c.setHex(hex);
  for (let i = 0; i < n; i++) { c[i * 3] = Math.round(_c.r * 255); c[i * 3 + 1] = Math.round(_c.g * 255); c[i * 3 + 2] = Math.round(_c.b * 255); s[i * 2] = Math.round(r * 255); s[i * 2 + 1] = Math.round(m * 255); }
  g.setAttribute('color', new T.BufferAttribute(c, 3, true)); g.setAttribute('aSurf', new T.BufferAttribute(s, 2, true));
  return g;
};
const indexed = (g) => { if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; };

/** One street car at one level: { paint, detail, head, tail }, nose to +X, centred, tyres on y = 0. `dress`: 'taxi' | 'police'. */
function streetLevel(id, level, dress) {
  const spec = drawn[id], by = {}, add = (b, g) => (by[b] ??= []).push(indexed(g));
  const s = skinInto(id, spec, level, add);
  fittings(id, spec, s, level, add);
  for (const [i, x] of [spec.front, spec.rear].entries()) {
    const g = wheel(spec.wheel, spec.tyre[i], spec.tread[i], level);
    for (const [l, b] of [[g.tyre, 'rubber'], [g.metal, 'wheel'], [g.dark, 'gap']]) for (const q of l) for (const z of [1, -1]) add(b, (z < 0 ? q.clone().rotateY(Math.PI) : q.clone()).translate(x, spec.tyre[i], z * spec.track / 2));
  }
  if (dress === 'taxi' && level < 3) { add('lamp', rbox(spec.fit.head[0] + 0.35, spec.roof + 0.065, 0, 0.16, 0.13, 0.46, level ? 0 : 0.03)); add('checker', rbox(spec.fit.head[0] + 0.35, spec.roof + 0.005, 0, 0.2, 0.02, 0.52, 0)); }
  const x0 = spec.length / 2, m = new T.Matrix4().makeRotationY(Math.PI).setPosition(x0, 0, 0);
  const join = (list) => { const g = list.length === 1 ? list[0] : mergeGeometries(list); g.applyMatrix4(m); return g; };
  const paint = join([...by.paint, ...(by.paint2 ?? []), ...(by.jamb ?? [])]);
  const head = by.head?.length ? join(by.head.map((g) => g.clone())) : null, tail = by.tail?.length ? join(by.tail.map((g) => g.clone())) : null;
  const rest = []; for (const [b, l] of Object.entries(by)) if (LOOK[b]) for (const g of l) rest.push(coloured(g, b === 'wheel' && spec.wheel === 'steel' ? [0x8b9197, 0.45, 0.6] : LOOK[b]));
  const detail = join(rest);
  // the lamps that light up stand a hair in front of the ones drawn with the car
  if (head) head.translate(0.004, 0, 0); if (tail) tail.translate(-0.004, 0, 0);
  for (const g of [paint, detail, head, tail]) g?.computeBoundingSphere();
  return { paint, detail, head, tail };
}
const made = new Map();
/**
 * A street car for vendorCars.js: near (what you walk up to), mid (from
 * about 35 m, and the whole parked fleet) and one plain far mesh.
 * `far` is painted by its vertex colour: white where the paint goes.
 */
export function streetKit(id, dress = '') {
  const key = id + dress;
  if (made.has(key)) return made.get(key);
  const near = streetLevel(id, 1, dress), mid = streetLevel(id, 2, dress), f = streetLevel(id, 3, dress);
  const far = mergeGeometries([coloured(f.paint, [0xffffff, 0.35, 0.3]), f.detail]); far.computeBoundingSphere();
  const kit = { id, spec: drawn[id], near, mid, far };
  near.paint.userData = { length: drawn[id].length, width: drawn[id].half * 2 };
  made.set(key, kit);
  return kit;
}
