import { KERB_H } from './metrics.js';

/**
 * Where the Little Tokyo railway runs and when (2026-12-22, owner: "adding a
 * train track and metro near Tokyo street as we start there", "metro is below
 * flyover kind"). Pure: no three, no DOM; test/tokyoRail.test.js.
 *
 * The line's own frame hangs off block 300, the block on your left at the
 * spawn: u runs along the cross street the scramble is on (+u is east), v
 * across it (+v is south), v = 0 at the north kerb, u = 0 in the middle of the
 * avenue you spawn on. The viaduct stands on the north pavement and leans out
 * over the street; only the two avenues are spanned.
 */
const BLOCK = 300, B_U = 69;                       // the block's centre is 69 m along u
export const LINE = { v: 2.5, half: 4.3, u0: -124, u1: 262, soffit: 6.9, beam: 6.3, top: 8.3, rail: 8.55, box: 20 };
export const TRACK_V = [0.6, 4.4];                 // the stopping track, the through track
/** Trains are seen between these two planes, both inside the end boxes. */
export const MASK = [LINE.u0 + 5, LINE.u1 - 5];
export const EL = { u0: 18, u1: 116, v0: -5.7, v1: -0.92, y: 9.65, stop: 67 };      // the elevated platform
export const STAIR = { u0: 63.5, u1: 78.5, v0: -8.3, v1: -6.0 };                     // from the pavement up to it
export const SHOPS = { u0: 17, u1: 61, v0: -9.3, v1: -3.4 };                         // the bays under it
/** One bent per entry; `wide` ones carry the station and have a second leg. */
export const BENTS = [-122, -106, -82, -58, -36, -15, 15, 38, 61, 81.5, 101, 122, 153, 176, 199, 222, 244, 260]
  .map((u) => ({ u, wide: u >= 15 && u <= 122 }));
export const LEG = { v: -1.1, hu: 0.65, hv: 0.5, v2: -5.0 };

export function railFrame(district) {
  const b = district.blocks.find((q) => q.id === BLOCK);
  if (!b) return null;
  const c = Math.cos(b.angle), s = Math.sin(b.angle), oy = b.h / 2;
  return { x: b.x - B_U * c - oy * s, z: b.y - B_U * s + oy * c, c, s, angle: b.angle };
}
export const out = (f, u, v) => [f.x + u * f.c - v * f.s, f.z + u * f.s + v * f.c];
export const into = (f, x, z) => { const dx = x - f.x, dz = z - f.z; return [dx * f.c + dz * f.s, -dx * f.s + dz * f.c]; };
const child = (f, u, v, turn = 0) => { const [x, z] = out(f, u, v), angle = f.angle + turn; return { x, z, angle, c: Math.cos(angle), s: Math.sin(angle) }; };

/* ------------------------------------------------------------- the metro, where */
/** The way down: `run` metres of steps, `deep` metres, in a hole 2 x `hw` wide. */
export const STEPS = { run: 8.6, deep: 3.6, hw: 1.2, tail: 2.6, go: 6.9 };
/** The hall: x along the track, z from the back wall to the track, y from the platform. */
export const HALL = { hx: 50, edge: 7.2, track: 8.75, far: 10.7, ceil: 3.9, rail: -1.1, pit: -1.5, tunnel: 150, y: -10, stairX: 0, stairW: 1.7, stairLen: 7.6, stairRise: 3.6 };
export const COLUMNS = Array.from({ length: 12 }, (_, i) => -44 + i * 8);
export const COLUMN = { z: 3.9, h: 0.38 };
export const BENCHES = [-36, -20, 20, 36].map((x) => ({ x, z: 0.62, hw: 1.5, hd: 0.36 }));
export const STATIONS = [
  { id: 0, name: 'LITTLE TOKYO', jp: 'リトル東京', code: 'H 01', under: 'the flyover' },
  { id: 1, name: 'KINGSWAY NORTH', jp: 'キングスウェイ北', code: 'H 02', under: 'Kingsway Wines' },
];
/** Both stations: the frame of the way down (x along it) and of the hall. */
export function railStations(district) {
  const f = railFrame(district), b = district.blocks.find((q) => q.id === 292);
  if (!f || !b) return [];
  const g = { x: b.x, z: b.y, angle: b.angle, c: Math.cos(b.angle), s: Math.sin(b.angle) };
  return [
    { ...STATIONS[0], block: BLOCK, way: child(f, 84.2, -6.3), hall: child(f, 62, -16) },
    { ...STATIONS[1], block: 292, way: child(g, -49.2, 15, Math.PI / 2), hall: child(g, 0, -8) },
  ];
}
/** Holes in the pavement, for the block slabs (districtWorld) and the ground plate (water.js). */
export function railHoles(district) {
  return railStations(district).map((s) => {
    const [x, z] = out(s.way, STEPS.run / 2, 0);
    return { block: s.block, x, z, hw: STEPS.run / 2, hd: STEPS.hw, angle: s.way.angle };
  });
}
/** Height of the steps under (x, z), or null when that is not on them. */
export function stepsAt(st, x, z) {
  const [a, b] = into(st.way, x, z);
  if (Math.abs(b) > STEPS.hw + 0.05 || a < 0 || a > STEPS.run + STEPS.tail) return null;
  return KERB_H - STEPS.deep * Math.min(1, a / STEPS.run);
}

/** Everything solid at street level, as { x, z, hw, hd, angle, height } in the world. */
export function railSolids(district) {
  const f = railFrame(district), list = [];
  if (!f) return list;
  const put = (fr, u, v, hw, hd, height, what) => { const [x, z] = out(fr, u, v); list.push({ x, z, hw, hd, angle: fr.angle, height, what }); };
  for (const b of BENTS) {
    put(f, b.u, LEG.v, LEG.hu, LEG.hv, LINE.beam, 'leg');
    if (b.wide) put(f, b.u, LEG.v2, LEG.hu, LEG.hv, LINE.beam, 'leg');
  }
  put(f, (SHOPS.u0 + SHOPS.u1) / 2, (SHOPS.v0 + SHOPS.v1) / 2, (SHOPS.u1 - SHOPS.u0) / 2, (SHOPS.v1 - SHOPS.v0) / 2, 4.6, 'shops');
  put(f, (STAIR.u0 + STAIR.u1) / 2 - 0.6, (STAIR.v0 + STAIR.v1) / 2, (STAIR.u1 - STAIR.u0) / 2 - 0.6, (STAIR.v1 - STAIR.v0) / 2, 6, 'stair');
  for (const s of railStations(district)) {
    for (const q of [-1, 1]) put(s.way, STEPS.run / 2 + 0.2, q * (STEPS.hw + 0.14), STEPS.run / 2 + 0.3, 0.12, 1.2, 'rail');
    put(s.way, STEPS.run + 0.45, 0, 0.15, STEPS.hw + 0.26, 2.6, 'rail');
  }
  return list;
}
/** True where a street lamp, a tree or a bin would stand in or under the railway. */
export function railKeepOut(district) {
  const f = railFrame(district), st = railStations(district);
  return (x, z, pad = 1.5) => {
    if (!f) return false;
    const [u, v] = into(f, x, z);
    if (u > LINE.u0 - pad && u < LINE.u1 + pad && v < LINE.v + LINE.half + pad && v > (u > 12 && u < 124 ? -10.5 : -2.2 - Math.min(pad, 0.6))) return true;
    return st.some((s) => { const [a, b] = into(s.way, x, z); return a > -3.5 - pad && a < STEPS.run + 1.5 + pad && Math.abs(b) < 2.4 + pad; });
  };
}

/* ---------------------------------------------------------------- the trains */
export const CAR = { L: 18, w: 1.4, floor: 1.1, doorW: 1.3 };
export const MID_DOORS = [-6.75, -2.25, 2.25, 6.75], HEAD_DOORS = [-6.75, -2.65, 1.45, 5.55];     // door centres; a head car's cab is at +x
/** The cars of a train: centre, facing (-1 = turned round) and door centres, from the train's middle. */
export function consist(n) {
  return Array.from({ length: n }, (_, i) => {
    const x = (i - (n - 1) / 2) * CAR.L, turn = i === 0 ? -1 : 1, end = i === 0 || i === n - 1;
    return { x, turn, end, doors: (end ? HEAD_DOORS : MID_DOORS).map((d) => d * turn).sort((a, b) => a - b), panto: n === 5 ? i % 2 === 1 : false };
  });
}
export const doorsOf = (n) => consist(n).flatMap((c) => c.doors.map((d) => c.x + d));

/** From rest to rest over D metres: { T, s(t), v(t) }. */
export function run(D, vmax, a) {
  const v = Math.min(vmax, Math.sqrt(D * a)), t1 = v / a, d1 = (v * v) / (2 * a), T = 2 * t1 + (D - 2 * d1) / v;
  return {
    T, vmax: v,
    s: (t) => (t <= 0 ? 0 : t < t1 ? (a * t * t) / 2 : t < T - t1 ? d1 + v * (t - t1) : t < T ? D - (a * (T - t) ** 2) / 2 : D),
    v: (t) => (t <= 0 || t >= T ? 0 : Math.min(v, a * t, a * (T - t))),
  };
}
/** Doors on a dwell of `d` seconds, `t` seconds into it: 0 shut, 1 open. */
export function doorsAt(t, d) {
  const e = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
  return Math.min(e((t - 0.9) / 1.3), e((d - 1.2 - t) / 1.3));
}
const wrap = (t, P) => ((t % P) + P) % P;

/* The commuter line. One train stops, going east; one runs through, going west. */
const HALF = (5 * CAR.L) / 2, EL_V = 15, EL_A = 0.9, IN = 34;
export const EL_IN = MASK[0] - HALF - 1, EL_OUT = MASK[1] + HALF + 1, EL_DWELL = 15, EL_P = 78;
const brake = EL_V / EL_A, bd = (EL_V * EL_V) / (2 * EL_A), cruiseIn = (EL.stop - EL_IN - bd) / EL_V, cruiseOut = (EL_OUT - EL.stop - bd) / EL_V;
export function commuterAt(time) {
  const t = wrap(time, EL_P), tb = cruiseIn, ts = tb + brake, tg = ts + EL_DWELL, tc = tg + brake, te = tc + cruiseOut;
  if (t < tb) return { u: EL_IN + EL_V * t, v: EL_V, doors: 0, on: true };
  if (t < ts) { const q = ts - t; return { u: EL.stop - (EL_A * q * q) / 2, v: EL_A * q, doors: 0, on: true }; }
  if (t < tg) return { u: EL.stop, v: 0, doors: doorsAt(t - ts, EL_DWELL), on: true };
  if (t < tc) { const q = t - tg; return { u: EL.stop + (EL_A * q * q) / 2, v: EL_A * q, doors: 0, on: true }; }
  if (t < te) return { u: EL.stop + bd + EL_V * (t - tc), v: EL_V, doors: 0, on: true };
  return { u: EL_OUT, v: 0, doors: 0, on: false };
}
export const EXPRESS_V = 18;
export function expressAt(time) {
  const t = wrap(time - IN, EL_P), T = (EL_OUT - EL_IN) / EXPRESS_V;
  return t < T ? { u: EL_OUT - EXPRESS_V * t, v: -EXPRESS_V, doors: 0, on: true } : { u: EL_IN, v: 0, doors: 0, on: false };
}

/* The metro: one train, to and fro. `s` is 0 at station 0 and GAP at station 1. */
export const METRO_CARS = 4, GAP = 320, METRO_DWELL = 17;
const LEGRUN = run(GAP, 17, 1.2);
export const METRO_P = 2 * (LEGRUN.T + METRO_DWELL);
export function metroAt(time) {
  const h = METRO_P / 2, t = wrap(time, METRO_P), back = t >= h, q = back ? t - h : t;
  if (q < METRO_DWELL) return { s: back ? GAP : 0, v: 0, at: back ? 1 : 0, doors: doorsAt(q, METRO_DWELL), dir: back ? -1 : 1, left: METRO_DWELL - q };
  const s = LEGRUN.s(q - METRO_DWELL), v = LEGRUN.v(q - METRO_DWELL);
  return { s: back ? GAP - s : s, v: back ? -v : v, at: -1, doors: 0, dir: back ? -1 : 1, left: h - q };
}
/** The clock reading at which the train pulls in to station `id` in `s` seconds. */
export const arriving = (id, s) => (id ? METRO_P / 2 : METRO_P) - s;
/** Seconds until the train next stands at `id`. */
export const waitFor = (time, id) => { const m = metroAt(time); return m.at === id ? 0 : wrap((id ? METRO_P / 2 : 0) - time, METRO_P); };
/** The door you are standing at, as metres from the train's middle, or null: only when stopped here, only when open. */
export function doorAt(state, station, x, z) {
  if (state.at !== station || state.v !== 0 || state.doors < 0.9 || z < HALL.edge - 1.9) return null;
  let best = null, bd2 = 1.25;
  for (const d of doorsOf(METRO_CARS)) { const e = Math.abs(d - x); if (e < bd2) { bd2 = e; best = d; } }
  return best;
}
/** Where a passenger may stand: between the seats, and up to the doors beside them. */
export function inCar(x, z, car) {
  const c = consist(METRO_CARS)[car], hx = CAR.L / 2 - 0.65, lo = c.x - (c.turn < 0 && c.end ? hx - 2.3 : hx), hi = c.x + (c.turn > 0 && c.end ? hx - 2.3 : hx);
  const nx = Math.max(lo, Math.min(hi, x)), atDoor = c.doors.some((d) => Math.abs(c.x + d - nx) < CAR.doorW / 2), w = atDoor ? 0.88 : 0.42;
  return [nx, Math.max(-w, Math.min(w, z))];
}
