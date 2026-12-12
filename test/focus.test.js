import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFocus, FOCUS } from '../src/game/focus.js';

const run = (f, secs, allowed = true, hz = 60) => {
  let scale = 1;
  for (let i = 0; i < Math.round(secs * hz); i++) scale = f.update(1 / hz, allowed);
  return scale;
};

test('off: the world runs at exactly 1x and the bar does not move', () => {
  const f = createFocus();
  assert.equal(run(f, 2), 1);
  assert.equal(f.state.meter, FOCUS.start);
  assert.equal(f.state.k, 0);
});

test('on: eases to the slow scale, drains in real time, switches itself off when empty', () => {
  const f = createFocus({ ...FOCUS, start: 1 });
  assert.equal(f.toggle(), 'on');
  const early = f.update(1 / 60);
  assert.ok(early < 1 && early > FOCUS.scale + 0.3, `first frame is an ease, not a cut: ${early}`);
  assert.ok(Math.abs(run(f, 1) - FOCUS.scale) < 1e-9, 'full strength after a second');
  assert.ok(Math.abs(f.state.meter - (1 - (1 + 1 / 60) * FOCUS.drain)) < 1e-6);
  run(f, 1 / FOCUS.drain);   // the rest of the bar
  assert.equal(f.state.on, false);
  assert.equal(f.state.meter, 0);
  assert.equal(run(f, 1), 1, 'back to exactly 1x');
});

test('a full bar lasts the same real time at any frame rate', () => {
  for (const hz of [30, 60, 144]) {
    const f = createFocus({ ...FOCUS, start: 1 });
    f.toggle();
    let t = 0;
    while (f.state.on && t < 60) { f.update(1 / hz); t += 1 / hz; }
    assert.ok(Math.abs(t - 1 / FOCUS.drain) < 0.05, `${hz} Hz: ${t.toFixed(3)} s`);
  }
});

test('cannot start below the minimum; a second press switches it off', () => {
  const f = createFocus({ ...FOCUS, start: FOCUS.minStart - 0.01 });
  assert.equal(f.toggle(), 'empty');
  assert.equal(f.state.on, false);
  f.charge(0.05 / FOCUS.perPoint);
  assert.equal(f.toggle(), 'on');
  assert.equal(f.toggle(), 'off');
});

test('tricks and speed fill the bar, capped at 1, and not while it is on', () => {
  const f = createFocus({ ...FOCUS, start: 0 });
  f.charge(250);
  assert.ok(Math.abs(f.state.meter - 250 * FOCUS.perPoint) < 1e-12);
  f.cruise(FOCUS.speedKmh - 1, 10);
  assert.ok(Math.abs(f.state.meter - 250 * FOCUS.perPoint) < 1e-12, 'below the speed line earns nothing');
  f.cruise(FOCUS.speedKmh + 20, 10);
  assert.ok(Math.abs(f.state.meter - (250 * FOCUS.perPoint + 10 * FOCUS.speedRate)) < 1e-12);
  f.charge(1e9);
  assert.equal(f.state.meter, 1);
  f.toggle(); f.update(1);
  const m = f.state.meter;
  f.charge(5000); f.cruise(200, 5);
  assert.equal(f.state.meter, m, 'no refill while it is on');
  f.charge(NaN); f.charge(-50);
  assert.equal(f.state.meter, m);
});

test('leaving the car (allowed = false) switches it off and returns to 1x', () => {
  const f = createFocus({ ...FOCUS, start: 1 });
  f.toggle(); run(f, 1);
  assert.equal(run(f, 1, false), 1);
  assert.equal(f.state.on, false);
  assert.ok(f.state.meter > 0.7, 'the bar is kept');
});

test('bad frame times do nothing', () => {
  const f = createFocus({ ...FOCUS, start: 1 });
  f.toggle();
  for (const dt of [NaN, -1, 0, Infinity]) assert.equal(f.update(dt), 1);
  assert.equal(f.state.meter, 1);
});
