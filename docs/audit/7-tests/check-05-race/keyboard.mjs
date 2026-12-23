// A less perfect driver than tools/sim/raceway.mjs: keys (left, right, gas, brake are on or off), 0.25 s behind what it sees, misjudges each bend's speed,
// and drives near the middle instead of on a worked-out racing line. The game's own physics and key steering. node keyboard.mjs <checkout>
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const R = (p) => import(pathToFileURL(resolve(process.argv[2], p)).href);
const { stepVehicle, steerLimit } = await R('src/vehicle/dynamics.js'), { getVehicleProfile, HANDLING } = await R('src/vehicle/config.js'), { openField, settled, CAR, H } = await R('tools/sim/handling.mjs');
const { RaceCircuit } = await R('src/game/raceCircuit.js'), { getSampledTrack } = await R('src/world/raceTrack.js'), { driveSteer } = await R('src/game/input.js'), { drive: theirs } = await R('tools/sim/raceway.mjs');
const c = getSampledTrack(20), M = c.length, HALF = 4;
const rnd = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
function race(id, lat, { seed = 1, width = 0, delay = 0.25, error = 0.08, keys = true } = {}) {
  openField(); CAR.assist = HANDLING.gta; CAR.profile = getVehicleProfile(id); const r = rnd(seed);
  const o = c.map(() => 0), at = (i) => { const k = ((i % M) + M) % M, q = c[k]; return { x: q.x + q.nx * o[k], z: q.z + q.nz * o[k] }; };
  if (width) for (let n = 0; n < 1500; n++) for (let i = 0; i < M; i++) { const a = at(i - HALF), b = at(i + HALF), q = c[i]; o[i] += 0.4 * (Math.max(-width, Math.min(width, ((a.x + b.x) / 2 - q.x) * q.nx + ((a.z + b.z) / 2 - q.z) * q.nz)) - o[i]); }
  const line = c.map((_, i) => at(i)), gap = line.map((p, i) => Math.hypot(line[(i + 1) % M].x - p.x, line[(i + 1) % M].z - p.z));
  const bend = line.map((p, i) => { const a = line[(i - 4 + M) % M], b = line[(i + 4) % M], A = Math.hypot(p.x - a.x, p.z - a.z), B = Math.hypot(b.x - p.x, b.z - p.z), C = Math.hypot(b.x - a.x, b.z - a.z); return 2 * Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / (A * B * C); });
  const judge = Array.from({ length: 23 }, () => 1), cap = bend.map((k) => Math.sqrt(lat / Math.max(k, 1e-5)));
  for (let n = 0; n < 2; n++) for (let i = M - 1; i >= 0; i--) cap[i] = Math.min(cap[i], Math.sqrt(cap[(i + 1) % M] ** 2 + 2 * 7 * gap[i]));
  const car = settled(), y = car.y, rc = new RaceCircuit({}, null, { makeCar: () => ({}) }); rc.startCircuitRace(car); car.vx = car.vz = 0; car.y = y;
  let near = 0, off = 0, lap = 0, key = 0, hold = 0, duty = 0; const seen = [];
  for (let t = 0; rc.state !== 'finished' && t < 600; t += H) {
    if (rc.state === 'racing') {
      const v = Math.hypot(car.vx, car.vz); let bd = Infinity; const was = near; for (let k = -6; k < 25; k++) { const i = (was + k + M) % M, d = Math.hypot(line[i].x - car.x, line[i].z - car.z); if (d < bd) { bd = d; near = i; } }
      if (Math.hypot(c[near].x - car.x, c[near].z - car.z) > 9) off += H;
      if (rc.lap !== lap) { lap = rc.lap; for (let i = 0; i < judge.length; i++) judge[i] = 1 + (r() * 2 - 1) * error; }
      const px = car.x + car.vx * delay, pz = car.z + car.vz * delay, pyaw = car.yaw + (car.yawRate || 0) * delay * 0.8;   // where it will be when its hands act
      let a = near, m = 0, L = 0; while (m < 7 + v * (0.45 + delay)) { m += gap[a]; a = (a + 1) % M; } L = Math.hypot(line[a].x - px, line[a].z - pz); let turn = Math.atan2(-(line[a].z - pz), line[a].x - px) - pyaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      seen.push({ want: Math.max(-1, Math.min(1, Math.atan2(2 * 2.7 * Math.sin(turn), L) / steerLimit(car))), e: cap[near] * judge[Math.floor(near / 20)] - v }); const s = seen[Math.max(0, seen.length - 1 - Math.round(delay / H))];
      if (keys) { if ((hold -= H) <= 0) { const u = duty + s.want; key = Math.abs(u) > 0.5 ? Math.sign(u) : 0; duty = Math.max(-1, Math.min(1, u - key)); hold = 0.08; }   // taps whose share of the time is the lock it wants
        car.steerTarget = driveSteer(car.steerTarget, key, v, H); car.throttle = s.e > 0 ? 1 : 0; car.brake = s.e < -1.5 ? 1 : 0; if (car.brake && Math.abs(s.want) > 0.5) car.brake = 0; }
      else { car.steerTarget = s.want; car.throttle = s.e > 0 ? Math.min(1, s.e * 0.5) : 0; car.brake = s.e < -0.5 ? Math.min(1, -s.e * 0.3) : 0; }
      car.wantsForward = true; stepVehicle(car, H);
    }
    rc.update(H, car);
  }
  openField(false); CAR.assist = CAR.profile = null; return { place: rc.state === 'finished' ? rc.playerPlace : null, time: rc.totalRaceTime, off };
}
const show = (n, rs) => console.log(`${n}: ${rs.map((r) => `${r.place ? `P${r.place} ${r.time.toFixed(0)}s` : 'not finished'}${r.off > 0.5 ? ` off ${r.off.toFixed(0)}s` : ''}`).join(' | ')}`);
for (const lat of [9, 13, 20]) {
  show(`theirs, ${lat}`, [theirs('kestrel-r', lat)]);
  show(`  middle of the road, else as good`, [race('kestrel-r', lat, { delay: 0, error: 0, keys: false })]);
  show(`  racing line, 0.25 s late, misjudging`, [1, 2, 3].map((seed) => race('kestrel-r', lat, { seed, width: 6.5, keys: false })));
  show(`  keys, 0.25 s late, 4 m of the road`, [1, 2, 3, 4, 5].map((seed) => race('kestrel-r', lat, { seed, width: 4 })));
  show(`  keys, 0.15 s late, racing line`, [1, 2, 3, 4, 5].map((seed) => race('kestrel-r', lat, { seed, width: 6.5, delay: 0.15, error: 0.04 })));
}
