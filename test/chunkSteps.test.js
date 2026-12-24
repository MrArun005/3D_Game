/* The longest build step really reaches F3 and the photo line (audit 14: it said 0 for ever). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.addEventListener ??= () => {};
const { DistrictWorld } = await import('../src/world/districtWorld.js');
const { Stats } = await import('../src/ui/stats.js');
const wait = (ms) => { const t = performance.now(); while (performance.now() - t < ms); };

test('a chunk hands over its whole cost and its longest single step', () => {
  // the real update() round a chunk whose steps are known: 2, 9 and 1 ms
  const world = Object.create(DistrictWorld.prototype), s = new Stats(), done = [];
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').match(/world\.onChunkDone = .*;/)[0];
  new Function('world', 'stats', src)({ set onChunkDone(f) { done.push(f); } }, s);        // the line main.js really runs
  assert.equal(done.length, 1);
  const body = readFileSync(new URL('../src/world/districtWorld.js', import.meta.url), 'utf8').match(/const b = this\.building;\n[\s\S]*?this\.onChunkDone\([^)]*\);/)[0];
  const pump = new Function('wasPrimed', body + '\n}');
  world.building = { gen: (function* () { wait(2); yield; wait(9); yield; wait(1); })() }; world.onChunkDone = done[0];
  for (let i = 0; i < 3; i++) pump.call(world, true);
  assert.ok(s.chunkTotals[0] >= 12, `whole ${s.chunkTotals[0]}`); assert.ok(s.worstStepMs >= 9 && s.worstStepMs < s.chunkTotals[0], `longest ${s.worstStepMs}`);
});
