// Independent check of the drawn height of your car (review/07-car-height). Run it from the root of the code under test:
//   node <this file> [minutes=20] [seed=1]
// The real car, walls, props and ground of the whole bay (public edition), driven at random at street level, on decks, off the road and on the
// raceway. At frames of uneven length the picture's sums are done with carPose and with the old line, and compared with the physics itself.
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const at = (p) => import(pathToFileURL(resolve(p))), [, , mins = 20, sd = 1] = process.argv;
const { buildCity } = await at('tools/sim/city.mjs'), { Driver } = await at('tools/robot.mjs'), { stepVehicle } = await at('src/vehicle/dynamics.js'), { V } = await at('src/vehicle/config.js'), { carPose } = await at('src/vehicle/carPose.js'), { mulberry32 } = await at('src/core/rng.js'), { groundHeightAt } = await at('src/world/metrics.js');
const rand = mulberry32(+sd), city = await buildCity({ full: true }), D = city.district, d = new Driver(city), car = d.car, G = D.graph, STEP = 1 / 120;
const kinds = {}, worst = {}, note = (kind, k, v, say) => { const o = (kinds[kind] ??= { frames: 0, air: 0, newOff: 0, oldOff: 0, newJump: 0, oldJump: 0, plate: 0, sunk: 0 }); if (v > o[k]) { o[k] = v; worst[kind + ' ' + k] = say; } return o; };
const run = (kind, seconds) => {
  let t = 0, acc = 0, was = null, wasOld = null, steer = 0, gas = 1, next = 0, flips = 0, side = null;
  while (t < seconds) {
    const dt = 1 / (18 + rand() * 130); t += dt; acc += dt; if (t > next) { next = t + 0.4 + rand() * 1.4; steer = (rand() - 0.5) * (rand() < 0.3 ? 2 : 0.5); gas = rand() < 0.8 ? 1 : 0; }
    car.throttle = gas; car.brake = gas ? 0 : 0.6; car.wantsForward = !!gas; car.wantsReverse = false; car.steerTarget = steer; let moved = 0, n = 0; city.debris.update(car, dt);
    while (acc >= STEP && n++ < 8) { const y = car.y; stepVehicle(car, STEP); acc -= STEP; moved += Math.abs(car.y - y); } const last = Math.abs(car.vy) * STEP;
    if (!Number.isFinite(car.x + car.y + car.z)) throw new Error('not a number'); if (D.inWater(car.x, car.z)) return;
    const a = Math.min(1, acc / STEP), x = car.prevX + (car.x - car.prevX) * a, z = car.prevZ + (car.z - car.prevZ) * a, p = carPose(car, x, z, a, STEP, {}), body = p.ground + p.lift, want = car.y - V.rideHeight, heave = car.prevHeave + (car.heave - car.prevHeave) * a, oldG = D.elevationAt(x, z), old = oldG + heave, say = `${x.toFixed(0)},${z.toFixed(0)} y ${car.y.toFixed(2)} ground ${p.ground.toFixed(2)} v ${car.speed.toFixed(0)}`;
    const o = note(kind, 'newOff', Math.abs(body - want) - last, say); o.frames++; if (car.airborne) o.air++; note(kind, 'oldOff', Math.abs(old - want), say); if (was !== null && n) { note(kind, 'newJump', Math.abs(body - was) - moved - last - (o.lastV ?? 0), say); note(kind, 'oldJump', Math.abs(old - wasOld) - moved, say); } o.lastV = last; was = body; wasOld = old;
    // the plate the car stands on in the picture (shadow, lamps) against the four wheels' own ground: the nearest wheel
    if (car.wheelGround) note(kind, 'plate', Math.min(...car.wheelGround.map((g) => Math.abs(g - p.ground))), say); note(kind, 'sunk', -p.lift, say);
    const wx = car.speed; if (t > 3 && wx < 0.3 && gas) { side = (side ?? 0) + dt; if (side > 1.2) return; } else side = 0;
  }
};
const put = (x, z, yaw, hint, v) => { d.put(x, z, yaw); car.y = groundHeightAt(x, z, hint) + V.rideHeight; car.vx = Math.cos(yaw) * v; car.vz = -Math.sin(yaw) * v; car.fwdSpeed = car.speed = v; };
const S = D.segments, decks = S.filter((s) => { const x = (s.ax + s.bx) / 2, z = (s.az + s.bz) / 2; return D.elevationAt(x, z) > 2; }), under = []; for (let x = 0; x < 4200; x += 6) for (let z = 0; z < 3000; z += 6) if (D.elevationAt(x, z) - D.elevationAt(x, z, 0) > 2 && !D.inWater(x, z) && !city.world.nearbyBuildings(x, z).some((b) => Math.hypot(b.x - x, b.z - z) < 1.5)) under.push([x, z]);
const pick = (l) => l[Math.floor(rand() * l.length)], each = (+mins * 60) / 5;
for (const [kind, start] of Object.entries({
  street: () => { const s = pick(S.filter((q) => !decks.includes(q))); put(s.ax, s.az, Math.atan2(-(s.bz - s.az), s.bx - s.ax), 0, 5 + rand() * 25); },
  deck: () => { const s = pick(decks), f = rand() < 0.5, x = (s.ax + s.bx) / 2, z = (s.az + s.bz) / 2; put(x, z, Math.atan2(-(s.bz - s.az), s.bx - s.ax) + (f ? Math.PI : 0) + (rand() - 0.5) * 0.6, 50, 10 + rand() * 35); },
  under: () => { const [x, z] = pick(under); put(x, z, rand() * 6.28, 0, rand() * 25); },
  'off road': () => { const s = pick(S); put(s.ax, s.az, rand() * 6.28, 0, 10 + rand() * 30); },
  drop: () => { const s = pick(decks); put((s.ax + s.bx) / 2, (s.az + s.bz) / 2, rand() * 6.28, 50, 25 + rand() * 25); car.y += rand() * 3; car.vy = rand() * 6; },
})) { for (let t = 0; t < each; t += 12) { start(); run(kind, 12); } }
console.log(`${under.length} places 6 m apart lie under a deck, ${decks.length} road pieces on one`); console.log('metres; newOff/oldOff: the body against the physics; Jump: more than the physics moved it; plate: ground under the car against its nearest wheel; sunk: body below its place'); console.table(Object.fromEntries(Object.entries(kinds).map(([k, { lastV, ...o }]) => [k, Object.fromEntries(Object.entries(o).map(([a, b]) => [a, +b.toFixed(3)]))])));
for (const [k, v] of Object.entries(worst)) if (/new|plate|sunk/.test(k)) console.log(k, v); process.exit(0);
