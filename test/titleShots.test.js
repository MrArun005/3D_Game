import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { titleShot, TITLE_SHOTS } from '../src/game/titleShots.js';
import { District } from '../src/world/district.js';

const car = { x: 2354, z: 1408, yaw: -Math.PI / 2 }, total = TITLE_SHOTS.reduce((a, s) => a + s.s, 0);
test('the title camera keeps over the road, off the ground and out of the car', () => {
  const d = new District(JSON.parse(readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url))));
  for (let t = 0; t < total; t += 0.1) {
    const s = titleShot(t, car);
    assert.ok(d.tarmacDepth(s.x, s.z) < 0.5, `${t.toFixed(1)} s: ${d.tarmacDepth(s.x, s.z).toFixed(1)} m off the road`);
    assert.ok(s.y > 0.5 && Math.hypot(s.x - car.x, s.z - car.z) > 3.4);
  }
});
test('it moves slowly inside a shot and only cuts in the black', () => {
  let a = titleShot(0, car);
  for (let t = 0.05; t < total * 2; t += 0.05) { const b = titleShot(t, car), m = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); assert.ok(m < 0.06 || a.black > 0.85, `${t.toFixed(2)}: ${m.toFixed(2)} m at black ${a.black}`); a = b; }
});
test('the car sits right of the title, and the lens is never in the headlamp beams', () => {
  const at = { x: 0, z: 0, yaw: 0 };
  for (let t = 0; t < total; t += 0.25) {
    const s = titleShot(t, at), f = [s.ax - s.x, s.az - s.z], n = Math.hypot(...f), half = Math.tan(s.fov * Math.PI / 360) * 16 / 9;
    const ahead = (-s.x * f[0] - s.z * f[1]) / n, right = (s.x * f[1] - s.z * f[0]) / n;       // the car's middle, seen from the lens
    const px = right / ahead / half; assert.ok(px > 0.05 && px < 0.75, `${t}: the car is at ${px.toFixed(2)}`);
    const down = Math.atan2(s.y - 0.4, ahead) - Math.atan2(s.y - s.ay, n); assert.ok(Math.tan(down) < 0.8 * Math.tan(s.fov * Math.PI / 360), `${t}: the car is cut off at the bottom`);
    if (s.x > 2.3) assert.ok(Math.abs(Math.atan2(s.z, s.x - 2.3)) > 0.95, `${t}: in the beams`);
  }
});
test('a headlamp beam starts at the lamp and fades out down the road', async () => {
  const { registerHooks } = await import('node:module');
  registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
  const { beamCone } = await import('../src/vehicle/vfx.js'), g = beamCone(), p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getY(i), p.getZ(i));
    if (p.getX(i) > -0.01) assert.ok(r < 0.1 && c.getX(i) > 0.1 && c.getX(i) < 0.3, 'narrow at the lens, and faint: full there, it was a milky disc on the bonnet');
    if (p.getX(i) < -11.99) assert.ok(r > 0.8 && c.getX(i) < 0.001);
  }
  let top = 0; for (let i = 1; i < p.count; i++) if (c.getX(i) > c.getX(top)) top = i;
  assert.ok(p.getX(top) < -1 && p.getX(top) > -5 && c.getX(top) > 0.4, `brightest just ahead of the car: ${p.getX(top)}, ${c.getX(top)}`);
});
