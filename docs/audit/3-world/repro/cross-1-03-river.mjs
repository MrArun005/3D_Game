// Cross-check of 1-03: what stands round the swim spot when the streamer is centred on the parked car, and when on the player.
// node cross-1-03-river.mjs [--hosted]   (--hosted = the live edition: full map)
import { bootWorld } from '../../../../tools/inspect-world.mjs';
const { InstanceBatch } = await import('../../../../src/world/catalogue.js');
const { Forest } = await import('../../../../src/world/forest.js');
const { buildRiverside } = await import('../../../../src/world/riverside.js');
const full = process.argv.includes('--hosted');
const o = await bootWorld({ full, landmarks: !full }), w = o.world;
let list = [];
InstanceBatch.prototype.add = (n, m) => { if (n) { const e = m.isMatrix4 ? m.elements : m; list.push([e[12], e[14]]); } };
InstanceBatch.prototype.emit = async () => null; Forest.prototype.add = () => {};
const CAR = [2354, 1408], RIVER = [1716, 1576], R = 120;                      // RIVER: fix/find-the-features src/game/tryIt.js
const near = (l) => l.filter(([x, z]) => Math.hypot(x - RIVER[0], z - RIVER[1]) < R).length;
console.log('edition', full ? 'hosted, full map' : 'compact', '| car to river', Math.hypot(CAR[0] - RIVER[0], CAR[1] - RIVER[1]).toFixed(0), 'm | in water', o.district.inWater(...RIVER));
console.log('stand-in buildings within', R, 'm:', near(w.farAt));
for (const radius of [1, 2]) for (const [who, at] of [['car', CAR], ['player', RIVER]]) {
  w.radius = radius; w.primed = false; w.update(-99999, -99999, 0, 0); w.primed = false; list = []; w.update(...at, 0, 0);
  const keys = [...w.chunks.keys()].map((k) => k.split(',').map(Number));
  const gap = Math.min(...keys.map(([a, b]) => Math.hypot(Math.max(a * 256 - RIVER[0], RIVER[0] - a * 256 - 256, 0), Math.max(b * 256 - RIVER[1], RIVER[1] - b * 256 - 256, 0))));
  const sol = [...w.solidsByChunk.values()].flat().map((b) => [b.x, b.z]), cars = [...w.parkedByChunk.values()].flat().map((c) => [c.x, c.z]), hidden = [...w.farHidden].filter((i) => Math.hypot(w.farAt[i][0] - RIVER[0], w.farAt[i][1] - RIVER[1]) < R).length;
  console.log(`radius ${radius}, streamed round the ${who}: chunks ${keys.length}, nearest one ${gap.toFixed(0)} m away, walls ${near(sol)}, props ${near(list)}, parked ${near(cars)}, stand-ins hidden ${hidden}`);
}
process.exit(0);
