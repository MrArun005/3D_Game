import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bootWorld, THREE } from '../tools/inspect-world.mjs';
const { InstanceBatch, Catalogue } = await import('../src/world/catalogue.js');
const { Forest } = await import('../src/world/forest.js');
const { playerNow, boardForFilm, backFromFilm } = await import('../src/game/player.js');
const { Debris, BREAK_CLASS } = await import('../src/world/breakables.js');
const { resolveObstacles } = await import('../src/vehicle/collision.js');
const { OnFoot, makeSolver } = await import('../src/game/onfoot.js');
const { TokyoRail } = await import('../src/world/tokyoRail.js');
const { HelicopterVehicle } = await import('../src/game/flight.js');
const drawnBy = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9).fill(1), 3)));
InstanceBatch.prototype.emit = async function () { if (this.trackNames) for (const [name, l] of this.buckets) if (this.trackNames.has(name)) for (const p of l) this.tracked.push({ name, matrix: p.isMatrix4 ? p : p.matrix, ranges: [{ mesh: drawnBy, start: 0, count: 3 }] }); return null; }; Forest.prototype.add = () => {};      // what stands and what stops you, not what is drawn

const { world: w, district } = await bootWorld({ full: true, landmarks: false });      // the whole bay, as the public edition plays it
w.radius = 1;                                                                          // every preset below High
const car = { x: 2354, z: 1408, yaw: 0, vx: 0, vz: 0, speed: 0 };
const cell = (x, z) => `${Math.floor(x / 256)},${Math.floor(z / 256)}`;
const stream = (foot, vehicle = car, rail = null) => { const p = playerNow(foot, vehicle, rail); w.update(p.x, p.z, p.vx || 0, p.vz || 0); };      // main.js, the frame
const from = (x, z) => { w.primed = false; w.update(x, z, 0, 0); };
const known = (k) => w.chunks.has(k) || w.pending.has(k);
const walker = (x, z) => { const m = new OnFoot({ add() {} }); m.character = { ready: false, show() {}, update() {} }; m.active = true; m.x = x; m.z = z; return m; };

test('on foot 700 m from the car your street is there within 20 s, and its walls stop you', () => {
  from(car.x, car.z);
  const at = [2700, 2100], me = walker(...at); assert.ok(Math.hypot(at[0] - car.x, at[1] - car.z) > 700);
  assert.ok(!w.chunks.has(cell(...at)) && !w.nearbyBuildings(...at).length, 'not there while it follows the car');
  for (let i = 0; i < 1200; i++) stream(me);
  assert.ok(w.chunks.has(cell(...at)), 'the block you stand in'); const walls = w.nearbyBuildings(...at).filter((b) => !(b.baseY > 1)); assert.ok(walls.length > 5, `${walls.length} walls`);
  assert.equal(w.chunks.size, 9, 'as many blocks as when you drive'); assert.ok(!w.chunks.has(cell(car.x, car.z)));
  // run at the longest wall from four metres off, for four seconds: you never get across its line
  const b = walls.reduce((p, q) => (Math.max(q.hw, q.hd) > Math.max(p.hw, p.hd) ? q : p)), n = b.angle + (b.hw > b.hd ? Math.PI / 2 : 0), side = (x, z) => (x - b.x) * Math.cos(n) + (z - b.z) * Math.sin(n), off = Math.min(b.hw, b.hd) + 4;
  const solid = makeSolver(() => [b], () => []); assert.ok(Math.max(b.hw, b.hd) > 8); me.x = b.x + Math.cos(n) * off; me.z = b.z + Math.sin(n) * off; me.camYaw = Math.atan2(-(b.z - me.z), b.x - me.x);
  for (let i = 0; i < 240; i++) { me.update({ throttle: 1 }, 1 / 60, null, solid, () => 0); assert.ok(side(me.x, me.z) > 0, 'through the wall'); } assert.ok(side(me.x, me.z) < off - 2, 'you did run at it');
  // and back at the car: its street again
  me.x = car.x; me.z = car.z; for (let i = 0; i < 1200; i++) stream(me);
  assert.ok(w.chunks.has(cell(car.x, car.z)) && w.nearbyBuildings(car.x, car.z).length > 5);
});

test('on a bicycle at 8 m/s the next row of blocks is asked for before you cross the line', () => {
  for (const s of [1, -1]) {
    const me = walker(s > 0 ? 2500 : 2620, 1700); me.vx = 8 * s; me.speed = 8; from(me.x, me.z);
    const ix = Math.floor(me.x / 256), next = `${ix + 2 * s},6`; assert.ok(!known(next));
    let asked = null; const line = s > 0 ? (ix + 1) * 256 : ix * 256;
    while ((line - me.x) * s > 0) { me.x += me.vx / 60; stream(me); if (asked === null && known(next)) asked = (line - me.x) * s; }
    assert.ok(asked > 15, `asked ${asked} m before the line`);
  }
});

test('aboard a train you go as fast as the train, both ways, sitting or not, and the block ahead is asked for', () => {
  const rail = new TokyoRail({ add() {} }, Object.create(district), {});
  for (const id of ['local', 'metro']) for (const dir of [1, -1]) {
    const t = rail.by[id]; let k = 0; for (let c = 0; c < t.table.T; c += 0.5) { const n = t.table.at(c); if (n.dir === dir && Math.abs(n.v) > 20) { k = c; break; } } assert.ok(k);
    t.clock = k; const me = walker(0, 0); me.camYaw = 0; rail.at = null; rail.update(0.02, 0, 0, me);
    rail.ride = t; rail.car = 1; rail.at = 'car'; me.x = t.poses[1].x; me.z = t.poses[1].z; me.y = t.poses[1].y + 1;
    from(me.x, me.z); let crossed = 0, was = cell(me.x, me.z);
    for (let i = 0; i < 60 * 20 && Math.abs(t.now.v) > 15; i++) {
      const x = me.x, z = me.z; rail.update(1 / 60, me.x, me.z, me); const p = playerNow(me, car, rail);
      assert.ok(Math.hypot((me.x - x) * 60 - p.vx, (me.z - z) * 60 - p.vz) < 1.2, `${id} ${dir}: moved ${((me.x - x) * 60).toFixed(1)}, ${((me.z - z) * 60).toFixed(1)}, said ${p.vx.toFixed(1)}, ${p.vz.toFixed(1)}`);
      const now = cell(me.x, me.z); if (now !== was) { crossed++; const [a, b] = was.split(',').map(Number), [c, d] = now.split(',').map(Number), on = `${c + (c - a)},${d + (d - b)}`; assert.ok(known(on), `${id} ${dir}: ${on} not asked for at ${now}`); was = now; }
      stream(me, car, rail);
    }
    assert.ok(crossed >= 1, `${id} ${dir} crossed ${crossed}`); rail.at = null;
  }
});

test('in a vehicle the answer is that vehicle itself, and the helicopter asks for the block ahead', () => {
  const foot = { active: false, x: 1, z: 2 }, rail = { at: 'car', ride: null };
  for (const v of [car, { type: 'tank', x: 5, z: 6, vx: 1, vz: 2 }]) assert.equal(playerNow(foot, v, rail), v);
  const h = new HelicopterVehicle(new THREE.Scene(), w, { x: 2500, y: 60, z: 1700, yaw: 0, running: true }); h.vx = 30; h.vz = 0; from(h.x, h.z);
  assert.equal(playerNow(foot, h, null), h); let asked = false;
  while (h.x < 2560) { h.x += h.vx / 60; stream(foot, h); asked ||= known('11,6') && h.x < 2560; } assert.ok(asked);
});

test('a film or F9 started on foot 770 m off: the city is where it films, and yours again afterwards, seat and train kept', () => {
  const me = walker(2700, 2100), rail = { at: 'car', ride: { poses: [{ c: 1, s: 0 }], now: { v: 20 } }, car: 0 }, shown = []; me.character.show = (on) => shown.push(on); me.character.ready = true; me.sit = { seat: 3 }; from(me.x, me.z); for (let i = 0; i < 300; i++) stream(me);
  const was = boardForFilm(me, rail); assert.equal(playerNow(me, car, rail), car, 'the car itself: traffic, lamps and sky ask the same question'); assert.equal(rail.at, null); assert.deepEqual(shown, [false]);
  assert.ok(!w.chunks.has(cell(car.x, car.z))); w.bring(car.x, car.z); stream(me, car, rail); assert.equal(w.chunks.size, 9); assert.ok(w.chunks.has(cell(car.x, car.z)) && w.nearbyBuildings(car.x, car.z).length > 5, 'the street it films');
  assert.ok(backFromFilm(me, was, rail)); assert.ok(me.active && me.camSnap && rail.at === 'car' && me.sit.seat === 3 && me.x === 2700 && me.z === 2100); assert.deepEqual(shown, [false, true]); rail.at = null;
  w.bring(me.x, me.z); stream(me, car, rail); assert.equal(w.chunks.size, 9); assert.ok(w.primed && w.chunks.has(cell(2700, 2100)) && w.nearbyBuildings(2700, 2100).length > 5, 'your street');
  assert.equal(boardForFilm({ active: false }, rail), null); assert.equal(backFromFilm({ active: false }, null), false, 'started at the wheel you stay there');
  const hospital = walker(1, 2), h = boardForFilm(hospital); hospital.active = true; hospital.x = 50; assert.equal(backFromFilm(hospital, h), false);
});

test('what you knocked down and parked on stays down when its block comes back; without the car it stands again', async () => {
  const d = new Debris(new THREE.Scene()), rest = () => new Promise((r) => setTimeout(r, 0)); d.catalogue = { fetchLevel: async () => null };
  w.onBreakables = (k, t, s, p) => d.registerChunk(k, t, s, p); w.onBreakablesGone = (k) => d.dropChunk(k); w.onSolids = (k, s) => d.solidsBack?.(k, s); d.onGone = (x, z) => w.things.gone(x, z);
  const sedan = { x: 0, z: 0, yaw: 0.4, vx: 0, vz: 0, speed: 0 }; d.standing = () => [sedan];
  const settle = async (x, z) => { from(x, z); for (let i = 0; i < 600; i++) w.update(x, z, 0, 0); await rest(); }, all = () => [...d.byChunk.values()].flat(), sameAs = (e) => all().find((q) => q.name === e.name && Math.hypot(q.x - e.x, q.z - e.z) < 0.05);
  const home = [1100, 1290]; await settle(...home); const kinds = new Map(); for (const e of all()) if (e.y < 0.6 && !kinds.has(e.name) && Math.hypot(e.x - home[0], e.z - home[1]) < 380) kinds.set(e.name, e);
  for (const n of ['props/lamp_local', 'props/hydrant', 'props/street_sign', 'props/bin']) assert.ok(kinds.has(n), n); assert.ok(kinds.size >= 16, [...kinds.keys()].join(' '));
  const log = console.info; console.info = () => {}; try {
  for (const [name, e] of kinds) {
    await settle(...home); const own = () => w.nearbyParked(e.x, e.z, []).filter((s) => s.tag === 'prop' && Math.hypot(s.x - e.x, s.z - e.z) < 0.6), foot = () => w.things.near(e.x, e.z, 0.8).filter((b) => b.thing === name && Math.hypot(b.x - e.x, b.z - e.z) < 0.8).length;
    const now = sameAs(e), stood = [own().length, foot()]; assert.ok(!now.broken); d.breakNear(e.x, e.z, 0.05, null, 14); assert.ok(now.broken); const lying = [own().length, foot()];
    sedan.x = e.x + 0.9; sedan.z = e.z + 0.3; await settle(3300, 700); assert.ok(!sameAs(e), 'its block is gone');
    from(...home); let early = 0; for (let i = 0; i < 600; i++) { w.update(...home, 0, 0); early = Math.max(early, own().length); }      // the props land later than the solids: no car may meet one in between
    await rest(); const back = sameAs(e); assert.ok(back?.broken, `${name} stands up inside the car`); assert.deepEqual([own().length, foot()], lying, name); assert.ok(early <= lying[0], `${name}: solid before it was taken away`);
    const x = sedan.x, z = sedan.z; if (!lying[0]) resolveObstacles(sedan, own()); assert.ok(sedan.x === x && sedan.z === z, `${name} pushes the car`);
    sedan.x += 40; await settle(3300, 700); await settle(...home); assert.ok(!sameAs(e).broken, `${name} stands again`); assert.deepEqual([own().length, foot()], stood, name);
  } } finally { console.info = log; }
  assert.equal(d.down.size, 0, 'nothing kept that is not lying there'); assert.equal(d.active.length, 0);
});

test('WebGL draws the kit as instances: a felled lamp is not drawn again when its block goes far and comes near', () => {
  const d = new Debris(new THREE.Scene()), seen = new Map(), batch = { setVisibleAt: (id, on) => seen.set(id, on) }, list = [{ batch, id: 1 }, { batch, id: 2 }], show = (on) => Catalogue.prototype.setBatchedVisible(list, on); d.catalogue = { fetchLevel: async () => null };
  d.registerChunk('0,0', [{ name: 'props/lamp_local', matrix: new THREE.Matrix4().makeTranslation(5, 0, 5), ranges: [], instances: [list[0]] }], []);
  const log = console.info; console.info = () => {}; try { d.breakNear(5, 5, 0.5, null, 14); } finally { console.info = log; }
  show(false); show(true); assert.deepEqual([...seen], [[1, false], [2, true]]);
  assert.match(readFileSync(new URL('../src/world/catalogue.js', import.meta.url), 'utf8'), /const one = \{ batch: b\.mesh, id \}; list\.push\(one\);[\s\S]{0,120}instances\.push\(one\)/, 'one record, known to both');
});

test('main.js gives the city, the sky, the light, the rain and the far traffic that one answer', () => {
  const s = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const line of ['const you = film ? car : playerNow(onFoot, currentVehicle, rail);', 'dome.position.set(you.x, 0, you.z);', 'player: you, dome', 'weather.update(camera, you, dt)', 'farTraffic?.update(dt, you.x, you.z,', 'camera.position.x : you.x;', 'camera.position.z : you.z;', '0 : (you.vx || 0);', '0 : (you.vz || 0);', 'world.update(streamX, streamZ, streamVx, streamVz);']) assert.equal(s.split(line).length, 2, line);
  for (const m of s.matchAll(/^.*world\??\.update\??\.?\((car\.x|x), .*$/gm)) assert.ok(m[0].includes('if (!onFoot.active)') || (m.index > s.indexOf('async function startFilm') && m.index < s.indexOf('async function stopFilm')) || m.index < s.indexOf('Halstead Bay loaded'), m[0]);      // a jump of the car's never takes your blocks away
});
