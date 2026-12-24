import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { touchText, useVerb } from '../src/phone/words.js';
import { RUNGS, LATE_MS, WINDOW, SETTLE, phoneScale, PixelLadder } from '../src/phone/pixels.js';
import { createBuzz } from '../src/phone/buzz.js';
import { AIM, nearest, pull, drag } from '../src/phone/aim.js';
import { isHandheld, isTouchDevice } from '../src/core/device.js';
import { PRESETS } from '../src/core/quality.js';
import { createRenderer, renderScale } from '../src/core/renderer.js';
import { mapTransform } from '../src/ui/hud.js';

const store = (o = {}) => ({ getItem: (k) => o[k] ?? null, setItem: (k, v) => { o[k] = v; }, o });
const run = (l, ms, n, at = 0) => { let steps = 0; for (let i = 0; i < n; i++) if (l.frame(ms, at)) steps++; return steps; };
const ALL = SETTLE + WINDOW * 2;

test('no key names on a phone: every line that names one is put another way', () => {
  const lines = ['F BY A CAR · GET IN AND DRIVE TO BAY MART', 'F · TAKE THE BAG · $1,200', 'NEXT STOP KINGSWAY · 12 s · F · SIT DOWN', 'F · OPEN THE TILL · OR 1 · PISTOL, AND AIM AT THE CLERK', 'F · START THE CREW I: FIRST TILL', 'STORY · ACT I · 120 m\nFOLLOW THE S ON THE MAP · BACKSPACE · NOT NOW', 'F · GET OUT, THEN WALK INTO BAY MART',
    'F · LEAVE THE CAR, THEN UP THE STAIRS', 'GO BACK TO BAY MART\nBACKSPACE · NOT NOW, JUST DRIVE', 'NO HURRY · IT IS ON YOUR PHONE (M)', '🛡️ 55T TANK DROPPED IN YOUR SECTOR · PRESS F TO ENTER',
    'RIVA SIX · $9,000 · N TO BUY', 'RIVA SIX · N TO DRIVE', 'GARAGE · RIVA SIX · OWNED · N TO FIT   (B next)', 'NIGHT · 22:30 · T for the next', 'NITROUS OXIDE INSTALLED! HOLD SHIFT TO BOOST',
    'TOO HIGH TO EXIT — DESCEND WITH SHIFT OR S TO LAND SAFELY', 'ROAD CLOSED · ?fullmap FOR THE WHOLE BAY', 'F TO STEP OUT · K TO CUSTOMIZE · SHIFT + K FOR CAST'];
  for (const l of lines) assert.doesNotMatch(touchText(l), /\b(F|N|K|SHIFT|BACKSPACE|T)\b(?= ·| TO | BY | for)|\([A-Z]\)|\?fullmap|\bPRESS\b/, touchText(l));
  assert.equal(touchText('CHECKPOINT 2 / 8'), 'CHECKPOINT 2 / 8');
  assert.equal(touchText(null), null);
});

test('the USE button says what it does', () => {
  assert.equal(useVerb('F · TAKE THE BAG · $1,200'), 'TAKE THE BAG');
  assert.equal(useVerb('NEXT STOP KINGSWAY · 12 s · F · SIT DOWN'), 'SIT DOWN');
  assert.equal(useVerb('F · BOARD FOR HALSTEAD SANDS'), 'BOARD');
  assert.equal(useVerb('F · OPEN THE TILL · OR AIM AT THE CLERK'), 'OPEN TILL');
  assert.equal(useVerb('NEXT TRAIN 40 s'), null);
  assert.equal(useVerb(null), null);
});

test('pixels: never past the panel, and the bottom rung is the preset', () => {
  assert.equal(RUNGS.at(-1), 0.66e6);
  assert.ok(Math.abs(PRESETS.mobile.pixelBudget - RUNGS.at(-1)) < 0.01e6);
  for (const [w, h, dpr] of [[852, 393, 3], [667, 375, 2], [932, 430, 3], [1180, 820, 2]]) for (const b of RUNGS) {
    const k = phoneScale(w, h, dpr, b);
    assert.ok(k <= dpr && w * k * h * k <= b + 1);
  }
  assert.equal(phoneScale(667, 375, 2, 1.8e6), 2, 'an iPhone SE panel is 1.0 MP: all of it');
});

test('pixels: on time nothing moves; late steps down one rung at a time and is remembered', () => {
  const s = store(), l = new PixelLadder(s, 0);
  assert.equal(run(l, 16.7, 2000), 0); assert.equal(l.at, 0);
  let ms = 40, down = 0;
  for (let i = 0; i < 4000; i++) if (l.frame(ms, 0)) { down++; ms *= 0.7; }
  assert.equal(down, 2, '40 -> 28 -> 19.6 ms'); assert.equal(l.at, 2);
  assert.equal(new PixelLadder(s, 864e5).at, 2, 'tomorrow it starts there');
  assert.equal(new PixelLadder(s, 5 * 864e5).at, 0, 'next week it tries again');
});

test('pixels: a 30 fps cap is not their fault, so they come back and stay', () => {
  const l = new PixelLadder(store(), 0);
  assert.equal(run(l, 33.3, ALL), 1); assert.equal(l.at, 1);
  assert.equal(run(l, 33.3, ALL), 1); assert.equal(l.at, 0);
  assert.equal(run(l, 33.3, 5000), 0); assert.ok(LATE_MS < 33);
});

test('pixels: a page the phone took away starts one rung lighter, one that lived or was left does not', () => {
  const s = store(); let l = new PixelLadder(s, 0); l.brace(0); assert.equal(l.at, 0, 'this start is as it was');
  l = new PixelLadder(s, 1); assert.equal(l.at, 1, 'it never came to survived()'); l.brace(1); l.survived(2);
  l = new PixelLadder(s, 3); assert.equal(l.at, 1); l.brace(3); l = new PixelLadder(s, 4); assert.equal(l.at, 2); l.brace(4); assert.equal(new PixelLadder(s, 5).at, 2, 'there is no lower one');
  const t = store(), k = new PixelLadder(t, 0); assert.ok(k.lighten(1), 'the graphics device was taken: start again'); assert.equal(new PixelLadder(t, 2).lighten(3), false, 'once, not for ever');
  assert.equal(new PixelLadder({ getItem: () => null, setItem() {} }, 0).lighten(1), false, 'nothing kept: no restart in a circle');
});

test('pixels: a hitch, a pause or one slow second is nobody\'s fault', () => {
  const l = new PixelLadder(store(), 0);
  for (let i = 0; i < 3000; i++) assert.equal(l.frame(i % 40 ? 16.7 : 180, 0), false);
  assert.equal(run(l, 900, 500), 0);
  l.reset(); assert.equal(run(l, 40, SETTLE + WINDOW), 0);
});

test('ULTRA on a desktop draws 3,840 px on the long edge, and a desktop never asks the phone module', () => {
  const had = globalThis.location; globalThis.location = { search: '' };
  try { for (const [w, h] of [[1440, 860], [1920, 1080], [2560, 1440]]) assert.equal(renderScale(w, h, false, PRESETS.high.pixelBudget), 3840 / w); } finally { if (had) globalThis.location = had; else delete globalThis.location; }
  assert.ok(createRenderer);
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /const kitLoad = TOUCH \? import\('\.\/phone\/kit\.js'\) : null;/);
  assert.doesNotMatch(main, /^import .*(phone\/|game\/touch)/m, 'nothing of the phone is in the desktop bundle');
  const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#touch|\.t-/, 'nor in its stylesheet');
  assert.match(main, /pixels\?\.scale\(w, h\) \?\? renderScale\(w, h, isLite, Q\.pixelBudget\)/);
});

test('who is a phone: a laptop with a touch screen is not', () => {
  const laptop = { maxTouchPoints: 10, coarse: false, userAgent: 'Mozilla/5.0 (Windows NT 10.0)', innerWidth: 1536, innerHeight: 730 };
  assert.equal(isTouchDevice(laptop), true); assert.equal(isHandheld(laptop), false);
  assert.equal(isHandheld({ maxTouchPoints: 5, coarse: true, userAgent: 'iPhone' }), true);
  assert.equal(isHandheld({ maxTouchPoints: 5, coarse: true, userAgent: 'Macintosh' }), true, 'an iPad says Macintosh');
  assert.equal(isHandheld({ search: '?desktop', maxTouchPoints: 5, coarse: true }), false);
});

test('vibration: remembered, off means off, a tick does not cut a crash short, and Safari has none', () => {
  const did = [], nav = { vibrate: (p) => { did.push(p); return true; } }, s = store();
  const b = createBuzz(nav, s);
  assert.equal(b.impact(1, 0), false);
  assert.ok(b.impact(12, 0)); assert.equal(b.play('tick', 50), false); assert.ok(b.play('tick', 400));
  b.on = false; did.length = 0;
  assert.equal(b.play('hurt', 900), false); assert.equal(did.length, 0);
  assert.equal(createBuzz(nav, s).on, false);
  const safari = createBuzz({}, store());
  assert.equal(safari.has, false); assert.equal(safari.play('hurt', 0), false);
});

test('aim help: the officer in front, never a bystander, never behind you', () => {
  const dir = { x: 1, y: 0, z: 0 };
  assert.equal(nearest([{ x: 20, y: 0, z: 0.1, kind: 'person' }, { x: 20, y: 0, z: 0, kind: 'car' }], 0, 0, 0, dir), null);
  assert.equal(nearest([{ x: 5, y: 0, z: 0, kind: 'clerk', ref: { role: 'shopper' } }], 0, 0, 0, dir), null);
  assert.ok(nearest([{ x: 5, y: 0, z: 0, kind: 'clerk', ref: { role: 'clerk' } }], 0, 0, 0, dir));
  assert.equal(nearest([{ x: -20, y: 0, z: 0, kind: 'officer' }], 0, 0, 0, dir), null);
  const t = nearest([{ x: 20, y: 0, z: -2, kind: 'officer' }, { x: 20, y: 0.4, z: 1, kind: 'target' }], 0, 0, 0, dir);
  assert.ok(t.yaw < 0 && t.up > 0, 'z grows to the right: yaw goes down to follow it');
  assert.equal(nearest([{ x: 20, y: 0, z: 1, kind: 'officer' }], 0, 0, 0, dir, AIM.cone, 15), null, 'out of reach');
});

test('aim help leans, it does not snap, and gives way to your own thumb', () => {
  const t = { yaw: 0.08, up: 0, off: 0.08, d: 20 }, dt = 1 / 60;
  const [first] = pull(t, 0.1, false, dt), [later] = pull(t, 1, false, dt), [mine] = pull(t, 1, true, dt);
  assert.ok(first > later && later > mine && mine > 0 && first < t.yaw * 0.2);
  assert.deepEqual(pull({ ...t, off: 0.12 }, 1, false, dt), [0, 0], 'after the first moment only somebody close to the sights');
  let yaw = 0.15; for (let i = 0; i < 21; i++) yaw -= pull({ yaw, up: 0, off: Math.abs(yaw) }, i * dt, false, dt)[0];
  assert.ok(yaw < 0.01, `AIM brings the sights round in a third of a second: ${yaw}`);
  assert.equal(drag(null), 1); assert.equal(drag({ off: 0 }), AIM.slow); assert.equal(drag({ off: 1 }), 1);
});

test('the big map: a column for the legend at the left, and nothing moved without one', () => {
  const b = { x0: 0, z0: 0, x1: 4200, z1: 3000 };
  assert.deepEqual(mapTransform(1680, 1200, b), mapTransform(1680, 1200, b, 0));
  const { sc, ox } = mapTransform(852, 393, b, 219);
  assert.ok(ox >= 219 && ox + 4200 * sc <= 852);
});

test('street textures: a desktop loads the PNG as ever, a handheld the compressed twin, and the PNG again if that fails', async () => {
  const { loadTexture, shareCompressed, twinOf } = await import('../src/core/pbrTexture.js');
  const { TextureLoader } = await import('three');
  const load = TextureLoader.prototype.load, asked = [];
  TextureLoader.prototype.load = function (url, ok) { asked.push(url); const t = { image: { png: true }, flipY: true }; ok?.(t); return t; };
  try {
    loadTexture('/textures/asphalt_albedo.png');
    assert.deepEqual(asked.splice(0), ['/textures/asphalt_albedo.png']);
    shareCompressed({ load(url, ok) { asked.push(url); ok({ image: { width: 512 }, mipmaps: [1], isCompressedTexture: true, flipY: false }); } });
    const t = loadTexture('/textures/asphalt_albedo.png');
    assert.deepEqual(asked.splice(0), ['/textures/ktx2/asphalt_albedo.ktx2']);
    assert.ok(t.isCompressedTexture && t.flipY === false);
    shareCompressed({ load(url, ok, _, bad) { bad(); } });
    assert.ok(loadTexture('/textures/asphalt_albedo.png').image.png);
    assert.equal(twinOf('/models/vegetation/forest/oak_color.png'), null);
  } finally { TextureLoader.prototype.load = load; shareCompressed(null); }
});

test('every street texture a phone asks for has its twin on disk', () => {
  for (const n of ['asphalt', 'pavement_slab', 'kerb_stone', 'metal_galv', 'brick_red', 'concrete_precast', 'metal_painted', 'plaster_worn', 'timber_bare', 'bark'])
    for (const m of ['albedo', 'normal', 'orm']) assert.ok(fs.existsSync(new URL(`../public/textures/ktx2/${n}_${m}.ktx2`, import.meta.url)), `${n}_${m}`);
});
