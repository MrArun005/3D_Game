import { registerHooks } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });

/**
 * Stunts on a bicycle (2026-12-23): what each key does to it in the air and on one wheel, what a
 * landing forgives, what it is called and pays, and that every kicker stands on free ground.
 */
const { Bicycle, HOP_MOST, stance } = await import('../src/vehicle/bicycle.js');
const { BIKES, KINDS } = await import('../src/vehicle/bikeSpecs.js');
const { BikeRamps, KICKER, RAMPS, kickers } = await import('../src/world/bikeRamps.js');
const { STUNT, Stunts, nameOf } = await import('../src/game/stunts.js');
const { Cycling, HINTS } = await import('../src/game/cycling.js');
const { District } = await import('../src/world/district.js');
const { inBuilding } = await import('../src/world/frontage.js');
const { groundHeightAt, useDistrict } = await import('../src/world/metrics.js');
const D = 1 / 60, FLAT = { ground: () => 0 };

/** Ride `script(t, bike) -> input` for `T` seconds; the wheels drawn never go under the ground. */
function ride(kind, v, script, T = 3, world = FLAT) {
  const b = new Bicycle(kind); b.reset(0, 0, 0, 0); b.v = v; b.foot = 0; const r = { b, did: [], top: 0, air: 0, low: 0, jump: 0 }; let was = null;
  for (let t = 0; t < T; t += D) {
    b.update(D, { pedal: 0, brake: 0, steer: 0, ...script(t, b) }, world); r.did.push(...b.did.splice(0)); if (b.crashed) break; r.top = Math.max(r.top, b.y); if (b.air) r.air = Math.max(r.air, b.airT);
    const s = stance(b); for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'lean']) assert.ok(Number.isFinite(s[k]), k);
    for (const h of [b.spec.front, b.spec.rear]) r.low = Math.min(r.low, s.y + h[0] * Math.sin(s.pitch) + (h[1] * Math.cos(s.pitch) - b.spec.R) * Math.cos(s.lean));
    if (was) r.jump = Math.max(r.jump, Math.hypot(s.x - was[0], s.y - was[1], s.z - was[2]) - Math.abs(b.v) * D); was = [s.x, s.y, s.z];
  }
  return r;
}
const at = (t, a) => t >= a && t < a + D, during = (t, a, b) => (t >= a && t < b ? 1 : 0);
const landed = (r) => r.did.find((d) => d.kind === 'land');

test('a tap is the hop there was; held, it goes over a metre up, and nothing turns by itself', () => {
  for (const k of KINDS) {
    const tap = ride(k, 7, (t) => ({ pedal: 1, hop: at(t, 0.2) })), full = ride(k, 7, (t) => ({ pedal: 1, hop: at(t, 0.2) && 1 }));
    assert.ok(tap.top > 0.2 && tap.top < 0.32 && tap.air < 0.5, `${k} ${tap.top}`); assert.equal(tap.did.length, 0);
    assert.ok(full.top > 0.9 && full.top < 1.1 && full.air > 0.8, `${k} ${full.top}`); assert.equal(full.b.crashed, null);
    assert.equal(landed(full).flips + landed(full).halves, 0); assert.ok(HOP_MOST ** 2 / (2 * 9.81) < 1.1);
  }
});
test('in the air: A and D spin it, S and W flip it, and letting go levels it out', () => {
  const hop = (keys) => (t, b) => ({ hop: at(t, 0.2) && 1, ...keys(t, b) });
  for (const k of KINDS) {
    assert.equal(landed(ride(k, 7, hop((t) => ({ steer: during(t, 0.22, 0.45) })))).halves, 1); assert.equal(landed(ride(k, 7, hop((t) => ({ steer: -during(t, 0.22, 0.85) })))).halves, -2);
    assert.equal(landed(ride(k, 7, hop((t) => ({ brake: during(t, 0.22, 0.85) })))).flips, 1); assert.equal(landed(ride(k, 7, hop((t) => ({ pedal: during(t, 0.25, 0.9) })))).flips, -1);
    const r = ride(k, 7, hop((t) => ({ steer: during(t, 0.22, 0.45) }))); assert.ok(r.low > -0.05, `${r.low}`); assert.ok(r.jump < 0.16, `${r.jump}`); assert.ok(Math.abs(r.b.yaw) < 0.05 && Math.abs(r.b.twist) < 0.02 && r.b.v > 5, 'rides on the way it went');
  }
});
test('a tap hop turns nothing, whatever you press', () => { const r = ride('trail', 7, (t) => ({ hop: at(t, 0.2), steer: during(t, 0.22, 0.6), brake: during(t, 0.25, 0.5) })); assert.equal(r.b.crashed, null); assert.equal(r.did.length, 0); });
test('the trick key in the air: hands off, superman, tabletop; still off at the landing, and so are you', () => {
  const hop = (keys) => (t) => ({ hop: at(t, 0.2) && 1, ...keys(t) }), trick = (t) => !!during(t, 0.25, 0.75);
  assert.deepEqual(landed(ride('trail', 7, hop((t) => ({ trick: trick(t) })))).poses, ['nohander']); assert.deepEqual(landed(ride('trail', 7, hop((t) => ({ trick: trick(t), pedal: during(t, 0.3, 0.9) })))).poses, ['superman']);
  assert.deepEqual(landed(ride('trail', 7, hop((t) => ({ trick: trick(t), steer: during(t, 0.3, 0.9) })))).poses, ['tabletop']); assert.equal(ride('trail', 7, hop((t) => ({ trick: t > 0.25 }))).b.crashed?.why, 'late');
});
test('riding roughly at a ramp without steering, you go up its middle; elsewhere nothing touches the bars', () => {
  for (const yaw of [0, -0.0364, 2.1]) for (const off of [-1.4, -0.8, 0, 0.8, 1.4]) for (const turn of [-0.03, 0, 0.03]) {
    const R = new BikeRamps(null, () => 0, [{ x: 0, z: 0, yaw }]), r = R.list[0], b = new Bicycle('trail'); b.reset(-r.c * 25 + r.s * off, r.s * 25 + r.c * off, yaw + turn, 0); b.foot = 0; b.v = 3; let up = null;
    for (let t = 0; t < 9 && up === null; t += D) { b.update(D, { pedal: 1, sprint: 1, brake: 0, steer: R.aim(b.x, b.z, b.yaw) }, { ...FLAT, ramp: R.at }); if (b.air) up = b.x * r.s + b.z * r.c; }
    assert.ok(up !== null && Math.abs(up) < 0.6, `${yaw} ${off} ${turn}: ${up}`);
  }
  const R = new BikeRamps(null, () => 0, [{ x: 0, z: 0, yaw: 0 }]); assert.equal(R.aim(-20, 9, 0), 0); assert.equal(R.aim(-20, 0, 1), 0); assert.equal(R.aim(6, 0, 0), 0); assert.equal(R.aim(-60, 0, 0), 0);
});
test('crooked beyond the tolerance throws you, clean gives a push', () => {
  const R = new BikeRamps(null, () => 0, [{ x: 8, z: 0, yaw: 0 }]), W = { ...FLAT, ramp: R.at };
  const held = ride('trail', 9, (t, b) => ({ brake: b.air ? 1 : 0 }), 4, W); assert.equal(held.b.crashed, null, 'S held all the way: round once, and level'); assert.equal(landed(held).flips, 1);
  for (let a = 0; a < 0.6; a += 0.05) { const r = ride('trail', 9, (t, b) => ({ brake: b.air && b.airT > a && b.airT < a + 0.3 ? 1 : 0 }), 4, W); assert.equal(r.b.crashed, null, `begun ${a} s after the lip`); }
  const early = ride('trail', 9, (t, b) => ({ brake: b.rf > 0.02 || b.air ? 1 : 0 }), 4, W); assert.equal(landed(early).flips, 1, 'S on the way up the ramp: ready, not braking');
  const late = ride('trail', 9, (t, b) => ({ brake: b.air && b.airT > 0.75 ? 1 : 0 }), 4, W); assert.equal(late.b.crashed, null, 'too late to begin: nothing happens'); assert.equal(ride('trail', 10, (t, b) => ({ steer: b.air && b.airT > 0.9 ? 1 : 0 }), 4, W).b.crashed?.why, 'crooked');
  const plain = ride('trail', 7, (t) => ({ hop: at(t, 0.2) && 1 }), 1.3), clean = ride('trail', 7, (t) => ({ hop: at(t, 0.2) && 1, trick: !!during(t, 0.25, 0.75) }), 1.3); assert.ok(landed(clean).clean); assert.ok(clean.b.v > plain.b.v + 0.8, `${clean.b.v} ${plain.b.v}`);
});
test('one wheel: kept up it lasts, W alone loops out, hands off comes down, S on the front goes over the bars', () => {
  for (const k of KINDS) {
    const up = ride(k, 5, (t, b) => ({ pedal: b.tilt < 0.55 && b.tiltV < 0.3 ? 1 : 0, brake: b.tilt > 0.7 || b.tiltV > 0.9 ? 1 : 0, trick: t > 0.2 && t < 5 }), 7); assert.equal(up.b.crashed, null); assert.equal(up.did[0].kind, 'wheelie'); assert.ok(up.did[0].t > 4.5 && up.low > -0.01, `${up.low}`);
    const held = ride(k, 3.4, (t) => ({ pedal: 1, trick: t > 0.2 && t < 3.2 }), 6); assert.equal(held.b.crashed, null, 'W and E held three seconds: a wheelie'); assert.ok(held.did[0]?.kind === 'wheelie' && held.did[0].t > 2.8);
    assert.equal(ride(k, 9, (t) => ({ pedal: 1, trick: t > 0.2 }), 6).b.crashed?.why, 'loop'); const m = ride(k, 6, (t) => ({ trick: t > 0.2 }), 4); assert.equal(m.did[0].kind, 'manual'); assert.equal(m.b.crashed, null);
    assert.equal(ride(k, 8, (t) => ({ brake: during(t, 0.1, 9), trick: t > 0.2 }), 4).b.crashed?.why, 'over'); const e = ride(k, 8, (t) => ({ brake: during(t, 0.1, 0.65), trick: !!during(t, 0.2, 1.3) }), 4); assert.equal(e.b.crashed, null); assert.equal(e.did[0]?.kind, 'stoppie');
  }
});
test('the back brake brings the tail round', () => { const r = ride('trail', 7, (t) => ({ brake: during(t, 0.1, 1), steer: during(t, 0.1, 1), trick: !!during(t, 0.2, 1) })); assert.equal(r.did[0].kind, 'skid'); assert.ok(r.b.yaw > 1.4 && r.b.yaw < 4 && r.b.v > 1 && Math.abs(r.b.twist) < 0.01, `${r.b.yaw}`); });
test('the same ride at 20 and at 60 frames a second', () => { const go = (d) => { const b = new Bicycle('trail'); b.reset(0, 0, 0, 0); b.v = 7; b.foot = 0; for (let i = 0; i < 1.5 / d; i++) { const t = i * d; b.update(d, { pedal: 0, steer: 0, brake: t >= 0.2 && t < 0.85 ? 1 : 0, hop: Math.abs(t - 0.2) < 1e-6 ? 1 : false }, FLAT); } return b; }; const a = go(1 / 60), c = go(1 / 20); assert.ok(!a.crashed && !c.crashed && Math.abs(a.x - c.x) < 0.3, `${a.x} ${c.x}`); });

/* ------------------------------------------------------------------ the kickers */
const plan = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url), 'utf8'))); useDistrict(plan);
test('a kicker sends every bike up level, further the faster, and nobody falls off landing it', () => {
  const W = { ...FLAT, ramp: new BikeRamps(null, () => 0, [{ x: 8, z: 0, yaw: 0 }]).at };
  for (const k of KINDS) { const a = [6, 9, 11].map((v) => ride(k, v, () => ({ pedal: 1 }), 4, W)); for (const r of a) { assert.equal(r.b.crashed, null); assert.ok(r.air > 0.6, `${k} ${r.air}`); } assert.ok(a[2].top > a[1].top && a[1].top > a[0].top && a[2].top < 3); }
  const both = ride('trail', 9, (t, b) => ({ pedal: 1, hop: b.lip !== null && 1 }), 4, W); assert.ok(both.top > 2.2 && !both.b.crashed, `${both.top}`);
});
test('the kickers stand on open ground, with a run up and a landing', () => {
  assert.ok(RAMPS.length >= 3 && RAMPS.length <= 5);
  for (const r of RAMPS) {
    const c = Math.cos(r.yaw), s = Math.sin(r.yaw), y = groundHeightAt(r.x, r.z);
    for (let u = -16; u <= KICKER.L + 13; u += 1) for (const v of [-1.3, 0, 1.3]) { const x = r.x + c * u + s * v, z = r.z - s * u + c * v; assert.ok(plan.tarmacDepth(x, z) > 1, `road at ${x},${z}`); assert.ok(!inBuilding(plan, x, z, 0.3)); assert.ok(!plan.laneAt?.(x, z, 0.5)); assert.ok(!plan.inWater(x, z)); assert.ok(Math.abs(groundHeightAt(x, z) - y) < 0.01); }
  }
});
test('one mesh with real UVs, facing out, few triangles; what is drawn is what the wheel meets', () => {
  const list = RAMPS.map((r) => ({ ...r, c: Math.cos(r.yaw), s: Math.sin(r.yaw), y: 0 })), g = kickers(list), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; assert.ok(P.count / 3 / RAMPS.length < 420, `${P.count / 3}`); const R = new BikeRamps(null, () => 0);
  let uv = 0, deck = 0; for (let i = 0; i < P.count; i += 3) {
    const a = [0, 1, 2].map((k) => [P.getX(i + k), P.getY(i + k), P.getZ(i + k)]), e = [0, 1, 2].map((k) => a[1][k] - a[0][k]), f = [0, 1, 2].map((k) => a[2][k] - a[0][k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; assert.ok(n[0] * N.getX(i) + n[1] * N.getY(i) + n[2] * N.getZ(i) >= -1e-9);
    if (new Set([0, 1, 2].map((k) => `${U.getX(i + k)},${U.getY(i + k)}`)).size === 3) uv++; if (N.getY(i) > 0.7) { const m = [0, 1, 2].map((k) => (a[0][k] + a[1][k] + a[2][k]) / 3), h = R.at(m[0], m[2]); if (h && Math.abs(h - m[1]) < 0.02) deck++; }
  }
  assert.equal(uv, P.count / 3); assert.ok(deck >= RAMPS.length * 40, `${deck}`);
});

/* ------------------------------------------------------------------ names, points, keys */
test('names and points; a chain multiplies, the same again is worth half, a fall loses it', () => {
  const land = (o) => ({ kind: 'land', flips: 0, halves: 0, poses: [], air: 0.9, big: true, clean: false, ...o }); assert.equal(nameOf(land({ flips: 1 })).name, 'BACKFLIP'); assert.equal(nameOf(land({ flips: -2, halves: 2 })).name, '360 DOUBLE FRONTFLIP'); assert.equal(nameOf(land({ halves: -1 })).name, '180 FAKIE'); assert.ok(nameOf(land({ flips: 1, clean: true })).pts > nameOf(land({ flips: 1 })).pts);
  const s = new Stunts(), did = [land({ flips: 1 })]; let [e] = s.update(did, false, D); assert.deepEqual([e.kind, e.name, e.pts, e.mult], ['stunt', 'BACKFLIP', 340, 1]); assert.equal(did.length, 0); [e] = s.update([land({ flips: 1 })], false, D); assert.deepEqual([e.pts, e.mult], [170, 1]); [e] = s.update([{ kind: 'manual', t: 2, far: 10 }], false, D); assert.equal(e.mult, 2);
  assert.equal(s.update([], true, 9).length, 0, 'not while one is going on'); [e] = s.update([], false, STUNT.bankAfter); assert.equal(e.kind, 'bank'); assert.equal(e.cash, Math.round((340 + 170 + 130) * 2 * STUNT.cashPerPoint)); s.update([land({ flips: 1 })], false, D); assert.equal(s.lose().kind, 'lost'); assert.equal(s.end(), null);
});
/** Cycling itself on a bare field, already riding. */
function rider() {
  const human = { who: null }, onFoot = { active: true, x: 0, y: 0, z: 0, yaw: 0, camYaw: 0, camPitch: 0, lookT: 0, character: { human, update() {} } }, events = [], said = [], ride = new Cycling({ onFoot, park: { drop: (b) => b, reach() {} }, fleet: null, hooks: { stunt: (e) => events.push({ ...e }), flash: (t) => said.push(t), ramp: null } });
  const b = ride.bike = new Bicycle('trail'); b.reset(0, 0, 0, 0); b.v = 7; b.foot = 0; b.mine = true; ride.rider = { who: null, look: 0, fit() {} }; ride.phase = 'ride'; ride.hopHeld = false; onFoot.bike = ride;
  return { ride, b, events, said, step(c, s) { for (let t = 0; t < s - 1e-9; t += D) ride.step(c, D, null, null, () => 0, null); } };
}
test('Space: a tap hops at once when you let go, a hold crouches first and goes higher; E flips nothing by mistake', () => {
  const hop = (s) => { const p = rider(); p.step({ handbrake: 1, throttle: 1 }, s); assert.ok(!p.b.air); if (s > 0.4) assert.ok(p.ride.rider.stunt.squat > 0.5); let top = 0; for (let i = 0; i < 60; i++) { p.step({ throttle: 1 }, D); top = Math.max(top, p.b.y); } assert.equal(p.ride.phase, 'ride'); return top; };
  const a = hop(0.08), b = hop(0.45), c = hop(1); assert.ok(a < 0.32 && b > a + 0.2 && c > b + 0.2, `${a} ${b} ${c}`);
});
test('a backflip in the game: seen, named, paid when the chain ends; the keys are told once', () => {
  const p = rider(); p.step({ handbrake: 1 }, 0.9); p.step({}, 0.05); let up = 0; for (let i = 0; i < 38; i++) { p.step({ brake: 1 }, D); up = Math.max(up, Math.abs(p.ride.view.pitch)); } assert.ok(up > 3); p.step({}, 1); p.step({ throttle: 1 }, 4); assert.deepEqual(p.events.map((e) => e.kind), ['stunt', 'bank']); assert.equal(p.events[0].name, 'BACKFLIP'); assert.ok(p.events[1].cash > 20 && p.events[1].cash < 100); assert.ok(p.said.includes(HINTS.air)); assert.equal(p.said.filter((t) => t === HINTS.air).length, 1);
});
