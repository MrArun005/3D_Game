import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { District } from '../src/world/district.js';
import { COMPACT_POLY } from '../src/world/playArea.js';
import { RESERVED, TOKYO_STREET_W, LANE_W, MALL_W } from '../src/world/tokyoPlan.js';
import { STORES } from '../src/world/stores.js';
import { inBuilding } from '../src/world/frontage.js';
import { useDistrict, surfaceAt } from '../src/world/metrics.js';
import { buildLaneHouse, buildLanes, buildKerbside, stripBlind, localBlind } from '../src/world/tokyoLane.js';
import { faceRotation } from '../src/world/tokyoPlan.js';

/* Little Tokyo's blocks as they are cut up since 2026-12-22 (world/tokyoPlan.js,
   docs/REF-TOKYO-STREETS.md) and what stands on them (world/tokyoLane.js). */
const read = () => JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url)));
const d = new District(read(), { play: COMPACT_POLY });
const blocks = d.blocks.filter((b) => b.district === 'LITTLE TOKYO');
const median = (a) => a.sort((x, y) => x - y)[a.length >> 1];

test('the plan: narrower streets, a lane through every block, small plots, the same graph', () => {
  assert.equal(d.graph.nodes.length, 320); assert.equal(d.graph.edges.length, 497);
  assert.equal(d.narrowed, 23);
  for (const e of d.graph.edges) if (e.narrow) assert.equal(e.width, TOKYO_STREET_W);
  assert.ok(d.lanes.length > 45, `${d.lanes.length} lanes`);
  const plots = blocks.flatMap((b) => d.buildingsOf(b.id)).filter((g) => g.plan);
  assert.ok(plots.length > 700, `${plots.length} plots`);
  const front = (g) => (g.face < 2 ? g.w : g.d), of = (p) => plots.filter((g) => g.plan === p).map(front);
  assert.ok(median(of('street')) > 8 && median(of('street')) < 13); assert.ok(median(of('lane')) > 4 && median(of('lane')) < 8);
  const old = new District(read(), { play: COMPACT_POLY, oldTokyo: true });
  assert.equal(old.lanes.length, 0); assert.ok(!old.narrowed);
  assert.deepEqual([old.graph.nodes.length, old.graph.edges.length], [320, 497], '?oldtokyo has the same streets');
});

test('no plot stands in another, in a road or in a lane; the same plan every time', () => {
  for (const b of blocks) {
    const l = d.buildingsOf(b.id), c = Math.cos(b.angle), s = Math.sin(b.angle);
    l.forEach((p, i) => {
      for (const q of l.slice(i + 1)) assert.ok(Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) < 0.02 || Math.min(p.y + p.d, q.y + q.d) - Math.max(p.y, q.y) < 0.02, `two plots overlap in block ${b.id}`);
      if (!p.plan) return;
      assert.ok(Math.abs(p.planH) > 5 && p.planH < 95);
      for (const u of [0, 0.5, 1]) for (const v of [0, 0.5, 1]) {
        const x = p.x + p.w * u, y = p.y + p.d * v, wx = b.x + x * c - y * s, wz = b.y + x * s + y * c;
        assert.ok(d.tarmacDepth(wx, wz) > 0.1, `block ${b.id}: a plot in the road`);
        assert.ok(!d.laneAt(wx, wz, -0.02), `block ${b.id}: a plot in a lane`);
      }
    });
  }
  const again = new District(read(), { play: COMPACT_POLY });
  assert.deepEqual(again.lanes, d.lanes);
});

test('what was there stays there: the shops, the spawn, the story places', () => {
  for (const s of STORES) {
    const r = Object.values(RESERVED).flat();
    if (!blocks.some((b) => b.id === s.block)) continue;
    if (!d.buildingsOf(s.block).some((g) => g.plan)) continue;
    assert.ok(r.some((q) => q.x === s.x && q.y === s.y), `${s.name}: nothing reserved at ${s.x}, ${s.y}`);
    for (const g of d.buildingsOf(s.block)) assert.ok(Math.abs(g.x + g.w / 2 - s.x) > g.w / 2 + 5.5 || Math.abs(g.y + g.d / 2 - s.y) > g.d / 2 + 5.5, `${s.name}: a plot inside it`);
  }
  assert.ok(d.tarmacDepth(2354, 1408) < -4, 'the spawn is on the road');
});

test('every lane is open end to end and drives like a road', () => {
  useDistrict(d);
  for (const l of d.lanes) {
    const L = Math.hypot(l.bx - l.ax, l.bz - l.az); assert.ok(l.half * 2 >= 4.1 && l.half * 2 <= MALL_W + 0.1 && L > 15);
    for (let t = 1; t < L; t += 1) { const x = l.ax + ((l.bx - l.ax) * t) / L, z = l.az + ((l.bz - l.az) * t) / L; assert.ok(!inBuilding(d, x, z, 1), `a wall in lane ${l.block} ${l.kind}`); if (d.tarmacDepth(x, z) > 0.1) assert.ok(surfaceAt(x, z).drag === 0 && surfaceAt(x, z).grip > 0.9); }
    for (const [e, x, z] of [[0, l.ax, l.az], [1, l.bx, l.bz]]) if (l.ends[e] !== null) assert.ok(Math.abs(d.tarmacDepth(x, z)) < 0.2, 'it comes out at the kerb'); else assert.ok(d.laneAt(x, z, 0.3));
  }
  assert.ok(LANE_W < 6);
});

/** Finite, indexed, the seven attributes, real UVs, every triangle wound the way its normal points. */
function sound(geo, name) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, U = geo.attributes.uv.array, I = geo.index.array;
  for (const a of ['position', 'normal', 'uv', 'color', 'emit', 'flick', 'surf']) { assert.ok(geo.attributes[a], `${name}: ${a}`); for (const v of geo.attributes[a].array) if (!Number.isFinite(v)) assert.fail(`${name}: ${a} not finite`); }
  let wrong = 0, flat = 0;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[0] * N[a] + n[1] * N[a + 1] + n[2] * N[a + 2] < -1e-6) wrong++;
    const [i, j, k] = [I[t] * 2, I[t + 1] * 2, I[t + 2] * 2];
    if (Math.abs((U[j] - U[i]) * (U[k + 1] - U[i + 1]) - (U[k] - U[i]) * (U[j + 1] - U[i + 1])) < 1e-9 && Math.hypot(...n) > 1e-4) flat++;
  }
  assert.equal(wrong, 0, `${name}: ${wrong} triangles face inwards`); assert.equal(flat, 0, `${name}: ${flat} triangles without a UV area`);
  return I.length / 3;
}

test('lane houses: every kind sound, small, signs the right shape, and the same for the same seed', () => {
  let tris = 0, n = 0; const kinds = new Set();
  for (let s = 0; s < 120; s++) {
    const hd = 2 + (s % 7) * 0.4, hw = 5 + (s % 5), h = 6 + (s % 11), b = buildLaneHouse(s * 7919 + 3, hw, hd, h, { open: s % 4 ? [] : ['+z'] });
    tris += sound(b.geo, `house ${s} (${b.type})`); n++; kinds.add(b.type);
    assert.ok(Math.abs(b.height - h) < 5, `${b.height} on a ${h} m plot`);
    for (const q of b.boards) { const r = q.kind === 'v' ? q.h / q.w : q.w / q.h, [lo, hi] = q.kind === 'v' ? [2.3, 5.6] : [2.8, 6.3]; assert.ok(r >= lo - 0.02 && r <= hi, `${q.kind} board ${r.toFixed(2)}`); assert.ok(q.x > hw, 'a sign inside the wall'); }
    const before = b.tris; stripBlind(b, hw, hd, ['+z', '-x']); assert.ok(b.tris <= before + 4); sound(b.geo, `house ${s} stripped`);
  }
  assert.equal(kinds.size, 6, [...kinds].join()); assert.ok(tris / n < 520, `${(tris / n).toFixed(0)} triangles a house`);
  assert.deepEqual(buildLaneHouse(5, 6, 3, 9).geo.attributes.position.array, buildLaneHouse(5, 6, 3, 9).geo.attributes.position.array);
});

test('the hidden sides come out on the sides the plan means', () => {
  // the front of a face-f plot is turned onto side f; a blind side must be turned the same way
  const dir = { 0: [0, -1], 1: [0, 1], 2: [-1, 0], 3: [1, 0] }, loc = { '+z': [0, 1], '-z': [0, -1], '-x': [-1, 0], '+x': [1, 0] };
  for (const f of [0, 1, 2, 3]) for (const s of [0, 1, 2, 3]) {
    if (s === f) continue;
    const [q] = localBlind(f, [s]), r = faceRotation(f), turn = ([x, z]) => [x * Math.cos(r) + z * Math.sin(r), -x * Math.sin(r) + z * Math.cos(r)];
    const [x, z] = turn(loc[q]); assert.ok(Math.hypot(x - dir[s][0], z - dir[s][1]) < 1e-9, `face ${f}, side ${s} -> ${q}`);
    const [a, b] = turn(loc['+x']); assert.ok(Math.hypot(a - dir[f][0], b - dir[f][1]) < 1e-9);
  }
});

test('lanes and kerbs: sound geometry, poles and wires, nothing in the way, inside the budget', () => {
  let tris = 0, poles = 0;
  const inWall = (x, z, p) => inBuilding(d, x, z, p), offRoad = (x, z) => d.tarmacDepth(x, z);
  for (const id of new Set(d.lanes.map((l) => l.block))) {
    const mine = d.lanes.filter((l) => l.block === id), b = buildLanes(mine, { inWall, offRoad, seed: id });
    for (const g of b.parts) tris += sound(g, `lanes of ${id}`);
    assert.equal(b.road.pos.length % 9, 0); for (let i = 1; i < b.road.nor.length; i += 3) assert.equal(b.road.nor[i], 1);
    for (let i = 0; i < b.road.pos.length; i += 9) { const p = b.road.pos, ny = (p[i + 5] - p[i + 2]) * (p[i + 6] - p[i]) - (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]); assert.ok(ny > 0, 'the asphalt faces up'); }
    poles += b.solids.length; assert.ok(b.lines.every(Number.isFinite) && b.lines.length % 6 === 0);
    // whatever is solid leaves a car's width beside it
    for (const s of b.solids) { const l = d.laneAt(s.x, s.z, 0.5); assert.ok(l); const L = Math.hypot(l.bx - l.ax, l.bz - l.az), o = Math.abs((s.x - l.ax) * (l.bz - l.az) - (s.z - l.az) * (l.bx - l.ax)) / L; assert.ok(o - s.radius + l.half > 2.5, `only ${(o - s.radius + l.half).toFixed(2)} m to pass`); }
  }
  assert.ok(poles > 150, `${poles} poles and machines`); assert.ok(tris < 160000, `${tris} triangles of lane`);
  const ks = buildKerbside(d.segments.filter((s) => s.narrow), { trim: 21, clear: (x, z, p) => !d.laneAt(x, z, p) && d.tarmacDepth(x, z) > 0.2 && !inBuilding(d, x, z, 0.1) });
  tris = ks.parts.reduce((a, g) => a + sound(g, 'kerbside'), 0); assert.ok(ks.boxes.length > 40, `${ks.boxes.length} rails`); assert.ok(tris < 40000, `${tris}`);
  for (const b of ks.boxes) assert.ok(!d.laneAt(b.x, b.z, 0.5), 'a rail across a lane');
});

test('parked bicycles leave the lane mouths open and stand clear of the guard rails', async () => {
  const { parkPlan, behindRail } = await import('../src/world/bikePark.js');
  useDistrict(d);
  const bikes = parkPlan(d), narrow = d.segments.filter((s) => s.narrow);
  const { boxes } = buildKerbside(narrow, { trim: 21, clear: (x, z, pad) => !d.laneAt(x, z, pad) && d.tarmacDepth(x, z) > 0.2 && !inBuilding(d, x, z, 0.1) });
  assert.ok(boxes.length > 40 && bikes.length > 250, `${boxes.length} rails, ${bikes.length} bikes`);
  let kept = 0, moved = 0;
  for (const p of bikes) {
    assert.equal(d.laneAt(p.x, p.z, 0.6), null);
    const q = behindRail(p, boxes, d); if (!q) continue;
    kept++; if (q !== p) moved++;
    for (const b of boxes) for (const e of [-0.8, 0, 0.9]) {
      const x = q.x + Math.cos(q.yaw) * e - b.x, z = q.z - Math.sin(q.yaw) * e - b.z, c = Math.cos(b.angle), s = Math.sin(b.angle);
      assert.ok(!(Math.abs(x * c + z * s) < b.hw && Math.abs(z * c - x * s) < 0.3), `a bike in a rail at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`);
    }
  }
  assert.ok(moved > 10 && kept > bikes.length * 0.7, `${kept} of ${bikes.length} kept, ${moved} moved`);
  console.log(`# bikes ${bikes.length}, kept ${kept}, moved ${moved}, rails ${boxes.length}`);
});
