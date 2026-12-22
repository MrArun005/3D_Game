import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* 2026-12-22: getting out hid the car, the car carried two SpotLights, and a
   change in the visible lights recompiles every lit material in one frame. */
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('no light is parented to the car, which can be hidden', () => {
  assert.doesNotMatch(main, /hero\.add\([^)]*\bspot\b/);
  assert.match(main, /headlightRig\.add\(spot, spot\.target\)/);
  assert.doesNotMatch(main, /headlightRig\.visible/);
});

test('your car stays in sight when you get out', () => {
  assert.doesNotMatch(main, /hero\.visible = !onFoot\.active/);
});
