import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { MotionLibrary, HumanMotion, HumanPose, motionInput, JOINTS, PARENTS, STYLES } from '../src/game/humanMotion.js';

/* Everything here is measured on the shipped file, posed on the reference
   adult, the way the game will play it. MOTION_REPORT=1 prints the table. */
const dir = new URL('../public/models/humans/', import.meta.url);
const json = JSON.parse(readFileSync(new URL('motion.json', dir)));
const buf = readFileSync(new URL('motion.bin', dir));
const lib = new MotionLibrary(json, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const J = Object.fromEntries(JOINTS.map((n, i) => [n, i]));
const BODIES = process.env.BODIES || new URL('skeleton.json', dir);
const REPORT = !!process.env.MOTION_REPORT;
const log = (...a) => REPORT && console.log(...a);
const DEG = 180 / Math.PI;

const O = lib.offsets, ANKLE = O[1] + O[J.LeftUpLeg * 3 + 1] + O[J.LeftLeg * 3 + 1] + O[J.LeftFoot * 3 + 1];
const HEEL = [-0.05, -ANKLE, 0], BALL = [O[J.LeftToeBase * 3], -ANKLE, 0];
const qrot = (q, o, v) => {
  const [a, b, c, w] = [q[o], q[o + 1], q[o + 2], q[o + 3]], [x, y, z] = v;
  const tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx];
};
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const angle = (a, i, b, k) => 2 * Math.acos(Math.min(1, Math.abs(a[i] * b[k] + a[i + 1] * b[k + 1] + a[i + 2] * b[k + 2] + a[i + 3] * b[k + 3]))) * DEG;

/** World positions/rotations; hips in metres. */
function fk(rot, hips, off = lib.offsets) {
  const P = [[...hips]], R = [Array.from(rot.subarray(0, 4))];
  for (let j = 1; j < 22; j++) {
    const p = PARENTS[j], d = qrot(R[p], 0, [off[j * 3], off[j * 3 + 1], off[j * 3 + 2]]);
    P.push([P[p][0] + d[0], P[p][1] + d[1], P[p][2] + d[2]]); R.push(qmul(R[p], Array.from(rot.subarray(j * 4, j * 4 + 4))));
  }
  return { P, R };
}
const rot = new Float32Array(88), hips = new Float32Array(3);
function pose(clip, time) {
  lib.sample(clip, time, rot, hips);
  return fk(rot, [hips[0] * lib.hipHeight, hips[1] * lib.hipHeight, hips[2] * lib.hipHeight]);
}
/** Heel and ball of a foot on the ground plane of the pose. */
function sole(p, side, off) {
  if (off) { const a = off[1] + off[J.LeftUpLeg * 3 + 1] + off[J.LeftLeg * 3 + 1] + off[J.LeftFoot * 3 + 1]; return soleAt(p, side, [-0.05, -a, 0], [off[J.LeftToeBase * 3], -a, 0]); }
  return soleAt(p, side, HEEL, BALL);
}
function soleAt(p, side, HEEL, BALL) {
  const f = J[side + 'Foot'], at = (v) => { const d = qrot(p.R[f], 0, v); return [p.P[f][0] + d[0], p.P[f][1] + d[1], p.P[f][2] + d[2]]; };
  return { heel: at(HEEL), ball: at(BALL) };
}
const gaits = lib.clips.filter((c) => c.group === 'gait');
const falls = lib.clips.filter((c) => c.group === 'fall');

/**
 * Ground covered by the part of the foot bearing the weight while it is down.
 * `track` is [{heel, ball}] in world space for one stance. Consecutive samples
 * are compared at whichever end is lower, so rolling from heel to toe is free.
 */
function slideOf(track) {
  let sx = 0, sz = 0, worst = 0;
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1], b = track[i], k = a.heel[1] + b.heel[1] < a.ball[1] + b.ball[1] ? 'heel' : 'ball';
    sx += b[k][0] - a[k][0]; sz += b[k][2] - a[k][2]; worst = Math.max(worst, Math.hypot(sx, sz));
  }
  return worst;
}

test('the file is small and complete', () => {
  const size = statSync(new URL('motion.bin', dir)).size + statSync(new URL('motion.json', dir)).size;
  assert.ok(size < 1.5e6, `${size} bytes`);
  assert.deepEqual(json.joints, JOINTS); assert.deepEqual(json.parents, PARENTS);
  for (const c of lib.clips) {
    assert.equal(c.fps, 30); assert.ok(c.frames > 8, c.name);
    for (let f = 0; f < c.frames; f++) for (let j = 0; j < 22; j++) {
      const o = c.rot + (f * 22 + j) * 4, d = lib.data;
      const n = Math.hypot(d[o], d[o + 1], d[o + 2], d[o + 3]) / 32767;
      assert.ok(Math.abs(n - 1) < 1e-3, `${c.name} ${f} ${JOINTS[j]} not a unit quaternion`);
    }
  }
  for (const n of ['idle', 'walk', 'walk_f', 'walk_brisk', 'jog', 'run', 'sprint', 'back', 'strafe_l', 'strafe_r', 'turn_l', 'turn_r', 'walk_start', 'walk_stop',
    'run_start', 'run_stop', 'sit_down', 'sit', 'stand_up', 'crouch', 'crouch_walk', 'punch', 'stagger', 'fall_back', 'getup_back', 'jump', 'wave', 'talk']) lib.clip(n);
});

test('planted feet stay planted in every clip', () => {
  const rows = [];
  for (const c of lib.clips) {
    let worst = 0, sum = 0, n = 0, sink = 0, high = 0; const root = [0, 0, 0];
    const N = c.frames * 4, S = (c.loop ? c.frames : c.frames - 1) / 30, dirv = (c.dir || 0) / DEG;
    ['Left', 'Right'].forEach((side, i) => {
      for (const [a, e] of c.plant[i]) {
        const whole = c.loop && a === 0 && e === c.frames;
        const track = [];
        for (let k = a * 4; k <= (whole ? e : e - 1) * 4; k++) {
          const t = k / 120, p = pose(c, Math.min(t, c.loop ? 1e9 : S)), s = sole(p, side);
          for (const q of [s.heel, s.ball]) {
            if (c.speed) { q[0] += Math.cos(dirv) * c.speed * t; q[2] -= Math.sin(dirv) * c.speed * t; if (c.rise) q[1] += c.rise * t; }
            if (lib.root(c, t, root)) { const x = q[0], z = q[2], C = Math.cos(root[2]), Z = Math.sin(root[2]); q[0] = x * C + z * Z + root[0]; q[2] = -x * Z + z * C + root[1]; }
          }
          track.push(s);
          const low = Math.min(s.heel[1], s.ball[1]); if (!c.rise) { sink = Math.max(sink, -low); high = Math.max(high, low); }
        }
        const s = slideOf(track); worst = Math.max(worst, s); sum += s; n++;
      }
    });
    if (n) rows.push([c.name, worst, sum / n, sink, high]);
  }
  for (const r of rows) log(r[0].padEnd(13), 'slide worst', (r[1] * 1000).toFixed(1).padStart(6), 'mm  mean', (r[2] * 1000).toFixed(1).padStart(6), 'mm  sole under ground', (r[3] * 1000).toFixed(1), 'mm  over', (r[4] * 1000).toFixed(1));
  for (const [name, worst, , sink, high] of rows) {
    const fast = ['jog', 'run', 'sprint', 'run_start', 'run_stop'].includes(name);
    assert.ok(worst < (fast ? 0.03 : 0.02), `${name}: a planted foot slides ${(worst * 100).toFixed(1)} cm`);
    assert.ok(sink < 0.015 && high < 0.02, `${name}: planted sole ${(-sink * 100).toFixed(1)}..${(high * 100).toFixed(1)} cm from the ground`);
  }
});

test('gaits: every step is planted, both feet, and no foot goes through the floor', () => {
  for (const c of gaits) {
    for (const [i, side] of [[0, 'Left'], [1, 'Right']]) {
      const f = c.plant[i].reduce((s, [a, e]) => s + e - a, 0) / c.frames;
      const [lo, hi] = c.speed > 2.5 ? [0.2, 0.45] : [0.42, 0.85];
      assert.ok(f > lo && f < hi, `${c.name} ${side} on the ground ${(f * 100) | 0}% of the stride`);
    }
    if (c.rise) continue;
    for (let k = 0; k < c.frames * 2; k++) for (const s of ['Left', 'Right']) {
      const p = pose(c, k / 60), q = sole(p, s), low = Math.min(q.heel[1], q.ball[1]);
      assert.ok(low > -0.015, `${c.name} ${s} sole ${(low * 100).toFixed(1)} cm at ${k / 2}`);
    }
  }
});

test('loops close without a jerk', () => {
  const A = new Float32Array(88), B = new Float32Array(88), h = new Float32Array(3); let top = 0;
  for (const c of lib.clips.filter((k) => k.loop)) {
    const step = [];
    for (let f = 0; f < c.frames; f++) {
      lib.sample(c, f / 30, A, h); lib.sample(c, (f + 1) / 30, B, h);
      step.push(JOINTS.map((_, j) => angle(A, j * 4, B, j * 4)));
    }
    /* the step across the seam against the steps on either side of it */
    let jump = 0, usual = 0;
    for (let j = 0; j < 22; j++) {
      for (let f = 0; f < c.frames; f++) {
        const d = Math.abs(step[f][j] - (step[(f + c.frames - 1) % c.frames][j] + step[(f + 1) % c.frames][j]) / 2);
        if (f === c.frames - 1) jump = Math.max(jump, d); else usual = Math.max(usual, d);
      }
    }
    top = Math.max(top, jump);
    log(c.name.padEnd(13), 'seam', jump.toFixed(2), 'deg/frame; largest elsewhere', usual.toFixed(2));
    assert.ok(jump < Math.max(2.5, usual * 1.2), `${c.name}: ${jump.toFixed(1)} deg jerk at the seam (elsewhere at most ${usual.toFixed(1)})`);
  }
  log('worst seam', top.toFixed(2));
});

test('knees and elbows only bend the way they can, and nothing passes a joint limit', () => {
  const lim = { knee: [Infinity, -Infinity], elbow: [Infinity, -Infinity], side: 0 }; const over = [];
  for (const c of lib.clips) for (let f = 0; f < c.frames; f++) {
    lib.sample(c, f / 30, rot, hips);
    for (const s of ['Left', 'Right']) {
      const k = qrot(rot, J[s + 'Leg'] * 4, [0, -1, 0]), knee = Math.atan2(-k[0], -k[1]) * DEG;
      const z = s === 'Left' ? -1 : 1, e = qrot(rot, J[s + 'ForeArm'] * 4, [0, 0, z]), elbow = Math.atan2(Math.hypot(e[0], e[1]) * (e[0] < 0 && Math.abs(e[0]) > Math.abs(e[1]) ? -1 : 1), e[2] * z) * DEG;
      lim.knee = [Math.min(lim.knee[0], knee), Math.max(lim.knee[1], knee)]; lim.elbow = [Math.min(lim.elbow[0], elbow), Math.max(lim.elbow[1], elbow)];
      lim.side = Math.max(lim.side, Math.abs(Math.asin(k[2])) * DEG);
      if (knee < -3 || knee > 157) over.push(`${c.name}@${f} ${s} knee ${knee.toFixed(0)}`);
      if (elbow < -5 || elbow > 155) over.push(`${c.name}@${f} ${s} elbow ${elbow.toFixed(0)}`);
      if (Math.abs(Math.asin(k[2])) * DEG > 25) over.push(`${c.name}@${f} ${s} knee sideways ${(Math.asin(k[2]) * DEG).toFixed(0)}`);
      const foot = angle(rot, J[s + 'Foot'] * 4, [0, 0, 0, 1], 0), toe = angle(rot, J[s + 'ToeBase'] * 4, [0, 0, 0, 1], 0);
      if (foot > 75) over.push(`${c.name}@${f} ${s} ankle ${foot.toFixed(0)}`);
      if (toe > 75) over.push(`${c.name}@${f} ${s} toes ${toe.toFixed(0)}`);
      const hand = angle(rot, J[s + 'Hand'] * 4, [0, 0, 0, 1], 0); if (hand > 100) over.push(`${c.name}@${f} ${s} wrist ${hand.toFixed(0)}`);
    }
    for (const n of ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) { const a = angle(rot, J[n] * 4, [0, 0, 0, 1], 0); if (a > 62) over.push(`${c.name}@${f} ${n} ${a.toFixed(0)}`); }
  }
  log('knee', lim.knee.map((v) => v.toFixed(1)), 'elbow', lim.elbow.map((v) => v.toFixed(1)), 'knee sideways', lim.side.toFixed(1), over.length, over.filter((_, i) => i % Math.ceil(over.length / 40) === 0));
  assert.equal(over.length, 0, over.slice(0, 6).join('; '));
});

test('left is left, and the arms swing against the legs', () => {
  for (const c of gaits) {
    const p = pose(c, 0), q = pose(c, c.seconds / 2), a = (c.dir || 0) / DEG, along = (v) => v[0] * Math.cos(a) - v[2] * Math.sin(a);
    assert.ok(along(p.P[J.LeftFoot]) > along(p.P[J.RightFoot]) + 0.05, `${c.name}: phase 0 is the left foot's strike`);
    assert.ok(along(q.P[J.RightFoot]) > along(q.P[J.LeftFoot]) - 0.02, `${c.name}: half way is the right foot's`);
    let l = 0, r = 0, hl = 0, hr = 0, nose = 0;
    for (let f = 0; f < c.frames; f++) { const s = pose(c, f / 30); l += s.P[J.LeftUpLeg][2]; r += s.P[J.RightUpLeg][2]; hl += s.P[J.LeftArm][2]; hr += s.P[J.RightArm][2]; nose += qrot(s.R[J.Hips], 0, [1, 0, 0])[0]; }
    assert.ok(l < r - 0.05 * c.frames && hl < hr - 0.1 * c.frames, `${c.name}: left side at -Z`);
    assert.ok(nose / c.frames > 0.8, `${c.name}: faces +X`);
    if (['walk', 'walk_m2', 'walk_f', 'walk_f2', 'walk_f3', 'walk_brisk', 'jog', 'run', 'sprint'].includes(c.name)) {
      assert.ok(p.P[J.RightHand][0] > p.P[J.LeftHand][0] + 0.05 && q.P[J.LeftHand][0] > q.P[J.RightHand][0] + 0.05, `${c.name}: opposite arm forward`);
    }
  }
});

test('walk, jog and run blend at any mix without the feet crossing or the knees reversing', () => {
  const B = new Float32Array(88), h = new Float32Array(3), ladder = ['walk', 'walk_brisk', 'jog', 'run', 'sprint'];
  for (let i = 0; i < ladder.length - 1; i++) {
    const a = lib.clip(ladder[i]), b = lib.clip(ladder[i + 1]); let near = Infinity;
    for (let k = 0; k < 48; k++) for (const m of [0.25, 0.5, 0.75]) {
      lib.sample(a, k / 48 * a.seconds, rot, hips); lib.sample(b, k / 48 * b.seconds, B, h);
      for (let j = 0; j < 88; j += 4) {
        const s = rot[j] * B[j] + rot[j + 1] * B[j + 1] + rot[j + 2] * B[j + 2] + rot[j + 3] * B[j + 3] < 0 ? -m : m; let n = 0;
        for (let q = 0; q < 4; q++) { rot[j + q] = rot[j + q] * (1 - m) + B[j + q] * s; n += rot[j + q] ** 2; }
        n = Math.sqrt(n); for (let q = 0; q < 4; q++) rot[j + q] /= n;
      }
      const p = fk(rot, [0, 1, 0]);
      near = Math.min(near, p.P[J.RightFoot][2] - p.P[J.LeftFoot][2] + Math.abs(p.P[J.RightFoot][0] - p.P[J.LeftFoot][0]));
      for (const s of ['Left', 'Right']) assert.ok(-qrot(rot, J[s + 'Leg'] * 4, [0, -1, 0])[0] > -0.06, 'knee');
    }
    log('blend', ladder[i], ladder[i + 1], 'closest pass of the ankles', (near * 100).toFixed(1), 'cm');
    assert.ok(near > 0.03, `${ladder[i]}+${ladder[i + 1]}: ankles pass ${(near * 100).toFixed(1)} cm apart`);
  }
});

/** Walk a person for `T` seconds and measure what their planted feet do on the street. */
function walkOut(speed, opts = {}, dir = 0, posture = 'normal', T = 8, off = undefined) {
  const m = new HumanMotion(lib, opts.seed ?? 3, { idles: false, ...opts }), hp = new HumanPose(lib, off), inp = motionInput(); inp.speed = speed; inp.dir = dir; inp.posture = posture;
  let x = 0, z = 0; const dt = 1 / 120, st = { Left: null, Right: null }, slides = [], low = []; let steps = 0; const o = { dt, breathe: false };
  for (let t = 0; t < T; t += dt) {
    m.update(dt, inp); hp.evaluate(m, o); x += Math.cos(dir) * m.speed * dt; z -= Math.sin(dir) * m.speed * dt;
    if (t < 4) continue;
    const p = fk(hp.rot, hp.hips, off);
    for (const s of ['Left', 'Right']) {
      const q = sole(p, s, off); if (off) low.push(Math.min(q.heel[1], q.ball[1])); for (const v of [q.heel, q.ball]) { v[0] += x; v[2] += z; }
      /* down in every gait clip that has a say, by the clips' own marks */
      let down = true, any = false;
      for (const [c, tm, w] of [[lib.clips[m.clipA], m.timeA, 1 - m.mix], [lib.clips[m.clipB], m.timeB, m.mix]]) {
        if (c.group !== 'gait' || w < 0.02) continue;
        any = true; const f = tm * 30; if (!c.plant[s === 'Left' ? 0 : 1].some(([a, e]) => f >= a && f <= e - 1)) down = false;
      }
      if (down && any) (st[s] ||= []).push(q);
      else if (st[s]) { if (st[s].length > 6) { slides.push(slideOf(st[s])); steps++; } st[s] = null; }
    }
  }
  slides.sort((a, b) => a - b);
  low.sort((a, b) => a - b);
  return { sink: low[0], median: slides[slides.length >> 1] ?? NaN, worst: slides.at(-1) ?? NaN, perSecond: steps / (T - 4), clip: [lib.clips[m.clipA].name, lib.clips[m.clipB].name, m.mix.toFixed(2)], rate: m.rate, speed: m.speed };
}

test('on the move: feet hold the street at every speed the game uses', () => {
  for (const v of [0.4, 0.8, 1.1, 1.4, 1.7, 2.0, 2.6, 3.2, 4.0, 5.0, 6.0]) {
    const r = walkOut(v);
    log('speed', v.toFixed(1), r.clip.join('/').padEnd(24), 'rate', r.rate.toFixed(2), 'slide median', (r.median * 100).toFixed(1), 'worst', (r.worst * 100).toFixed(1), 'cm; steps/s', r.perSecond.toFixed(2));
    assert.ok(Math.abs(r.speed - v) < 1e-6);
    assert.ok(r.rate > 0.35 && r.rate < 1.45, `${v} m/s plays at ${r.rate.toFixed(2)}x`);
    if (v >= 1 && v <= 1.5) assert.ok(r.median < 0.02, `${v} m/s: feet slide ${(r.median * 100).toFixed(1)} cm a step`);
    assert.ok(r.median < 0.09, `${v} m/s: feet slide ${(r.median * 100).toFixed(1)} cm a step`);
  }
  for (const [n, v, d, p] of [['back', 0.8, Math.PI, 'normal'], ['left', 0.7, Math.PI / 2, 'aim'], ['right', 0.7, -Math.PI / 2, 'aim'], ['crouch', 0.9, 0, 'crouch'], ['panic', 3.2, 0, 'panic']]) {
    const r = walkOut(v, {}, d, p); log(n.padEnd(7), r.clip.join('/'), 'rate', r.rate.toFixed(2), 'slide median', (r.median * 100).toFixed(1), 'worst', (r.worst * 100).toFixed(1), 'cm');
    assert.ok(r.median < 0.03, `${n}: ${(r.median * 100).toFixed(1)} cm`);
  }
});

test('the game bodies, with their own legs, keep their feet down too', { skip: !existsSync(BODIES) && 'no skeleton.json here' }, () => {
  for (const b of JSON.parse(readFileSync(BODIES)).people) {
    const off = Float32Array.from(b.offsets.slice(0, 22).flat()), row = [];
    for (const v of [1.3, 2.0, 3.2, 5.0]) {
      const r = walkOut(v, { hip: b.hipHeight, style: b.sex === 'f' ? 'woman' : 'man' }, 0, 'normal', 8, off); row.push(`${v}: ${(r.median * 100).toFixed(1)}/${(r.worst * 100).toFixed(1)} low ${(r.sink * 100).toFixed(1)}`);
      assert.ok(r.median < 0.02 && r.sink > -0.03, `${b.name} at ${v} m/s: slide ${(r.median * 100).toFixed(1)} cm, sole at ${(r.sink * 100).toFixed(1)} cm`);
    }
    log(b.name.padEnd(8), b.hipHeight.toFixed(2), 'slide median/worst cm', row.join('  '));
  }
});

test('nobody pops: through starts, stops, gaits, poses, falls and turns the pose stays continuous', () => {
  const events = [];
  for (let seed = 1; seed <= 12; seed++) {
    const m = new HumanMotion(lib, seed, { style: ['man', 'woman', 'old'][seed % 3] }), hp = new HumanPose(lib), i = motionInput(), prev = new Float32Array(88);
    const dt = 1 / 60; let worst = 0, at = '';
    const plan = [[0, () => { i.speed = 0; }], [3, () => { i.speed = m.pace; }], [6, () => { i.speed = 3.1; }], [8, () => { i.speed = 0; }], [11, () => { i.turn = 1.8; }], [12.3, () => { i.turn = 0; }],
      [13, () => { m.play('wave', { fade: 0.35 }); }], [16, () => { i.speed = 1.2; }], [18, () => { i.posture = 'panic'; i.speed = 4; }], [20, () => { m.play('fall_back', { hold: true, fade: 0.16 }); i.speed = 0; }], [23, () => { m.play('getup_back', { fade: 0.3 }); i.posture = 'normal'; }],
      [29, () => { i.posture = 'sit'; }], [35, () => { i.posture = 'normal'; }], [40, () => { i.posture = 'talk'; }], [44, () => { i.posture = 'normal'; i.speed = 1.1; }], [47, () => { i.dir = Math.PI; i.speed = 0.8; }], [50, () => { i.dir = 0; }], [53, () => { i.posture = 'crouch'; }], [56, () => { i.speed = 0; }], [59, () => {}]];
    let n = 0;
    for (let k = 0; k < 59 * 60; k++) {
      while (n < plan.length && plan[n][0] <= k * dt) plan[n++][1]();
      m.update(dt, i); hp.evaluate(m, { dt });
      if (k) for (let j = 0; j < 22; j++) { const a = angle(prev, j * 4, hp.rot, j * 4); if (a > worst) { worst = a; at = `${(k * dt).toFixed(2)}s ${JOINTS[j]} ${lib.clips[m.clipA].name}/${lib.clips[m.clipB].name} ${m.mix.toFixed(2)}`; } }
      prev.set(hp.rot);
      assert.ok(Number.isFinite(m.timeA + m.timeB + m.mix) && m.mix >= 0 && m.mix <= 1);
    }
    events.push([worst, at]);
  }
  events.sort((a, b) => b[0] - a[0]); log('largest joint step in a 60 Hz frame', events.slice(0, 4).map((e) => e[0].toFixed(1) + ' deg ' + e[1]));
  assert.ok(events[0][0] < 24, `${events[0][0].toFixed(1)} deg in one frame: ${events[0][1]}`);
});

test('no two walkers are in step, and the same seed is the same person', () => {
  const crowd = Array.from({ length: 110 }, (_, k) => new HumanMotion(lib, 100 + k, { style: k % 2 ? 'man' : 'woman' })), i = motionInput();
  for (let t = 0; t < 600; t++) for (const p of crowd) { i.speed = p.pace; p.update(1 / 60, i); }
  const bins = new Set(crowd.map((p) => Math.floor(p.phase * 40))), clips = new Set(crowd.map((p) => p.walk));
  assert.ok(bins.size > 30, `${bins.size} of 40 phases in use`); assert.equal(clips.size, new Set([...STYLES.man.walks, ...STYLES.woman.walks]).size);
  const a = new HumanMotion(lib, 7), b = new HumanMotion(lib, 7); i.speed = 1.3;
  for (let t = 0; t < 900; t++) { a.update(1 / 60, i); b.update(1 / 60, i); if (t === 400) i.speed = 0; }
  assert.deepEqual([a.clipA, a.timeA, a.clipB, a.timeB, a.mix], [b.clipA, b.timeA, b.clipB, b.timeB, b.mix]);
});

test('procedural layers: looking, leaning, and standing on a kerb', () => {
  const m = new HumanMotion(lib, 5, { idles: false }), hp = new HumanPose(lib), i = motionInput();
  const facing = () => { const p = fk(hp.rot, hp.hips), f = qrot(p.R[J.Head], 0, [1, 0, 0]); return { yaw: Math.atan2(-f[2], f[0]), p }; };
  const run = (o, s = 2) => { for (let k = 0; k < s * 60; k++) { m.update(1 / 60, i); hp.evaluate(m, { dt: 1 / 60, ...o }); } };
  run({ lookYaw: 0 }); const y0 = facing().yaw; run({ lookYaw: 1.0 }); const y1 = facing().yaw; run({ lookYaw: -1.0 }); const y2 = facing().yaw;
  assert.ok(y1 - y0 > 0.5 && y0 - y2 > 0.5, `looks left (${(y1 - y0).toFixed(2)}) and right (${(y2 - y0).toFixed(2)})`);
  run({});
  const flat = facing().p; run({ groundL: 0.14, groundR: 0 }); const kerb = facing().p;
  /* the idle sways, so allow a little */
  assert.ok(Math.abs((kerb.P[J.LeftFoot][1] - kerb.P[J.RightFoot][1]) - (flat.P[J.LeftFoot][1] - flat.P[J.RightFoot][1]) - 0.14) < 0.012, 'left foot up on the kerb');
  assert.ok(Math.abs(kerb.P[J.RightFoot][1] - flat.P[J.RightFoot][1]) < 0.01, 'right foot still down');
  i.speed = 4; run({ turn: 1.5, breathe: false }, 3); const p = facing().p;
  assert.ok(p.P[J.Head][2] < p.P[J.LeftFoot][2] * 0.5 + p.P[J.RightFoot][2] * 0.5 - 0.1, 'leans left into a left bend');
});

test('the controller is cheap and makes no garbage worth the name', () => {
  const N = 110, crowd = Array.from({ length: N }, (_, k) => new HumanMotion(lib, k + 1, { style: ['man', 'woman', 'old'][k % 3] })), i = motionInput();
  const frame = () => { for (let k = 0; k < N; k++) { i.speed = k % 9 ? crowd[k].pace : 0; crowd[k].update(1 / 60, i); } };
  for (let t = 0; t < 600; t++) frame();
  let best = Infinity; for (let r = 0; r < 8; r++) { const a = performance.now(); for (let t = 0; t < 200; t++) frame(); best = Math.min(best, performance.now() - a); }
  const us = best * 1000 / (200 * N);
  const hp = new HumanPose(lib), o = { dt: 1 / 60, lookYaw: 0.4, lookPitch: 0, groundL: 0.05, groundR: 0, turn: 0.5 }; i.speed = 2.4; const m = crowd[1];
  for (let t = 0; t < 4000; t++) { m.update(1 / 60, i); hp.evaluate(m, o); }
  let be = Infinity; for (let r = 0; r < 8; r++) { const a = performance.now(); for (let t = 0; t < 2000; t++) hp.evaluate(m, o); be = Math.min(be, performance.now() - a); }
  /* No arrays or objects; V8 still boxes the odd number passed to a function it did not inline
     (about 20 bytes a call once warm). A scavenge only makes a round read low, so take the middle. */
  const heap = (n, f) => { const d = []; for (let r = 0; r < 9; r++) { const h = process.memoryUsage().heapUsed; for (let t = 0; t < n; t++) f(); d.push(process.memoryUsage().heapUsed - h); } return d.sort((a, b) => a - b)[4] / n; };
  const bu = heap(300, frame) / N, bp = heap(20000, () => hp.evaluate(m, o));
  log(`allocated: update ${bu.toFixed(2)} bytes, evaluate ${bp.toFixed(2)} bytes a call`);
  assert.ok(bu < 160 && bp < 320, `update ${bu.toFixed(1)} bytes, evaluate ${bp.toFixed(1)} bytes a call`);
  log(`update ${us.toFixed(3)} us a person, ${(us * N).toFixed(0)} us for ${N}; evaluate with every layer ${(be / 2).toFixed(2)} us`);
  assert.ok(us < 5, `${us.toFixed(2)} us per person`); assert.ok(be / 2 < 100);
});
