/**
 * node tools/inspect.mjs [section ...] [--full] [--all]
 *
 * The inspector: every thing a player can use or notice, checked against the
 * plan, not a sample. Boots the city in plain node (tools/inspect-world.mjs,
 * main.js's own constructors in main.js's order), builds every chunk, writes
 * down every placement, then measures. No browser. ~40 s, ~0.5 GB.
 *
 * Sections: props buildings parked spawns stores doors rail targets markers assets.
 * --full   the whole bay (?fullmap; what a hosted build plays) not the compact city
 * --hosted the public edition (VITE_HOSTED=1): full map, no do-not-ship set
 * --all    list every failure (12 a type otherwise)
 *
 * Tolerances are TOL below, in metres.
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { ROOT, THREE, bootWorld, manifest } from './inspect-world.mjs';

export const TOL = {
  road: 0.05,        // a post's centre may be this far over the kerb line
  building: 0.15,    // ...or this deep in a wall
  height: 0.06,      // a base above or below the ground under it
  overlap: 0.08,     // two bodies may share this much
  body: 0.42,        // a player's radius (onfoot.js)
  hull: [2.3, 0.95], // half a parked car
  wall: 0.5,         // a building's wall over the kerb line
  gap: 0.3,          // platform edge to the side of a car
  step: 0.12,        // platform to car floor
};
const argv = process.argv.slice(2), flag = (n) => argv.includes('--' + n), want = argv.filter((a) => !a.startsWith('--'));
const on = (s) => !want.length || want.includes(s);

/* ---------------------------------------------------------------- the ledger */
const rows = new Map();
/** One check of one thing. `why` null: it passed. */
function mark(kind, id, why, at = null) {
  const r = rows.get(kind) ?? rows.set(kind, { kind, checked: new Set(), failed: new Set(), why: new Map() }).get(kind);
  r.checked.add(id);
  if (why) { r.failed.add(id); (r.why.get(why) ?? r.why.set(why, []).get(why)).push(at ? `${id} @ ${at.map((v) => (+v).toFixed(1)).join(', ')}` : id); }
}

/* ---------------------------------------------------------------- geometry */
const inBox = (b, x, z, pad = 0) => { const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = x - b.x, dz = z - b.z; return Math.min(b.hw + pad - Math.abs(dx * c + dz * s), b.hd + pad - Math.abs(-dx * s + dz * c)); };
/** How deep two oriented rectangles { x, z, hw, hd, angle } are in each other (<= 0: apart). */
export function overlap(a, b) {
  let best = Infinity;
  for (const o of [a, b]) for (const k of [0, 1]) {
    const t = o.angle + k * Math.PI / 2, ux = Math.cos(t), uz = Math.sin(t);
    const reach = (r) => r.hw * Math.abs(Math.cos(r.angle) * ux + Math.sin(r.angle) * uz) + r.hd * Math.abs(-Math.sin(r.angle) * ux + Math.cos(r.angle) * uz);
    best = Math.min(best, reach(a) + reach(b) - Math.abs((b.x - a.x) * ux + (b.z - a.z) * uz));
    if (best <= 0) return best;
  }
  return best;
}
function grid(list, size = 16) {
  const m = new Map(), key = (i, j) => i * 100003 + j;
  for (const b of list) {
    const r = Math.hypot(b.hw, b.hd);
    for (let i = Math.floor((b.x - r) / size); i <= Math.floor((b.x + r) / size); i++) for (let j = Math.floor((b.z - r) / size); j <= Math.floor((b.z + r) / size); j++) { const k = key(i, j); (m.get(k) ?? m.set(k, []).get(k)).push(b); }
  }
  return { at: (x, z) => m.get(key(Math.floor(x / size), Math.floor(z / size))) ?? [], near(x, z, r) { const s = new Set(); for (let i = Math.floor((x - r) / size); i <= Math.floor((x + r) / size); i++) for (let j = Math.floor((z - r) / size); j <= Math.floor((z + r) / size); j++) for (const b of m.get(key(i, j)) ?? []) s.add(b); return s; } };
}

/* what each prop is, to a player; the half sizes are of what stands ON the
   ground (a lamp's arm and a tree's crown may hang over anything) */
const KIND = {
  'street lamp': { 'props/lamp_local': 0.12, 'props/lamp_arterial': 0.14, 'props/double_lantern_lamp': 0.16 },
  signal: { 'props/traffic_signal': 0.14 },
  bench: { 'props/bench': 1, 'props/park_bench': 1, 'props/picnic_table': 1 },
  sign: { 'props/street_sign': 0.08, 'props/a_frame_sign': 1, 'props/notice_board': 1 },
  tree: { tree: 0.22 },
  'kerb furniture': Object.fromEntries(['bin', 'litter_bin_park', 'planter', 'junction_box', 'post_box', 'parking_meter', 'hydrant', 'bike_rack', 'cafe_umbrella', 'market_stall', 'bollard', 'fountain', 'swing_set', 'slide', 'climbing_frame', 'bandstand', 'basketball_hoop', 'flower_bed'].map((n) => ['props/' + n, 1])),
  'yard and quay stock': Object.fromEntries(['container', 'container_stack', 'pallet_stack', 'crates', 'dock_crane', 'pontoon', 'ferry_ramp', 'quay_ladder', 'mooring_bollard', 'cable_reel'].map((n) => ['props/' + n, 1])),
  'fence, gate and quay edge': Object.fromEntries(['fence_panel', 'park_gate', 'quay_edge', 'hedge_run'].map((n) => ['props/' + n, 1])),
};
const kindOf = {}; for (const [k, set] of Object.entries(KIND)) for (const n of Object.keys(set)) kindOf[n] = k;

function things(w) {
  const out = [];
  for (const { name, m } of [...w.props, ...w.trees]) {
    const kind = kindOf[name]; if (!kind) continue;
    const e = m.elements, s = KIND[kind][name], b = manifest[name]?.bounds, yaw = Math.atan2(-e[2], e[0]), k = Math.hypot(e[0], e[1], e[2]);
    const t = { name, kind, y: e[13], angle: -yaw, x: e[12], z: e[14], hw: s, hd: s };
    if (b && s === 1) { const cx = (b.min[0] + b.max[0]) / 2 * k, cz = (b.min[2] + b.max[2]) / 2 * k, c = Math.cos(yaw), q = Math.sin(yaw); t.hw = (b.max[0] - b.min[0]) / 2 * k; t.hd = (b.max[2] - b.min[2]) / 2 * k; t.x += cx * c + cz * q; t.z += -cx * q + cz * c; }
    out.push(t);
  }
  for (const h of w.street.hydrants) out.push({ name: 'streetLife/hydrant', kind: 'kerb furniture', x: h.x, y: h.y ?? 0.15, z: h.z, hw: 0.2, hd: 0.2, angle: 0 });
  return out;
}

const { KERB_H } = await import('../src/world/metrics.js');
/** The ground a foot finds at (x, z): the deck or the plan's level, plus the kerb off the tarmac. */
const ground = (d, x, z) => d.elevationAt(x, z) + (d.tarmacDepth(x, z) > 0 ? KERB_H : 0);

function props(w) {
  const d = w.district, list = things(w), boxes = grid(w.solids.filter((b) => b.baseY === undefined && b.height > 0.6)), all = grid(list), big = /yard|fence/;
  for (const t of list) {
    const id = `${t.name}#${list.indexOf(t)}`, at = [t.x, t.z], say = (why) => mark(t.kind, id, why, at), dy = t.y - ground(d, t.x, t.z);
    if (dy > 2) continue;                                              // on a roof or a wall: dressRoofs, not the street
    say(null);
    const td = d.tarmacDepth(t.x, t.z);
    if (td < -TOL.road) say('stands in a road');
    for (const b of boxes.at(t.x, t.z)) if (inBox(b, t.x, t.z) > TOL.building && !(big.test(t.kind) && b.art && b.hw > 25)) {   /* a works compound is one solid: its stock stands inside its fence */ say(`inside a ${b.store ? 'store' : b.what ? 'railway part' : b.landmark ? 'landmark' : 'building'}`); break; }
    if (dy > TOL.height) say('floats'); else if (dy < -TOL.height) say('sunk');
    if (!big.test(t.kind)) for (const o of all.near(t.x, t.z, 3)) if (o !== t && !big.test(o.kind) && overlap(t, o) > TOL.overlap) { say(o.kind === t.kind ? `in another ${o.kind}` : `in a ${o.kind}`); break; }
    if (td > 4.8 && d.inWater(t.x, t.z)) say('over the water');        // nearer than that it stands on the pavement ribbon (4.8 m, #streetFurniture)
  }
}

/** Every solid that stops a car, against the carriageways it should stand beside. */
function buildings(w) {
  const d = w.district;
  w.solids.forEach((b, i) => {
    if (b.baseY !== undefined || b.what) return;                       // a span over the road; the railway's legs are in tests of their own
    const kind = b.store || b.landmark ? 'landmark or store wall' : 'building', id = `${b.district ?? '?'}#${i}`; let worst = 0, at = [b.x, b.z];
    const c = Math.cos(b.angle), s = Math.sin(b.angle), nu = Math.max(1, Math.ceil(b.hw)), nv = Math.max(1, Math.ceil(b.hd));
    for (let i1 = -nu; i1 <= nu; i1++) for (let j = -nv; j <= nv; j++) { if (Math.abs(i1) !== nu && Math.abs(j) !== nv) continue; const u = (i1 / nu) * b.hw, v = (j / nv) * b.hd, x = b.x + u * c - v * s, z = b.z + u * s + v * c, q = d.tarmacDepth(x, z); if (q < worst && !d.isRacewayLand?.(x, z)) { worst = q; at = [x, z]; } }
    mark(kind, id, worst < -TOL.wall ? 'its wall stands in a road' : null, at); if (worst < -3) mark(kind, id, 'over 3 m into it', at);
  });
}

const hull = (x, z, angle) => ({ x, z, angle, hw: TOL.hull[0], hd: TOL.hull[1] });
const wrap = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
function roadAt(d, x, z, cls) {
  let best = null, bd = Infinity;
  for (const s of d.segmentsNear(x, z, 40)) {
    if (cls && s.cls !== cls) continue;
    const vx = s.bx - s.ax, vz = s.bz - s.az, t = ((x - s.ax) * vx + (z - s.az) * vz) / (vx * vx + vz * vz || 1); if (t < -0.02 || t > 1.02) continue;
    const q = Math.abs(Math.hypot(x - s.ax - vx * t, z - s.az - vz * t) - (s.half - 1.2)); if (q < bd) { bd = q; best = s; }
  }
  return best;
}
function parked(w) {
  const d = w.district, cars = w.parked.filter((p) => p.tag === 'parked').map((p) => ({ ...hull(p.x, p.z, -p.yaw), p })), G = grid(cars), S = grid(w.solids.filter((b) => b.baseY === undefined)), posts = grid(things(w));
  cars.forEach((c, i) => {
    const id = `${c.p.body}#${i}`, at = [c.x, c.z], say = (why) => mark('parked car', id, why, at); say(null);
    const s = roadAt(d, c.x, c.z, 'street');
    if (s) { const a = wrap(c.angle - Math.atan2(s.bz - s.az, s.bx - s.ax)); if (Math.min(a, Math.PI - a) > 0.035) say('turned away from its street (over 2 degrees)'); } else say('no street under it');
    for (const [a, b] of [[2.3, 0.6], [2.3, -0.6], [-2.3, 0.6], [-2.3, -0.6]]) if (d.tarmacDepth(c.x + Math.cos(c.angle) * a - Math.sin(c.angle) * b, c.z + Math.sin(c.angle) * a + Math.cos(c.angle) * b) > 0.3) { say('a corner of it on the pavement'); break; }
    for (const o of G.near(c.x, c.z, 5)) if (o !== c && overlap(c, o) > TOL.overlap) { say('in another car'); break; }
    for (const b of S.near(c.x, c.z, 5)) if (overlap(c, b) > TOL.overlap) { say(b.what ? 'in the railway' : 'in a wall'); break; }
    for (const o of posts.near(c.x, c.z, 4)) if (o.y < 1 && overlap(c, o) > TOL.overlap) { say(`in a ${o.kind}`); break; }
    if (Math.abs(d.elevationAt(c.x, c.z)) > 0.12) say('under or over the deck it should stand on');
  });
}

/* ---------------------------------------------------------------- where you begin, and begin again */
async function spawns(w) {
  const d = w.district, { LANDMARKS } = await import('../src/game/commands.js'), { GRID_SLOTS } = await import('../src/world/raceTrack.js');
  const S = grid(w.solids.filter((b) => b.baseY === undefined)), P = grid(w.parked.filter((p) => p.tag === 'parked').map((p) => ({ ...hull(p.x, p.z, -p.yaw) }))), Q = grid(w.parked.filter((p) => p.tag !== 'parked').map((p) => ({ x: p.x, z: p.z, hw: p.radius, hd: p.radius, angle: 0 })));
  const look = (kind, id, x, z, yaw, road = true) => {
    const at = [x, z], say = (why) => mark(kind, id, why, at), c = hull(x, z, -yaw); say(null);
    if (road && !d.isRacewayLand?.(x, z) && d.tarmacDepth(x, z) > -0.9) say('not on a road');
    for (const b of S.near(x, z, 5)) if (overlap(c, b) > TOL.overlap) { say('in a wall'); break; }
    for (const b of P.near(x, z, 5)) if (overlap(c, b) > TOL.overlap) { say('in a parked car'); break; }
    for (const b of Q.near(x, z, 5)) if (overlap(c, b) > TOL.overlap) { say('in a post or a tree'); break; }
    if (d.wall && !d.wall.contains(x, z)) say('outside the play area');
    if (d.inWater(x, z)) say('in the water');
  };
  look('spawn', 'the first spawn', 2354, 1408, -Math.PI / 2);
  GRID_SLOTS.forEach((g, i) => look('spawn', `race grid ${i + 1}`, g.x, g.z, g.yaw));
  for (const [k, l] of Object.entries(LANDMARKS)) if (!d.wall || d.wall.contains(l.x, l.z)) look('spawn', `/tp ${k}`, l.x, l.z, l.yaw, k !== 'garage' && k !== 'base');
  const near = (x, z) => d.graph.nodes.reduce((a, n) => (Math.hypot(n.x - x, n.y - z) < Math.hypot(a.x - x, a.y - z) ? n : a));
  const back = (id, best) => {                                         // main.js respawnCar
    const e = d.graph.edges.find((q) => q.a === best.id || q.b === best.id); if (!e) return mark('respawn', id, 'a junction with no street', [best.x, best.y]);
    const o = d.graph.nodes.find((q) => q.id === (e.a === best.id ? e.b : e.a)), dx = o.x - best.x, dz = o.y - best.y, L = Math.hypot(dx, dz) || 1, off = Math.min(6.5, (e.width || 26) * 0.22);
    look('respawn', id, best.x + (dx / L) * 8 - (dz / L) * off, best.y + (dz / L) * 8 + (dx / L) * off, Math.atan2(-dz, dx));
  };
  for (const p of d.places) if (p.type === 'hosp' || p.type === 'police') { const n = near(p.x, p.y + (p.type === 'hosp' ? 12 : 14)); back(p.name, n); if (Math.hypot(n.x - p.x, n.y - p.y) > 120) mark('respawn', p.name, 'over 120 m from the place', [n.x, n.y]); }
  for (const n of d.graph.nodes) back(`junction ${n.id}`, n);
}

/* ---------------------------------------------------------------- the stores: in, to the till, round the cases */
async function stores(w) {
  const { HW, HD, DOOR, CASES, CLERK, SHOPPERS, TILL, toWorld, furniture } = await import('../src/world/stores.js'), { Holdup } = await import('../src/game/robbery.js');
  const S = grid(w.solids.filter((b) => b.baseY === undefined)), bodies = w.parked;
  for (const s of w.stores.list) {
    const say = (what, ok, why, at) => mark(`store: ${what}`, `${s.name} ${what}`, ok ? null : why, at && toWorld(s, ...at));
    const loose = bodies.filter((p) => Math.hypot(p.x - s.x, p.z - s.z) < 25), C = 0.1, seen = new Set(), key = (i, j) => i * 1000 + j;
    const free = (lx, lz) => { const [x, z] = toWorld(s, lx, lz); for (const b of S.near(x, z, 1)) if (inBox(b, x, z, TOL.body) > 0.005) return false;
      return !loose.some((p) => p.offsets.some((o) => Math.hypot(p.x + Math.cos(p.yaw) * o - x, p.z - Math.sin(p.yaw) * o - z) < p.radius + TOL.body)); };
    const start = [0, Math.round((HD + 4.5) / C)], q = [start]; let deep = 0;
    say('pavement', free(0, HD + 4.5), 'you cannot stand 4.5 m in front of the door', [0, HD + 4.5]);
    seen.add(key(start[0] + 500, start[1] + 500));
    while (q.length) { const [i, j] = q.pop(); deep++; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = key(u + 500, v + 500); if (seen.has(k) || Math.abs(u * C) > HW + 1 || Math.abs(v * C) > HD + 5 || !free(u * C, v * C)) continue; seen.add(k); q.push([u, v]); } }
    const spots = [...seen].map((k) => [(Math.floor(k / 1000) - 500) * C, (k % 1000 - 500) * C]), inside = spots.filter(([x, z]) => Math.abs(x) < HW && Math.abs(z) < HD), to = (t, r) => inside.some(([x, z]) => Math.hypot(x - t.x, z - t.z) < r);
    say('door', inside.length > 0, 'the way in is blocked', [0, HD]);
    const gap = Array.from({ length: 53 }, (_, i) => -DOOR + i * 0.05).filter((x) => free(x, HD)).length * 0.05;
    say('doorway', gap > 0.6, `only ${gap.toFixed(2)} m of doorway to walk through`, [0, HD]);
    const h = new Holdup(s.kind, 1), got = new Set(inside.map(([x, z]) => h.reach(x, z)));
    say('till', got.has('till'), 'the till is out of reach', [TILL.x, TILL.z]);
    say('clerk', to(CLERK, 3), 'the clerk is over 3 m from anywhere you can stand', [CLERK.x, CLERK.z]);
    if (s.kind === 'jewel') CASES.forEach((c, i) => mark('store: case', `${s.name} case ${i}`, got.has(i) ? null : 'out of reach', toWorld(s, c.x, c.z)));
    SHOPPERS.forEach((p, i) => { const f = furniture(s.kind).some((b) => Math.abs(p.x - b.x) < b.hw + 0.2 && Math.abs(p.z - b.z) < b.hd + 0.2); mark('store: people', `${s.name} shopper ${i}`, f ? 'stands in the furniture' : null, toWorld(s, p.x, p.z)); });
    mark('store: people', `${s.name} clerk`, furniture(s.kind).some((b) => Math.abs(CLERK.x - b.x) < b.hw + 0.2 && Math.abs(CLERK.z - b.z) < b.hd + 0.2) ? 'stands in the furniture' : null, toWorld(s, CLERK.x, CLERK.z));
    const aisle = HW * 2 * (HD * 2), can = inside.length * C * C; say('floor', can > 35, `only ${can.toFixed(0)} of ${aisle.toFixed(0)} m2 can be walked to`, [0, 0]);
  }
}

/* ---------------------------------------------------------------- the doors of every car you can own */
async function doors() {
  const { CATALOGUE } = await import('../src/game/garage.js'), { isBuilt, builtKit } = await import('../src/vehicle/sedans.js'), { BODIES } = await import('../src/world/vendorCars.js'), { rigDoors } = await import('../src/vehicle/carRig.js');
  const lamp = () => new THREE.MeshStandardMaterial();
  for (const c of CATALOGUE) {
    let group, set, wheels = null;
    if (isBuilt(c.file)) { const k = await builtKit(c.file, { headMat: lamp(), tailMat: lamp(), reverseMat: lamp() }); group = k.group; set = k.doors; }
    else if (c.file.startsWith('s-')) { group = new THREE.Group(); const g = shell(ROOT + 'public/models/vendor/sketchfab/' + BODIES[c.file].file + '.glb'); group.add(g); g.updateMatrixWorld(true); wheels = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].map((n) => g.getObjectByName(n)); set = rigDoors(group, g); }
    else { mark('car without doors that open', c.file, null); continue; }
    group.updateMatrixWorld(true);
    const all = new THREE.Box3().setFromObject(group, true), half = Math.max(-all.min.z, all.max.z);
    if (wheels) for (const [i, o] of wheels.entries()) mark('car wheel', `${c.file} wheel ${i}`, o ? null : 'no wheel by that name');
    mark('car', c.file, set?.doorFL && set?.doorFR ? null : 'no driver\'s or passenger\'s door');
    for (const [k, door] of Object.entries(set ?? {})) {
      const id = `${c.file} ${k}`, left = k.endsWith('L') ? -1 : 1, was = new THREE.Box3().setFromObject(door.pivot, true), at = door.pivot.getWorldPosition(new THREE.Vector3());
      door.pivot.rotation.y = door.open; door.pivot.updateMatrixWorld(true); const now = new THREE.Box3().setFromObject(door.pivot, true); door.pivot.rotation.y = 0; door.pivot.updateMatrixWorld(true);
      const outside = (b) => (left < 0 ? -b.min.z : b.max.z), say = (why) => mark('car door', id, why); say(null);
      if (Math.sign(at.z) !== left) say('hinged on the wrong side');
      if (was.max.x > at.x + 0.35) say('its panel runs ahead of its hinge');
      if (was.max.x - was.min.x < 0.6 || was.max.y - was.min.y < 0.6) say('no panel worth the name');
      if (outside(was) > half + 0.02 || was.min.y < -0.02) say('sticks out when shut');
      if (outside(now) - outside(was) < 0.4) say(`opens only ${(outside(now) - outside(was)).toFixed(2)} m outward`);
    }
  }
}
/** A GLB as bare geometry: nodes and positions (KHR_mesh_quantization undone), no textures. */
function shell(file) {
  const b = readFileSync(file), n = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n), T = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5126: [Float32Array, 1] };
  const geo = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], [A, k] = T[a.componentType], st = (v.byteStride ?? 3 * A.BYTES_PER_ELEMENT) / A.BYTES_PER_ELEMENT, off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), src = new A(new Uint8Array(bin.subarray(off, off + v.byteLength - (a.byteOffset ?? 0))).buffer.slice(0, Math.floor((v.byteLength - (a.byteOffset ?? 0)) / A.BYTES_PER_ELEMENT) * A.BYTES_PER_ELEMENT)), p = new Float32Array(a.count * 3);
    for (let j = 0; j < a.count; j++) for (let q = 0; q < 3; q++) p[j * 3 + q] = src[j * st + q] / (a.normalized ? k : 1);
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)); };
  const node = (i) => { const q = g.nodes[i], o = new THREE.Group(); o.name = q.name ?? ''; if (q.matrix) { o.matrix.fromArray(q.matrix); o.matrix.decompose(o.position, o.quaternion, o.scale); } if (q.translation) o.position.fromArray(q.translation); if (q.rotation) o.quaternion.fromArray(q.rotation); if (q.scale) o.scale.fromArray(q.scale);
    if (q.mesh !== undefined) for (const p of g.meshes[q.mesh].primitives) o.add(new THREE.Mesh(geo(p.attributes.POSITION))); for (const c of q.children ?? []) o.add(node(c)); return o; };
  const root = new THREE.Group(); for (const i of g.scenes[g.scene ?? 0].nodes) root.add(node(i)); return root;
}

/* ---------------------------------------------------------------- the railway */
async function rail(w) {
  const P = await import('../src/world/railPlan.js'), { hold, holdAboard } = await import('../src/world/railPlaces.js'), { carPose } = await import('../src/world/railRoute.js'), { seatsOf } = await import('../src/world/railPeople.js');
  const { places, trains } = w.rail, reach = {}, C = 0.2, S = grid(w.solids.filter((b) => b.baseY === undefined)), IN = { el: [78, -7.1], sands: [17.6, 2], hall0: [0, -8], hall1: [0, -8] };
  for (const [k, p] of Object.entries(places)) {                       // everywhere you can walk from the way in
    const ok = (u, v) => { const [a, b] = hold(p, u, v); return Math.hypot(a - u, b - v) < 0.02; }, s0 = hold(p, ...IN[k]), q = [[Math.round(s0[0] / C), Math.round(s0[1] / C)]], seen = new Set(q.map(String));
    while (q.length) { const [i, j] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = [i + a, j + b], id = String(n); if (seen.has(id) || !ok(n[0] * C, n[1] * C)) continue; seen.add(id); q.push(n); } }
    reach[k] = [...seen].map((id) => id.split(',').map((v) => v * C));
    for (const e of p.edges) for (let u = Math.min(...p.rects.map((r) => r[0])); u < Math.min(k === 'sands' ? -4 : Infinity, Math.max(...p.rects.map((r) => r[1]))); u += 1) {      // the terminus' tracks stop at u 0: past the buffers it is all floor
      const [, v] = hold(p, u, e.v + 0.6 * Math.sign(e.v)), id = `${k} ${e.sv} edge at ${u.toFixed(0)}`, keep = e.v - v; mark('platform edge (each metre)', id, keep > 0.2 ? null : 'you can step off it with no train in', P.out(p.frame, u, e.v));
    }
    const [x, z] = P.out(p.frame, ...(k === 'sands' ? [18.6, 2] : IN[k])); if (!p.under) mark('station way in', k, [...S.near(x, z, 1)].some((b) => inBox(b, x, z, TOL.body) > 0.02 && !b.what) ? 'something solid stands in it' : null, [x, z]);
  }
  for (const st of P.railStations(w.district)) { const [x, z] = P.out(st.way, -1.2, 0); mark('station way in', st.name, [...S.near(x, z, 1)].some((b) => inBox(b, x, z, TOL.body) > 0.02) ? 'something solid stands in it' : null, [x, z]); }
  for (const t of trains) {
    const D = P.doorsOf(t.cars), all = P.consist(t.cars);
    t.table.stops.forEach((s, stop) => {
      const [name, p] = Object.entries(places).find(([, q]) => q.edges.some((e) => e.sv === t.id && e.stop === stop)) ?? []; if (!p) return;
      const e = p.edges.find((q) => q.sv === t.id && q.stop === stop);
      D.forEach((d, i) => {
        const id = `${t.id} at ${name} door ${i}`, u = s + d + e.u0, c = all.find((q) => Math.abs(q.x - d) < P.CAR.L / 2), o = carPose(t, s, c.x), local = d - c.x, W = (z) => [o.x + local * o.c - z * o.s, o.z + local * o.s + z * o.c];
        const a = P.into(p.frame, ...W(-P.CAR.w)), b = P.into(p.frame, ...W(P.CAR.w)), side = Math.abs(a[1] - e.v) < Math.abs(b[1] - e.v) ? a : b, at = P.out(p.frame, u, e.v), say = (why) => mark('train door at a platform', id, why, at); say(null);
        const gap = side[1] - e.v; if (gap > TOL.gap || gap < -0.02) say(`gap of ${gap.toFixed(2)} m to the platform`);
        if (side === b) say('the doors open on the other side');
        if (Math.abs(side[0] - u) > 0.25) say(`the game's door is ${(side[0] - u).toFixed(2)} m from the drawn one`);
        const step = o.y + P.CAR.floor - p.floor(u, e.v - 0.5); if (Math.abs(step) > TOL.step) say(`a step of ${step.toFixed(2)} m`);
        if (!reach[name].some(([x, z]) => Math.hypot(x - u, z - (e.v - 0.6)) < 0.45)) say('no way to it from the entrance');
        const [x, z] = hold(p, u, e.v - 0.1, [[u, e.v]]); if (Math.hypot(x - u, z - (e.v - 0.1)) > 0.02) say('held back on the threshold');
      });
    });
    all.forEach((c, i) => seatsOf(c.end).forEach((q, k) => {
      const x = c.x + q.x * c.turn, z = q.z * c.turn, id = `${t.id} car ${i} seat ${k}`, h = holdAboard(x, 0.42 * Math.sign(z), t.cars, false), say = (why) => mark('train seat', id, why); say(null);
      if (Math.hypot(h.x - x, h.z - z) > 0.95) say('over 0.95 m from the aisle');
      if (c.doors.some((d) => Math.abs(c.x + d - x) < P.CAR.doorW / 2 + 0.05)) say('in a doorway');
      if (Math.abs(q.x) > P.CAR.L / 2 - 0.4) say('outside the car');
    }));
  }
}

/* ---------------------------------------------------------------- where the game sends you */
async function targets(w) {
  const d = w.district, story = await import('../src/game/storyMissions.js'), { remapMission } = await import('../src/world/playArea.js'), { STORES } = await import('../src/world/stores.js');
  const { campaign } = await import('../src/game/campaign.js');
  const list = [...story.STORY_MISSIONS, ...campaign()], S = grid(w.solids.filter((b) => b.baseY === undefined)), area = d.wall;
  const nodes = d.graph.nodes.filter((n) => n.kind === 'cross' || n.kind === 'tee');
  const drive = (x, z, r) => { let best = Infinity; for (const e of d.graph.edges) for (let i = 0; i < e.points.length - 1; i++) { const [ax, az] = e.points[i], [bx, bz] = e.points[i + 1], vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1))); best = Math.min(best, Math.hypot(x - ax - vx * t, z - az - vz * t) - e.width / 2 + 1.5); } return best < r; };
  const walk = (x, z, r) => {                                           // on foot, from anywhere in its ring to a carriageway
    const q = [], seen = new Set(), free = (i, j) => ![...S.near(x + i, z + j, 1)].some((b) => inBox(b, x + i, z + j, TOL.body) > 0);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.hypot(i, j) < r - 1 && free(i, j)) { q.push([i, j]); seen.add(`${i},${j}`); }
    while (q.length) { const [i, j] = q.pop(); if (d.tarmacDepth(x + i, z + j) < -1) return true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + a},${j + b}`; if (seen.has(k) || Math.abs(i + a) > 120 || Math.abs(j + b) > 120 || !free(i + a, j + b)) continue; seen.add(k); q.push([i + a, j + b]); } }
    return false;
  };
  const look = (kind, id, x, z, r) => {
    const say = (why) => mark(kind, id, why, [x, z]); say(null);
    if (area && !area.contains(x, z)) say('outside the play area');
    if (!drive(x, z, r)) { if (!walk(x, z, r)) say('nothing you can walk or drive from its ring to a road'); else mark('target you must leave the car for', id, null); }
    if (d.inWater(x, z)) say('in the water');
    if ([...S.at(x, z)].some((b) => !b.store && inBox(b, x, z) > r)) say('its whole ring is inside a building');
    if (d.elevationAt(x, z) > 0.5) say(`marker drawn at street level, ${d.elevationAt(x, z).toFixed(1)} m under the deck`);
  };
  for (const m0 of list) { const m = d.play && !m0.campaign ? remapMission(m0, d.play, nodes) : m0; m.steps.forEach((s, i) => { if (!s.target) return; look('story target', `${m.id}:${i}`, s.target.x, s.target.z, s.radius ?? 24);
    if (s.rob) { const t = w.stores.list.find((q) => q.block === s.rob), gap = t && Math.hypot(t.x - s.target.x, t.z - s.target.z); mark('story target', `${m.id}:${i}`, !t ? 'no such store' : gap > (s.radius ?? 24) + 8 ? `${gap.toFixed(0)} m from the store it names` : null, [s.target.x, s.target.z]); } }); }
  for (const n of nodes) look('job target (junction)', `node ${n.id}`, n.x, n.y, 12);
  for (const p of d.places) if (p.type === 'garage') look('job target (chop shop)', p.name, p.x, p.y, 24);
}

/* ---------------------------------------------------------------- what the map shows */
async function markers(w) {
  const d = w.district, P = await import('../src/world/railPlan.js'), S = grid(w.solids.filter((b) => b.baseY === undefined)), W = d.bounds.w, H = d.bounds.h;
  const look = (kind, id, x, z, inner = false) => { const say = (why) => mark(kind, id, why, [x, z]); say(null); if (x < 0 || z < 0 || x > W || z > H) say('off the map'); if (d.wall && !d.wall.contains(x, z)) say('outside the play area'); if (!inner && S.at(x, z).some((b) => inBox(b, x, z) > 0.42)) say('inside a building'); };
  for (const p of d.places) if (p.type === 'hosp' || p.type === 'police') look('map marker', p.name, p.x, p.z ?? p.y);
  for (const s of w.stores.list) look('map marker', s.name, s.x, s.z, true);
  const ways = [...P.railStations(d).map((s) => P.out(s.way, 0, 0)), P.out(w.rail.places.el.frame, 78, -7.1), P.out(w.rail.places.sands.frame, 17, 2)];
  for (const [i, m] of w.rail.marks.entries()) { look('map marker', `railway ${m.m ? 'M' : 'T'} ${i}`, m.x, m.z, true); const g = Math.min(...ways.map(([x, z]) => Math.hypot(x - m.x, z - m.z))); if (g > 20) mark('map marker', `railway ${m.m ? 'M' : 'T'} ${i}`, `${g.toFixed(0)} m from the way in`, [m.x, m.z]); }
}

/* ---------------------------------------------------------------- every file the code asks for */
const NOT_SHIPPED = ['/models/vendor/sketchfab/', '/models/avatar/', '/models/lib/', '/models/metro/'];      // THIRD_PARTY.md, .github/workflows/pages.yml
/* A path may be in the source if the hosted edition never asks for it; where that is decided: */
const GUARDED = {
  '/models/vendor/sketchfab/': 'vendorCars.js HOSTED (s- becomes q-sports), garage.js drops s- cars, main.js makes no Landmarks',
  '/models/avatar/': 'character.js shippedPersonas()',
  '/models/metro/': 'main.js builds world/metro.js only for ?metro, and it has box carriages of its own when the file is absent',
};
async function assets() {
  const has = (p) => existsSync(ROOT + 'public' + p), walk = (dir, f) => { for (const e of readdirSync(dir)) { const q = dir + '/' + e; if (statSync(q).isDirectory()) walk(q, f); else f(q); } };
  const later = '/models/vendor/polyhaven/';                          // downloaded by tools/polyhaven.mjs, git-ignored, asked for with a HEAD first: may be absent
  const file = (kind, p, by) => p.startsWith(later) ? mark('optional download', p, has(p) ? null : 'absent here, and skipped by the game') : mark(kind, p, has(p) ? null : `missing (${by})`);
  for (const [n, a] of Object.entries(manifest)) for (const u of [a.url, ...(a.lods ?? [])]) file('catalogue model', u, n);
  const lib = JSON.parse(readFileSync(ROOT + 'public/textures/library.json')).materials;
  for (const [n, m] of Object.entries(lib)) for (const k of ['albedo', 'orm', 'normal']) if (m[k]) { file('library texture', m[k], n); file('library texture (KTX2 twin)', m[k].replace(/^\/textures\/(.*)\.png$/, '/textures/ktx2/$1.ktx2'), n); }
  for (const [n, a] of Object.entries(manifest)) if (!n.startsWith('buildings/')) for (const m of a.materials ?? []) mark(     // the towers keep their own colours (tokyoTowers.js bake)
      'material named by a model', `${n}: ${m}`, m in lib ? null : 'not in the library');
  /* literals in the source, then what is put together at run time, from the tables it is put together from */
  walk(ROOT + 'src', (f) => { if (!/\.(js|css)$/.test(f)) return; const t = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ''); for (const [, p] of t.matchAll(/["'`(](\/(?:models|textures|fonts|icons|terrain|basis|boot|halstead)[^"'`$)?]*\.[a-z0-9]{2,5})(?:\?[^"'`]*)?["'`)]/g)) file('path in the source', p, f.slice(ROOT.length)); });
  for (const [, p] of readFileSync(ROOT + 'index.html', 'utf8').matchAll(/(?:href|src)="(\/(?!src\/)[^"]+\.[a-z0-9]+)"/g)) file('path in the source', p, 'index.html');
  const put = (p, by) => file('path put together at run time', p, by), { BODIES } = await import('../src/world/vendorCars.js'), { CATALOGUE } = await import('../src/game/garage.js'), { sedans, isBuilt } = await import('../src/vehicle/sedans.js'), { displayFile } = await import('../src/world/showroom.js'), { CHARACTERS } = await import('../src/game/character.js');
  for (const b of Object.values(BODIES)) { if (b.src === 'q') { put(`/models/vendor/quaternius/cars/${b.file}.obj`, 'BODIES'); put(`/models/vendor/quaternius/cars/${b.file}.mtl`, 'BODIES'); } if (b.src === 'k') put(`/models/vendor/kenney/cars/${b.file}.glb`, 'BODIES'); if (b.src === 's') put(`/models/vendor/sketchfab/${b.file}.glb`, 'BODIES'); }
  for (const c of CATALOGUE) { mark('car for sale', c.file, c.file in BODIES || isBuilt(c.file) ? null : 'no such body'); if (c.file in sedans || c.file.startsWith('s-')) put(displayFile(c.file), 'showroom'); }
  for (const c of CHARACTERS) put(c, 'CHARACTERS');
  for (const n of ['gun-shop', 'supermarket', 'street-set']) put(`/models/vendor/sketchfab/props/${n}.glb`, 'landmarks');
  for (const n of ['humans.glb', 'skeleton.json', 'humans_color.ktx2', 'humans_data.ktx2', 'motion.json', 'motion.bin']) put('/models/humans/' + n, 'humans');
  for (const n of ['basis_transcoder.js', 'basis_transcoder.wasm']) put('/basis/' + n, 'KTX2Loader');
  const src = (f) => readFileSync(ROOT + 'src/' + f, 'utf8'), kits = src('world/kitBuildings.js').matchAll(/(\w+): *\[?\s*((?:'[a-z0-9-]+',?\s*)+)\]/g);
  for (const [, kit, l] of kits) for (const [, n] of l.matchAll(/'([a-z0-9-]+)'/g)) if (/^(suburban|industrial|commercial)$/.test(kit)) put(`/models/vendor/kenney/${kit}/${n}.glb`, 'kitBuildings');
  const { asked } = await import('./inspect-world.mjs'); for (const [p, ok] of asked) mark('file the running world asked for', p, ok ? null : 'missing');
  /* inside the files: what a model or a material library points at outside itself */
  walk(ROOT + 'public/models', (f) => {
    const rel = f.slice((ROOT + 'public').length), dir = rel.slice(0, rel.lastIndexOf('/') + 1);
    if (f.endsWith('.glb')) { const b = readFileSync(f), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); mark('model file', rel, b.readUInt32LE(8) === b.length ? null : 'cut short'); for (const q of [...(g.images ?? []), ...(g.buffers ?? [])]) if (q.uri && !q.uri.startsWith('data:')) file('file a model points at', dir + decodeURIComponent(q.uri), rel); }
    if (f.endsWith('.mtl')) for (const [, q] of readFileSync(f, 'utf8').matchAll(/^\s*map_\w+\s+(?:-\S+\s+\S+\s+)*(\S+)/gm)) file('file a model points at', dir + q, rel);
  });
  if (flag('hosted')) for (const r of [...rows.values()]) if (/path|asked|sale/.test(r.kind)) for (const p of r.checked) if (NOT_SHIPPED.some((n) => p.startsWith(n))) {
    const guard = /sale|asked/.test(r.kind) ? undefined : GUARDED[NOT_SHIPPED.find((n) => p.startsWith(n))];
    mark('path to a set that does not ship', `${p} (${r.kind})`, guard ? null : 'a hosted build asks for it');
  }
}

const only = [];
for (const [s, f] of Object.entries({ props, buildings, parked, spawns, stores, doors, rail, targets, markers, assets })) if (on(s)) only.push([s, f]);
const t0 = performance.now(), w = await bootWorld({ full: flag('full') || flag('hosted'), landmarks: !flag('hosted') }), booted = performance.now() - t0;
for (const [, f] of only) await f(w);
for (const r of rows.values()) {
  console.log(`\n${r.kind}: ${r.checked.size} checked, ${r.failed.size} failed`);
  for (const [why, l] of r.why) { console.log(`  ${why}: ${l.length}`); for (const q of flag('all') ? l : l.slice(0, 12)) console.log('     ', q); }
}
console.log(`\n${w.chunks} chunks; boot ${(booted / 1000).toFixed(1)} s, all ${((performance.now() - t0) / 1000).toFixed(1)} s, ${(process.memoryUsage().rss / 1e6) | 0} MB`);
process.exit(0);
