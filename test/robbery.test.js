import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const { Holdup, Robbery, gunOn, HANDS_S, BAG_S, GRAB_S, REOPEN_S, TRIPS, tillWork, tillCue, handsAt, DARE_S, DRAW_S, WATCH_R, doorStep, indoorsAt } = await import('../src/game/robbery.js');
const { STORES, TILL, CLERK, CASES, HW, HD, DOOR, furniture, toWorld, toLocal } = await import('../src/world/stores.js');
const { elbowOf, towards } = await import('../src/world/officerHuman.js');
const { District } = await import('../src/world/district.js');
const { Vector3 } = await import('three/webgpu');

const meek = (...a) => { const h = new Holdup(...a); h.temper = 'meek'; return h; };
const run = (h, s, o) => { const ev = []; for (let t = 0; t < s; t += 0.05) ev.push(h.tick(0.05, o)); return ev; };
const atTill = { lx: TILL.x + 1, lz: TILL.z };

test('a gun held on the clerk fills the bag, and the bag is every note in the till', () => {
  const h = meek('market', 1), all = h.till;
  run(h, HANDS_S + BAG_S + 0.5, { threat: true, ...atTill });
  assert.equal(h.state, 'ready'); assert.equal(h.bag, all); assert.equal(h.till, 0); assert.equal(h.alarm, false);
  assert.equal(h.use(atTill.lx, atTill.lz), all);
  assert.ok(run(h, 6, atTill).some((e) => e.alarm), 'the alarm goes once you have it');
});
test('look away and the clerk hits the alarm; what was bagged goes back in the till', () => {
  const h = meek('market', 2), all = h.till;
  run(h, HANDS_S + 4, { threat: true, ...atTill });
  assert.ok(h.bag > 0 && h.bag < all);
  assert.ok(run(h, 4, atTill).some((e) => e.alarm));
  assert.equal(h.bag, 0); assert.equal(h.till, all);
  h.use(atTill.lx, atTill.lz);                              // and you can still empty it by hand
  assert.equal(run(h, GRAB_S + 0.2, atTill).find((e) => e.cash)?.cash, all);
});
test('walking off a grab stops it; a store reopens stocked; money is never made twice', () => {
  const h = meek('jewel', 3), c = CASES[0], worth = h.cases[0];
  h.use(c.x, c.z + 1); run(h, 0.4, { lx: 0, lz: 5 }); assert.equal(h.grab, null); assert.equal(h.cases[0], worth);
  h.use(c.x, c.z + 1); assert.equal(run(h, 1.3, { lx: c.x, lz: c.z + 1 }).find((e) => e.cash)?.cash, worth); assert.equal(h.cases[0], 0);
  assert.equal(h.use(c.x, c.z + 1.0), 0);
  run(h, REOPEN_S + 1, { inside: false }); assert.equal(h.state, 'calm'); assert.ok(h.cases[0] > 0 && !h.alarm);
});
test('the take is banked only once the police have lost you, and lost if they have not', () => {
  let wanted = 2, bank = 0; const store = { kind: 'market', block: 1, x: 0, z: 0, ca: 1, sa: 0, y: 0, yaw: (a) => a, bag: {}, name: 'S' };
  const stores = { pose() {}, list: [store], nearest: (x, z) => ({ store, d: Math.hypot(x, z) }), at: (x, z) => (Math.abs(x) < HW && Math.abs(z) < HD ? store : null) };
  const r = new Robbery(stores, { flash() {}, sound() {}, shatter() {}, alarm() {}, wanted: () => wanted, cash: (n) => { bank += n; } });
  r.loot = 500; const me = { x: 60, z: 0, yaw: 0, onFoot: true };
  r.update(0.1, me); assert.equal(bank, 0); wanted = 0; r.update(0.1, me); assert.equal(bank, 500); assert.equal(r.loot, 0);
  r.loot = 90; r.lose(); r.update(0.1, me); assert.equal(bank, 500);
});
test('a gun is on somebody only when it points at them', () => {
  assert.ok(gunOn(0, 0, 0, 5, 0)); assert.ok(gunOn(0, 0, Math.PI / 2, 0, -5)); assert.ok(!gunOn(0, 0, Math.PI, 5, 0)); assert.ok(!gunOn(0, 0, 0, 15, 0));
});
test('stores stand on free ground, off the road, with the door on the street and room to walk in', () => {
  const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url))));
  for (const s of STORES) {
    const b = d.blocks.find((q) => q.id === s.block), turn = [Math.PI, 0, Math.PI / 2, -Math.PI / 2][s.side], a = b.angle + turn;
    const c = Math.cos(b.angle), q = Math.sin(b.angle), p = { x: b.x + s.x * c - s.y * q, z: b.y + s.x * q + s.y * c, ca: Math.cos(a), sa: Math.sin(a) };
    for (const [lx, lz] of [[-HW, -HD], [HW, -HD], [-HW, HD], [HW, HD]]) assert.ok(d.tarmacDepth(...toWorld(p, lx, lz)) > 1, s.name + ' is on the road');
    assert.ok(d.tarmacDepth(...toWorld(p, 0, HD + 10)) < 0, s.name + ' does not face a street');
    for (const g of d.buildingsOf(b.id)) assert.ok(s.side < 2 ? !(g.x < s.x + HW && g.x + g.w > s.x - HW && g.y < s.y + HD && g.y + g.d > s.y - HD) : !(g.x < s.x + HD && g.x + g.w > s.x - HD && g.y < s.y + HW && g.y + g.d > s.y - HW), s.name + ' overlaps a building');
    const [bx, bz] = toLocal(p, ...toWorld(p, 2, -3)); assert.ok(Math.hypot(bx - 2, bz + 3) < 1e-9);
    // from the door to the counter, 0.45 m of body all the way
    for (let t = 0; t <= 1; t += 0.05) { const x = t * (TILL.x + 0.95), z = HD + (TILL.z - HD) * t; for (const f of furniture(s.kind)) assert.ok(Math.abs(x - f.x) > f.hw + 0.42 || Math.abs(z - f.z) > f.hd + 0.42, 'the way to the till is blocked'); }
  }
  assert.ok(CLERK.x < TILL.x - 0.8 && DOOR > 1);
});
test('arms: bones keep their length and the elbow hangs; aim is in the body frame', () => {
  const s = new Vector3(0, 1.4, 0.2), t = new Vector3(0.4, 1.35, 0), e = elbowOf(s, t, 0.26, 0.25, new Vector3(0, -1, 0));
  assert.ok(Math.abs(e.distanceTo(s) - 0.26) < 1e-6 && Math.abs(e.distanceTo(t) - 0.25) < 1e-6 && e.y < 1.35);
  for (const yaw of [0, 1, 2.5, -2]) assert.ok(towards(Math.cos(yaw), 0, -Math.sin(yaw), yaw).x > 0.999, 'a man at yaw looks along his yaw');
});
test('police are turned by the yaw that faces you, not a quarter turn off it', () => {
  for (const f of ['traffic', 'roadblock']) assert.doesNotMatch(readFileSync(new URL(`../src/game/${f}.js`, import.meta.url), 'utf8'), /rotation\.y = -\w+(\.\w+)? \+ Math\.PI \/ 2/);
});
test('the hands open the drawer, carry the notes to the bag, shut the drawer and run the zip, without a jump', () => {
  let last = null, trips = 0, had = false;
  for (let u = 0; u <= 1.0001; u += 0.002) {
    const w = tillWork(u), at = handsAt(w, -1);
    if (last) for (const k of ['cash', 'hold']) assert.ok(Math.hypot(...at[k].map((v, i) => v - last.at[k][i])) < 0.09, `the ${k} hand jumps at ${u}`);
    if (last) { assert.ok(w.fill >= last.w.fill && w.zip >= last.w.zip); if (w.fill > last.w.fill) { trips++; assert.ok(had, 'money out of an empty hand'); } }
    if (w.notes) assert.equal(w.drawer, 1); if (w.zip > 0) { assert.equal(w.drawer, 0); assert.equal(w.fill, 1); }
    had = w.notes; last = { w, at };
  }
  assert.equal(trips, TRIPS); assert.ok(last.w.zip > 0.999);
});
test('break off half way and you keep only the handfuls in the bag', () => {
  const h = meek('market', 5), all = h.till;
  h.use(atTill.lx, atTill.lz); run(h, GRAB_S * 0.5, atTill); const n = h.stop();
  assert.ok(n > 0 && n < all); assert.equal(h.till, all - n); assert.equal(h.grab, null);
});
test('a sly clerk presses the button only when you stand too far to see their hands', () => {
  for (const [d, rings] of [[WATCH_R + 1, true], [WATCH_R - 1, false]]) {
    const h = new Holdup('market', 7); h.temper = 'sly';
    const ev = run(h, HANDS_S + BAG_S * 0.6, { threat: true, lx: CLERK.x + d, lz: CLERK.z });
    assert.equal(ev.some((e) => e.alarm), rings); assert.equal(h.state, 'bagging', 'they go on bagging either way');
  }
});
test('a brave clerk draws when your gun drops, gives up if it comes back in time, and shoots if it does not', () => {
  const on = { threat: true, ...atTill }, off = { threat: false, ...atTill };
  const start = () => { const h = new Holdup('liquor', 9); h.temper = 'brave'; h.all = h.till; run(h, HANDS_S + 3, on); run(h, DARE_S + 0.1, off); assert.equal(h.state, 'armed'); return h; };
  let h = start(); assert.ok(run(h, 0.2, on).some((e) => e.say === 'drops')); assert.equal(h.temper, 'meek'); assert.equal(h.till + h.bag, h.all);
  h = start(); const n = run(h, DRAW_S + 3, off).filter((e) => e.shot).length; assert.ok(n >= 2 && n <= 4, `${n} shots`);
  h.kill(); assert.ok(!run(h, 3, off).some((e) => e.shot)); assert.equal(h.till, h.all); assert.ok(h.alarm);
});
test('officers come in by the door from every side, round the furniture, and out again', () => {
  for (const kind of ['market', 'liquor', 'jewel']) for (const [ox, oz] of [[0, 14], [12, 9], [-12, 0], [3, -9], [0, -8], [-9, -9]]) for (const out of [false, true]) {
    const goal = out ? [ox, oz] : [2.9, 3.2]; let x = out ? -3.4 : ox, z = out ? 3.3 : oz, steps = 0;
    for (; steps < 900; steps++) {
      const p = doorStep(x, z, ...goal); if (!p) break;
      const d = Math.hypot(p[0] - x, p[1] - z), px = x, pz = z; if (d > 0.01) { const k = Math.min(1, 0.09 / d); x += (p[0] - x) * k; z += (p[1] - z) * k; }
      if (Math.abs(x) < HW && Math.abs(z) < HD) [x, z] = indoorsAt(kind, x, z);
      if ((Math.abs(pz) < HD) !== (Math.abs(z) < HD) && Math.abs(x) < HW) assert.ok(Math.abs(x) < DOOR, `${kind}: through the wall at ${x.toFixed(1)}`);
      if ((Math.abs(px) < HW) !== (Math.abs(x) < HW)) assert.ok(Math.abs(z) > HD, `${kind}: through the side at ${z.toFixed(1)}`);
    }
    assert.ok(steps < 900, `${kind} from ${ox},${oz} ${out ? 'out' : 'in'}: stuck at ${x.toFixed(2)},${z.toFixed(2)}`);
  }
});
test('each thing the hands do is heard once', () => {
  const heard = []; let last = null;
  for (let u = 0; u <= 1; u += 0.004) { const w = tillWork(u), c = tillCue(last, w); if (c) heard.push(c); last = w; }
  assert.deepEqual(heard, ['open', ...Array(TRIPS).fill(['notes', 'drop']).flat(), 'shut', 'zip']);
});
