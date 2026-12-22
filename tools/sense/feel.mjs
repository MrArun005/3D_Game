/**
 * The FEEL card: numbers with a band each, and where the band comes from.
 *   doc    a target written down in this repo (the file is named)
 *   now    what the game measured when this was written (2026-12-22), with
 *          room either side: outside it something CHANGED, not that it is bad
 *   judged somebody's opinion, no better than that
 * `bench` drives the same frame as the scenes on endless flat tarmac, so a
 * change in the car or its camera shows there with no city in the way.
 */
const KMH = 3.6, FRAME = 1 / 60;
const KEYS = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

export function bench(Stage, city) {
  const at = { x: 0, z: 0, yaw: 0 }, fresh = () => new Stage(city, { cars: 0, at }), hold = (s, kmh) => ({ ...KEYS, throttle: s.car.fwdSpeed * KMH < kmh ? 1 : 0 });
  const to = (kmh, settle = 1.5) => { const s = fresh(); while (s.car.fwdSpeed * KMH < kmh && s.t < 40) s.drive({ ...KEYS, throttle: 1 }); for (const end = s.t + settle; s.t < end;) s.drive(hold(s, kmh)); return s; }, out = {};
  { const s = fresh(); while (s.car.fwdSpeed * KMH < 100 && s.t < 30) s.drive({ ...KEYS, throttle: 1 }); out.to100 = s.t; const x = s.car.x, t = s.t; while (s.car.fwdSpeed > 0.5 && s.t < t + 20) s.drive({ ...KEYS, brake: 1 }); out.stop = s.car.x - x; }
  for (const v of [60, 120]) {                                   // A held: when the car answers, and when the picture does
    const s = to(v), t = s.t, y = s.samples.at(-1).camYaw, y0 = s.car.yaw; let car = null, one = null, view = null; while (s.t < t + 1.5) { const q = s.drive({ ...hold(s, v), steer: 1 }); if (car === null && q.turn > 3) car = q.t - t; if (one === null && Math.abs(q.yaw - y0) > 0.0175) one = q.t - t; if (view === null && Math.abs(q.camYaw - y) > 0.0175) view = q.t - t; }
    out[`car${v}`] = car * 1000; out[`view${v}`] = view * 1000; out[`trail${v}`] = (view - one) * 1000; out[`swing${v}`] = Math.max(...s.samples.slice(-30).map((q) => Math.abs(q.swing)));
    const t2 = s.t; let back = null; while (s.t < t2 + 3 && back === null) if (Math.abs(s.drive(hold(s, v)).swing) < 1) back = s.t - t2; out[`back${v}`] = back;
  }
  for (const v of [0, 60, 120]) { const s = v ? to(v, 3) : fresh(); if (!v) for (let i = 0; i < 60; i++) s.drive(KEYS); const q = s.samples.at(-1); out[`camD${v}`] = q.camD; out[`wide${v}`] = q.wide * 100; out[`low${v}`] = q.low; }
  { const s = to(60); let deg = 0; for (const end = s.t + 1.2; s.t < end;) deg = Math.max(deg, Math.abs(s.drive({ ...KEYS, steer: 1, handbrake: 1 }).beta)); out.slide = deg; const t = s.t; let back = null; while (s.t < t + 4 && back === null) if (Math.abs(s.drive({ ...KEYS, throttle: 0.3 }).beta) < 8) back = s.t - t; out.catch = back; }
  return out;
}

const pct = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : 0; };
const B = (name, v, lo, hi, unit, from, why) => ({ name, v, lo, hi, unit, from, why, ok: v !== null && Number.isFinite(v) && v >= lo && v <= hi });

/** Rows for a run (`play`'s result) and the bench. */
export function card(r, b) {
  let hot = -9; const s = r.samples, foot = s[0]?.foot, ev = (k) => r.events.filter((e) => e.kind === k), rows = [], share = (f) => (100 * s.filter(f).length) / s.length, far = s.filter((q, i) => { if (q.impact > 1.2) hot = q.t; return q.t - hot > 0.7 && i > 2; });
  if (b && !foot) rows.push(
    B('0-100 km/h', b.to100, 4.5, 6.5, 's', 'doc', 'test/handling-gta.test.js: a quick road car, not a rocket'),
    B('stop from 100', b.stop, 30, 42, 'm', 'doc', 'the same test allows 30-40 m; the pedal\'s own lag adds about 2'),
    B('key to car turning, 60', b.car60, 0, 100, 'ms', 'judged', 'over ~0.1 s a key feels late'),
    B('key to car turning, 120', b.car120, 0, 100, 'ms', 'judged', 'the same'),
    B('key to view turning, 60', b.view60, 0, 250, 'ms', 'judged', 'camera.js RIGS: at 0.3 s the owner said it lags'),
    B('view behind the car, 60', b.trail60, 0, 200, 'ms', 'now', 'the car has turned 1 deg, the picture not yet: 1 / yawLag is 167 ms'),
    B('flank shown in a turn, 60', b.swing60, 3, 15, 'deg', 'now', 'camera.js RIGS: 1.7 looked bolted on; its note says 7-8 at 40 km/h for yawLag 6'),
    B('view straight again, 60', b.back60, 0.2, 0.8, 's', 'doc', 'camera.js RIGS: "on the centreline in ~0.5 s"'),
    B('camera behind, parked', b.camD0, 5.6, 6.2, 'm', 'doc', 'camera.js: 5.91 / 6.15 / 6.38 m at 0 / 60 / 120'),
    B('camera behind, 120', b.camD120, 6.1, 6.7, 'm', 'doc', 'the same: speed must not shrink the car'),
    B('car across the frame, 60', b.wide60, 24, 34, '%', 'doc', 'camera.js: the owner\'s brief is 30%'),
    B('car\'s wheels in frame, parked', b.low0 * 100, 60, 96, '%', 'judged', 'under 100 or the tyres are cut off; the brief wants road below'),
    B('handbrake slide, 60', b.slide, 25, 55, 'deg', 'doc', 'test/handling-gta.test.js: a slide, not a spin'),
    B('slide caught in', b.catch, 0, 1.2, 's', 'doc', 'the same test'));
  rows.push(
    B('view twitch, 95th', pct(far.map((q) => q.jerk), 0.95), 0, foot ? 0.3 : 0.1, 'deg/f', 'now', 'change of view speed from one frame to the next, crashes left out'),
    B('view twitch, worst', pct(far.map((q) => q.jerk), 1), 0, foot ? 6 : 3, 'deg/f', 'judged', 'over ~3 is a jump you see'),
    B('you across the frame, middle', pct(s.map((q) => q.wide * 100), 0.5), foot ? 6 : 24, foot ? 18 : 42, '%', foot ? 'now' : 'doc', foot ? 'over the shoulder' : 'camera.js: 30%, more side on'),
    B('you hidden by a building', share((q) => q.hidden >= 0.6), 0, 1, '% time', 'judged', 'losing sight of yourself is never wanted'),
    B('camera inside a wall', share((q) => q.lensIn), 0, 0.5, '% time', 'judged', 'you would see through the building'),
    B('wall cut open by the lens', share((q) => q.clip && !q.lensIn), 0, 1, '% time', 'judged', 'near plane 0.5 m (main.js): a wall closer than that is not drawn whole'),
    B('camera pulled in', share((q) => q.camD < (foot ? 2 : 4.6)), 0, foot ? 45 : 10, '% time', 'judged', foot ? 'indoors it should be close' : 'closer than 4.6 m the wheels leave the frame'),
    B('longest quiet', r.quiet.secs, 0, foot ? 20 : 15, 's', 'judged', `no event at all, from ${r.quiet.from} s; a straight is allowed`),
    B('stuck', ev('stuck').reduce((a, e) => a + e.secs, 0), 0, 3, 's', 'judged', 'keys down and going nowhere'));
  if (!foot) rows.push(B('grip used at most', pct(far.map((q) => Math.hypot(q.ax, q.ay)), 0.99), 0.5, 2, 'g', 'doc', 'test/handling-gta.test.js: 0.95-1.7 g on full lock'), B('time off the road', share((q) => q.kerb < -0.3), 0, 10, '% time', 'judged', 'this driver follows the road; more means it could not'));
  if (r.stage?.traffic) rows.push(B('a moving car within 60 m', share((q) => q.near && q.near.D < 60), 25, 100, '% time', 'judged', 'less and the city feels empty'));
  if (r.meta.scene === 'chase') { const cop = s.filter((q) => q.wanted >= 1).map((q) => q.cop); rows.push(B('nearest police, middle', pct(cop, 0.5), 5, 120, 'm', 'judged', 'further than this there is no chase'));
    const end = r.stage.gaveUp, got = ev('arrested')[0], lost = ev('lost police')[0]; if (!lost && !(got && got.t < end) && r.meta.seconds > end) rows.push(B('arrested after giving up', got ? got.t - end : null, 5, 25, 's', 'judged', 'traffic.js: 5.5 s with two officers out, plus their getting there')); }
  return rows;
}
export const showCard = (rows) => rows.map((q) => `${q.ok ? '  ok ' : ' OUT '} ${q.name.padEnd(30)} ${(q.v === null || !Number.isFinite(q.v) ? 'never' : q.v.toFixed(Math.abs(q.v) < 10 ? 2 : 0)).padStart(7)} ${q.unit.padEnd(7)} ${`${q.lo}-${q.hi}`.padStart(9)}  [${q.from}] ${q.why}`).join('\n');
