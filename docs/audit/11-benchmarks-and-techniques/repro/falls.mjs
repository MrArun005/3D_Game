/* 11-08: hits somebody from eight sides at three speeds with the game's own code and data (no browser). About 2 s.
 *   node docs/audit/11-benchmarks-and-techniques/repro/falls.mjs
 * The figures are joint rotations in the body's own frame, so a turn of the whole body does not count as a different fall. */
import { lib } from '../../../../tools/sense/motion.mjs';
import { StreetPeople, fleetClips } from '../../../../src/game/streetPeople.js';
import { HumanMotion } from '../../../../src/game/humanMotion.js';
import { prepareClip, samplePose, NJ } from '../../../../src/world/humanSkeleton.js';
const clips = Object.fromEntries(fleetClips(lib).map((c) => [c.name, prepareClip(c)])), names = lib.clips.map((c) => c.name);
const dt = 1 / 60, at = [0.2, 0.5, 1, 2], runs = [];
for (const speed of [2, 8, 15]) for (let d = 0; d < 8; d++) {
  const a = d * Math.PI / 4, s = Object.create(StreetPeople.prototype), p = { yaw: 0, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed };
  Object.assign(s, { count: 1, motion: [new HumanMotion(lib, 1, { style: 'man' })], input: { speed: 0, dir: 0, turn: 0, posture: 'normal' }, calm: new Uint8Array(1), chats: new Uint8Array(1) });
  const m = s.motion[0], poses = []; for (let f = 0; f < 60; f++) m.update(dt, s.input);
  for (let f = 1; f <= 125; f++) { s.fall(0, p, dt); if (at.some((t) => Math.round(t / dt) === f)) { const q = new Float32Array(NJ * 4), h = new Float32Array(3); const c = (n) => clips[typeof n === 'number' ? names[n] : n]; samplePose(c(m.clipA), m.timeA, c(m.clipB), m.timeB, m.mix, q, h); poses.push(q); } }
  runs.push({ speed, from: d * 45, turnedAtOnce: +(((p.yaw * 180 / Math.PI) + 360) % 360).toFixed(0), clip: typeof m.clipB === 'number' ? names[m.clipB] : m.clipB, other: typeof m.clipA === 'number' ? names[m.clipA] : m.clipA, poses });
}
const joints = new Set(); let worst = 0; for (const r of runs) r.poses.forEach((q, k) => { for (let j = 0; j < NJ * 4; j += 4) { let c = 0, n = 0; for (let e = 0; e < 4; e++) { c += q[j + e] * runs[0].poses[k][j + e]; n += q[j + e] ** 2; } if (n < 0.5) continue;   /* fingers: no clip data */ joints.add(j / 4); worst = Math.max(worst, 2 * Math.acos(Math.min(1, Math.abs(c))) * 180 / Math.PI); } });
for (const r of runs.slice(0, 8)) console.log(`pushed towards ${r.from} deg at ${r.speed} m/s: body turned in one frame to ${r.turnedAtOnce} deg, clips ${r.other} / ${r.clip}`);
console.log(`${runs.length} hits (8 directions x 2, 8, 15 m/s), ${at.length} moments each: ${joints.size} joints, largest difference of any joint between any fall and the first ${worst.toFixed(3)} deg`);
