/* Can a driver win the raceway race? The game's own car physics and rivals, a simple driver: aims ahead, brakes for the bend it can see.
   node tools/sim/raceway.mjs [rivals' top speed, m/s]    `lat`: how hard it dares to corner, m/s2. Flat open tarmac, no walls: over 9 m off the middle is off the track. */
import { stepVehicle, steerLimit } from '../../src/vehicle/dynamics.js';
import { getVehicleProfile, HANDLING } from '../../src/vehicle/config.js';
import { openField, settled, CAR, H } from './handling.mjs';
import { RaceCircuit } from '../../src/game/raceCircuit.js';
import { getSampledTrack } from '../../src/world/raceTrack.js';
const c = getSampledTrack(20), M = c.length, W = 6.5, o = c.map(() => 0), at = (i) => { const k = ((i % M) + M) % M, q = c[k]; return { x: q.x + q.nx * o[k], z: q.z + q.nz * o[k] }; };
for (let r = 0; r < 1500; r++) for (let i = 0; i < M; i++) { const a = at(i - 4), b = at(i + 4), q = c[i]; o[i] += 0.4 * (Math.max(-W, Math.min(W, ((a.x + b.x) / 2 - q.x) * q.nx + ((a.z + b.z) / 2 - q.z) * q.nz)) - o[i]); }      // the short way round, inside the kerbs
const line = c.map((_, i) => at(i)), gap = line.map((p, i) => Math.hypot(line[(i + 1) % M].x - p.x, line[(i + 1) % M].z - p.z));
const bend = line.map((p, i) => { const a = line[(i - 4 + M) % M], b = line[(i + 4) % M], A = Math.hypot(p.x - a.x, p.z - a.z), B = Math.hypot(b.x - p.x, b.z - p.z), C = Math.hypot(b.x - a.x, b.z - a.z); return 2 * Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / (A * B * C); });
/** One race. `lat`: the cornering it dares. `rivals`: their top speed in place of the game's. `each(rc, car)` after every step of the race. */
export function drive(id, lat, { rivals = null, each } = {}) {
  openField(); CAR.assist = HANDLING.gta; CAR.profile = getVehicleProfile(id);
  const car = settled(), y = car.y, rc = new RaceCircuit({}, null, { makeCar: () => ({}) }); rc.startCircuitRace(car); car.vx = car.vz = 0; car.y = y;
  if (rivals) for (const r of rc.rivals) r.topSpeed = rivals * r.skill;
  const cap = bend.map((k) => Math.sqrt(lat / Math.max(k, 1e-5))); for (let r = 0; r < 2; r++) for (let i = M - 1; i >= 0; i--) cap[i] = Math.min(cap[i], Math.sqrt(cap[(i + 1) % M] ** 2 + 2 * 8 * gap[i]));
  let near = 0, off = 0; const laps = [];
  for (let t = 0; rc.state !== 'finished' && t < 400; t += H) {
    if (rc.state === 'racing') { const v = Math.hypot(car.vx, car.vz);
      let bd = Infinity; const was = near; for (let k = -6; k < 25; k++) { const i = (was + k + M) % M, d = Math.hypot(line[i].x - car.x, line[i].z - car.z); if (d < bd) { bd = d; near = i; } }
      if (Math.hypot(c[near].x - car.x, c[near].z - car.z) > 9) off += H;
      let a = near, L = 0; while (L < 6 + v * 0.35) { L += gap[a]; a = (a + 1) % M; } let turn = Math.atan2(-(line[a].z - car.z), line[a].x - car.x) - car.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      car.steerTarget = Math.max(-1, Math.min(1, Math.atan2(2 * 2.7 * Math.sin(turn), L) / steerLimit(car))); let b2 = near, m = 0; while (m < v * 0.15) { m += gap[b2]; b2 = (b2 + 1) % M; }
      const e = cap[b2] - v; car.wantsForward = true; car.throttle = e > 0 ? Math.min(1, e * 0.5) : 0; car.brake = e < -0.5 ? Math.min(1, -e * 0.3) : 0; stepVehicle(car, H); }
    const l = rc.lap; rc.update(H, car); if (rc.lap !== l) laps.push(rc.lastLapTime); if (rc.state === 'racing') each?.(rc, car);
  }
  openField(false); CAR.assist = CAR.profile = null;
  return { place: rc.state === 'finished' ? rc.playerPlace : null, time: rc.totalRaceTime, laps: [...laps, rc.lastLapTime], off };
}
export const DRIVERS = { careful: 9, good: 13, hard: 20 };
if (process.argv[1]?.endsWith('raceway.mjs')) for (const id of ['kestrel-r', 'riva-6']) for (const lat of [7, 9, 11, 13, 15, 17, 20, 24]) {
  const r = drive(id, lat, { rivals: +process.argv[2] || null });
  console.log(`${id}, corners at ${lat} m/s2: ${r.place ? `place ${r.place} of 6, ${r.time.toFixed(0)} s, laps ${r.laps.map((q) => q.toFixed(1)).join(' ')}` : 'did not finish'}, off the track ${r.off.toFixed(1)} s`);
}
