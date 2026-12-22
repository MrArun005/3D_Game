/* Small faults of the railway, each with the check that finds it again. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const P = await import('../src/world/railPlan.js');
const { District } = await import('../src/world/district.js');
const { TokyoRail } = await import('../src/world/tokyoRail.js');
const { buildCar } = await import('../src/world/railCars.js');
const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url), 'utf8')));

test('the ceiling of a car is shut from cove to cove', () => {
  for (const fam of ['commuter', 'metro']) for (const head of [true, false]) {
    const { body } = buildCar(fam, head), p = body.attributes.position, ix = body.index, x = 0.31, down = [];
    /* every face you see from below that crosses x, between head height and the roof */
    for (let i = 0; i < ix.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => ix.getX(i + k)), X = [p.getX(a), p.getX(b), p.getX(c)]; if (Math.min(...X) > x || Math.max(...X) < x) continue;
      const Y = [p.getY(a), p.getY(b), p.getY(c)], Z = [p.getZ(a), p.getZ(b), p.getZ(c)]; if (Math.min(...Y) < 2.9 || Math.max(...Y) > 3.3) continue;
      if ((Z[1] - Z[0]) * (X[2] - X[0]) - (X[1] - X[0]) * (Z[2] - Z[0]) < -1e-9) down.push([X, Z]);
    }
    for (let z = -1; z <= 1; z += 0.002) assert.ok(down.some(([X, Z]) => { const s = [0, 1, 2].map((k) => { const j = (k + 1) % 3; return (X[j] - X[k]) * (z - Z[k]) - (Z[j] - Z[k]) * (x - X[k]); }); return s.every((v) => v >= -1e-9) || s.every((v) => v <= 1e-9); }), `${fam}: open at z ${z.toFixed(3)}`);
  }
});
