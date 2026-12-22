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
const { boardOf, goingOf, goingText, cell, sheetRoom, KIND } = await import('../src/world/railLook.js');
const { shelter } = await import('../src/world/weather.js');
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

test('rain stops at the roofs of the railway and falls beside them', () => {
  const r = new TokyoRail({ add() {} }, Object.create(d), {}); r.update(0.02, 0, 0, null);
  /* a drop every half metre round a lens, three heights below it and at it; is the one at (x, y, z) still there? */
  const wet = (x, y, z) => { const p = new Float32Array([x, y, z]); shelter(p, 1, r.roofs(x, z)); assert.ok(p[1] === Math.fround(y) || (p[1] > y && p[1] < 24.1)); return p[1] === Math.fround(y); }, at = (fr, u, v, y) => wet(...P.out(fr, u, v).toSpliced(1, 0, y));
  assert.equal(wet(3695, 1.65 + 1.6, 2164), false, 'the platform at Halstead Sands');
  const el = r.places.el, f = el.frame, S = r.places.sands.frame;
  for (let u = 63.8; u < 78; u += 0.5) for (const v of [-7.8, -7.1, -6.4]) for (const h of [0.2, 1.6, 2.4]) assert.equal(at(f, u, v, el.floor(u, v) + h), false, `the stairs at ${u}, ${v}`);
  for (let u = 19; u < 116; u += 3) assert.equal(at(f, u, -3, P.EL.y + 1.6), false, 'the platform up there');
  for (const s of r.stations) assert.equal(at(s.way, 4, 0, 1), false, 'the way down to the metro');
  assert.equal(at(f, 70, -10, 1.6), true, 'the pavement beside the stairs'); assert.equal(at(f, 70, -7, 16), true, 'over the canopy'); assert.equal(at(S, 24, 3, 1.6), true, 'the forecourt'); assert.equal(at(S, -40, -14, 1.6), true, 'beyond the wall');
  const q = r.by.metro.poses[1]; assert.equal(at(q, 3, 0.5, q.y + 2.4), false, 'in a car'); const t = r.by.local; t.clock = t.table.calls(0)[0].t + 60; r.update(0.02, 0, 0, null); const c = t.poses[2];
  assert.equal(at(c, 3, 0.5, c.y + 2.4), false, 'in a car on the way'); assert.equal(at(c, 3, 3, c.y + 2.4), true, 'outside its window'); assert.equal(r.roofs(1000, 1000).length, 0);
});

test('the boards of a train say where it is going, and turn round with it', () => {
  const r = new TokyoRail({ add() {} }, Object.create(d), {}), ends = { local: ['Little Tokyo', 'Halstead Sands'], metro: ['Kingsway North', 'Halstead Sands'] };
  for (const [id, names] of Object.entries(ends)) {
    const t = r.by[id], n = t.table.stops.length; const said = (i) => goingText(t.family, goingOf(id, t.table.at(i).dir))[0];
    for (const [stop, name] of [[0, names[1]], [n - 1, names[0]]]) { const c = t.table.calls(stop)[0]; assert.match(said(c.t + 5), new RegExp(`for ${name}$`), `${id} standing at stop ${stop}`); assert.match(said(c.t + t.table.dwell + 20), new RegExp(`for ${name}$`)); }
  }
  /* what the shader looks up: the other sign, whole, and nothing of a neighbour */
  assert.ok(sheetRoom() >= 0, 'the sheet is full'); const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
  for (const [fam, side, front, n] of [['commuter', 'sideC', 'frontC', 4], ['metro', 'sideM', 'frontM', 2]]) for (let i = 1; i < n; i++) {
    const { move, at } = boardOf(fam, i), a = cell(side), b = cell(`side_${fam}${i}`), f = cell(front), g = cell(`front_${fam}${i}`), h = 0.5 / 2048;
    near(a[0] + move.x, b[0]); near(a[1] + move.y, b[1]); near(a[2] + move.x, b[2]); near(at.x + move.z, g[0] - h); near(at.y + move.w, g[1] - h); near(at.z + move.z, g[2] + h); near(at.w + move.w, g[3] + h); assert.ok(at.x > f[0] && at.z < f[2] && at.y > f[1] && at.w < f[3]);
  }
  for (const fam of ['commuter', 'metro']) for (const head of [true, false]) { const fx = buildCar(fam, head).body.attributes.fx; let n = 0; for (let i = 0; i < fx.count; i++) if (fx.getW(i) === KIND.sign) n++; assert.ok(n > 0, 'a sign on the side'); }
});
