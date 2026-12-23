import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Settings, tidy, LIMITS } from '../src/game/settings.js';
import { stopClock } from '../src/core/stopClock.js';
import { escapeTo, CONTROLS } from '../src/ui/menu.js';
import { createAudio } from '../src/game/audio.js';

const store = (init = {}) => { const m = { ...init }; return { m, getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };

test('choices are remembered, kept in range, and survive rubbish in storage', () => {
  const s = store(), a = new Settings(s);
  assert.deepEqual([a.invert, a.sens, a.volume], [false, 1, 1]);
  a.set('invert', true); a.set('sens', 99); a.set('volume', -4);
  const b = new Settings(s);
  assert.deepEqual([b.invert, b.sens, b.volume], [true, LIMITS.sens[1], 0]);
  for (const bad of ['{', '7', 'null', '{"sens":"fast","volume":null,"invert":"yes"}']) assert.deepEqual({ ...tidy({}) }, (({ invert, sens, volume, story, follow, first }) => ({ invert, sens, volume, story, follow, first }))(new Settings(store({ 'hb.settings': bad }))));
  assert.equal(a.follow, false, 'the camera is yours'); a.set('follow', true); assert.equal(new Settings(s).follow, true); a.set('follow', false);
  a.set('story', false); assert.equal(new Settings(s).story, false); assert.equal(new Settings(store({ 'hb.settings': '{"sens":1}' })).story, true, 'an old save has its story marker');
  assert.doesNotThrow(() => new Settings({ getItem() { throw Error('private'); }, setItem() { throw Error('private'); } }).set('sens', 2));
  let v = 1; for (let i = 0; i < 8; i++) v = b.set('sens', v - 0.1); assert.equal(v, 0.2);   // eight presses of - land on the stop, no 0.30000000004
});
test('one turn for mouse, thumb and stick: sensitivity on both axes, invert on the vertical only', () => {
  const s = new Settings(store());
  assert.deepEqual(s.turn(10, 4), [10, 4]);
  s.set('sens', 2); s.set('invert', true);
  assert.deepEqual(s.turn(10, 4), [20, -8]);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.equal(main.match(/(?:photo|onFoot|chase)\.look\(/g).length, 3, 'every look goes through look()');
});
test('a pause takes no time, however often', () => {
  let t = 100; const perf = { now: () => t }, c = stopClock(perf);
  t = 150; c.stop(); t = 900; assert.equal(perf.now(), 150); c.stop(); t = 1000; assert.equal(perf.now(), 150);
  c.start(); assert.equal(perf.now(), 150); t = 1010; assert.equal(perf.now(), 160); c.start(); assert.equal(perf.now(), 160);
  c.stop(); t = 5000; c.start(); t = 5001; assert.equal(perf.now(), 161);
});
test('Escape closes the topmost thing, and only a clear screen brings the menu', () => {
  const at = (o) => escapeTo({ started: true, ...o });
  assert.equal(at({}), 'menu'); assert.equal(at({ menu: true, photo: true }), 'resume');
  assert.equal(at({ map: true, phone: true, photo: true }), 'map'); assert.equal(at({ phone: true, photo: true }), 'phone'); assert.equal(at({ photo: true }), 'photo');
  for (const own of ['dialog', 'chat', 'film', 'bench', 'scripted']) assert.equal(at({ [own]: true }), null, own);
  assert.equal(escapeTo({ started: false }), null);
});
test('Options: a tap is the job, a hold is the menu, and closing the menu with a held button is neither', async () => {
  const pads = [{ mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }];
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), now = performance.now, add = globalThis.addEventListener;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });
  globalThis.addEventListener = () => {};
  let t = 0; performance.now = () => t;
  try {
    const { createInput } = await import('../src/game/input.js');
    const got = [], input = createInput((a) => got.push(a)), press = (d, i = 9) => { pads[0].buttons[i] = { pressed: d, value: +d }; };
    press(true); input.read(); t = 200; press(false); input.read(); assert.deepEqual(got.splice(0), ['run']);
    press(true); input.read(); t = 900; input.read(); input.read(); press(false); input.read(); assert.deepEqual(got.splice(0), ['menu']);
    input.keys.KeyW = true; press(true); press(true, 1); input.release(); assert.equal(input.read().throttle, 0);
    press(false); press(false, 1); input.read(); assert.deepEqual(got, []);
  } finally { performance.now = now; globalThis.addEventListener = add; if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator; }
});
test('sound asked for while paused stays off, and the volume is there for the voices', () => {
  const a = createAudio(); a.volume(0.4); assert.equal(a.level, 0.4); a.volume(7); assert.equal(a.level, 1);
  a.hold(true); assert.equal(a.resume(), null); a.hold(false);
});
test('the controls list has the helicopter as it flies, and no empty line', () => {
  assert.ok(CONTROLS.HELICOPTER.some(([k, t]) => k.startsWith('W') && /forward/i.test(t)));
  for (const rows of Object.values(CONTROLS)) for (const [k, t] of rows) assert.ok(k && t);
});
