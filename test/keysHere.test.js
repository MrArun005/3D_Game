import test from 'node:test'; import assert from 'node:assert/strict';
import { keysHere } from '../src/ui/keysHere.js';
test('inside another page the game asks for the keys and says so while it has none; in its own page and on a phone it is silent', () => {
  let has = false, asked = 0; const on = {}, add = (e, f) => { (on[e] ??= []).push(f); }, top = {}, el = { style: {} };
  const win = { top, document: { createElement: () => el, body: { appendChild() {} }, hasFocus: () => has, addEventListener: add }, addEventListener: add, focus() { asked++; }, setInterval() {} }; win.self = win;
  const k = keysHere(win); assert.ok(k); assert.equal(asked, 1); assert.equal(el.style.display, 'block');
  has = true; on.focus.forEach((f) => f()); assert.equal(el.style.display, 'none'); has = false; on.blur.forEach((f) => f()); assert.equal(el.style.display, 'block'); on.pointerover[0](); assert.equal(asked, 2);
  assert.equal(keysHere(win, true), null); win.top = win; assert.equal(keysHere(win), null);
});
test('what you ride says what it is, so the menu and the thumbs name a motorbike\'s keys on a motorbike', async () => {
  const { Cycling } = await import('../src/game/cycling.js'), c = Object.create(Cycling.prototype);
  c.phase = 'ride'; c.bike = { kind: 'moto' }; assert.equal(c.kind, 'moto'); c.phase = null; assert.equal(c.kind, null);
});
