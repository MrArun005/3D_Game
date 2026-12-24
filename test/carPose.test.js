import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { District } from '../src/world/district.js';
import { COMPACT_POLY } from '../src/world/playArea.js';
import { useDistrict, groundHeightAt } from '../src/world/metrics.js';
import { createCarState, resetCar, stepVehicle } from '../src/vehicle/dynamics.js';
import { V, HANDLING, getVehicleProfile } from '../src/vehicle/config.js';
import { carPose } from '../src/vehicle/carPose.js';

/* The car you see is the car that is driven (audit 6-02, 6-28). It was drawn at
   elevationAt(x, z): without the kerb it sank 15 cm into every pavement, and without
   its own height it was lifted onto the expressway while its wheels drove below. */

const raw = readFileSync(new URL('../public/halstead-bay.district.json', import.meta.url));
const bay = new District(JSON.parse(raw)), city = new District(JSON.parse(raw), { play: COMPACT_POLY });
const CM = 0.01, STEP = 1 / 120;

function carAt(x, z, yaw, v, hint) {
  const c = createCarState(); resetCar(c);
  Object.assign(c, { x, z, yaw, prevX: x, prevZ: z, prevYaw: yaw, vx: Math.cos(yaw) * v, vz: -Math.sin(yaw) * v, fwdSpeed: v, speed: v, gear: 2, wantsForward: true, assist: HANDLING.gta, profile: getVehicleProfile('riva-6') });
  c.y = groundHeightAt(x, z, hint) + V.rideHeight; c.buildings = () => [];
  return c;
}

/** Drive `secs` and look at every step the way the picture does, at frames of 1/fps that fall between the steps. */
function watch(c, v, secs, fps = 144) {
  let off = 0, jump = 0, split = 0, last = null, acc = 0, maxGround = -Infinity, minGround = Infinity, step = 0;
  for (let i = 0; i < secs * fps; i++) {
    acc += 1 / fps;
    let moved = 0;
    while (acc >= STEP) {
      const y = c.y; c.throttle = c.speed < v ? 0.5 : 0; stepVehicle(c, STEP); acc -= STEP; moved = Math.max(moved, Math.abs(c.y - y)); step = Math.max(step, moved);
      off = Math.max(off, Math.abs(carPose(c, c.x, c.z).ground - (c.y - c.heave - V.rideHeight)));      // the ground the physics measured itself from
    }
    const a = acc / STEP, p = carPose(c, c.prevX + (c.x - c.prevX) * a, c.prevZ + (c.z - c.prevZ) * a, a, STEP), body = p.ground + p.lift;
    split = Math.max(split, Math.abs(body - (c.y - V.rideHeight)) - moved);
    if (last !== null) jump = Math.max(jump, Math.abs(body - last));
    last = body; maxGround = Math.max(maxGround, p.ground); minGround = Math.min(minGround, p.ground);
  }
  return { off, jump, split, step, maxGround, minGround };
}

/** Pavement points, half a metre to two metres behind the kerb, on both sides of every street. */
function pavements(d) {
  const out = [];
  for (const s of d.segments) {
    const L = Math.hypot(s.bx - s.ax, s.bz - s.az), ux = (s.bx - s.ax) / L, uz = (s.bz - s.az) / L;
    if (!(L > 1)) continue;
    for (let t = 10; t < L; t += 40) for (const q of [-1, 1]) for (const o of [0.5, 2]) {
      const x = s.ax + ux * t - uz * q * (s.half + o), z = s.az + uz * t + ux * q * (s.half + o), k = d.tarmacDepth(x, z);
      if (k > 0.4 && k < 3 && (!d.play || d.play.contains(x, z))) out.push([x, z]);
    }
  }
  return out;
}

/** Where a road runs with a deck over it: found by walking the road graph with the height carried along (repro/underpass.mjs). */
function underDecks(d) {
  const out = new Map();
  for (const e of d.graph.edges) for (const P of [e.points, [...e.points].reverse()]) {
    let y = d.elevationAt(...P[0]);
    for (let i = 0; i + 1 < P.length; i++) {
      const [a, b] = P[i], [p, q] = P[i + 1], L = Math.hypot(p - a, q - b);
      for (let t = 0; t < L; t++) {
        const x = a + (p - a) * t / L, z = b + (q - b) * t / L; y = d.elevationAt(x, z, y);
        if (d.elevationAt(x, z) - y > 1 && !out.has(e.id)) out.set(e.id, { x, z, yaw: Math.atan2(-(q - b), p - a) });
      }
    }
  }
  return [...out.values()];
}

for (const [name, d] of [['compact city', city], ['whole bay', bay]]) test(`on every pavement the car stands on the slab: ${name}`, () => {
  useDistrict(d); const pts = pavements(d); let raised = 0;
  assert.ok(pts.length > 2000, `${pts.length} points`);
  for (const [x, z] of pts) for (const hint of [0, 50]) {      // from below and from above, where there are two levels
    const g = groundHeightAt(x, z, hint), p = carPose({ y: g + V.rideHeight, vy: 0 }, x, z);
    const own = groundHeightAt(x, z, g + V.rideHeight - 0.6);     // what the wheels are told
    assert.ok(Math.abs(p.ground - own) < CM && Math.abs(p.ground + p.lift - g) < CM, `${x.toFixed(1)}, ${z.toFixed(1)}: drawn at ${p.ground + p.lift}, stands at ${g}`);
    if (p.ground - d.elevationAt(x, z, g) > 0.14) raised++;
  }
  assert.ok(raised > pts.length, `the kerb is in it at ${raised}`);
});

test('under a deck of the whole bay the body stays with its wheels', () => {
  useDistrict(bay); const at = underDecks(bay);
  assert.ok(at.length >= 18, `${at.length} places`);
  for (const r of at) {
    const c = carAt(r.x - Math.cos(r.yaw) * 15, r.z + Math.sin(r.yaw) * 15, r.yaw, 12, 0), w = watch(c, 12, 5);
    const say = `${r.x | 0}, ${r.z | 0}: ${JSON.stringify(w)}`;
    assert.ok(w.off < CM, say); assert.ok(w.jump < 0.06, say); assert.ok(w.split < CM, say);
  }
});

test('the two places seen in the public game: a car standing beside the road under the deck', () => {
  useDistrict(bay);
  for (const [x, z] of [[2893, 2518], [3004, 388]]) {
    const c = carAt(x, z, 0, 0, 0), w = watch(c, 0, 1);
    assert.ok(bay.elevationAt(x, z) > 5, 'there is a deck above');
    assert.ok(w.maxGround < 0.2 && w.jump < CM && Math.max(...c.wheelGround) < 0.2, `${x}, ${z}: ${JSON.stringify(w)}`);
  }
});

for (const [name, d] of [['compact city', city], ['whole bay', bay]]) test(`up every ramp and over every deck without a jump: ${name}`, () => {
  useDistrict(d); let climbed = 0; const steps = [];
  for (const e of d.segments) for (const [ax, az, bx, bz] of [[e.ax, e.az, e.bx, e.bz], [e.bx, e.bz, e.ax, e.az]]) {
    const L = Math.hypot(bx - ax, bz - az), at = (t) => [ax + (bx - ax) * t, az + (bz - az) * t];
    if (L < 15 || !(Math.max(...[0, 0.25, 0.5, 0.75, 1].map((t) => (!d.play || d.play.contains(...at(t)) ? d.elevationAt(...at(t)) : 0))) > 0.5)) continue;
    const c = carAt(ax, az, Math.atan2(-(bz - az), bx - ax), 15, e.cls === 'freeway' ? 50 : undefined), w = watch(c, 15, Math.min(L / 15 * 0.9, 6));
    const say = `${ax | 0}, ${az | 0} ${e.cls}: ${JSON.stringify(w)}`;
    assert.ok(w.off < CM, say); assert.ok(w.split < CM, say);
    if (w.step > 0.12) steps.push([ax | 0, az | 0, bx | 0, bz | 0, e.cls, +w.step.toFixed(2)]);
    assert.ok(w.jump <= w.step * 2 + CM, say);        // no more than the physics moved it
    if (w.maxGround - w.minGround > 1) climbed++;
  }
  assert.deepEqual(steps, [], 'the road itself has a step');
  assert.ok(climbed > 10, `${climbed} ramps climbed`);
});

test('over a kerb, and off the edge of a deck, only what the springs do is seen', () => {
  useDistrict({ roadDepth: (x) => x - 20, elevationAt: () => 0, blockTypeAt: () => null });
  const kerb = watch(carAt(5, 0, 0, 10, 0), 10, 3);
  assert.ok(kerb.maxGround === 0.15 && kerb.minGround === 0 && kerb.jump < 0.04 && kerb.split < CM, JSON.stringify(kerb));
  useDistrict({ roadDepth: () => -5, elevationAt: (x) => (x < 20 ? 7 : 0), blockTypeAt: () => null });
  const c = carAt(5, 0, 0, 20, 0), fall = watch(c, 20, 1.2);                          // 7 m down in one step, no layer to choose from
  assert.ok(fall.minGround === 0 && fall.maxGround === 7, JSON.stringify(fall));
  assert.ok(fall.jump < 0.12 && fall.split < CM, `the body falls, it does not jump: ${JSON.stringify(fall)}`);
});

test('main.js draws your car with it, and with nothing else', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), pose = src.slice(src.indexOf('// ---- pose ----'), src.indexOf('hero.userData.driveRig?.update('));
  assert.match(pose, /hero\.position\.set\(renderX, carPose\(car, renderX, renderZ, alpha, STEP, _pose\)\.ground, renderZ\)/);
  assert.match(pose, /body\.position\.y = \(_pose\.lift/);
  assert.doesNotMatch(pose, /elevationAt/);
});
