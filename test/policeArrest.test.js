import test from 'node:test';
import assert from 'node:assert/strict';
import { street, Chase } from '../tools/sim/police.mjs';
const { nextState, Response, RESPONSE_S, NOBODY_S, HIDDEN_AFTER_S, WalkField, clearWalk, walled, moveTarget, CHALLENGE_GAP } = await import('../src/game/policeAi.js');

const city = street();
const spot = { x: 2355, z: 1408 };           // where the five officers were seen standing for 1030 frames

test('a quiet player on foot is arrested below the level they fire at, without a shot', () => {
  for (const o of [{ wanted: 2 }, { wanted: 1 }, { hard: true, wanted: 1 }]) {
    const c = new Chase(city, { ...spot, ...o }); c.run(60, (c) => c.arrests > 0);
    assert.equal(c.arrests, 1, JSON.stringify(o)); assert.equal(c.shots, 0); assert.ok(c.t > 6, `no time to react: ${c.t}`);
  }
});
test('at five stars they shoot at a quiet player, and close in', () => {
  const c = new Chase(city, { ...spot, hard: true, wanted: 5 }); let near = Infinity;
  c.run(60, (c) => { near = Math.min(near, c.officers[0]?.d ?? Infinity); return c.arrests > 0; });
  assert.ok(c.shots > 3, `${c.shots} shots`); assert.ok(near < 6.5, `nearest came to ${near}`);
});
test('it is the officer who has you, not the car he left: walking off or running breaks the arrest', () => {
  const c = new Chase(city, { ...spot, wanted: 2 }); c.run(45, (c, dt) => { c.me.x += 1.6 * dt * Math.sin(c.t); c.me.z += 6 * dt; });
  assert.equal(c.arrests, 0);
});
test('what an officer does next: he comes on until he has you, or shoots first and then comes on', () => {
  const s = { hp: 100, gap: 24, playerSpeed: 0, quietFor: 99, canSee: true, burstLeft: 0, t: 1, playerOnFoot: true };
  assert.equal(nextState({ ...s, state: 'cover', fires: false }), 'advance');
  assert.equal(nextState({ ...s, state: 'advance', t: 9, fires: false }), 'advance', 'no stopping every second');
  assert.equal(nextState({ ...s, state: 'cover', fires: true }), 'peek');
  assert.equal(nextState({ ...s, state: 'cover', fires: true, fired: true }), 'advance');
  assert.equal(nextState({ ...s, state: 'cover', fires: true, canSee: false, t: 2 }), 'advance', 'no line: he goes and looks');
  assert.notEqual(nextState({ ...s, gap: 3, state: 'cover', fires: true, resisting: true }), 'arrest', 'nobody cuffs a player who is shooting');
  assert.ok(24 - moveTarget({ x: 0, z: 0, state: 'advance', stop: CHALLENGE_GAP }, { px: 24, pz: 0 }).x < 6.5, 'he stops inside the reach of the cuffs');
});

test('nobody has been lost until somebody has come', () => {
  const run = (o, secs) => { const r = new Response(); let c = 0, h = 0; for (let t = 0; t < secs; t += 0.1) { c += 0.1; h = r.update(0.1, { wanted: 2, hot: false, coldFor: c, at: 120, ...(typeof o === 'function' ? o(t) : o) }); } return h; };
  assert.equal(run({}, 30), 0, 'a car 120 m off is not an arrival');
  const h = run((t) => ({ at: t > 15 ? 20 : 120 }), 20); assert.ok(h > 4 && h < 6, `the clock starts when they are there: ${h}`);
  assert.ok(run({}, RESPONSE_S + 12) > HIDDEN_AFTER_S, 'nobody could get there: they give up in the end');
  assert.ok(run({ at: Infinity }, NOBODY_S + 12) > HIDDEN_AFTER_S, 'nobody was sent');
  assert.equal(run({ at: 10, inside: false }, 30), 0, 'you are in a shop and they are still outside');
  assert.ok(run({ at: 10, inside: true }, 30) > 25);
  assert.ok(run({ wanted: 0.5 }, 12) > HIDDEN_AFTER_S, 'below a star nobody comes');
  assert.equal(run((t) => ({ at: t < 5 ? 10 : 300, x: t < 20 ? 0 : 500, z: 0 }), 30), 0, 'a second crime across town is a new call');
});
test('robbed shops: the stars last until they have come in, and staying put is an arrest', () => {
  for (const s of city.stores.list) {
    const c = new Chase(city, { x: s.x, z: s.z, y: s.y, settle: 12 }); c.crime(2.4); let least = 9, inside = false;
    c.run(90, (c) => { least = c.arrests ? least : Math.min(least, c.traffic.wanted); inside ||= c.officers.some((o) => city.stores.at(o.x, o.z) === s); return c.arrests > 0; });
    assert.ok(inside, `${s.name}: nobody came in`); assert.equal(c.arrests, 1, s.name); assert.ok(least >= 2.3, `${s.name}: drained to ${least}`);
  }
});
test('easy: walk out in time and keep moving, and you are never arrested', () => {
  const s = city.stores.list[0], c = new Chase(city, { x: s.x, z: s.z, y: s.y, settle: 12 }); c.crime(2.4);
  const a = s.angle; c.run(150, (c, dt) => { c.me.x -= Math.sin(a) * 6 * dt; c.me.z += Math.cos(a) * 6 * dt; return c.traffic.wanted <= 0; });
  assert.equal(c.arrests, 0); assert.equal(c.shots, 0); assert.equal(c.traffic.wanted, 0);
});

test('officers on foot go round a building, never through it', () => {
  const box = [{ x: 0, z: 0, hw: 12, hd: 5, angle: 0.4 }], f = new WalkField().build(box, 0, 14); let x = 1, z = -12, n = 0;
  assert.ok(!clearWalk(box, x, z, 0, 14));
  while (!clearWalk(box, x, z, 0, 14) && n++ < 60) { const p = f.next(x, z, box); assert.ok(p, 'no way round'); const d = Math.hypot(p.x - x, p.z - z), k = Math.min(1, 1 / d); x += (p.x - x) * k; z += (p.z - z) * k; assert.ok(!walled(box, x, z, 0.2), `in the wall at ${x}, ${z}`); }
  assert.ok(n < 60);
  const wall = { x: spot.x + 12, z: spot.z, hw: 3, hd: 14, angle: 0, height: 20 }, w = { ...city.world, nearbyBuildings: () => [wall] };
  const c = new Chase({ ...city, world: w }, { ...spot, wanted: 2 }); let through = 0, came = false;
  c.run(60, (c) => { for (const o of c.officers) { came = true; if (walled([wall], o.x, o.z, 0)) through++; } return c.arrests > 0; });
  assert.ok(came); assert.equal(through, 0); assert.equal(c.arrests, 1);
});
