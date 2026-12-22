/**
 * What HAPPENED, from numbers. Pure: no city, no three, no clock. `samples` is
 * one object a frame (tools/sense/play.mjs `sample`, units in docs/SENSES.md):
 *
 *   t s | v km/h | yaw rad | ax ay g, felt (ax + = speeding up) | beta deg, + = tail out
 *   to the right | thr brk hand 0..1 keys | x z y m | air bool | impact m/s
 *   hit name | near { id, along, lat, gap } the nearest moving car | wanted
 *   stars | arrests count | lensIn name | clip name | hidden 0..1 | by name | foot bool
 *   indoors name | wet bool
 *
 * A detector takes the samples and returns events { t, kind, ... }. Every
 * number in one is rounded, so a run prints the same twice.
 */
import { SKILL } from '../../src/game/skill.js';

const DEG = 180 / Math.PI, r1 = (v) => Math.round(v * 10) / 10, r0 = (v) => Math.round(v);
export const LIMITS = {
  launchKmh: 50, launchS: 6,
  brakeG: 0.6, brakeS: 0.25,
  driftOn: SKILL.driftSlip * DEG, driftOff: 8, driftKmh: 20, driftS: 0.3,        // 16 deg is where the game's own trick counter starts
  touch: 1.2, bump: 2.4, hard: 8, heavy: 15,                                      // m/s into it: collision.js's least event, main.js's damage, main.js's hit-stop, and 54 km/h (judgement)
  airS: 0.12, stuckS: 2.5, stuckM: 1,
  hiddenShare: 0.6, hiddenS: 0.3, lensS: 0.05, clipS: 0.2,
};
const L = LIMITS;

/** Stretches [i, j] where `on` holds (kept going by `stay`), at least `min` seconds long; gaps under `join` s are closed. */
export function runs(s, on, { stay = on, min = 0, join = 0 } = {}) {
  const out = []; let a = -1;
  for (let i = 0; i <= s.length; i++) {
    const hit = i < s.length && (a < 0 ? on(s[i], i) : stay(s[i], i));
    if (hit && a < 0) a = i;
    if (!hit && a >= 0) { const last = out.at(-1); if (last && s[a].t - s[last[1]].t <= join) last[1] = i - 1; else out.push([a, i - 1]); a = -1; }
  }
  return out.filter(([i, j]) => s[j].t - s[i].t >= min - 1e-6);
}
const over = (s, [i, j], f) => { let m = -Infinity; for (let k = i; k <= j; k++) m = Math.max(m, f(s[k])); return m; };
const went = (s, i, j) => { let d = 0; for (let k = i + 1; k <= j; k++) d += Math.hypot(s[k].x - s[k - 1].x, s[k].z - s[k - 1].z); return d; };

export function launch(s) {
  const out = []; let from = -1;
  for (let i = 0; i < s.length; i++) {
    if (s[i].foot) { from = -1; continue; }
    if (s[i].v < 3) from = i;
    else if (from >= 0 && s[i].v >= L.launchKmh) { const secs = s[i].t - s[from].t; if (secs <= L.launchS) out.push({ t: s[from].t, kind: 'launch', secs: r1(secs), to: L.launchKmh, g: r1(over(s, [from, i], (q) => q.ax)) }); from = -1; }
  }
  return out;
}
export const hardBrake = (s) => runs(s, (q) => !q.foot && q.ax < -L.brakeG && q.brk > 0.3 && !(q.impact > L.touch), { min: L.brakeS, join: 0.2 })
  .map(([i, j]) => ({ t: s[i].t, kind: 'hard brake', from: r0(s[i].v), to: r0(s[j].v), g: r1(over(s, [i, j], (q) => -q.ax)), metres: r0(went(s, i, j)) }));
/** A junction taken, or a bend: 50 degrees or more of heading, all one way. */
export function corner(s) {
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), out = [], rate = (i) => (i ? wrap(s[i].yaw - s[i - 1].yaw) * DEG / Math.max(1e-6, s[i].t - s[i - 1].t) : 0);
  for (const way of [1, -1]) for (const [i, j] of runs(s, (q, k) => !q.foot && q.v > 12 && rate(k) * way > 8, { join: 0.4 })) { let deg = 0; for (let k = i; k <= j; k++) deg += rate(k) * (k ? s[k].t - s[k - 1].t : 0); if (Math.abs(deg) >= 50) out.push({ t: s[i].t, end: s[j].t, kind: 'corner', way: way > 0 ? 'left' : 'right', deg: r0(Math.abs(deg)), kmh: r0(Math.min(...s.slice(i, j + 1).map((q) => q.v))) }); }
  return out;
}
export function drift(s) {
  const out = [];
  for (const [i, j] of runs(s, (q) => !q.foot && Math.abs(q.beta) > L.driftOn && q.v > L.driftKmh, { stay: (q) => Math.abs(q.beta) > L.driftOff && q.v > L.driftKmh, min: L.driftS, join: 0.15 })) {
    let deg = 0; for (let k = i; k <= j; k++) if (Math.abs(s[k].beta) > Math.abs(deg)) deg = s[k].beta;
    const paid = s.slice(i, j + 1).filter((q) => Math.abs(q.beta) > L.driftOn && q.v > SKILL.driftMinKmh), secs = s[j].t - s[i].t;
    out.push({ t: s[i].t, kind: 'drift start', kmh: r0(s[i].v), deg: r0(s[i].beta) }, { t: s[j].t, kind: 'drift end', secs: r1(secs), deg: r0(deg), kmh: r0(s[j].v), spin: Math.abs(deg) > 100, paid: paid.length > 1 && paid.at(-1).t - paid[0].t > 0.6 });
  }
  return out;
}
/** A moving car passed within the game's own near-miss width, fast enough, and not touched. */
export function nearMiss(s) {
  const out = [];
  for (const [i, j] of runs(s, (q) => !q.foot && q.near && Math.abs(q.near.along) < SKILL.nearAlong && Math.abs(q.near.lat) < SKILL.nearDist && q.v >= SKILL.nearMinKmh)) {
    if (over(s, [Math.max(0, i - 30), Math.min(s.length - 1, j + 30)], (q) => q.impact) > L.touch) continue;
    let k = i; for (let n = i; n <= j; n++) if (Math.abs(s[n].near.lat) < Math.abs(s[k].near.lat)) k = n;
    if (out.length && out.at(-1).id === s[k].near.id && s[k].t - out.at(-1).t < 1) continue;
    out.push({ t: s[k].t, kind: 'near miss', id: s[k].near.id, gap: r1(Math.max(0, s[k].near.gap)), side: s[k].near.lat > 0 ? 'left' : 'right', kmh: r0(s[k].v) });
  }
  return out;
}
export const severity = (impact) => (impact >= L.heavy ? 'heavy' : impact >= L.hard ? 'hard' : impact >= L.bump ? 'bump' : 'touch');
/** One event a contact: impact RISES when something is hit and dies away by itself (main.js), so it is the rise that counts. */
export function crash(s) {
  const out = [];
  for (let i = 1; i < s.length; i++) {
    if (s[i].foot || !(s[i].impact > L.touch) || s[i].impact - s[i - 1].impact < 0.4) continue;
    const last = out.at(-1), before = s[Math.max(0, i - 2)].v;
    if (last && s[i].t - last.end < 0.7 && last.what === (s[i].hit ?? 'something')) { last.end = s[i].t; last.impact = Math.max(last.impact, r1(s[i].impact)); last.after = r0(s[i].v); last.how = severity(last.impact); last.times++; continue; }
    out.push({ t: s[i].t, end: s[i].t, kind: 'crash', what: s[i].hit ?? 'something', impact: r1(s[i].impact), how: severity(s[i].impact), kmh: r0(before), after: r0(s[i].v), times: 1 });
  }
  return out;
}
export const airborne = (s) => runs(s, (q) => q.air, { min: L.airS }).map(([i, j]) => ({ t: s[i].t, kind: s[i].foot ? 'jump' : 'airborne', secs: r1(s[j].t - s[i].t), kmh: r0(s[i].v), up: r1(over(s, [i, j], (q) => q.y) - s[i].y) }));
/** Asking to move and not moving. A car held behind a stopped one counts too: `by` says what is in front. */
export function stuck(s) {
  const out = [];
  for (const [i, j] of runs(s, (q) => (q.thr > 0.3 || q.brk > 0.3 || q.move) && q.v < 3, { min: L.stuckS, join: 0.3 })) if (went(s, i, j) < L.stuckM + (s[j].t - s[i].t) * 0.3) out.push({ t: s[i].t, kind: 'stuck', secs: r1(s[j].t - s[i].t), by: s[i].hit ?? (s[i].near && s[i].near.gap < 3 ? 'a car' : 'nothing seen'), x: r0(s[i].x), z: r0(s[i].z) });
  return out;
}
export function police(s) {
  const out = [];
  for (let i = 1; i < s.length; i++) {
    const a = Math.ceil(s[i - 1].wanted ?? 0), b = Math.ceil(s[i].wanted ?? 0);
    if ((s[i].arrests ?? 0) > (s[i - 1].arrests ?? 0)) { out.push({ t: s[i].t, kind: 'arrested', stars: a }); continue; }
    if (b > a) out.push({ t: s[i].t, kind: 'wanted', stars: b });
    else if (a > 0 && b === 0 && !((s[i].arrests ?? 0) > (s[Math.max(0, i - 60)].arrests ?? 0))) out.push({ t: s[i].t, kind: 'lost police', nearest: Number.isFinite(s[i].cop) ? r0(s[i].cop) : null });
  }
  return out;
}
export const lensInWall = (s) => runs(s, (q) => !!q.lensIn, { min: L.lensS, join: 0.3 }).map(([i, j]) => ({ t: s[i].t, kind: 'lens in wall', secs: r1(s[j].t - s[i].t), what: s[i].lensIn, x: r0(s[i].x), z: r0(s[i].z) }));
/** The lens is outside the wall but its near plane is not: the picture is cut open and shows what is behind. */
export const wallCutOpen = (s) => runs(s, (q) => !!q.clip && !q.lensIn, { min: L.clipS, join: 0.3 }).map(([i, j]) => ({ t: s[i].t, kind: 'wall cut open', secs: r1(s[j].t - s[i].t), what: s[i].clip, x: r0(s[i].x), z: r0(s[i].z) }));
export const carHidden = (s) => runs(s, (q) => q.hidden >= L.hiddenShare, { min: L.hiddenS, join: 0.2 }).map(([i, j]) => ({ t: s[i].t, kind: 'hidden', secs: r1(s[j].t - s[i].t), share: r1(over(s, [i, j], (q) => q.hidden)), by: s[i].by ?? 'a wall', x: r0(s[i].x), z: r0(s[i].z) }));
export function doors(s) {
  const out = []; for (let i = 1; i < s.length; i++) if ((s[i].indoors ?? null) !== (s[i - 1].indoors ?? null)) out.push({ t: s[i].t, kind: s[i].indoors ? 'goes in' : 'comes out', what: s[i].indoors ?? s[i - 1].indoors });
  return out;
}
export const water = (s) => runs(s, (q) => q.wet, { min: 0.1 }).map(([i, j]) => ({ t: s[i].t, kind: 'in the water', secs: r1(s[j].t - s[i].t) }));

export const DETECTORS = { launch, hardBrake, corner, drift, nearMiss, crash, airborne, stuck, police, lensInWall, wallCutOpen, carHidden, doors, water };
export const detect = (s) => Object.values(DETECTORS).flatMap((f) => f(s)).sort((a, b) => a.t - b.t || (a.kind < b.kind ? -1 : 1)).map((e) => ({ ...e, t: r1(e.t), ...(e.end === undefined ? {} : { end: r1(e.end) }) }));

/** The longest stretch in which nothing happened: { from, secs }. */
export function quiet(events, seconds) {
  let at = 0, best = { from: 0, secs: 0 };
  for (const e of [...events, { t: seconds }]) { if (e.t - at > best.secs) best = { from: r1(at), secs: r1(e.t - at) }; at = Math.max(at, e.end ?? e.t); }
  return best;
}

export const an = (w) => `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`;
/** One event in words, with no time in it. */
export function say(e) {
  const a = Math.abs;
  switch (e.kind) {
    case 'launch': return `pulls away hard, ${e.to} km/h in ${e.secs} s (${e.g} g)`;
    case 'hard brake': return `brakes hard from ${e.from} to ${e.to} km/h in ${e.metres} m (${e.g} g)`;
    case 'corner': return `turns ${e.way} through ${e.deg} degrees, ${e.kmh} km/h at the slowest`;
    case 'drift start': return `the tail goes out to the ${e.deg > 0 ? 'right' : 'left'} at ${e.kmh} km/h`;
    case 'drift end': return e.spin ? `it has spun round (${a(e.deg)} degrees of slide) and is left at ${e.kmh} km/h` : `the slide is over after ${e.secs} s and ${a(e.deg)} degrees at most, ${e.kmh} km/h left${e.paid ? '' : ' (too short or slow for the game to pay)'}`;
    case 'near miss': return `passes a car on the ${e.side} with ${e.gap} m to spare at ${e.kmh} km/h`;
    case 'crash': return `${{ touch: 'brushes', bump: 'bumps', hard: 'hits hard', heavy: 'smashes into' }[e.how]} ${e.what} at ${e.impact} m/s (${e.kmh} to ${e.after} km/h)${e.times > 1 ? `, ${e.times} contacts` : ''}`;
    case 'airborne': return `all four wheels leave the ground for ${e.secs} s at ${e.kmh} km/h`;
    case 'jump': return `jumps (${e.up} m, ${e.secs} s)`;
    case 'stuck': return `goes nowhere for ${e.secs} s, held by ${e.by}`;
    case 'wanted': return `the police want you: ${e.stars} star${e.stars > 1 ? 's' : ''}`;
    case 'arrested': return 'you are arrested';
    case 'lost police': return `the police lose you${e.nearest === null ? '' : ` (nearest car ${e.nearest} m off)`}`;
    case 'lens in wall': return `the camera is inside ${an(e.what)} for ${e.secs} s`;
    case 'wall cut open': return `the lens is so close to ${an(e.what)} for ${e.secs} s that the picture is cut open`;
    case 'hidden': return `you cannot see yourself for ${e.secs} s: ${an(e.by)} is between you and the camera`;
    case 'goes in': return `goes into ${e.what}`;
    case 'comes out': return `comes out of ${e.what}`;
    case 'in the water': return 'it is in the water';
    default: return e.kind;
  }
}
/** The run as a paragraph. Repeats of a kind are told once and counted. */
export function tell(events, { scene, seconds, metres, top }) {
  const seen = {}, out = [`${scene[0].toUpperCase() + scene.slice(1)}: ${r0(seconds)} seconds, ${r0(metres)} m, up to ${r0(top)} km/h.`];
  for (const e of events) {
    if (e.kind === 'drift start') continue;
    const k = `${e.kind}${e.how ?? ''}`; seen[k] = (seen[k] ?? 0) + 1;
    if (seen[k] > 3) continue;
    const words = say(e); out.push(`At ${e.t} s ${/^(the|you|it|all)\b/.test(words) ? words : `the ${events.foot ? 'player' : 'car'} ${words}`}.`);
  }
  const more = Object.entries(seen).filter(([, n]) => n > 3).map(([k, n]) => `${n - 3} more of "${k.replace(/(touch|bump|hard|heavy)$/, ' $1')}"`);
  if (more.length) out.push(`Also ${more.join(', ')}.`);
  const q = quiet(events, seconds); out.push(events.length ? `The longest quiet stretch is ${q.secs} s, from ${q.from} s.` : 'Nothing happened.');
  return out.join(' ');
}
