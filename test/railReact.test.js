import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const P = await import('../src/world/railPlan.js');
const { District } = await import('../src/world/district.js');
const { TokyoRail } = await import('../src/world/tokyoRail.js');
const { RailPeople } = await import('../src/world/railPeople.js');
const { RailEntry, RideTrail, Entries, KNOWN_S, COME_UP } = await import('../src/game/railPolice.js');
const { scaredArms } = await import('../src/world/scaredArms.js');
const { evasionDecay } = await import('../src/game/policeAi.js');
const { Traffic } = await import('../src/game/traffic.js');
const { KERB_H } = await import('../src/world/metrics.js');
const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url), 'utf8')));

/* the railway with people on it, without a picture; the police and staff in uniform are stand-ins */
function scene(k = 'el', u = 70, v = -2.5) {
  const law = { stars: 0, cold: 99, gun: false, aiming: false }, log = [], posed = new Map(); let n = 0;
  const rail = new TokyoRail({ add() {} }, Object.create(d), {}, { law: { you: () => law, seen: () => log.push('seen'), bust: () => log.push('bust'), say: (t) => log.push(t), fire: () => log.push('fire'), fireFrom: () => 3 } });
  const fleet = { ready: true, variants: [], spawn: () => n++, release() {}, hide: (i) => posed.delete(i), setPose: (i, x, y, z, a, clip, t, b, tb, k2) => { assert.ok([x, y, z, a].every(Number.isFinite)); posed.set(i, { ...posed.get(i), clip, b, k: k2 }); }, setLook() {}, setHands() {}, dress() {}, setHook: (i, f) => { posed.set(i, { ...posed.get(i), hook: f }); } };
  const q = new RailPeople(rail, { fleet, scene: { add() {} } }); rail.people = q; const posts = q.posts; q.posts = [];
  const me = { active: true, x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: 0, camYaw: 0, isGrounded: true };
  const put = (a, b, at = k) => { rail.at = at; [me.x, me.z] = P.out(rail.places[at].frame, a, b); me.y = rail.places[at].floor(a, b); }; put(u, v);
  const run = (s, dt = 0.05, each) => { for (let t = 0; t < s; t += dt) { rail.update(dt, me.x, me.z, me); each?.(); } };
  const crew = (p) => { p.crew = { act: (dt, pos, pose, ax, az, w, s = 0) => { p.does = pose; return s; }, duty: (dt, pos, s) => { p.does = 'duty'; return s; }, disarm() {}, kick() {}, giveBack() {}, root: { removeFromParent() {} }, post: p }; return p; };
  return { rail, q, me, law, log, posed, put, run, posts, crew, look: (a, b) => { const [x, z] = P.out(rail.places[rail.at].frame, a, b); me.camYaw = Math.atan2(-(z - me.z), x - me.x); }, here: () => q.folk.filter((p) => p.place === k && p.edge && !p.path && p.body >= 0) };
}

test('nobody minds a player who minds their own business; a gun on them puts hands up, facing it, and it passes', () => {
  const s = scene(); s.run(3); const calm = s.q.folk.filter((p) => p.fear).length; assert.equal(calm, 0);
  const p = s.here().sort((a, b) => Math.abs(a.x - 70) - Math.abs(b.x - 70))[0]; s.put(p.x + 5, p.z - 0.4); s.look(p.x, p.z); s.run(1); assert.ok(!p.fear, 'afraid of a gun nobody raised');
  s.law.gun = s.law.aiming = true; s.run(1); assert.equal(p.how, 'up'); assert.ok(p.scared > 0.9); assert.ok(s.posed.get(p.body).hook, 'the hands'); const at = [p.x, p.z]; s.run(2); assert.deepEqual([p.x, p.z], at, 'walked off with their hands up');
  assert.ok(Math.abs(Math.atan2(Math.sin(p.face), Math.cos(p.face))) < 0.3, 'faces you');
  s.law.gun = s.law.aiming = false; s.run(25); assert.ok(!p.fear && !s.q.folk.some((q) => q.fear), 'it never passes');
});
test('a shot empties the platform: down the stairs, or to the far end when you stand in the way; new people keep away for a while', () => {
  const s = scene('el', 100, -2.5); s.run(3); const before = s.here(); assert.ok(before.length >= 5); s.q.alarm(s.me.x, s.me.y, s.me.z, 24); const near = before.filter((p) => p.fear); assert.ok(near.length >= 3); assert.ok(near.some((p) => p.leaving && p.run)); let fast = 0; const x0 = near.map((p) => p.x); s.run(1.5); near.forEach((p, i) => { fast = Math.max(fast, Math.abs(p.x - x0[i])); }); assert.ok(fast > 3, `${fast} m in 1.5 s is no run`);
  s.run(14); assert.ok(near.filter((p) => p.leaving && s.q.folk.includes(p)).length === 0, 'still about'); assert.ok(!s.here().some((p) => !before.includes(p)), 'somebody strolled in');
  const t = scene('el', 65, -3.6); t.run(3); const w = t.here(); t.q.alarm(t.me.x, t.me.y, t.me.z, 24); const far = w.filter((p) => p.fear && !p.leaving && p.path); assert.ok(far.length, 'ran into you'); t.run(8); assert.ok(far.every((p) => p.how === 'cower' && Math.abs(p.x - 65) > 10 && p.x > P.EL.u0 && p.x < P.EL.u1)); t.run(20); assert.ok(far.every((p) => !p.fear));
});
test('in a train: seats keep their people, hands up or down behind them, and at the next open door they are gone', () => {
  const s = scene(), t = s.rail.by.local; s.run(1); t.clock = t.table.calls(0)[0].t + t.table.T - 1; s.run(0.1); while (t.now.at !== 0 || t.now.doors < 0.9) s.run(0.1);
  s.rail.ride = t; s.rail.car = 2; s.rail.at = 'car'; const go = () => { const q = t.poses[2]; [s.me.x, s.me.z] = P.out(q, 0, 0); s.me.y = q.y + P.CAR.floor; }; go(); while (t.now.at === 0) s.run(0.1, 0.05); s.run(1); go(); s.run(1);
  const mine = s.q.folk.filter((p) => p.train === t && p.car === 2 && p.body >= 0), sat = mine.filter((p) => p.seat); assert.ok(sat.length > 3);
  s.me.sit = null; s.q.alarm(s.me.x, s.me.y, s.me.z, 24); s.run(1); assert.ok(mine.every((p) => p.how === 'cower' && p.scared > 0.9)); assert.ok(sat.every((p) => p.seat && s.posed.get(p.body).clip.startsWith('sit') && s.posed.get(p.body).hook));
  for (let i = 0; i < 4000 && t.now.at !== 1; i++) { s.q.alarm(s.me.x, s.me.y, s.me.z, 24); s.run(0.05); } s.run(6); assert.ok(t.now.at === 1 && mine.filter((p) => p.train === t).length < mine.length / 4, 'stayed in the car with you'); assert.ok(mine.some((p) => p.place === 'sands' && p.run));
});
test('somebody shot stays down, somebody knocked over gets up and runs; both are a crime somebody saw', () => {
  const s = scene(); s.run(2); const list = []; s.q.targets(list, s.me.y); assert.ok(list.length > 3 && list.every((t) => t.kind === 'rail' && t.y > P.EL.y && t.y < P.EL.y + 2)); assert.ok(s.q.witnessed);
  const [a, b] = s.here(); assert.equal(s.q.hit(a, 34), 'person'); assert.equal(s.q.hit(b, 18), 'person'); s.run(3); assert.equal(s.posed.get(a.body).clip, 'fall_back'); s.run(9); assert.ok(a.down && !b.down && (b.fear || b.leaving)); s.run(32); assert.ok(!s.q.folk.includes(a), 'lies there for ever');
  list.length = 0; s.rail.at = null; s.q.targets(list, s.me.y); assert.equal(list.length, 0, 'shot from the street through the platform');
});
test('the railway police: calm at no stars or when the trail is cold, otherwise they come, and standing still is an arrest', () => {
  const s = scene('el', 70, -2.5), p = s.crew(s.posts.find((q) => q.place === 'el' && q.kind === 'police')); s.q.posts = [p]; s.q.crew = [p.crew, null, null, null, null, null]; p.x = 84; p.z = -2.9;
  s.run(4); assert.equal(p.does, 'duty'); s.law.stars = 2.4; s.law.cold = 30; s.run(3); assert.equal(p.does, 'duty', 'knows you though the street lost you long ago'); p.x = 84;
  s.law.cold = 1; s.run(1); assert.equal(p.does, 'gun'); assert.ok(s.log.includes('seen')); assert.ok(!s.log.includes('fire'), 'shoots at two stars'); s.run(12); assert.ok(s.log.includes('bust')); assert.ok(Math.abs(p.x - 70) < 3);
  s.log.length = 0; s.law.stars = 3.2; p.x = 90; s.run(3); assert.ok(s.log.includes('fire')); s.me.vx = 5; s.run(8); assert.ok(!s.log.includes('bust'), 'arrested on the run'); assert.equal(s.q.hit(p, 60), 'police'); s.q.hit(p, 60); s.run(1); assert.equal(p.does, 'fall'); s.log.length = 0; s.run(14); assert.ok(!s.log.includes('fire') && s.time !== 0 && p.off > s.q.time);
});
test('staff and people at counters get down, and get up again', () => {
  const s = scene(), p = s.crew(s.posts.find((q) => q.place === 'el' && q.kind === 'staff')); s.q.posts = [p]; s.q.crew = [p.crew, null, null, null, null, null]; s.run(1); assert.equal(p.does, 'duty'); s.q.alarm(s.me.x, s.me.y, s.me.z, 24); s.run(1); assert.equal(p.does, 'cower'); s.run(20); assert.equal(p.does, 'duty');
});
test('officers come up the stairs to you and go down again; more than three wait below; no way through the flight or the floor', () => {
  for (const [k, starts, to] of [['el', [[60, 3], [95, 0], [70, -11], [40, -2]], [100, -3]], ['sands', [[30, 6], [24, -12]], [-20, 8]]]) for (const from of starts) {
    const r = new TokyoRail({ add() {} }, Object.create(d), {}), E = new Entries(null, new RailEntry(r)), pl = r.places[k], c = {}; let [x, z] = P.out(pl.frame, ...from), y = KERB_H, n = 0; r.at = k; const [px, pz] = P.out(pl.frame, ...to);
    const step = (i = 0) => { const m = E.step(x, z, px, pz, i, c); if (!m) return false; const D = Math.hypot(m.x - x, m.z - z), q = Math.min(1, (m.speed * 0.05) / (D || 1)); x += (m.x - x) * q; z += (m.z - z) * q; const f = E.floor(x, z, c); if (f) { assert.ok(Math.abs(f.y - y) < 0.35 || !y, `a jump of ${f.y - y}`); x = f.x; z = f.z; y = f.y; } else y = KERB_H;
      const [u, v] = P.into(pl.frame, x, z); if (k === 'el' && !c.deck) assert.ok(!(u > 63.6 && u < 76 && v > -8.2 && v < -6.1), `through the stairs at ${u}, ${v}`); return true; };
    while (n++ < 2500 && step()); assert.ok(n < 2000, `never arrives from ${from}`); assert.equal(c.deck, k); assert.ok(Math.hypot(x - px, z - pz) < 6 && Math.abs(y - pl.floor(...to)) < 0.01); assert.ok(E.apart && E.together(c) && !E.together({}));
    r.at = null; n = 0; while (n++ < 2500 && step()); assert.ok(n < 2000 && !c.deck, 'never comes down');
  }
  const r = new TokyoRail({ add() {} }, Object.create(d), {}), E = new Entries(null, new RailEntry(r)); assert.equal(E.apart, false); assert.equal(E.step(0, 0, 1, 1, 0, {}), null); r.at = 'el'; const f = r.frame, [px, pz] = P.out(f, 70, -3), c = {};
  let [x, z] = P.out(f, 90, 2); for (let i = 0; i < 900; i++) { const m = E.step(x, z, px, pz, COME_UP, c), D = Math.hypot(m.x - x, m.z - z) || 1; x += ((m.x - x) / D) * Math.min(D, 0.18); z += ((m.z - z) / D) * Math.min(D, 0.18); } assert.ok(!c.deck, 'all of them came up'); assert.ok(E.blocks(x, 1.3, z, px, P.EL.y, pz)); assert.ok(!E.blocks(px, P.EL.y + 1.3, pz, px, P.EL.y, pz));
});
test('a ride: seen getting on they know the train for a while, unseen they do not, and every ride at two stars loses them', () => {
  const ride = (cold, wanted, secs = 90) => { const t = new RideTrail(); let w = wanted, c = cold, said = null, gone = null; for (let s = 0; s < secs; s += 0.1) { c += 0.1; const e = t.update(0.1, { rolling: s > 0.05, wanted: w, cold: s < 0.2 ? cold : c }); said ??= e; const rate = t.hold ? 0 : evasionDecay({ hot: false, eyesOn: false, coldFor: c, nearest: 150, wanted: w }); w = Math.max(0, w - rate * 0.1); if (!w) gone ??= s; } return { said, gone, w }; };
  const seen = ride(0, 2.4), sly = ride(6, 2.4); assert.equal(seen.said, 'seen'); assert.equal(sly.said, 'clear'); assert.ok(sly.gone < 20 && seen.gone > KNOWN_S && seen.gone < 45, `${sly.gone} ${seen.gone}`); assert.ok(ride(0, 3.5).w > 3, 'three stars wait at the other end'); assert.equal(ride(0, 0).said, null);
});
test('hands up are up, hands over the head are over the head, and half way is half way', () => {
  const off = JSON.parse(readFileSync(new URL('../public/models/humans/motion.json', import.meta.url), 'utf8')).offsets, idq = () => { const q = new Float32Array(24 * 4); for (let i = 3; i < 96; i += 4) q[i] = 1; return q; };
  const hand = (q, side) => { const J = side ? 10 : 6, rot = (v, j) => { const [x, y, z, w] = q.slice(j * 4, j * 4 + 4), [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; }; let v = off[J + 3]; for (const j of [J + 2, J + 1, J, 3, 2, 1, 0]) { v = rot(v, j); const o = j ? off[j] : [0, 0.97, 0]; v = v.map((a, i) => a + o[i]); } return v; };
  for (const side of [0, 1]) { const at = (how, k) => { const q = idq(); scaredArms(q, [0, 0.97, 0], off, how, k); return hand(q, side); }; const up = at('up', 1), low = at('cower', 1), s = side ? 1 : -1; assert.ok(up[1] > 1.6 && up[2] * s > 0.2, `${up}`); assert.ok(low[1] > 1.4 && Math.abs(low[2]) < 0.25 && low[0] > 0.1, `${low}`); assert.ok(at('up', 0.0)[1] < 1.6); }
});
test('traffic asks the platform before it arrests: a cruiser parked underneath has not got you', () => {
  const src = readFileSync(new URL('../src/game/traffic.js', import.meta.url), 'utf8'); assert.ok(typeof Traffic === 'function'); assert.match(src, /this\.entry\.together\(c\)/); assert.match(src, /if \(this\.trail\) rate = 0/);
});
