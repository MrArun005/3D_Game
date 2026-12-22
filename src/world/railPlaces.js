import { KERB_H } from './metrics.js';
import { out, into, LINE, SHOPS, STEPS, EL, EL_POSTS, EL_BENCHES, EL_VENDS, RISE, STAIR, HALL, COLUMNS, COLUMN, BENCHES, SANDS, SANDS_BENCHES, SANDS_VENDS, CAR, consist } from './railPlan.js';

/**
 * Where you can stand on the railway, and what the lens may see (2026-12-22).
 * Pure. A place is a frame, rectangles you may walk (already a body's radius
 * in from the walls), boxes you walk round, a floor height, a `room` for the
 * camera, and the edges trains stand at:
 *   { sv, stop, v (the edge), u0 (what to add to a train's s for its u) }
 */
const R = 0.35, A = SANDS, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), box = (u, v, hu, hv) => ({ u, v, hu, hv });
const H = HALL, hallThings = [...COLUMNS.map((x) => box(x, COLUMN.z, COLUMN.h, COLUMN.h)), ...BENCHES.map((b) => box(b.x, b.z, b.hw, b.hd)), box(-13.4, 0.42, 1.2, 0.4), box(14.6, 0.42, 1.2, 0.4), box(-3.85, 0.25, 1.05, 0.27), box(3.85, 0.25, 1.05, 0.27), box(-17.3, 0.3, 0.7, 0.25), box(17.7, 0.3, 0.7, 0.25)];

export const elFloor = (u, v) => (v > -5.95 || u < RISE.head ? EL.y : KERB_H + ((EL.y - KERB_H) * (RISE.foot - clamp(u, RISE.head, RISE.foot))) / (RISE.foot - RISE.head));
export const sandsFloor = (u) => (u < A.steps.a ? A.floor : A.floor * clamp((A.steps.b - u) / (A.steps.b - A.steps.a), 0, 1));

export function railPlaces(route) {
  const f = route.frame, line = route.line.length, G = A.gates;
  const el = {
    name: 'LITTLE TOKYO', frame: { x: f.x, z: f.z, angle: f.angle, c: f.c, s: f.s }, floor: elFloor,
    rects: [[EL.u0 + 0.5, EL.u1 - 0.5, -5.14, EL.v1 - 0.28], [63.95, 64.75, -7.65, -4.6], [63.95, 78.6, -7.65, -6.52]],
    boxes: [...EL_POSTS.map((u) => box(u, -4.25, 0.23, 0.23)), ...EL_BENCHES.map((u) => box(u, -5.1, 1.0, 0.45)), ...EL_VENDS.map((u) => box(u, -5.12, 0.55, 0.36)), box(36, -5.3, 0.7, 0.23)],
    edges: [{ sv: 'local', stop: 0, v: EL.v1, u0: LINE.u0 }], leave: (u, v) => u > 77.95 && v < -5.9,
    room(u, v, y) {
      if (v < -5.55) { if (u < 63.75 || v < -7.95) return false; const q = elFloor(u, v); return y > q + 0.12 && y < q + 2.5 && (v < -6.3 || u < 65); }
      return y > EL.y + 0.1 && y < 13.35;
    },
  };
  const lanes = Array.from({ length: G.n }, (_, i) => { const v = G.v0 + (i + 0.5) * G.pitch; return [G.u - 1.6, G.u + 1.6, v - 0.24, v + 0.24]; });
  const sands = {
    name: 'HALSTEAD SANDS', frame: route.sands, floor: sandsFloor,
    rects: [[A.u0 + 0.6, -2, A.v0 + 0.6, A.land[1] - 0.28], [A.u0 + 0.6, -2, A.island[0] + 0.28, A.island[1] - 0.28], [-2.8, G.u - 1.25, A.v0 + 0.6, A.v1 - 0.6], ...lanes, [G.u + 1.25, 13.8, A.v0 + 0.6, A.v1 - 0.6], [13.5, 18.2, A.steps.v0 + 0.45, A.steps.v1 - 0.45]],
    boxes: [...SANDS_BENCHES.map(([u, v]) => box(u, v > 0 ? v : v + 0.2, 1.25, v > 0 ? 0.48 : 0.42)), ...SANDS_VENDS.map(([u, v]) => box(u, v, 0.55, 0.36)), box(-33, -9.35, 0.7, 0.25), ...[[-58, -9.2], [-10, -9.2], [-40, 7.05], [-86, 7.05]].map(([u, v]) => box(u, v, 0.4, 0.4)), box(10.6, A.v0 + 1.4, 2.4, 1.35), box(10.4, A.v1 - 1.5, 2.7, 1.5), box(6.65, -9.45, 1.1, 0.27), box(13.1, -8.6, 0.45, 0.45), ...[-18, -42, -66, -90].flatMap((u) => [-1.08, 1.08].map((q) => box(u + q, -8.75, 0.06, 0.06)))],
    edges: [{ sv: 'local', stop: 1, v: A.land[1], u0: -line }, { sv: 'metro', stop: 2, v: A.island[1], u0: -route.metro.length }], leave: (u) => u > A.steps.b + 0.35,
    room(u, v, y) {
      if (v < A.v0 + 0.25 || (v > A.v1 - 0.1 && u > A.conc[0])) return false;
      if (u > 7.9 && u < 13.4 && y < A.floor + 3.1 && (v < A.v0 + 2.8 || v > A.v1 - 3.1)) return false;
      const deck = u > A.conc[0] || (v > A.land[0] && v < A.land[1]) || (v > A.island[0] && v < A.island[1]), k = (v - 2.25) / 12.65;
      return y > (deck ? sandsFloor(u) : 0.5) + 0.1 && (u > 15 || y < A.floor + 4.4 + 5.4 * Math.sqrt(Math.max(0, 1 - k * k)));
    },
  };
  const hall = (id, stop, name) => ({
    name, id, stop, frame: route.halls[stop], y: H.y, under: true, floor: (u, v) => H.y + (v < 0 ? Math.min(H.stairRise, (-v / H.stairLen) * H.stairRise) : 0),
    rects: [[-H.hx + R, H.hx - R, R, H.edge - 0.3], [H.stairX - H.stairW + 0.4, H.stairX + H.stairW - 0.4, -H.stairLen - 0.8, 0.8]], boxes: hallThings,
    edges: [{ sv: 'metro', stop, v: H.edge, u0: -route.stops.metro[stop] }], leave: (u, v) => v < -H.stairLen + 0.4,
    room(u, v, wy) {
      const y = wy - H.y;
      if (v < 0.1) return Math.abs(u - H.stairX) < H.stairW - 0.12 && v > -H.stairLen - 1.4 && y > 0.1 && y < 2.7 + Math.max(0, -v) * 0.36;
      if (Math.abs(u) > H.hx - 0.15 || y < 0.1 || y > H.ceil - 0.6 || v > H.far - 0.2) return false;
      return !COLUMNS.some((q) => Math.abs(u - q) < COLUMN.h + 0.12 && Math.abs(v - COLUMN.z) < COLUMN.h + 0.12);
    },
  });
  return { el, sands, hall0: hall(0, 1, 'LITTLE TOKYO'), hall1: hall(1, 0, 'KINGSWAY NORTH') };
}

/**
 * What keeps the rain off (weather.js shelter): { frame, u0, u1, v0, v1, top },
 * top(u, v) being the height of the roof there. As built in railStations.js.
 */
export function railRoofs(route, stations = []) {
  const f = route.frame, slope = (u) => elFloor(u, -7) + 2.7, F = A.roof, mid = (F.v0 + F.v1) / 2, hw = (F.v1 - F.v0) / 2, roof = (frame, u0, u1, v0, v1, top) => ({ frame, u0, u1, v0, v1, top });
  return [
    roof(f, EL.u0 - 0.6, EL.u1 + 0.6, -6.4, -0.45, (u, v) => 13.77 + ((v + 6.35) / 5.9) * 0.5),
    roof(f, STAIR.u0 - 0.1, RISE.foot + 0.6, STAIR.v0, STAIR.v1 + 0.13, slope),
    roof(f, SHOPS.u0, SHOPS.u1, SHOPS.v0, SHOPS.v1, () => 4.85),
    roof(f, LINE.u0, LINE.u1, LINE.v - LINE.half, LINE.v + LINE.half, () => LINE.top),
    roof(route.sands, A.u0 - 0.3, A.u1 + 0.8, F.v0, F.v1, (u, v) => A.floor + F.spring + F.rise * Math.sqrt(Math.max(0, 1 - ((v - mid) / hw) ** 2))),
    ...stations.map((s) => roof(s.way, -0.75, STEPS.run + 0.7, -STEPS.hw - 0.44, STEPS.hw + 0.44, () => 2.8)),
  ];
}

/** Keep (u, v) on the place's floor. `doors`: [u, edge v] of doors standing open, which you may walk through. */
export function hold(place, u, v, doors = []) {
  let best = null, bd = Infinity; const rects = doors.length ? [...place.rects, ...doors.map(([d, e]) => [d - 0.42, d + 0.42, e - 0.8, e + 0.7])] : place.rects;
  for (const [a, b, c, d] of rects) { const x = clamp(u, a, b), z = clamp(v, c, d), q = (x - u) ** 2 + (z - v) ** 2; if (q < bd) { bd = q; best = [x, z]; if (!q) break; } }
  let [x, z] = best;
  for (const o of place.boxes) { const hx = o.hu + R, hz = o.hv + R, dx = x - o.u, dz = z - o.v; if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) continue; if (hx - Math.abs(dx) < hz - Math.abs(dz)) x = o.u + (dx < 0 ? -hx : hx); else z = o.v + (dz < 0 ? -hz : hz); }
  return [x, z];
}

/** Along a train: which car, and where in it, a passenger may stand. x from the train's middle, z across. `open`: the doors on the left are. */
export function holdAboard(x, z, n, open) {
  const cars = consist(n), i = clamp(Math.round(x / CAR.L + (n - 1) / 2), 0, n - 1), c = cars[i], lo = c.x - (c.end && c.turn < 0 ? CAR.L / 2 - 2.95 : CAR.L / 2 + 0.2), hi = c.x + (c.end && c.turn > 0 ? CAR.L / 2 - 2.95 : CAR.L / 2 + 0.2);
  const nx = clamp(x, lo, hi), end = Math.abs(nx - c.x) > CAR.L / 2 - 0.75, d = c.doors.find((q) => Math.abs(c.x + q - nx) < CAR.doorW / 2 - 0.18), w = end ? 0.16 : d !== undefined ? 0.88 : 0.42;
  return { x: nx, z: clamp(z, d !== undefined && open ? -2.2 : -w, w), car: i };
}
export const local = (fr, x, z) => into(fr, x, z);
export const world = (fr, u, v) => out(fr, u, v);
