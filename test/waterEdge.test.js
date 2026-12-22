import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { District, COAST } from '../src/world/district.js';
import { registerRaceTrackPhysics } from '../src/world/raceTrack.js';
import { buildSpan, builtElsewhere } from '../src/world/spans.js';
import { buildQuay, quayRuns } from '../src/world/waterEdge.js';
import { buildLiftBridge } from '../src/world/liftBridge.js';
import { useDistrict, groundHeightAt } from '../src/world/metrics.js';
import { createCarState, resetCar, stepVehicle } from '../src/vehicle/dynamics.js';

/* Roads and water (2026-12-22). The robot (tools/robot.mjs --full) drowned a
   car on the driving lane at 21 places. Three causes, pinned here:
   1. carriageway over the river or the bay that the plan does not list as a
      bridge was water to the drowning test and had no deck and no parapet;
   2. nothing stood between the end of a quay street, or a street along the
      bank, and the river;
   3. the last 10 m of the land in the east were sea. */

const D = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url))));
registerRaceTrackPhysics(D);
useDistrict(D);
const roads = D.data.roads.flatMap((r) => r.points.slice(1).map((b, i) => ({ a: r.points[i], b, half: r.width / 2 })));
const solids = buildQuay(D).solids;
for (const s of D.segments) if (!builtElsewhere(s, D)) solids.push(...buildSpan(s, D).solids);
{ const S = D.liftSystem, b = buildLiftBridge(S.a, S.b, S.width, { deckY: S.deckY, deckAt: S.deckAt, gaps: S.gaps }); solids.push(...b.solids, ...b.edgeSolids); }
const near = (x, z) => solids.filter((b) => Math.abs(b.x - x) < 60 && Math.abs(b.z - z) < 60);

/* What the robot reported (and the freeway stub a second seed found). */
const PLACES = [[2124, 2762], [1909, 2229], [1869, 2458], [1391, 287], [4194, 1920], [1384, 710], [1600, 1465], [2891, 2834], [1872, 2102], [4220, 394], [1827, 1939],
  [1798, 2243], [2685, 3006], [2906, 3006], [1731, 2003], [4220, 1040], [4220, 1200], [2174, 2842], [1981, 2725], [2128, 2769], [2052, 2618], [2906, 2992], [2222, 2913]];

test('no carriageway is water, at any of the places or anywhere else', () => {
  for (const [x, z] of PLACES) assert.ok(!D.inWater(x, z) || D.onCarriageway(x, z, 1), `${x}, ${z}`);     // (2174, 2842) is 0.4 m past the end of its street: the parapet's place
  let over = 0;
  for (const { a, b, half } of roads) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    for (let t = 0; t <= L; t += 3) for (const k of [-1, -0.5, 0, 0.5, 1]) {
      const x = a[0] + ux * t - uz * half * k, z = a[1] + uz * t + ux * half * k;
      if (D.inOpenWater(x, z)) over++;
      assert.equal(D.inWater(x, z), false, `on a road at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
  assert.ok(over > 1500, `${over} of them are over open water`);
});

test('the water is still water: past a kerb, past the end of a quay street, in mid-river', () => {
  assert.equal(D.inWater(2891 + 40, 2990 - 40), true, 'the bay beside the boundary road');
  assert.equal(D.inWater(2120 - 0.6, 2901.5), true, 'past the square end of the Embankment');
  const p = D.data.water.river.points; let wet = 0;
  for (const [x, z] of p) wet += D.inWater(x, z);
  assert.ok(wet > p.length * 0.6, `${wet} of ${p.length} river points`);
  assert.equal(D.inWater(D.bounds.w + COAST - 1, 1100), false); assert.equal(D.inWater(D.bounds.w + COAST + 1, 1100), true);
});

/* A car this far off every road has left it over open ground: the banks away from roads are open. */
const BESIDE = 15;
/** Drive from (x, z) towards `yaw` for `secs`; the first place beside a road where it is in the water, or null. */
function drive(x, z, yaw, v, secs = 5, steer = 0) {
  const car = createCarState();
  resetCar(car); car.buildings = near; car.obstacles = () => [];
  Object.assign(car, { x, z, yaw, prevX: x, prevZ: z, prevYaw: yaw, y: groundHeightAt(x, z) + 0.62, vx: Math.cos(yaw) * v, vz: -Math.sin(yaw) * v, fwdSpeed: v, speed: v, gear: 2, throttle: 1, steerTarget: steer });
  for (let i = 0; i < secs * 120; i++) { stepVehicle(car, 1 / 120); if (!D.onCarriageway(car.x, car.z, BESIDE)) return null; if (D.inWater(car.x, car.z)) return [car.x.toFixed(1), car.z.toFixed(1)]; }
  return null;
}

test('every road that ends at the water stops a car, straight and at a slant', () => {
  let ends = 0; const wet = [];
  for (const { a, b, half } of roads) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = D.segments.find((q) => q.ax === a[0] && q.az === a[1] && q.bx === b[0] && q.bz === b[1]), dead = D.deadEnds(s);
    for (const end of [0, 1]) {
      const [p, q] = end ? [b, a] : [a, b], ux = (p[0] - q[0]) / L, uz = (p[1] - q[1]) / L;
      if (!dead[end] || !(D.waterGap(p[0], p[1]) < 14)) continue;
      ends++;
      const back = Math.min(45, L * 0.8);
      for (const o of [-0.5, 0, 0.5]) for (const [v, turn] of [[14, 0], [33, 0], [20, 0.35], [20, -0.35]]) {
        const hit = drive(p[0] - ux * back - uz * half * o, p[1] - uz * back + ux * half * o, Math.atan2(-uz, ux) + turn, v, 4);
        if (hit) wet.push([p.map(Math.round).join(), o, v, turn, hit.join()]);
      }
    }
  }
  assert.ok(ends > 60, `${ends} ends`);
  assert.deepEqual(wet, []);
});

test('along every stretch over the water the parapet holds the car, at 20 degrees and 90 km/h', () => {
  const wet = []; let tried = 0;
  for (const s of D.segments) {
    const L = Math.hypot(s.bx - s.ax, s.bz - s.az), ux = (s.bx - s.ax) / L, uz = (s.bz - s.az) / L;
    for (const [a, b] of D.wetRuns(s)) for (let t = a + 3; t < b - 3; t += 22) for (const side of [1, -1]) for (const way of [1, -1]) {
      const x = s.ax + ux * t, z = s.az + uz * t; tried++;
      const hit = drive(x, z, Math.atan2(-uz * way, ux * way) + 0.35 * side, 25, 4);
      if (hit) wet.push([x.toFixed(0), z.toFixed(0), side, way, hit.join()]);
    }
  }
  assert.ok(tried > 300, `${tried} runs`);
  assert.deepEqual(wet, []);
});

test('no parapet stands in a carriageway', () => {
  for (const r of quayRuns(D)) for (const k of [0, 0.5, 1]) {
    const x = r.ax + (r.bx - r.ax) * k, z = r.az + (r.bz - r.az) * k;
    assert.ok(!D.onCarriageway(x, z, -0.4), `${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
});

test('two chunks share a low deck: the halves make the whole, and each has its own solids', () => {
  const s = D.segments.find((q) => q.ax === 2900 && q.bx === 4200 && q.az === 3000);
  const whole = buildSpan(s, D), parts = []; let long = 0;
  for (let ix = 10; ix < 18; ix++) for (const iz of [11, 12]) parts.push(buildSpan(s, D, { bounds: { x0: ix * 256, x1: (ix + 1) * 256, z0: iz * 256, z1: (iz + 1) * 256 } }));
  const sum = (l) => l.reduce((n, b) => n + b.hw * 2, 0);
  long = sum(parts.flatMap((p) => p.solids));
  assert.ok(Math.abs(long - sum(whole.solids)) < 6, `${long.toFixed(0)} m of ${sum(whole.solids).toFixed(0)}`);
  assert.equal(parts.reduce((n, p) => n + p.piers.length, 0), whole.piers.length); assert.ok(whole.piers.length > 10);
});

test('the bay road climbs to the raceway island, and a bridge\'s footway has a side', () => {
  for (const [ax, az, bx, bz] of [[4200, 2370, 4200, 2440], [3390, 3000, 3520, 3000]]) {
    let last = D.elevationAt(ax, az);
    for (let t = 0; t <= 1; t += 1 / 256) { const y = D.elevationAt(ax + (bx - ax) * t, az + (bz - az) * t); assert.ok(Math.abs(y - last) < 0.08, `a step of ${(y - last).toFixed(2)} m at ${t}`); last = y; }
  }
  // the two bridge feet and the two ramp feet that threw a car up from the side
  for (const [x, z] of [[1608, 1071], [1756, 1651], [3179, 1467], [3165, 1432]]) for (let k = 0; k < 16; k++) {
    const yaw = (k / 16) * Math.PI * 2, car = createCarState();
    resetCar(car); car.buildings = near; car.obstacles = () => [];
    const x0 = x - Math.cos(yaw) * 14, z0 = z + Math.sin(yaw) * 14;
    if (D.elevationAt(x0, z0, 0) > 0.3 || near(x0, z0).some((b) => Math.hypot(b.x - x0, b.z - z0) < b.hw + 3)) continue;
    Object.assign(car, { x: x0, z: z0, yaw, y: groundHeightAt(x0, z0, 0) + 0.62, vx: Math.cos(yaw) * 9, vz: -Math.sin(yaw) * 9, fwdSpeed: 9, speed: 9, gear: 1, throttle: 0.5 });
    let g = groundHeightAt(x0, z0, 0);
    for (let i = 0; i < 300; i++) { stepVehicle(car, 1 / 120); const h = groundHeightAt(car.x, car.z, car.y - 0.6); assert.ok(h - g < 0.6, `thrown up ${(h - g).toFixed(2)} m at ${car.x.toFixed(1)}, ${car.z.toFixed(1)}`); g = h; }
  }
});

test('the slip road up to the expressway at (3191, 1346) is open from its foot to the deck', () => {
  const line = [[3216, 1284], [3191, 1346], [3168, 1403], [3184, 1444]], path = [];
  for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 6); for (let k = 0; k < n; k++) path.push([a[0] + ((b[0] - a[0]) * k) / n - ((b[1] - a[1]) / L) * 3.5, a[1] + ((b[1] - a[1]) * k) / n + ((b[0] - a[0]) / L) * 3.5]); }
  const car = createCarState(); resetCar(car); car.buildings = near; car.obstacles = () => [];
  Object.assign(car, { x: path[0][0], z: path[0][1], yaw: Math.atan2(path[0][1] - path[1][1], path[1][0] - path[0][0]), y: groundHeightAt(...path[0]) + 0.62 });
  let i = 0, top = 0;
  for (let f = 0; f < 120 * 30 && i < path.length - 1; f++) {
    while (i < path.length - 1 && Math.hypot(path[i][0] - car.x, path[i][1] - car.z) < 7) i++;
    const d = Math.atan2(car.z - path[i][1], path[i][0] - car.x) - car.yaw, turn = Math.atan2(Math.sin(d), Math.cos(d));
    car.throttle = Math.max(0, Math.min(1, (9 - car.fwdSpeed) * 0.4)); car.steerTarget = Math.max(-1, Math.min(1, turn * 2.2));
    stepVehicle(car, 1 / 120); top = Math.max(top, car.y);
  }
  assert.equal(i, path.length - 1, `stopped at ${car.x.toFixed(1)}, ${car.z.toFixed(1)}`); assert.ok(top > 7);
});
