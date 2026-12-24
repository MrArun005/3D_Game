// For task V10 (share of road >= 26 m wide that already has a tree or a parked car at the kerb) and V15 (what buildPort would add, and whether it stands on a road).
// Whole bay, as the public site opens it. node docs/audit/4-people/probe-roads.mjs
import { buildCity } from '../../../tools/sim/city.mjs';
const { THREE, world, district: D } = await buildCity({ full: true });
const { buildPort, quaySegments } = await import('../../../src/world/port.js');
const parked = [...world.parkedByChunk.values()].flat().filter((p) => p.tag === 'parked'), trees = [];
for (const list of world.forest.cells.values()) for (const t of list) trees.push({ x: t.matrix.elements[12], z: t.matrix.elements[14] });
const grid = (l) => { const g = new Map(); for (const p of l) { const k = Math.floor(p.x / 20) + ',' + Math.floor(p.z / 20); (g.get(k) ?? g.set(k, []).get(k)).push(p); } return (x, z, r) => { const i = Math.floor(x / 20), j = Math.floor(z / 20); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const p of g.get(`${i + a},${j + b}`) ?? []) if (Math.hypot(p.x - x, p.z - z) < r) return true; return false; }; };
const car = grid(parked), tree = grid(trees); let L = 0, nc = 0, nt = 0, n = 0, roads = 0, pass = 0;
for (const s of D.segments ?? D.segs) { if (s.half * 2 < 26) continue; const l = Math.hypot(s.bx - s.ax, s.bz - s.az), dx = (s.bx - s.ax) / l, dz = (s.bz - s.az) / l;
  let a = 0, b = 0;
  for (let u = 5; u < l; u += 10) { let c = false, t = false; for (const side of [-1, 1]) { const off = side * s.half, x = s.ax + dx * u - dz * off, z = s.az + dz * u + dx * off; c ||= car(x, z, 6.5); t ||= tree(x, z, 6.5); } L++; nc += c; nt += t; n += c || t; a++; b += c || t; }
  if (a > 2) { roads++; pass += b / a >= .6; } }
console.log(`parked cars ${parked.length}, trees ${trees.length}; road 26 m or wider: ${(L / 100).toFixed(1)} km in 10 m pieces; with a parked car ${(100 * nc / L).toFixed(0)}%, a tree ${(100 * nt / L).toFixed(0)}%, either ${(100 * n / L).toFixed(0)}%; stretches that already reach 60%: ${pass} of ${roads}. Trees need the tree models, which node does not load: 0 here means not counted`);
const q = quaySegments(D); console.log('quays', q.length, q.map((s) => s.L.toFixed(0) + ' m from ' + s.a.map(Math.round)).join(' | '));
const { InstanceBatch } = await import('../../../src/world/catalogue.js'), put = [], add = InstanceBatch.prototype.add, emit = InstanceBatch.prototype.emit;
InstanceBatch.prototype.add = function (name, m) { put.push([name, m.elements[12], m.elements[13], m.elements[14]]); }; InstanceBatch.prototype.emit = async () => {};
buildPort(new THREE.Scene(), D, { materials: new Map() }); InstanceBatch.prototype.add = add; InstanceBatch.prototype.emit = emit;
const by = {}; for (const [k] of put) by[k] = (by[k] ?? 0) + 1; console.log('port puts down', JSON.stringify(by));
const walls = [...world.solidsByChunk.values()].flat().filter((b) => b.hw), low = put.filter((p) => p[2] < 1 && /container/.test(p[0])), hit = low.filter(([, x, , z]) => walls.some((b) => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.angle ?? 0), s = Math.sin(b.angle ?? 0); return Math.abs(dx * c - dz * s) < b.hw + 1 && Math.abs(dx * s + dz * c) < b.hd + 1; }));
console.log(`containers on the ground ${low.length}, of them inside something solid that stands there today: ${hit.length}`, JSON.stringify(hit.slice(0, 3)), 'inside the army base:', low.filter((p) => world.base?.inside?.(p[1], p[3]) || D.base?.inside?.(p[1], p[3])).length);
const scene = new THREE.Scene(); buildPort(scene, D, null); let draws = 0, tris = 0, road = 0; const v = new THREE.Vector3();
scene.traverse((o) => { if (!o.isMesh) return; draws++; const p = o.geometry.attributes.position; tris += (o.geometry.index?.count ?? p.count) / 3; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y > .3 && v.y < 4 && D.tarmacDepth(v.x, v.z) < 0) road++; } });
console.log('port without its containers and bollards:', draws, 'draws,', tris, 'triangles; corners between 0.3 and 4 m high over a road:', road);
