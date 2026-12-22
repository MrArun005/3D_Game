import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const { Customers, spots, route, free, slot, R, QUEUE } = await import('../src/game/customers.js');
const { Robbery, CROWD } = await import('../src/game/robbery.js');
const { TILL, HD, HW, toWorld } = await import('../src/world/stores.js');
const { StoreBody } = await import('../src/world/storePeople.js');
const { RailPeople } = await import('../src/world/railPeople.js');
const KINDS = ['market', 'liquor', 'jewel'], DOOR = [0, HD - 0.5];
const calm = { scared: false, inside: false, x: 0, z: 30, on: () => false };
/* the body's own speeding up and slowing down, as HumanMotion does it */
const run = (c, s, w = calm, each) => { for (let t = 0; t < s; t += 0.05) { c.update(0.05, w); for (const p of c.list) p.v += Math.max(-0.13, Math.min(p.state === 'run' ? 0.3 : 0.1, (p.want ?? 0) - p.v)); each?.(t); } };

test('every place to stand is free, and there is a way from the door to each, round the furniture', () => {
  for (const k of KINDS) {
    const list = spots(k); assert.ok(list.length >= 9, `${k}: ${list.length}`);
    for (const s of [...list, slot(0), slot(1), slot(2), slot(3)]) { assert.ok(free(k, s.x, s.z, 0.28), `${k}: stands in something at ${s.x}, ${s.z}`); const way = route(k, DOOR, [s.x, s.z]); assert.ok(way, `${k}: no way to ${s.x}, ${s.z}`); let a = DOOR; for (const b of way) { for (let t = 0; t <= 1; t += 0.05) assert.ok(free(k, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.2), `${k}: through the furniture`); a = b; } }
  }
});
test('ten minutes in a shop: they browse, queue in line, pay, leave and are replaced, and nobody stands in anybody', () => {
  for (const k of KINDS) {
    const c = new Customers(k, 5, CROWD[k]); let paid = 0, most = 0, close = 0, n = 0, out = 0; const states = new Set();
    run(c, 600, calm, () => { const q = c.queue; most = Math.max(most, q.length); for (const p of c.list) { states.add(p.state); if (p.bag && !p.was) paid++; p.was = p.bag; if (p.gone > 0) { out++; continue; } if (p.z < HD - 0.6) assert.ok(free(k, p.x, p.z, 0.16), `${k}: in the furniture at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
      for (const o of c.list) if (o !== p && !(o.gone > 0)) { n++; if (Math.hypot(o.x - p.x, o.z - p.z) < 0.4) close++; } } });
    assert.ok(['browse', 'queue', 'leave'].every((s) => states.has(s))); assert.ok(paid >= 5, `${k}: ${paid} paid`); assert.ok(most <= QUEUE + 1 && most >= 2, `${k}: queue of ${most}`); assert.ok(close / n < 0.02, `${k}: ${close} of ${n} in each other`); assert.ok(out > 0);
  }
});
test('a queue keeps its order and faces the till', () => {
  const c = new Customers('market', 3, 6); let seen = 0; run(c, 400, calm, () => { const q = c.queue; if (q.length < 2 || q.some((p) => p.path)) return; seen++; for (let i = 1; i < q.length; i++) assert.ok(q[i].q >= q[i - 1].q); const p = q[0]; if (p.pose === 'pick') { assert.ok(Math.cos(p.yaw) < -0.9, 'the one paying looks away from the clerk'); assert.ok(Math.hypot(p.x - TILL.x, p.z - TILL.z) < 1.2); } }); assert.ok(seen > 40);
});
test('a robbery: those with a clear way run out, the rest go down; under your sights hands go up; it passes', () => {
  let ran = 0, down = 0;
  for (let seed = 0; seed < 12; seed++) { const c = new Customers('market', seed, 6); run(c, 20); const me = { x: TILL.x + 1.2, z: TILL.z, inside: true, scared: true, on: () => false }, was = c.list.filter((p) => !p.gone).length; run(c, 6, me); const still = c.list.filter((p) => !(p.gone > 0)); ran += was - still.length; down += still.filter((p) => p.how === 'cower' && p.want === 0).length; assert.ok(still.every((p) => p.how || p.state === 'run')); }
  assert.ok(ran > 12 && down > 5, `${ran} ran, ${down} down`);
  const c = new Customers('market', 2, 6); run(c, 5); const door = { x: 0, z: HD - 1, inside: true, scared: true, on: (p) => p === c.list[0] }, first = c.list[0]; run(c, 4, door); assert.equal(first.pose, 'up'); assert.ok(c.list.every((p) => p.gone > 0 || p.how), 'ran past you in the door'); assert.ok(Math.cos(first.yaw - Math.atan2(-(door.z - first.z), door.x - first.x)) > 0.95);
  run(c, 90, calm); assert.ok(c.list.some((p) => !p.how && !(p.gone > 0))); assert.ok(!c.list.some((p) => p.how)); const d = new Customers('liquor', 1, 5); run(d, 3); d.list[1].down = true; run(d, 200); assert.equal(d.list[1].pose, 'fall');
});
test('the shop only fills with the bodies it is given, and gives them back', () => {
  const store = { kind: 'market', block: 311, x: 0, z: 0, ca: 1, sa: 0, y: 0, yaw: (a) => a, bag: {}, name: 'S' }, stores = { pose() {}, list: [store], nearest: (x, z) => ({ store, d: Math.hypot(x, z) }), at: (x, z) => (Math.abs(x) < HW && Math.abs(z) < HD ? store : null) };
  const r = new Robbery(stores, { flash() {}, sound() {}, shatter() {}, alarm() {}, wanted: () => 0, cash() {} }); let out = 0, most = 0; const asked = [];
  r.useBodies((role) => (out >= 4 ? null : (out++, most = Math.max(most, out), { act: (dt, p, pose, ax, az, w, v = 0) => { assert.ok(Number.isFinite(p.x) && Number.isFinite(ax) && (!w || w.cash.every(Number.isFinite))); return v; }, away() {}, kick() {} })), () => out--, (n) => { asked.push(n); return n; });
  const me = { x: 0, z: 20, yaw: 0, onFoot: true }; for (let i = 0; i < 2000; i++) r.update(0.05, me); assert.equal(r.shop.list.length, 3, 'three bodies came, three customers'); assert.equal(asked[0], CROWD.market); r.update(0.05, { ...me, z: 90 }); assert.equal(out, 0); assert.equal(asked.at(-1), 0);
});
test('the railway lends what it cannot be using, never more, and has it all back', () => {
  let live = new Set(), n = 0; const fleet = { ready: true, variants: [], spawn: () => { live.add(n); return n++; }, release: (i) => live.delete(i), hide() {} }, rail = { trains: [], places: {}, hooks: {} };
  const q = Object.create(RailPeople.prototype); Object.assign(q, { fleet, ids: [], free: [] }); for (let i = 0; i < 34; i++) { const id = fleet.spawn(); q.ids.push(id); q.free.push(id); } void rail;
  assert.equal(q.lend(4), 4); assert.equal(live.size, 30); assert.equal(q.lend(4), 4); assert.equal(q.lend(99), 14); assert.equal(live.size, 20); assert.equal(q.lend(0), 0); assert.equal(live.size, 34); assert.equal(q.ids.length, 34); assert.equal(new Set(q.free).size, 34);
});
test('a clerk who goes for the gun has one to go for', () => { const src = readFileSync(new URL('../src/world/storePeople.js', import.meta.url), 'utf8'); assert.match(src, /import \{ buildWeaponMesh \}/); assert.ok(StoreBody.prototype.away && toWorld); assert.ok(R < 0.4); });
