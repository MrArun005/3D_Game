import test from 'node:test';
import assert from 'node:assert/strict';
import { ScreenPixels, screenScale, RUNGS, LATE_MS } from '../src/core/screenPixels.js';
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
/** A GPU: `fixed` ms plus `per` ms a megapixel, shown on a 60 Hz display (frames land on its ticks). */
function play(l, [w, h, dpr], fixed, per, secs = 60) {
  l.scale(w, h, dpr); let t = 0, tick = 0, ms = 0;
  while (t < secs * 1000) { t += Math.max(16.67, fixed + per * l.shown / 1e6); const n = Math.ceil(t / 16.67 - 1e-6); ms = (n - tick) * 16.67; tick = n; if (l.frame(ms, 0)) l.scale(w, h, dpr); }
  return Math.max(16.67, fixed + per * l.shown / 1e6);
}
const AIR = [1280, 720, 2], HD = [1920, 1080, 1], UHD = [1920, 1080, 2];

test('it never draws past the panel or 3,840 px', () => {
  assert.equal(screenScale(1920, 1080, 1, RUNGS[0]), 1); assert.ok(Math.abs(screenScale(1920, 1080, 2, RUNGS[0]) - 2) < 0.01); assert.equal(screenScale(3840, 1600, 2, RUNGS[0]), 1);
});
test('the M2 Air of the measurement (14.4 ms + 3.15 a megapixel) comes in under 20 ms and it is remembered', () => {
  const s = store(), l = new ScreenPixels({ lite: true, store: s, now: 0 });
  assert.ok(play(l, AIR, 14.4, 3.15) <= LATE_MS); assert.ok(l.shown > 0.9e6);
  assert.equal(new ScreenPixels({ lite: true, store: s, now: 864e5 }).at, l.at); assert.equal(new ScreenPixels({ lite: true, store: s, now: 9 * 864e5 }).at, 2);
});
test('a strong GPU on a 4K panel keeps all of it', () => { const l = new ScreenPixels({ store: store(), now: 0 }); play(l, UHD, 6, 1); assert.equal(l.at, 0); assert.ok(l.shown > 8.2e6); });
test('a very slow one gets there within half a minute', () => { const l = new ScreenPixels({ store: store(), now: 0 }); play(l, UHD, 12, 25, 40); assert.equal(l.at, RUNGS.length - 1); });
test('a small panel skips the rungs it never reached', () => { const l = new ScreenPixels({ store: store(), now: 0 }); play(l, HD, 14, 10, 6); assert.ok(l.shown < 1.6e6, `${l.shown}`); });
test('a slow processor is not the pixels: back up, and stay', () => { const l = new ScreenPixels({ store: store(), now: 0 }); play(l, UHD, 40, 0.05); assert.equal(l.at, 0); assert.ok(l.done); });
