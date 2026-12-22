/**
 * The compact city as built, every placement of it, against its own plan: one
 * test for each fault tools/inspect.mjs found on 2026-12-22. Boots the city
 * once (~20 s, ~0.5 GB, no browser).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { bootWorld } from '../tools/inspect-world.mjs';
import { LANDMARKS } from '../src/game/commands.js';
import { inBuilding, tokyoSlide } from '../src/world/frontage.js';

const w = await bootWorld({}), d = w.district;
const all = [...w.props, ...w.trees].map(({ name, m }) => ({ name, x: m.elements[12], y: m.elements[13], z: m.elements[14] }));
const named = (re) => all.filter((p) => re.test(p.name));
const where = (l) => l.slice(0, 5).map((p) => `${p.name ?? p.body} ${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' | ');
const none = (l, why) => assert.equal(l.length, 0, `${l.length} ${why}: ${where(l)}`);

test('traffic lights stand on the pavement, not in the road or a shop', () => {
  const s = named(/traffic_signal$/); assert.ok(s.length > 900, `${s.length} masts`);
  none(s.filter((p) => d.tarmacDepth(p.x, p.z) < 0.3), 'in a road');
  none(s.filter((p) => inBuilding(d, p.x, p.z, 0)), 'in a building');
});

test('a signalled junction keeps at least one mast', () => {
  const s = named(/traffic_signal$/), arms = new Map(), nodes = new Map(w.world.graph.nodes.map((n) => [n.id, n]));
  for (const e of w.world.graph.edges) if (e.class !== 'freeway' && e.class !== 'ramp') for (const id of [e.a, e.b]) arms.set(id, (arms.get(id) ?? 0) + 1);
  none([...arms].filter(([, n]) => n < 5).map(([id]) => nodes.get(id)).filter((n) => n && (n.kind === 'cross' || n.kind === 'tee') && d.wall.contains(n.x, n.y))      // five arms and more never had any
    .map((n) => ({ name: 'junction', x: n.x, z: n.y })).filter((n) => !s.some((p) => Math.hypot(p.x - n.x, p.z - n.z) < 48)), 'without a mast');
});

test('a parked car lies along its street', () => {
  const cars = w.parked.filter((p) => p.tag === 'parked'); assert.ok(cars.length > 1000);
  none(cars.filter((c) => {
    let best = Infinity, turn = 0;
    for (const r of d.data.roads) for (let i = 1; i < r.points.length; i++) {
      const [ax, az] = r.points[i - 1], vx = r.points[i][0] - ax, vz = r.points[i][1] - az, L = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((c.x - ax) * vx + (c.z - az) * vz) / L)), off = Math.hypot(c.x - ax - vx * t, c.z - az - vz * t) - r.width / 2;
      if (off < best) { best = off; turn = Math.abs(Math.sin(-c.yaw - Math.atan2(vz, vx))); }      // -yaw: three's turn against the plan's
    }
    return turn > 0.2;
  }), 'across the street');
});

test('no lamp stands in another, one set of lanterns to a Little Tokyo junction', () => {
  const l = named(/double_lantern_lamp|lamp_/), cell = new Map(); assert.ok(l.length > 1500);
  none(l.filter((p) => { const k = `${p.x.toFixed(1)},${p.z.toFixed(1)}`, had = cell.has(k); cell.set(k, 1); return had; }), 'built twice');
});

test('shop signs and stalls in Little Tokyo are off the road', () => {
  const s = named(/a_frame_sign|market_stall/); assert.ok(s.length > 20, `${s.length}`);
  none(s.filter((p) => d.tarmacDepth(p.x, p.z) < 0.1), 'in a road');
});

test('street lamps, trees, benches, signs and hydrants are not inside a building', () => {
  const s = named(/lamp_|double_lantern|^tree|props\/(bench|street_sign|bin|planter|post_box|parking_meter|bike_rack)$/).filter((p) => p.y - d.elevationAt(p.x, p.z) < 2); assert.ok(s.length > 4000, `${s.length}`);
  none(s.filter((p) => inBuilding(d, p.x, p.z, -0.15)), 'in a building');
  const h = w.street.hydrants; assert.ok(h.length > 10);
  none(h.filter((p) => inBuilding(d, p.x, p.z, 0) || d.tarmacDepth(p.x, p.z) < 0.3), 'hydrants in a road or a shop');
  none(h.filter((p) => Math.abs(p.y - 0.15 - d.elevationAt(p.x, p.z)) > 0.02), 'hydrants off the ground');
});

test('the big pieces of a park do not share a spot', () => {
  const big = named(/props\/(fountain|bandstand|pond_edge|basketball_hoop|goalposts)$/); assert.ok(big.length > 3);
  none(big.filter((p, i) => big.some((q, j) => j < i && Math.hypot(p.x - q.x, p.z - q.z) < 3)), 'in one another');
});

test('a quay edge does not reach into a street', () => {
  const s = w.props.filter((p) => p.name === 'props/quay_edge').map(({ m: { elements: e } }) => ({ name: 'quay_edge', x: e[12] + e[8] * 1.62, z: e[14] + e[10] * 1.62 }));
  none(s.filter((p) => d.tarmacDepth(p.x, p.z) < 0.1), 'over the kerb');
});

test('/tp tokyo puts the car on the tarmac', () => {
  assert.ok(d.tarmacDepth(LANDMARKS.tokyo.x, LANDMARKS.tokyo.z) < -1.5);
});

test('tokyoSlide walks a front to the kerb, and out of the road', () => {
  const kerb = (x) => -x;                                    // tarmac from x = 0 on
  for (const from of [-9, -4, 2]) { const [x] = tokyoSlide(kerb, from - 3, 0, 1, 0, 3); assert.ok(-(x + 3) >= 0.5 && -(x + 3) < (from === -9 ? 4 : 1.7), `${from}: ${-(x + 3)}`); }
});
