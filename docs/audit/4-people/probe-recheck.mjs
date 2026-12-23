// Second round, answering slice 5: a gunshot at the game's own 24 m, where people are when they are taken away,
// who shakes when all is calm, and in which postures a turn clip can play. ~1 min. node docs/audit/4-people/probe-recheck.mjs
import { buildCity } from '../../../tools/sim/city.mjs';
const { world, district, THREE } = await buildCity();
const { Crowd, inWall } = await import('../../../src/game/crowd.js');
const { HumanMotion, motionInput } = await import('../../../src/game/humanMotion.js');
const { lib } = await import('../../../tools/sense/motion.mjs');
const N = 110, dt = 1 / 60, tot = { ran: 0, shook: 0, gone: 0, goneInside: 0, goneOpen: 0, longest: 0, calm: 0, calmMate: 0, calmMargin: 0 }, why = {};
class Bodies { constructor() { this.m = Array.from({ length: N }, (_, i) => new HumanMotion(lib, i + 1, {})); this.I = motionInput(); this.reach = new Float32Array(N).fill(1); }
  arrive(i, p) { this.m[i].reset(p.speed); if (p.speed > .15 && p.speed < 2) p.speed = p.mate?.met ? p.mate.speed : this.m[i].pace; }
  pace(i, p, w) { this.I.speed = w; this.I.posture = p.panic > 0 ? 'panic' : 'normal'; this.m[i].update(dt, this.I); return this.m[i].speed; }
  fall() {} write() {} hide() {} flush() {} }
const half = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) > 3;
for (const [x, z] of [[2300, 1500], [2354, 1408], [2484, 1720], [2200, 1300], [2600, 1600], [2750, 1400], [2050, 1500], [2420, 1250], [2700, 1700], [2150, 1650]]) {
  const c = new Crowd(new THREE.Scene(), district, N), you = { x, z, speed: 0, yaw: 0, onFoot: true }; let T = 0;
  c.solids = (a, b) => world.nearbyBuildings(a, b); c.things = world.things; c.bodies = new Bodies(); c.fleet.write = c.fleet.flush = c.fleet.hide = () => {};
  const run = (s, each) => { const flips = c.people.map(() => 0); for (let f = 0; f < s * 60; f++) { const was = c.people.map((p) => [p.live, p.x, p.z, p.yaw]); T += dt; c.signalTime = T; c.update(you, dt); c.people.forEach((p, i) => { if (was[i][0] && p.live && !(p.panic > 0) && half(p.yaw, was[i][3]) && Math.hypot(p.x - was[i][1], p.z - was[i][2]) < .001) flips[i]++; each?.(p, i, was[i]); }); } return flips; };
  run(5); const calm = run(20), stuck = new Set();
  c.people.forEach((p, i) => { if (calm[i] > 300) { stuck.add(i); tot.calm++; if (p.mate && !p.talks) tot.calmMate++; if (inWall(p.walls, p.x, p.z)) tot.calmMargin++; } });
  const set = new Set(c.people.map((p, i) => i).filter((i) => c.people[i].live && !stuck.has(i) && Math.hypot(c.people[i].x - x, c.people[i].z - z) <= 24)), gone = new Set();
  c.panic(x, z, 24); tot.ran += set.size;
  const fl = run(30, (p, i, w) => { if (!set.has(i) || gone.has(i) || (p.live && Math.hypot(p.x - w[1], p.z - w[2]) < 3)) return; gone.add(i); tot.gone++; inWall(world.nearbyBuildings(w[1], w[2]), w[1], w[2], 0) ? tot.goneInside++ : tot.goneOpen++; });
  for (const i of set) if (!gone.has(i) && fl[i] > 60) { const p = c.people[i]; tot.shook++; tot.longest = Math.max(tot.longest, fl[i] / 60); const k = district.roadDepth(p.x, p.z) < .5 ? 'road' : inWall(p.walls, p.x, p.z) ? 'wall margin' : 'leash or other'; why[k] = (why[k] ?? 0) + 1; }
}
console.log('shots at 10 places, 24 m:', JSON.stringify(tot), 'where the shaking stand at the end', JSON.stringify(why));
for (const posture of ['normal', 'panic', 'crouch', 'talk', 'listen', 'phone', 'guard', 'aim']) { const m = new HumanMotion(lib, 1, {}), I = motionInput(); I.speed = 0; I.posture = posture; I.turn = 2; let n = 0; for (let f = 0; f < 180; f++) { m.update(dt, I); const q = m._pair; if (f > 60 && /^turn_/.test(q.b?.name ?? '')) n++; } console.log('turn at 2 rad/s,', posture.padEnd(7), 'turn clip in', n, 'of 119 frames'); }
process.exit(0);
