/* The lift bridge in the public edition (audit 3-01, 3-10): it is there, once,
   with its walls, and the car, the walker and the Halstead Mile get over it.
   Everything goes through what the city itself hands the player (nearbyBuildings,
   groundHeightAt), not through boxes built beside it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCity } from '../tools/sim/city.mjs';
import { Walker, Driver, depthIn } from '../tools/robot.mjs';
const { Navigation } = await import('../src/game/navigation.js');
const { drivingLine } = await import('../src/game/scenicRoute.js');

const near = (x, z) => x > 1500 && x < 2500 && z > 1900 && z < 3000 || x > 3300 && z > 2300;   // the bridge, and the race track (the tests that race on it)
const asked = [], { FileLoader } = await import('three'), own = FileLoader.prototype.load;
FileLoader.prototype.load = function (url, ...a) { if (/landmark|vendor|characters/.test(url)) asked.push(url); return own.call(this, url, ...a); };
const { InstanceBatch } = await import('../src/world/catalogue.js'), put = [], add = InstanceBatch.prototype.add;
InstanceBatch.prototype.add = function (name, m, ...r) { const e = (m.isMatrix4 ? m : m.matrix).elements; put.push([name, e[12], e[14]]); return add.call(this, name, m, ...r); };
const city = await buildCity({ full: true, hosted: true, near }), D = city.district, S = D.liftSystem;
const L = Math.hypot(S.b[0] - S.a[0], S.b[1] - S.a[1]), ux = (S.b[0] - S.a[0]) / L, uz = (S.b[1] - S.a[1]) / L, half = S.width / 2;
const at = (t, o) => [S.a[0] + ux * t - uz * o, S.a[1] + uz * t + ux * o], tOf = (x, z) => (x - S.a[0]) * ux + (z - S.a[1]) * uz, oOf = (x, z) => -(x - S.a[0]) * uz + (z - S.a[1]) * ux;
const [g0, g1, skew] = S.gaps[0], inGap = (t, side, pad = 0) => t > g0 + skew * side - pad && t < g1 + skew * side + pad;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

test('main.js gives the public edition the bridge, and the bridge alone', () => {
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /landmarks = RACE_MODE \? null : new Landmarks\([^;]*bridgeOnly: HOSTED/);
  assert.equal(city.landmarks.picks.length, 0); assert.equal(city.landmarks.placed.length, 0); assert.deepEqual(asked, [], 'no model file is asked for');
});

test('one bridge in either edition, in four draws', async () => {
  const { Landmarks } = await import('../src/world/landmarks.js'), THREE = city.THREE;
  for (const bridgeOnly of [true, false]) {
    const scene = new THREE.Scene(), world = {}; const info = console.info; console.info = () => {};
    try { new Landmarks(scene, { liftSystem: S, blocks: [] }, world, { bridgeOnly, list: [] }); } finally { console.info = info; }
    const names = scene.children.map((c) => c.name), steel = names.filter((n) => /lift/i.test(n));
    assert.deepEqual(steel.sort(), ['liftbridge_concrete', 'liftbridge_dark', 'liftbridge_emit', 'liftbridge_metal']);
    if (bridgeOnly) assert.equal(names.length, 4, names.join());
    assert.ok(world.extraSolids.length > 80 && world.heroLightsByChunk.get('landmarks').length > 5);
  }
});

test('walls: at most 11 of 150 places along the edge are open, and each is DOCK ROAD\'s', () => {
  let open = 0, n = 0;
  for (let t = 5; t < L - 5; t += 5) for (const side of [-1, 1]) {
    let hit = false; for (let o = half - 14; o < half + 3 && !hit; o += 0.5) { const [x, z] = at(t, side * o); hit = city.world.nearbyBuildings(x, z).some((b) => depthIn(b, x, z) > -0.8); }
    n++; if (!hit) { open++; assert.ok(inGap(t, side, 1), `open at ${t} m, side ${side}`); }
  }
  assert.equal(n, 150); assert.ok(open > 0 && open <= 11, `${open} open`);
});

test('nothing but the bridge\'s own walls stands on its deck', () => {
  // (its walls' inner face is 0.53 m in from the edge; DOCK ROAD's pavement rail ends 0.45 m past that, clear of both carriageways)
  for (const b of new Set([...city.world.solidsByChunk.values()].flat())) {
    if (b.landmark) continue;
    const c = Math.cos(b.angle), s = Math.sin(b.angle);
    for (const [u, v] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 0]]) { const x = b.x + c * b.hw * u - s * b.hd * v, z = b.z + s * b.hw * u + c * b.hd * v; assert.ok(!(tOf(x, z) > 2 && tOf(x, z) < L - 2 && Math.abs(oOf(x, z)) < half - 1.05), `a box ${tOf(x, z).toFixed(1)} m along, ${oOf(x, z).toFixed(1)} across`); }
  }
});

test('its lamps are its own: the city hangs none in the air beside the parapet, near or far, and stands them again behind the bridge', async () => {
  const { farLampHeads } = await import('../src/world/dressing.js'), kit = /lamp|street_sign|banner|meter|bin$|post_box/, on = (x, z, out = 3) => tOf(x, z) > 0 && tOf(x, z) < L && Math.abs(oOf(x, z)) < half + out;
  const lamps = city.world.heroLightsByChunk.get('landmarks').filter((l) => Math.abs(oOf(l.x, l.z)) < half && Math.abs(oOf(l.x, l.z)) > 5); assert.equal(lamps.length, 15);
  const row = lamps.map((l) => [tOf(l.x, l.z), Math.sign(oOf(l.x, l.z))]).sort((p, q) => p[0] - q[0]);                                                  // one row, 22 m apart, side by side; DOCK ROAD's opening is the one gap
  row.slice(1).forEach(([t, s], i) => { const d = t - row[i][0]; assert.ok(Math.abs(d - 22) < 0.1 && s === -row[i][1] || Math.abs(d - 44) < 0.1 && inGap(t - 22, -s, 4), `lamp at ${t | 0} m, ${d.toFixed(1)} m on`); });
  for (const l of lamps) { const P = city.world.poolsByChunk.get(`${Math.floor(l.x / 256)},${Math.floor(l.z / 256)}`); assert.ok(l.deck && P?.at.some(([x, z]) => Math.hypot(x - l.x, z - l.z) < 0.1), `no light on the road under the lamp at ${tOf(l.x, l.z) | 0} m`); }
  assert.deepEqual(put.filter(([n, x, z]) => kit.test(n) && on(x, z)).map(([n, x, z]) => `${n} ${tOf(x, z) | 0} m, ${oOf(x, z).toFixed(1)} across`), []);
  const far = farLampHeads(D); assert.deepEqual(far.filter((h) => on(h.x, h.z)).map((h) => tOf(h.x, h.z) | 0), []);
  for (const l of [put.filter(([n]) => /lamp_arterial/.test(n)).map(([, x, z]) => ({ x, z })), far]) assert.ok(l.some((h) => tOf(h.x, h.z) < 0 && tOf(h.x, h.z) > -45 && Math.abs(oOf(h.x, h.z)) < half + 3), 'the road up to it keeps its lamps');
});

test('every lamp the bridge builder hangs, in the whole bay, stands on a wall it built or behind the race track\'s rail: none in a lane, none on the lift deck', async () => {
  const { farLampHeads } = await import('../src/world/dressing.js'), { buildSpan, overLiftDeck } = await import('../src/world/spans.js'); let n = 0; const bad = [];
  for (const s of D.segments) {
    const r = buildSpan(s, D), l = Math.hypot(s.bx - s.ax, s.bz - s.az), nx = -(s.bz - s.az) / l, nz = (s.bx - s.ax) / l;
    for (const p of r.lamps) { n++; const sd = Math.sign((p.x - s.ax) * nx + (p.z - s.az) * nz), x = p.x + nx * sd * 1.1, z = p.z + nz * sd * 1.1; if (overLiftDeck(D, x, z, 3) || !D.isRacewayLand(x, z) && !r.solids.some((b) => depthIn(b, x, z) > -0.3)) bad.push(`${s.cls} ${x | 0},${z | 0}`);
      if (farLampHeads(D, null, [s]).some((h) => Math.hypot(h.x - p.x, h.z - p.z) < 5)) bad.push(`beside a street lamp: ${s.cls} ${x | 0},${z | 0}`); }
  }
  assert.ok(n > 150, `${n} lamps`); assert.deepEqual(bad, []);
});

test('the race track keeps its room: its lamps stand behind the guard rail, clear of every lane, and nothing there stops a car that slides off', async () => {
  const { buildSpan } = await import('../src/world/spans.js'), all = D.segments.map((s) => [s, buildSpan(s, D)]), land = (p) => D.isRacewayLand(p.x, p.z); let n = 0;
  for (const [s, r] of all) { const l = Math.hypot(s.bx - s.ax, s.bz - s.az), nx = -(s.bz - s.az) / l, nz = (s.bx - s.ax) / l; for (const p of r.lamps.filter(land)) { n++; const sd = Math.sign((p.x - s.ax) * nx + (p.z - s.az) * nz); assert.ok(D.tarmacDepth(p.x + nx * sd * 1.1, p.z + nz * sd * 1.1) >= 2.5, `${p.x | 0},${p.z | 0}`); } }
  assert.ok(n > 25, `${n} lamps`); assert.deepEqual(all.flatMap(([, r]) => r.solids).filter((b) => land(b) && b.hw < 0.5), []);
});

test('at race speed along the edge of every section of the race track, on it, half off it and past it, both ways: nothing stops the car', () => {
  const track = D.segments.filter((s) => s.half === 9 && D.isRacewayLand(s.ax, s.az) && D.isRacewayLand(s.bx, s.bz)), bad = []; let round = 0;
  // The street lamps of the road past the south curve (tag 'prop') tear off at this speed (world/breakables.js): the Driver has no Debris, so they are left out here.
  const world = Object.create(city.world, { nearbyParked: { value: (...a) => city.world.nearbyParked(...a).filter((p) => p.tag !== 'prop') } }), raced = { ...city, world };
  for (const s of track) {
    const l = Math.hypot(s.bx - s.ax, s.bz - s.az), dx = (s.bx - s.ax) / l, dz = (s.bz - s.az) / l; round += l;
    for (const way of [1, -1]) for (const off of [-10, -9, -8.5, 8.5, 9, 10]) {
      const d = new Driver(raced), c = d.car, x = way > 0 ? s.ax : s.bx, z = way > 0 ? s.az : s.bz;
      d.put(x - dz * off - dx * way * 5, z + dx * off - dz * way * 5, Math.atan2(-dz * way, dx * way)); c.vx = dx * way * 50; c.vz = dz * way * 50; let was = 50;
      for (let i = 0; i < 90; i++) { d.step({ throttle: 1, brake: 0, steer: 0 }); const v = Math.hypot(c.vx, c.vz); if (was - v > 4) { bad.push(`${x | 0},${z | 0} at ${off} m: ${was * 3.6 | 0} -> ${v * 3.6 | 0} km/h`); break; } was = v; if ((c.x - x) * dx * way + (c.z - z) * dz * way > l + 10) break; }
    }
  }
assert.ok(round > 1200, `${round | 0} m of track`); assert.deepEqual(bad.slice(0, 12), [], `${bad.length} stops`);
});

test('one railing along the deck: no other wall runs within 2 m outside it on dry ground', () => {
  for (const b of new Set([...city.world.solidsByChunk.values()].flat())) { if (b.landmark || !b.hw) continue; const t = tOf(b.x, b.z), o = Math.abs(oOf(b.x, b.z)); assert.ok(!(t > 2 && t < L - 2 && o < half + 2 && ![-2, 0, 2].some((k) => D.inOpenWater(b.x + uz * k, b.z - ux * k))), `a wall ${t | 0} m along, ${(o - half).toFixed(1)} m outside`); }
});

/** Hold a line with the real car; what it reports, how far it came. */
const drive = (pts, kmh, seconds) => {
  const d = new Driver(city), c = d.car, v = kmh / 3.6; d.put(pts[0][0], pts[0][1], Math.atan2(-(pts[1][1] - pts[0][1]), pts[1][0] - pts[0][0])); let i = 1, wrong = null;
  for (let f = 0; f < seconds * 60 && i < pts.length && !wrong; f++) {
    while (i < pts.length && Math.hypot(pts[i][0] - c.x, pts[i][1] - c.z) < 9) i++;
    if (i === pts.length) break;
    const e = wrap(Math.atan2(-(pts[i][1] - c.z), pts[i][0] - c.x) - c.yaw), s = Math.hypot(c.vx, c.vz);
    wrong = d.step({ throttle: s < v ? 0.7 : 0, brake: s > v + 3 ? 0.5 : 0, steer: Math.max(-1, Math.min(1, e * 2)) });
  }
  return { left: pts.length - i, wrong, x: c.x, z: c.z };
};
const line = (o, t0, t1) => { const n = Math.ceil(Math.abs(t1 - t0) / 12), p = []; for (let i = 0; i <= n; i++) p.push(at(t0 + (t1 - t0) * i / n, o)); return p; };

test('the car goes over it in every lane, both ways, slow and fast', () => {
  for (const o of [-19, -14, -6, 0, 6, 14, 19]) for (const way of [0, 1]) for (const kmh of [30, 90]) {
    const r = drive(way ? line(o, L - 4, 4) : line(o, 4, L - 4), kmh, 70); assert.deepEqual([r.left, r.wrong], [0, null], `lane ${o}, way ${way}, ${kmh} km/h: ${JSON.stringify(r)}`);
  }
});

test('and does not leave it sideways', () => {
  for (const side of [-1, 1]) for (let t = 12; t < L - 30; t += 14) for (const kmh of [30, 90]) {
    if (inGap(t, side, 45)) continue;                                                    // towards DOCK ROAD's opening it may leave: that is a road
    const d = new Driver(city), [x, z] = at(t, side * (half - 9)), c = d.car; d.put(x, z, Math.atan2(-uz, ux) - side * 0.45); c.vx = Math.cos(c.yaw) * kmh / 3.6; c.vz = -Math.sin(c.yaw) * kmh / 3.6;
    for (let f = 0; f < 150; f++) { const w = d.step({ throttle: 0.7, brake: 0, steer: 0 }), q = tOf(c.x, c.z); if (q > L - 4 || q < 4 || inGap(q, side, 3)) break; assert.equal(w, null, `${w} at ${q | 0} m, side ${side}, from ${t}`); assert.ok(Math.abs(oOf(c.x, c.z)) < half, `over the side at ${q | 0} m`); }
  }
});

test('on foot: end to end along both walls and down the middle, and the walls hold', () => {
  const w = new Walker(city), go = (yaw, n, stop) => { for (let i = 0; i < n; i++) { const f = w.step({ throttle: 1, hold: true }, yaw); assert.equal(f, null, `${f} at ${tOf(w.me.x, w.me.z) | 0} m, ${oOf(w.me.x, w.me.z).toFixed(1)} across`); assert.ok(!w.me.swimming); if (stop?.()) return true; } return false; };
  const along = Math.atan2(-uz, ux);
  for (const o of [-half + 1.2, 0, half - 1.2]) { w.put(...at(3, o), along); assert.ok(go(along, 60 * 110, () => tOf(w.me.x, w.me.z) > L - 3), `stopped at ${tOf(w.me.x, w.me.z).toFixed(0)} m, ${o.toFixed(1)} across`); }
  for (const side of [-1, 1]) for (let t = 10; t < L - 10; t += 10) { if (inGap(t, side, 4)) continue; w.put(...at(t, side * (half - 5)), 0); go(along - side * Math.PI / 2, 120); assert.ok(Math.abs(oOf(w.me.x, w.me.z)) < half, `through the wall at ${t} m`); }
});

test('the span is down and stays down: nothing in the game raises it', () => {
  const main = readFileSync(new URL('../src/world/landmarks.js', import.meta.url), 'utf8'); assert.ok(!/lift:\s/.test(main.slice(main.indexOf('buildLiftBridge(sys'), main.indexOf('buildLiftBridge(sys') + 200)));
  for (let t = L / 2 - 36; t <= L / 2 + 36; t += 4) for (const o of [-15, 0, 15]) assert.ok(Math.abs(city.groundHeightAt(...at(t, o), 5) - S.deckY) < 0.02);
});

test('the Halstead Mile crosses it, and comes back over it to DOCK ROAD', () => {
  const mile = drivingLine(new Navigation(D)).map((p) => [p.x, p.z]), end = mile.findIndex((p) => tOf(...p) > L - 2 && tOf(...p) < L + 2 && Math.abs(oOf(...p)) < half);
  assert.ok(end > 3 && tOf(...mile[end - 3]) < 0, 'the route runs the whole deck');            // its mark THE DECK is the far end; there it turns round
  const dense = (l) => { const o = [l[0]]; for (const q of l.slice(1)) { const p = o.at(-1), n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 12); for (let i = 1; i <= n; i++) o.push([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]); } return o; };
  for (const leg of [mile.slice(end - 3, end + 1), mile.slice(end, end + 7)]) { const r = drive(dense(leg), 45, 90); assert.deepEqual([r.left, r.wrong], [0, null], JSON.stringify(r)); }
});
