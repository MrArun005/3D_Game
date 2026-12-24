import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RaceCircuit, PURSE } from '../src/game/raceCircuit.js';
import { getSampledTrack, TRACK_CHECKPOINTS } from '../src/world/raceTrack.js';
import { drive as race3, DRIVERS } from '../tools/sim/raceway.mjs';

/* The raceway race can be won, says your true place, and ends (audit 5-02, 5-03). The rivals are the game's own. */
const DT = 1 / 60, path = getSampledTrack(8), at = [0];
for (let i = 0; i < path.length; i++) { const a = path[i], b = path[(i + 1) % path.length]; at.push(at[i] + Math.hypot(b.x - a.x, b.z - a.z)); }
const LAP = at.at(-1), CITY = { x: 2354, z: 1408 };
const spot = (s) => { const q = ((s % LAP) + LAP) % LAP; let i = at.findIndex((v) => v > q) - 1; if (i < 0) i = 0; const a = path[i], b = path[(i + 1) % path.length], k = (q - at[i]) / (at[i + 1] - at[i]); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; };
function race() {
  const paid = [], said = [], made = [], car = {};
  const rc = new RaceCircuit({}, { flash: (t) => said.push(t) }, { makeCar: () => (made.push({}), made.at(-1)) }, null, { addCash: (n) => paid.push(n) });
  rc.startCircuitRace(car);
  return { rc, car, paid, said, made };
}
/** Metres from the line to gate 8. */
const gate8 = () => { const g = TRACK_CHECKPOINTS[8]; let b = Infinity, s = 0; for (let q = 0; q < LAP; q += 2) { const p = spot(q), d = Math.hypot(p.x - g.x, p.z - g.z); if (d < b) { b = d; s = q; } } return s; };
/** Drive at a steady speed; `speed(t)` may change it. `each(s, t)` after every frame of the race. */
function drive(R, speed, each = () => {}) {
  let s = 0, t = 0; const { rc, car } = R;
  while (rc.state !== 'finished' && t < 600) { if (rc.state === 'racing') { t += DT; s += speed(t) * DT; Object.assign(car, spot(s)); } rc.update(DT, car); if (rc.state === 'racing') each(s, t); }
  return t;
}
const idleAfter = (R, move, most = 60) => { let t = 0; while (R.rc.state !== 'idle' && t < most) { move?.(); R.rc.update(DT, R.car); t += DT; } return t; };

test('a steady 45 m/s wins, 25 m/s does not, and faster is never worse', () => {
  const place = {}; for (const v of [25, 30, 33, 36, 45, 60]) { const R = race(); drive(R, () => v); place[v] = R.rc.playerPlace; assert.equal(R.paid.length, 1, 'one purse'); assert.equal(R.paid[0], PURSE[place[v]] ?? PURSE.default); }
  assert.equal(place[45], 1); assert.equal(place[60], 1); assert.notEqual(place[25], 1);
  const all = Object.values(place); assert.ok(all.every((p, i) => !i || p <= all[i - 1]), JSON.stringify(place));
});

test('a real car can win: driving hard is 1st, good driving fights for it, careful driving does not win', () => {
  /* The race's own car on the game's own physics, driven by tools/sim/raceway.mjs. */
  const go = (lat) => { let led = 0, n = 0; const r = race3('kestrel-r', lat, { each: (rc) => { n++; if (rc.playerPlace <= 2) led++; } }); assert.ok(r.off < 0.5, `off the track ${r.off} s`); return { ...r, front: led / n }; };
  const hard = go(DRIVERS.hard), good = go(DRIVERS.good), careful = go(DRIVERS.careful);
  assert.equal(hard.place, 1); assert.ok(good.place <= 2, `good driving: ${good.place}`); assert.ok(careful.place > 2, `careful driving: ${careful.place}`);
  assert.ok(good.front > 0.3, `good driving is 1st or 2nd for ${(good.front * 100).toFixed(0)}% of the race`);
});

test('the five rivals pass one another and spread out', () => {
  const R = race(), order = new Set(); let passes = 0, was = null, first = null, last = 0;
  for (let s = 0; !R.rc.rivals.some((r) => r.finished);) { if (R.rc.state === 'racing') Object.assign(R.car, spot(s += 20 * DT)); R.rc.update(DT, R.car); assert.notEqual(R.rc.state, 'idle'); if (R.rc.state !== 'racing') continue;
    const p = R.rc.rivals.map((r) => ((r.lap || 1) - 1) * path.length + r.leg), now = [0, 1, 2, 3, 4].sort((a, b) => p[b] - p[a] || a - b).join(''); last = (Math.max(...p) - Math.min(...p)) * LAP / path.length; first ??= last;
    if (was && now !== was) passes++; was = now; order.add(now); }
  assert.ok(order.size >= 5 && passes >= 5, `${order.size} orders`); assert.ok(first < 60 && last > 300, `${first} m to ${last} m`);
});

test('the place shown is the place on the track, all through a race with passing both ways', () => {
  /* Measured here from outside: every rival's own way round, added up from how far it moves along the track. */
  const R = race(), { rc } = R, near = (r) => { let b = Infinity, s = 0; for (let i = 0; i < path.length; i++) { const a = path[i], q = path[(i + 1) % path.length], L = at[i + 1] - at[i], k = Math.max(0, Math.min(1, ((r.x - a.x) * (q.x - a.x) + (r.z - a.z) * (q.z - a.z)) / (L * L))), d = Math.hypot(r.x - a.x - (q.x - a.x) * k, r.z - a.z - (q.z - a.z) * k); if (d < b) { b = d; s = at[i] + L * k; } } return s; };
  const was = rc.rivals.map(near), gone = was.map((s) => (s > LAP / 2 ? s - LAP : s)), seen = new Set(); let frames = 0, wrong = 0;
  drive(R, (t) => (Math.floor(t / 25) % 2 ? 24 : 40), (s) => {
    rc.rivals.forEach((r, i) => { const n = near(r); let d = n - was[i]; if (d < -LAP / 2) d += LAP; if (d > LAP / 2) d -= LAP; gone[i] += d; was[i] = n; });
    if (gone.some((g) => Math.abs(g - s) < 2)) return;                   // side by side: either answer will do
    frames++; const place = 1 + rc.rivals.filter((r, i) => r.finished || gone[i] > s).length; seen.add(place); if (rc.getStatus(R.car).place !== place) wrong++;
  });
  assert.ok(frames > 5000 && seen.size >= 4, `${frames} frames, places ${[...seen]}`); assert.equal(wrong, 0, `${wrong} of ${frames} frames`);
});

test('the race is over within 15 s of the flag, pays once, and can be run again with the same five cars', () => {
  const R = race(); drive(R, () => 45); assert.equal(R.rc.state, 'finished');
  assert.ok(idleAfter(R) <= 15); for (let i = 0; i < 600; i++) R.rc.update(DT, R.car);
  assert.deepEqual(R.paid, [PURSE[1]]);
  R.rc.startCircuitRace(R.car); drive(R, () => 45); assert.deepEqual(R.paid, [PURSE[1], PURSE[1]]); assert.equal(R.made.length, 5);
});

test('leaving the raceway ends it within 15 s, by car or on foot, and pays nothing; a short slip does not', () => {
  const go = () => { const R = race(); for (let i = 0; i < 600; i++) R.rc.update(DT, R.car); assert.equal(R.rc.state, 'racing'); return R; };
  const a = go(); assert.ok(idleAfter(a, () => Object.assign(a.car, CITY)) <= 15); assert.deepEqual(a.paid, []); assert.match(a.said.at(-1), /LEFT THE RACEWAY/);
  const b = go(); let t = 0; while (b.rc.state !== 'idle' && t < 60) { b.rc.update(DT, b.car, CITY); t += DT; } assert.ok(t <= 15, 'the car is still on the grid, you are not');
  const c = go(), on = { ...c.car }; for (let i = 0; i < 180; i++) c.rc.update(DT, c.car, CITY); for (let i = 0; i < 1200; i++) c.rc.update(DT, c.car, on); assert.equal(c.rc.state, 'racing');
  const d = race(); d.rc.update(DT, d.car); assert.ok(idleAfter(d, () => Object.assign(d.car, CITY)) <= 15, 'during the countdown too');
});

test('the lights wait until you are at the grid, and the race is called off if you never come', () => {
  const R = race(); for (let i = 0; i < 9 / DT; i++) R.rc.update(DT, R.car, CITY);      // nine seconds on the way to your car
  assert.equal(R.rc.state, 'countdown'); assert.ok(!R.said.some((t) => /GO|OFF THE/.test(t.replace('🟢', ''))), R.said.join(' / '));
  assert.ok(R.rc.countdownTimer > 3.9); for (let i = 0; i < 5 / DT; i++) R.rc.update(DT, R.car); assert.equal(R.rc.state, 'racing');
  drive(R, () => 45); assert.deepEqual(R.paid, [PURSE[1]]);
  const N = race(); let t = 0; while (N.rc.state !== 'idle' && t < 60) { N.rc.update(DT, N.car, CITY); t += DT; } assert.ok(t > 15 && t < 25, `${t} s`); assert.match(N.said.at(-1), /NEVER CAME/); assert.deepEqual(N.paid, []);
});

test('standing about on the raceway ends it after four minutes, with a warning; a slow lap does not', () => {
  const R = race(); let t = 0, warned = 0; while (R.rc.state !== 'idle' && t < 600) { R.rc.update(DT, R.car); t += DT; if (!warned && /ENDS IN 30 S/.test(R.said.at(-1))) warned = t; }
  assert.ok(t > 230 && t < 250, `${t} s`); assert.ok(t - warned > 28 && t - warned < 32, `warned at ${warned}`); assert.deepEqual(R.paid, []);
  const S = race(); let s = 0; for (let i = 0; i < 300 / DT; i++) { if (S.rc.state === 'racing') Object.assign(S.car, spot(s += 8 * DT)); S.rc.update(DT, S.car); } assert.equal(S.rc.state, 'racing', 'about 29 km/h');
});

/** Past gate 8 at 45 m to the side in lap 1, then on at `v`; `each(rc, s)` after every frame. */
function miss8(v, each = () => {}) {
  const R = race(), g = TRACK_CHECKPOINTS[8]; let s = 0;
  for (let t = 0; t < 900 && R.rc.state !== 'finished' && R.rc.state !== 'idle'; t += DT) { if (R.rc.state === 'racing') { s += v * DT; const p = spot(s); if (s < LAP && Math.hypot(p.x - g.x, p.z - g.z) < 60) p.z -= 45; Object.assign(R.car, p); } R.rc.update(DT, R.car); if (R.rc.state === 'racing') each(R.rc, s); }
  return R;
}
test('a missed gate is announced, and there is time to go round for it once more, even slowly', () => {
  for (const v of [12, 20, 40]) {
    let took = 0, first = null; const R = miss8(v, (rc, s) => { if (first === null && rc.past >= 1) first = s; if (!took && rc.playerClearedCount > 8) took = s; });
    assert.ok(took > LAP, `at ${v} m/s: gate 8 taken after ${took.toFixed(0)} m`); assert.equal(R.rc.state, 'finished', `at ${v} m/s`);
    const told = R.said.filter((q) => /GATE MISSED/.test(q)); assert.ok(told.length >= 2, `told ${told.length} times`); assert.match(told[0], /^GATE MISSED · \d+ m FROM YOU/);
    assert.ok(first < gate8() + 60 + 2 * v, `told ${(first - gate8()).toFixed(0)} m past it`);
  }
});
test('nobody who takes every gate is told that they missed one', () => {
  for (const v of [13, 25, 45]) { const R = race(); drive(R, () => v); assert.equal(R.rc.state, 'finished'); assert.ok(!R.said.some((q) => /MISSED|NO GATE/.test(q)), `at ${v} m/s`); }
  const hud = []; for (const lat of Object.values(DRIVERS)) race3('kestrel-r', lat, { each: (rc) => { rc.hud ??= { flash: (q) => hud.push(q) }; } }); assert.ok(!hud.some((q) => /MISSED/.test(q)), hud.join(' / '));
});

test('driving backwards costs you places at once', () => {
  const R = race(), { rc } = R; let s = 0, wrong = 0, n = 0, was = null; const near = (r) => ((r.lap || 1) - 1) * path.length + r.leg;
  for (let t = 0; t < 75 && rc.state !== 'idle';) { if (rc.state === 'racing') { t += DT; s += (t < 40 ? 45 : -25) * DT; Object.assign(R.car, spot(s)); } rc.update(DT, R.car); if (rc.state !== 'racing' || t < 40) continue;
    /* a rival is 16 m or less from its point `leg`: compare only when it is well clear of you */
    const gone = rc.rivals.map((r) => Math.floor(near(r) / path.length) * LAP + at[near(r) % path.length] - 8); if (gone.some((g) => Math.abs(g - s) < 25)) continue;
    n++; if (rc.playerPlace !== 1 + gone.filter((g) => g > s).length) wrong++; was = rc.playerPlace; }
  assert.ok(n > 800, `${n} frames`); assert.equal(wrong, 0, `${wrong} of ${n}`); assert.equal(was, 6);
});

test('arrest and death end the race, and main.js says where the player is', () => {
  const src = readFileSync('src/main.js', 'utf8'), body = (name) => src.slice(src.indexOf(`function ${name}(`), src.indexOf('\n}', src.indexOf(`function ${name}(`)));
  for (const f of ['onBust', 'onDeath']) assert.match(body(f), /raceCircuit\?\.endRace\(\)/, f);
  assert.match(src, /raceCircuit\.update\(dt, car, playerTarget\)/);
  /* Started on foot you are put in the car, before it goes to the grid: walking up to it took longer than the race waited. */
  const go = body('startCircuitRace'); assert.match(go, /if \(rail\?\.at\) \{ hud\.flash\(/, 'the railway says why'); assert.doesNotMatch(go, /useVehicle\(/); assert.ok(go.indexOf('onFoot.enter()') > 0 && go.indexOf('onFoot.enter()') < go.indexOf('resetCar(car)'));
  assert.doesNotMatch(src, /action === 'run' && isRacewayArea\(car\.x/, 'G asks where you are, not where the car stands');
});
