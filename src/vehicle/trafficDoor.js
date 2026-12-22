import * as THREE from 'three';

/**
 * A driver's door for a traffic car (2026-12-22). The fleet's bodies are one
 * closed skin, so nobody could get out of them. This cuts the door out of the
 * skin the car already has: every triangle is clipped by the door's outline,
 * what is inside goes on a hinge, what is outside is the car with a hole in it.
 * Cut once per body style, the first time one is needed, and shared. A car with
 * its doors shut draws exactly what it always drew; one with a driver out of it
 * draws four meshes more (door, its trim, its lining, the cabin).
 */

/** Where the driver's door is, in car space (nose +X, driver -Z, ground 0). Pure. */
export function doorBox(spec) {
  if (spec.door) return spec.door;   // a body drawn in bodies.js knows its own shut lines
  const x1 = spec.L / 2 - (spec.axleF + spec.wheelR + 0.17), w = Math.min(1.08, spec.L * 0.24);
  return { x0: x1 - w, x1, z1: -spec.wMax * 0.5, y0: spec.ride + 0.07, y1: spec.roofY - 0.09 };
}
/** The driver's hips in the seat, and on the sill with both feet on the road. */
export function seatOf(spec) {
  const b = doorBox(spec), y = Math.max(0.52, spec.ride + 0.3);
  return { x: b.x0 + 0.42, z: -spec.wMax * 0.42, y, sillZ: -(spec.wMax - 0.2) };
}

/** Split a geometry by the box: { door, rest }, both non-indexed, every attribute carried over the cut. */
export function cutBox(geo, box) {
  const names = Object.keys(geo.attributes), sizes = names.map((n) => geo.attributes[n].itemSize), stride = sizes.reduce((a, b) => a + b, 0);
  const pos = names.slice(0, names.indexOf('position')).reduce((a, n) => a + geo.attributes[n].itemSize, 0);
  // [axis, sign, limit]: inside is sign * v[axis] <= sign * limit
  const planes = [[0, -1, box.x0], [0, 1, box.x1], [2, 1, box.z1], [1, -1, box.y0], [1, 1, box.y1]];
  if (box.pillar) planes.push(box.pillar);   // [nx, ny, c]: the slope of the screen pillar, below which it is door
  const count = geo.index ? geo.index.count : geo.attributes.position.count, door = [], rest = [];
  const read = (i) => { const v = new Float32Array(stride); let o = 0; names.forEach((n, k) => { const a = geo.attributes[n]; for (let c = 0; c < sizes[k]; c++) v[o++] = a.getComponent(i, c); }); return v; };
  const fan = (poly, out) => { for (let i = 2; i < poly.length; i++) for (const v of [poly[0], poly[i - 1], poly[i]]) out.push(v); };
  for (let t = 0; t < count; t += 3) {
    let poly = [0, 1, 2].map((k) => read(geo.index ? geo.index.getX(t + k) : t + k));
    for (const plane of planes) {
      if (!poly.length) break;
      const [axis, s, lim] = plane, d = poly.map((v) => (plane === box.pillar ? axis * v[pos] + s * v[pos + 1] - lim : s * (v[pos + axis] - lim)));
      if (d.every((x) => x <= 1e-6)) continue;
      if (d.every((x) => x >= -1e-6)) { fan(poly, rest); poly = []; break; }
      const inn = [], outs = [];
      for (let i = 0; i < poly.length; i++) {
        const j = (i + 1) % poly.length, a = poly[i], b = poly[j];
        (d[i] <= 0 ? inn : outs).push(a);
        if ((d[i] <= 0) !== (d[j] <= 0)) { const k = d[i] / (d[i] - d[j]), m = a.map((x, c) => x + (b[c] - x) * k); inn.push(m); outs.push(m); }
      }
      fan(outs, rest); poly = inn;
    }
    if (poly.length) fan(poly, door);
  }
  const build = (list) => {
    const g = new THREE.BufferGeometry(); let o = 0;
    names.forEach((n, k) => { const a = new Float32Array(list.length * sizes[k]); list.forEach((v, i) => { for (let c = 0; c < sizes[k]; c++) a[i * sizes[k] + c] = v[o + c]; }); o += sizes[k]; g.setAttribute(n, new THREE.BufferAttribute(a, sizes[k])); });
    if (list.length) g.computeBoundingSphere();
    return g;
  };
  return { door: build(door), rest: build(rest) };
}

const boxes = (list) => {                          // [w, h, d, x, y, z] -> one geometry with real UVs
  const parts = list.map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed()), g = new THREE.BufferGeometry();
  for (const n of ['position', 'normal', 'uv']) { const a = parts.map((p) => p.attributes[n].array), out = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of a) { out.set(x, o); o += x.length; } g.setAttribute(n, new THREE.BufferAttribute(out, n === 'uv' ? 2 : 3)); }
  parts.forEach((p) => p.dispose()); g.computeBoundingSphere(); return g;
};
/** The door's own inner face: the same skin turned to look in, 4 cm behind it. */
function lining(door) {
  const g = new THREE.BufferGeometry(), p = door.attributes.position.array.slice(), n = door.attributes.normal.array.slice(), u = (door.attributes.uv?.array ?? new Float32Array(p.length / 3 * 2)).slice();
  for (let i = 0; i < p.length; i += 3) { p[i + 2] += 0.04; n[i] *= -1; n[i + 1] *= -1; n[i + 2] *= -1; }
  for (let i = 0; i < p.length; i += 9) for (const a of [p, n]) for (let c = 0; c < 3; c++) [a[i + 3 + c], a[i + 6 + c]] = [a[i + 6 + c], a[i + 3 + c]];
  for (let i = 0; i < u.length; i += 6) for (let c = 0; c < 2; c++) [u[i + 2 + c], u[i + 4 + c]] = [u[i + 4 + c], u[i + 2 + c]];
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.computeBoundingSphere();
  return g;
}

/** How far out the skin is on the -Z side at (x, y): the cabin has to stay inside the car as it is drawn, not as its spec says. 0 = no skin there. */
export function skinAt(geo, x, y) {
  const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count; let far = 0;
  for (let t = 0; t < n; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => (ix ? ix.getX(t + k) : t + k)), ax = p.getX(a), ay = p.getY(a), bx = p.getX(b) - ax, by = p.getY(b) - ay, cx = p.getX(c) - ax, cy = p.getY(c) - ay, d = bx * cy - cx * by;
    if (Math.abs(d) < 1e-9) continue;
    const u = ((x - ax) * cy - cx * (y - ay)) / d, v = (bx * (y - ay) - (x - ax) * by) / d;
    if (u >= 0 && v >= 0 && u + v <= 1) far = Math.max(far, -(p.getZ(a) + u * (p.getZ(b) - p.getZ(a)) + v * (p.getZ(c) - p.getZ(a))));
  }
  return far;
}

const cuts = new WeakMap();                       // kit.body -> the cut, shared by every car of that style
export function cutKit(kit, spec) {
  let c = cuts.get(kit.body);
  if (c) return c;
  const b = doorBox(spec), s = seatOf(spec), paint = cutBox(kit.body, b), trim = cutBox(kit.glass, b), w = spec.wMax, belt = Math.min(spec.bonnetY, spec.roofY - 0.45);
  const hinge = [b.x1, 0, -w + 0.05];
  const inner = lining(paint.door);
  for (const g of [paint.door, trim.door, inner]) { g.translate(-hinge[0], 0, -hinge[2]); if (g.attributes.position.count) g.computeBoundingSphere(); }
  const mid = (b.x0 + b.x1) / 2, len = b.x1 - b.x0 + 0.24, fl = b.y0;
  /* a wall across the cabin at x: as high as the skin goes there, and 4 cm inside it all the way up */
  const wall = (x) => { let top = fl + 0.1, half = w * 0.85; for (let y = fl + 0.03; y <= belt; y += 0.05) { const z = skinAt(kit.body, x, y); if (z < w * 0.5) continue; half = Math.min(half, z - 0.04); top = y; } return [0.05, top - fl, half * 2, x, (top + fl) / 2, 0]; };
  const front = wall(b.x1 + 0.1), back = wall(b.x0 - 0.1), half = Math.min(front[2], back[2]) / 2;
  c = { box: b, seat: s, hinge, paint, trim, inner,
    cabin: boxes([[len, 0.05, half * 2, mid, fl, 0], [len, belt - fl, 0.05, mid, (belt + fl) / 2, half - 0.03], front, back,
      ...[-1, 1].flatMap((k) => [[0.5, 0.2, 0.5, s.x + 0.08, s.y - 0.2, k * w * 0.42], [0.14, 0.66, 0.48, s.x - 0.24, s.y + 0.16, k * w * 0.42]])]) };
  cuts.set(kit.body, c);
  return c;
}

/** One car's working door. `set(0..1)`; at 0 after `shut()` the car is its old closed self again. */
export class TrafficDoor {
  constructor(car, dark) {
    const c = this.cut = cutKit(car.kit, car.spec); this.car = car; this.open = 0;
    this.was = [car.mesh.geometry, car.detail.geometry];
    car.mesh.geometry = c.paint.rest; car.detail.geometry = c.trim.rest;
    this.pivot = new THREE.Group(); this.pivot.position.fromArray(c.hinge);
    const add = (g, m, to) => { if (!g.attributes.position.count) return; const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = m === car.mesh.material; to.add(o); };
    add(c.paint.door, car.mesh.material, this.pivot); add(c.trim.door, car.detail.material, this.pivot); add(c.inner, dark, this.pivot);
    this.cabin = new THREE.Group(); add(c.cabin, dark, this.cabin);
    car.mesh.add(this.pivot, this.cabin);
  }
  set(k) { this.open = k; this.pivot.rotation.y = -1.22 * k; }
  /** Put the closed skin back. The cut geometry is shared by the style and stays. */
  shut() { [this.car.mesh.geometry, this.car.detail.geometry] = this.was; this.car.mesh.remove(this.pivot, this.cabin); }
}
