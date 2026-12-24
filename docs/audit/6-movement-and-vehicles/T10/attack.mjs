/* T10 cross-check: every way we could think of to get off or through the lift bridge, in node, with the city's own solids.
   node attack.mjs <tree of the branch> [--before]   (--before: a tree without bridgeOnly, all landmarks) */
import path from 'node:path'; import { readFileSync, writeFileSync } from 'node:fs';
const T = path.resolve(process.argv[2]) + '/', src = (p) => import(T + 'src/' + p), only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const { buildCity } = await import(T + 'tools/sim/city.mjs'), { Walker, Driver, depthIn } = await import(T + 'tools/robot.mjs');
const { VEHICLE_PROFILES, HANDLING } = await src('vehicle/config.js'), { stepVehicle } = await src('vehicle/dynamics.js'), { TankVehicle } = await src('game/tank.js'), { Bicycle } = await src('vehicle/bicycle.js'), { KINDS } = await src('vehicle/bikeSpecs.js');
const { mulberry32 } = await src('core/rng.js');
const city = await buildCity({ full: true, hosted: true, near: (x, z) => x > 1500 && x < 2500 && z > 1900 && z < 3000 }), D = city.district, S = D.liftSystem;
const L = Math.hypot(S.b[0] - S.a[0], S.b[1] - S.a[1]), ux = (S.b[0] - S.a[0]) / L, uz = (S.b[1] - S.a[1]) / L, half = S.width / 2, along = Math.atan2(-uz, ux);
const at = (t, o) => [S.a[0] + ux * t - uz * o, S.a[1] + uz * t + ux * o], tOf = (x, z) => (x - S.a[0]) * ux + (z - S.a[1]) * uz, oOf = (x, z) => -(x - S.a[0]) * uz + (z - S.a[1]) * ux;
const [g0, g1, skew] = S.gaps[0], inGap = (t, side, pad = 0) => t > g0 + skew * side - pad && t < g1 + skew * side + pad;
const r1 = (v) => +(+v).toFixed(1), where = (x, z, y) => `t ${r1(tOf(x, z))} o ${r1(oOf(x, z))}${y === undefined ? '' : ' y ' + r1(y)}`;
const run = async (name, fn) => { if (only && !only.includes(name)) return; const t = Date.now(); const r = await fn(); console.log(`${name}: ${typeof r === 'string' ? r : JSON.stringify(r)}  [${((Date.now() - t) / 1000).toFixed(0)} s]`); };
const tally = (l) => { const m = {}; for (const e of l) (m[e.what] ??= []).push(e.at); return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, `${v.length}: ${v.slice(0, 8).join('; ')}`])); };
/* somebody who left the deck sideways, not through DOCK ROAD's opening nor over an end */
const off = (x, z) => { const t = tOf(x, z), o = oOf(x, z); return t > 1 && t < L - 1 && Math.abs(o) > half && !inGap(t, Math.sign(o), 1); };

/* 1. Everywhere a walker's circle fits, spread from the middle of the deck: does it reach the water? */
await run('flood', () => {
  const G = 0.2, w = new Walker(city), seen = new Set(), key = (i, j) => i * 100003 + j, start = at(L / 2, 0), q = [[0, 0, S.deckY]], wet = new Map(), t0 = -40, t1 = L + 40; seen.add(key(0, 0)); let n = 0;
  const cache = new Map(), boxes = (x, z) => { const k = `${Math.floor(x / 8)},${Math.floor(z / 8)}`; let b = cache.get(k); if (!b) { const cx = (Math.floor(x / 8) + 0.5) * 8, cz = (Math.floor(z / 8) + 0.5) * 8; b = city.world.nearbyBuildings(cx, cz).filter((s) => depthIn(s, cx, cz) > -8); cache.set(k, b); } return b; };
  const free = (x, z, y) => { for (const b of boxes(x, z)) { if (b.baseY !== undefined && y + 1.7 < b.baseY) continue; if (b.rail && y > b.height) continue; if (y > b.top - 0.12) continue; const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = x - b.x, dz = z - b.z; if (Math.abs(dx * c + dz * s) < b.hw + 0.42 && Math.abs(-dx * s + dz * c) < b.hd + 0.42) return false; } return true; };
  while (q.length) { const [i, j, y] = q.pop(); n++; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b, k = key(I, J); if (seen.has(k)) continue; const x = start[0] + I * G, z = start[1] + J * G, t = tOf(x, z), o = oOf(x, z); if (t < t0 || t > t1 || Math.abs(o) > 60) continue; const g = w.floor(x, z, y); if (g - y > 1.6 || !free(x, z, Math.min(y, g + 0.01))) continue; seen.add(k);
      if (D.inWater(x, z)) { const c = `${Math.round(t / 4) * 4},${Math.round(o / 4) * 4}`; if (!wet.has(c)) wet.set(c, where(x, z, y)); continue; } q.push([I, J, g]); } }
  return `${n} cells of 0.2 m reached; water reached at ${wet.size} places: ${[...wet.values()].slice(0, 40).join(' | ')}`;
});

/* 2. Cars: every profile, up to more than any can drive, at every angle, both walls, and the tower legs. */
await run('cars', () => {
  const bad = []; let n = 0, top = 0; const names = Object.keys(VEHICLE_PROFILES);
  for (const prof of names) for (const kmh of [20, 90, 200, 330]) for (const deg of [8, 25, 50, 90, 140]) for (const side of [-1, 1]) for (let t = 14; t < L - 14; t += kmh > 100 ? 23 : 47) {
    if (inGap(t, side, kmh > 100 ? 40 : 14)) continue; const d = new Driver(city); d.car.profile = VEHICLE_PROFILES[prof]; const c = d.car, yaw = along - side * deg * Math.PI / 180, [x, z] = at(t, side * (half - 9)); d.put(x, z, yaw); c.y = S.deckAt(t) + 0.62; c.vx = Math.cos(yaw) * kmh / 3.6; c.vz = -Math.sin(yaw) * kmh / 3.6; n++;
    for (let f = 0; f < 90; f++) { const w = d.step({ throttle: 1, brake: 0, steer: 0 }), q = tOf(c.x, c.z); top = Math.max(top, Math.hypot(c.vx, c.vz)); if (q < 3 || q > L - 3 || inGap(q, side, 5)) break; if (off(c.x, c.z) || (w && w !== 'thrown')) { bad.push({ what: off(c.x, c.z) ? 'left the deck' : w, at: `${prof} ${kmh} km/h ${deg} deg ${where(c.x, c.z)}` }); break; } }
  }
  return { runs: n, bodies: names.length, fastest: r1(top * 3.6), ...tally(bad) };
});

/* 3. Pushed: leaning on the wall while a big car keeps coming into you. */
await run('pushed', () => {
  const bad = []; let n = 0, far = 0;
  for (const side of [-1, 1]) for (let t = 20; t < L - 20; t += 20) for (const v of [5, 15, 30, 60]) for (const turned of [0, Math.PI / 2, 0.7]) {
    if (inGap(t, side, 8)) continue; const d = new Driver(city), c = d.car, [x, z] = at(t, side * (half - 2)); d.put(x, z, along + turned); c.y = S.deckAt(t) + 0.62; const y = along - side * Math.PI / 2, [bx, bz] = at(t, side * (half - 9)), ram = { x: bx, z: bz, yaw: y, reach: 5.5, radius: 1.35, offsets: [-3.5, -1.2, 1.2, 3.5], car: { speed: v }, tag: 'traffic' }; const was = c.obstacles; c.obstacles = () => [ram]; n++;
    for (let f = 0; f < 60 * 4; f++) { ram.car.speed = v; ram.x += Math.cos(y) * v / 60; ram.z -= Math.sin(y) * v / 60; if (Math.abs(oOf(ram.x, ram.z)) > half - 5) { const [a, b] = at(tOf(ram.x, ram.z), side * (half - 5)); ram.x = a; ram.z = b; } d.step({ throttle: 0, brake: 0, steer: 0 }); far = Math.max(far, Math.abs(oOf(c.x, c.z))); if (off(c.x, c.z)) { bad.push({ what: 'pushed through the wall', at: `${v} m/s turned ${turned.toFixed(1)} ${where(c.x, c.z)}` }); break; } }
    c.obstacles = was;
  }
  return { runs: n, furthest: r1(far), halfDeck: r1(half), ...tally(bad) };
});

/* 4. The tank. */
await run('tank', () => {
  const bad = []; let n = 0;
  for (const side of [-1, 1]) for (const deg of [10, 45, 90]) for (let t = 12; t < L - 12; t += 12) { if (inGap(t, side, 12)) continue; const [x, z] = at(t, side * (half - 6)), k = new TankVehicle({ add() {}, remove() {} }, city.world, null, null, { x, z, yaw: along - side * deg * Math.PI / 180 }); k.driver = {}; n++;
    for (let f = 0; f < 400; f++) { k.update({ throttle: 1, brake: 0, steer: 0 }, 1 / 60, {}); const q = tOf(k.x, k.z); if (q < 3 || q > L - 3 || inGap(q, side, 6)) break; if (off(k.x, k.z)) { bad.push({ what: 'left the deck', at: `${deg} deg ${where(k.x, k.z)}` }); break; } if (Math.abs(k.y - 0.65 - S.deckAt(q)) > 0.3 && Math.abs(oOf(k.x, k.z)) < half) { bad.push({ what: 'not at the deck\'s height', at: `${r1(k.y)} ${where(k.x, k.z)}` }); break; } } }
  return { runs: n, ...tally(bad) };
});

/* 5. Bicycles: at the walls, hopping, at every angle. */
await run('bicycle', () => {
  const bad = [], w = new Walker(city); let n = 0, thrown = 0;
  for (const kind of KINDS) for (const v of [4, 8, 13]) for (const deg of [10, 30, 60, 90]) for (const side of [-1, 1]) for (const hop of [0, 1]) for (let t = 10; t < L - 10; t += 18) { if (inGap(t, side, 10)) continue; const b = new Bicycle(kind), [x, z] = at(t, side * (half - 5)), y = S.deckAt(t); b.reset(x, z, along - side * deg * Math.PI / 180, y); b.v = v; n++;
    const W = { ground: w.floor, solve: (x, z, r, y) => w.solid(x, z, r, null, y), wet: 0, soft: 0 };
    for (let f = 0; f < 240; f++) { const c = b.update(1 / 60, { pedal: 1, sprint: true, hop: hop && f % 50 === 8 ? 1 : false }, W), q = tOf(b.x, b.z); if (q < 3 || q > L - 3 || inGap(q, side, 4)) break; if (off(b.x, b.z)) { bad.push({ what: 'left the deck', at: `${kind} ${v} m/s ${deg} deg ${where(b.x, b.z)}` }); break; } if (c) { thrown++; break; } } }
  return { runs: n, thrownAtTheWall: thrown, ...tally(bad) };
});

/* 6. On foot: random running, jumping, turning, hugging the walls, at 60, 20 and 15 frames a second. */
await run('foot', () => {
  const bad = []; let n = 0, m = 0, climbs = 0;
  for (const dt of [1 / 60, 1 / 20, 8 / 120]) for (let s = 0; s < 40; s++) { const rand = mulberry32(100 + s), w = new Walker(city); w.dt = dt; const side = s % 2 ? 1 : -1, t = 10 + rand() * (L - 20); if (inGap(t, side, 5)) continue; w.put(...at(t, side * (half - 3)), along); n++; let yaw = along, left = 0;
    for (let f = 0; f < 60 / dt; f++) { if ((left -= dt) < 0) { left = 0.3 + rand() * 2.5; yaw = along - side * (rand() < 0.7 ? 0.2 + rand() * 2.7 : -rand() * 3); } const b = w.step({ throttle: 1, hold: rand() < 0.95, handbrake: rand() < 0.4, strafe: 0 }, yaw), q = w.me; if (tOf(q.x, q.z) < 2 || tOf(q.x, q.z) > L - 2 || inGap(tOf(q.x, q.z), Math.sign(oOf(q.x, q.z)), 6) && Math.abs(oOf(q.x, q.z)) > half - 2) break; if (q.climb) climbs++; if (b || q.swimming || off(q.x, q.z)) { bad.push({ what: q.swimming ? 'in the water' : off(q.x, q.z) ? 'left the deck' : b, at: `dt ${dt.toFixed(3)} seed ${s} ${where(q.x, q.z, q.y)}` }); break; } } m += w.metres; }
  return { runs: n, metres: Math.round(m), ...tally(bad) };
});

/* 7. Swimming: under it from both sides, along it, and at every wall from the water. */
await run('swim', () => {
  const ends = [], bad = []; let n = 0, under = 0, stuck = 0;
  for (let t = -10; t < L + 10; t += 6) for (const side of [-1, 1]) for (const turn of [0, 0.6, -0.6]) for (const o of [half + 14, half + 5]) { const [x, z] = at(t, side * o); if (!D.inWater(x, z)) continue; const w = new Walker(city), q = w.me; w.put(x, z, along); q.y = -3.06; q.swimming = true; q.isGrounded = false; n++; const yaw = along + side * Math.PI / 2 + turn; let out = null, wasUnder = false;
    for (let f = 0; f < 60 * 45; f++) { const b = w.step({ throttle: 1, hold: true }, yaw), O = oOf(q.x, q.z), t1 = tOf(q.x, q.z); if (Math.abs(O) < half && t1 > 0 && t1 < L && q.swimming) wasUnder = true; if (b && b !== 'thrown') { bad.push({ what: b, at: where(q.x, q.z, q.y) }); break; } if (!q.swimming && !q.climb && q.isGrounded) { out = q; break; } if (O * side < -half - 12) { out = 'crossed'; break; } }
    if (wasUnder) under++; if (out === 'crossed') ends.push({ what: 'swam out the other side', at: `${r1(t)}` }); else if (out) { const y = q.y, d = S.deckAt(tOf(q.x, q.z)), inDeck = Math.abs(oOf(q.x, q.z)) < half; ends.push({ what: inDeck ? (Math.abs(y - d) < 0.4 ? 'climbed up onto the deck' : 'stands under the deck') : 'climbed out beside it', at: where(q.x, q.z, y) }); } else { stuck++; ends.push({ what: 'still in the water after 45 s', at: where(q.x, q.z, q.y) }); } }
  return { runs: n, wereUnderIt: under, ...tally(ends), ...tally(bad) };
});

/* 8. T9: the ground your car is drawn on, against the ground it drives on. */
await run('pose', async () => {
  const code = readFileSync(process.env.POSE, 'utf8').replace(/from '\.\.\/world\//g, `from '${T}src/world/`); const { carPose } = await import((writeFileSync('/tmp/claude-0/s/064268273202/scratchpad/lb/src/vehicle/_pose_check.js', code), T + 'src/vehicle/_pose_check.js')); let n = 0, worst = 0, w2 = 0, jump = 0, ups = 0;
  for (let t = 1; t < L - 1; t += 1) for (let o = -half + 1; o < half; o += 1) { const [x, z] = at(t, o), y = S.deckAt(t) + 0.62, p = carPose({ y, vy: 0 }, x, z), g = city.groundHeightAt(x, z, y - 0.6); n++; worst = Math.max(worst, Math.abs(p.ground - g)); w2 = Math.max(w2, Math.abs(g - S.deckAt(t))); }
  for (const way of [0, 1]) for (const o of [-19, -6, 6, 19]) { const d = new Driver(city), c = d.car, t = way ? L + 25 : -25; d.put(...at(t, o), along + way * Math.PI); c.vx = Math.cos(c.yaw) * 25; c.vz = -Math.sin(c.yaw) * 25; let last = null; for (let f = 0; f < 60 * 17; f++) { const e = (way ? -1 : 1) * (o - oOf(c.x, c.z)) * 0.05; d.step({ throttle: 0.5, brake: 0, steer: Math.max(-1, Math.min(1, -(e) )) }); const p = carPose(c, c.x, c.z), body = p.ground + p.lift; if (last !== null) { jump = Math.max(jump, Math.abs(body - last)); } last = body; ups++; } }
  return { points: n, drawnAgainstPhysics: worst.toFixed(4), groundAgainstDeck: w2.toFixed(3), framesDriven: ups, bodyMovesAtMostPerFrame: jump.toFixed(3) };
});
process.exit(0);
