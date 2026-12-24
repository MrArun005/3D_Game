import { makePlayArea, RACEWAY_POLY } from './playArea.js';
import { railFrame, out, LINE, HALL, run, doorsAt } from './railPlan.js';

/**
 * Where the two lines run (2026-12-22). Pure: no three, no DOM.
 *
 *   HARBOUR LINE  the flyover over Little Tokyo, east past the last Kingsway
 *                 block, south above the boundary streets, down to the ground,
 *                 under the expressway (deck at 7 m) and along the beach.
 *   BAY METRO     Kingsway North, Little Tokyo, a tunnel under the harbour
 *                 blocks, up into daylight past the expressway, and into the
 *                 same terminus.
 *
 * A Path is straights joined by arcs, measured in metres `s` from its start,
 * with a height profile eased at every change of grade. Its left is the inland
 * side at the terminus; +o is to the right.
 */
const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class Path {
  /** pts: [x, z, radius]; levels: [s or (path) => s, y] with straight grades between, rounded over `ease` metres. */
  constructor(pts, levels, ease = 60) {
    this.parts = []; let s = 0, [px, pz] = pts[0];
    for (let i = 1; i < pts.length; i++) {
      const [x, z, r] = pts[i], a = Math.atan2(z - pz, x - px); let L = Math.hypot(x - px, z - pz), cut = 0, th = 0;
      if (i < pts.length - 1) { const b = Math.atan2(pts[i + 1][1] - z, pts[i + 1][0] - x); th = turnOf(b - a); cut = r * Math.tan(Math.abs(th) / 2); }
      L -= cut; if (L < 0) throw new Error(`curve ${i} does not fit`);
      this.parts.push({ s, L, x: px, z: pz, a, k: 0 }); s += L; px += Math.cos(a) * L; pz += Math.sin(a) * L;
      if (cut) { const A = r * Math.abs(th), k = Math.sign(th) / r; this.parts.push({ s, L: A, x: px, z: pz, a, k }); s += A; px = x + Math.cos(a + th) * cut; pz = z + Math.sin(a + th) * cut; }
    }
    this.length = s; this.ease = ease; this.levels = [[0, 0]]; this.levels = levels.map(([q, y]) => [typeof q === 'function' ? q(this) : q, y]);
  }
  /** { x, z, y, a (heading, +x towards +z), k (curvature), g (grade) } at s, o metres to the right. */
  at(s, o = 0) {
    let p = this.parts[0]; for (const q of this.parts) if (q.s <= s) p = q; else break;
    const d = s - p.s, a = p.a + p.k * d; let x, z;
    if (p.k) { const r = 1 / p.k; x = p.x + r * (Math.sin(a) - Math.sin(p.a)); z = p.z - r * (Math.cos(a) - Math.cos(p.a)); } else { x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; }
    return { x: x - Math.sin(a) * o, z: z + Math.cos(a) * o, y: this.y(s), a, k: p.k, g: (this.y(s + 0.5) - this.y(s - 0.5)) };
  }
  #raw(s) { const L = this.levels; if (s <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (s <= L[i][0]) { const t = (s - L[i - 1][0]) / (L[i][0] - L[i - 1][0]); return L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t; } return L.at(-1)[1]; }
  /** Straight grades averaged over `ease` metres: a parabola at every break. */
  y(s) { const e = this.ease / 2; let t = 0; for (let i = 0; i <= 16; i++) t += this.#raw(s - e + (i / 16) * 2 * e) * (i === 0 || i === 16 ? 0.5 : 1); return t / 16; }
  /** Nearest s to a point, and how far off to the right it lies. */
  near(x, z, step = 6) {
    let best = 0, bd = Infinity; for (let s = 0; s <= this.length; s += step) { const p = this.at(s), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = s; } }
    for (let h = step / 2; h > 0.01; h /= 2) for (const s of [best - h, best + h]) { if (s < 0 || s > this.length) continue; const p = this.at(s), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = s; } }
    const p = this.at(best); return { s: best, o: -(x - p.x) * Math.sin(p.a) + (z - p.z) * Math.cos(p.a) };
  }
}

/** Distances across the terminus, from the commuter centre line, + towards the sea. */
export const ACROSS = { a: -1.9, b: 1.9, metro: 12.2 };
export const GROUND = 0.55;                    // rail head over the land: ballast, sleeper, rail
export const DEEP = -11.1;                     // rail head in the two halls (railPlan HALL.y + HALL.rail)
const END = [3712, 2160.1], W2 = [2990, 1862, 300], W3 = [3398, 2391.6, 170];

export function railRoute(district) {
  const f = railFrame(district); if (!f) return null;
  const w = out(f, LINE.u0, LINE.v), e = out(f, 610, LINE.v);
  const line = new Path([w, [...e, 150], W2, W3, END], [[0, LINE.rail], [(p) => p.near(2974, 1668).s, LINE.rail], [(p) => p.near(3118, 2028).s, GROUND], [1e5, GROUND]]);
  /* The metro's last leg is the commuter line moved ACROSS.metro to the right. */
  const h = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), shift = ([x, z], a, o) => [x - Math.sin(a) * o, z + Math.cos(a) * o];
  const a2 = h(W2, W3), a3 = h(W3, END), m = ACROSS.metro + 3, p = shift(W3, a2, m), q = shift(W3, a3, ACROSS.metro), n = (Math.cos(a3) * (q[1] - p[1]) - Math.sin(a3) * (q[0] - p[0])) / (Math.sin(a2) * Math.cos(a3) - Math.cos(a2) * Math.sin(a3));
  const knee = [p[0] + Math.cos(a2) * n, p[1] + Math.sin(a2) * n];
  const north = district.blocks.find((b) => b.id === 292), hn = north.angle + Math.PI / 2;      // the hall under Kingsway North runs south
  const k0 = [north.x + 20 - Math.cos(hn) * 90, north.y - Math.sin(hn) * 90], corner = f.angle, hall = out(f, 150, -7.25);
  const c1 = (() => { const A = Math.tan(hn), dx = Math.cos(hn), dz = Math.sin(hn), ex = Math.cos(corner), ez = Math.sin(corner), D = dx * ez - dz * ex, t = ((hall[0] - k0[0]) * ez - (hall[1] - k0[1]) * ex) / D; void A; return [k0[0] + dx * t, k0[1] + dz * t]; })();
  const c2 = (() => { const ex = Math.cos(corner), ez = Math.sin(corner), dx = Math.cos(a2), dz = Math.sin(a2), D = ex * dz - ez * dx, t = ((p[0] - hall[0]) * dz - (p[1] - hall[1]) * dx) / D; return [hall[0] + ex * t, hall[1] + ez * t]; })();
  /* Level through both halls and 80 m on (the ease is 50 m), then up: a train standing on a grade has its floor above the platform. */
  const metro = new Path([k0, [...c1, 118], [...c2, 215], [...knee, 185], shift(END, a3, ACROSS.metro)], [[0, DEEP], [(r) => r.near(...hall).s + 80, DEEP], [(r) => r.near(...shift([3143, 2061], a2, m)).s, DEEP + 2.6], [(r) => r.near(...shift([3286, 2247], a2, m)).s, GROUND], [1e5, GROUND]], 50);
  const lt = metro.near(...hall).s - 9, turned = (path, s, o) => { const p = path.at(s, o); return { x: p.x, z: p.z, angle: p.a, c: Math.cos(p.a), s: Math.sin(p.a) }; };
  /* where grass may grow (under the expressway too): off the roads, the water, the raceway and the metro's own track */
  const oval = makePlayArea(RACEWAY_POLY); let cut = null;
  const open = (x, z) => { cut ??= trench(metro).a - 8; const q = metro.near(x, z, 6); return (q.s < cut || Math.abs(q.o) > 6.6) && (district.elevationAt(x, z) > 3 || district.tarmacDepth(x, z) > 1.5) && !district.inWater(x, z) && !oval.contains(x, z); };
  return {
    open, frame: f, line, metro, end: line.length,
    /* where the trains stand, from the start of their path */
    stops: { line: [67 - LINE.u0, line.length - 53], metro: [90, lt, metro.length - 44] },
    /* frames: x along the track, z to the right of it. The halls' origin is the back wall, the terminus' the buffers. */
    halls: [turned(metro, 90, -HALL.track), turned(metro, lt, -HALL.track)], sands: turned(line, line.length, 0),
  };
}

/**
 * What holds the Harbour Line up past the first stretch (railPlan BENTS):
 * [s, column's offset, how the span that starts here is built]. A column at the
 * side carries a beam reaching out over the street; steel spans are the long
 * ones over junctions.
 */
export const PIERS = [[415.5, -3.6], [433, -3.6], [451, -3.6], [469, -3.6], [487, -3.6], [505, -3.6], [522.5, -3.6, 'steel'], [554, -3.6], [571, -3.6], [588, -3.6], [601.5, -3.6], [622.5, -6.35, 'steel'], [681, 5], [700, 0], [722, 0], [744, 0], [766, 0], [788, 0], [806, 0], [822.5, 0, 'steel'], [855.5, 0], [879, 0], [903, 0], [927, 0], [951, 0], [975, 0], [999, 0], [1023, 0], [1047, 0], [1071, 0]].map(([s, o, span]) => ({ s, o, steel: span === 'steel' }));
export const BANK = 1092;                      // the abutment: embankment from here, level ground from about 1290
/** Rail heights on the metro: its tunnel's crown breaks the surface at the portal, and the walls end where it is level. */
export const PORTAL = -4.75, LEVEL = 0.35;
export function trench(metro) {
  let a = 0, b = 0; for (let s = metro.length; s > 0; s -= 0.5) { const y = metro.y(s); if (!b && y < LEVEL) b = s; if (y < PORTAL) { a = s; break; } }
  return { a, b };
}
/** The slot in the ground the metro comes up through (water.js cuts it). */
export function trenchHole(route) {
  const { a, b } = trench(route.metro), p = route.metro.at((a + b) / 2);
  return { x: p.x, z: p.z, hw: (b - a) / 2, hd: 2.72, angle: p.a };
}
/** Where the Sands' ground may be walked on (playArea.js): the terminus, its forecourt, a path between the hotels, the promenade and the sand. */
export function sandsPoly(route) {
  const f = route.sands; return [[-8, -18], [47, -18], [47, 26], [38.5, 26], [38.5, 30.6], [47.5, 29.3], [100, 21.3], [100, 72], [60, 88], [-120, 88], [-120, 36], [-26, 36], [19.5, 29.4], [19.5, 26], [-8, 26]].map(([u, v]) => out(f, u, v));
}

/* ---------------------------------------------------------------- the clock */
/** A train that runs to and fro over `stops` (metres), standing `dwell` seconds at each. */
export function timetable(stops, { v, a, dwell }) {
  const order = [...stops.keys(), ...[...stops.keys()].slice(1, -1).reverse()], legs = []; let T = 0;
  order.forEach((i, k) => { const j = order[(k + 1) % order.length], r = run(Math.abs(stops[j] - stops[i]), v, a), dir = Math.sign(stops[j] - stops[i]); legs.push({ i, j, dir, t: T, r }); T += dwell + r.T; });
  const wrap = (t) => ((t % T) + T) % T;
  return {
    T, stops, dwell,
    /** { s, v (signed), at (stop or -1), to (the next one), dir, doors 0..1, left (seconds to the next change) } */
    at(time) {
      const t = wrap(time); let l = legs[0]; for (const q of legs) if (q.t <= t) l = q;
      const d = t - l.t; if (d < dwell) return { s: stops[l.i], v: 0, at: l.i, to: l.j, dir: l.dir, doors: doorsAt(d, dwell), left: dwell - d };
      const q = d - dwell; return { s: stops[l.i] + l.dir * l.r.s(q), v: l.dir * l.r.v(q), at: -1, to: l.j, dir: l.dir, doors: 0, left: l.r.T - q };
    },
    /** Clock readings, one a direction of leaving, at which it pulls in at stop i. */
    calls: (i) => legs.filter((l) => l.i === i).map((l) => ({ t: l.t, dir: l.dir, to: l.j })),
    /** Seconds until it next stands at stop i. */
    wait(time, i) { const t = wrap(time); return Math.min(...legs.filter((l) => l.i === i).map((l) => (t >= l.t && t < l.t + dwell ? 0 : wrap(l.t - t)))); },
  };
}
export const WEST = -62;                       // where the through train waits, inside the covered end
/** The three trains: a stopping one and a through one on the Harbour Line, one on the metro. */
export function services(route) {
  return [
    { id: 'local', family: 'commuter', path: route.line, o: ACROSS.a, cars: 5, table: timetable(route.stops.line, { v: 22, a: 0.95, dwell: 22 }), calls: ['el', 'sands'] },
    { id: 'through', family: 'commuter', path: route.line, o: ACROSS.b, cars: 5, table: timetable([WEST, route.stops.line[1]], { v: 23, a: 0.9, dwell: 24 }), calls: [null, null] },
    { id: 'metro', family: 'metro', path: route.metro, o: 0, cars: 4, table: timetable(route.stops.metro, { v: 24, a: 1.15, dwell: 20 }), calls: ['hall0', 'hall1', 'sands'] },
  ];
}
/** The pose of a point `x` metres ahead of the train's middle: a car's own frame. */
export function carPose(sv, s, x) { const p = sv.path.at(s + x, sv.o); return { x: p.x, z: p.z, y: p.y, angle: p.a, c: Math.cos(p.a), s: Math.sin(p.a), g: p.g }; }
