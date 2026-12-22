/**
 * The parapet along the water beside a road (2026-12-22).
 *
 * Sixty-two streets of the plan end at the river's quay, eleven at the sea and
 * several run along a bank, and nothing stood there: the coping of the river
 * wall (world/riverside.js) is stone you drive through. This puts the bridges'
 * own parapet -- upstand, posts and rails, the same solid (spans.js `fence`) --
 * on the bank's line wherever a road comes near enough to leave it into the
 * water. Away from roads the bank stays open: you can still swim.
 *
 * `quayRuns` is pure and answers for the whole map once; `buildQuay` makes the
 * stretch of it one chunk owns. A road that is itself over the water has its
 * parapet from spans.js, and the two meet where the bank passes under the kerb.
 */
import { COAST } from './district.js';
import { Parts } from './artKit.js';
import { fence } from './spans.js';

export const REACH = 17;            // metres from a carriageway: the sea is 16 from the last street's kerb
export const END_REACH = 40;        // ...and round the end of a road that stops here
const INSET = 0.3;                  // the parapet stands this far in from the edge
const PIECE = 8;                    // one solid and one chunk owner each
const KEEP_CLEAR = -0.3;            // from the kerb of the road it stops at: it may stand this far inside, or a street that just touches the bank has a hole there

/** Is (x, z) within reach of a road at street level (a deck overhead does not count)? */
function byRoad(D, x, z) {
  for (const s of D.segmentsNear(x, z, 48)) {
    const vx = s.bx - s.ax, vz = s.bz - s.az, L = Math.hypot(vx, vz);
    if (L < 1) continue;
    const u = ((x - s.ax) * vx + (z - s.az) * vz) / L, t = Math.max(0, Math.min(L, u));
    const d = Math.hypot(x - s.ax - (vx * t) / L, z - s.az - (vz * t) / L);
    const end = u <= s.half ? 0 : u >= L - s.half ? 1 : -1;
    if (d > s.half + REACH && !(end >= 0 && d < END_REACH && D.deadEnds(s)[end])) continue;
    if (D.deckAt(s, t) < 2.5) return true;
  }
  return false;
}

/** The raceway island (raceTrack.js isRacewayArea) is a rectangle. */
const ISLAND = [3440, 2420, 4220, 3040];

const inside = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };

/** Every line where land meets water, as [ax, az, bx, bz, nx, nz], n pointing at the water. */
function shores(D) {
  const out = [], W = D.data.water, H = W.river.width / 2, p = W.river.points, last = {};
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], L = Math.hypot(bx - ax, bz - az);
    if (L < 0.5) continue;
    for (const s of [1, -1]) { const nx = (-(bz - az) / L) * s, nz = ((bx - ax) / L) * s; 
      const q = [ax + nx * H, az + nz * H, bx + nx * H, bz + nz * H, -nx, -nz], was = last[s];
      /* On the outside of a bend the two offsets stand apart: 5 m at the worst. */
      if (was && Math.hypot(q[0] - was[2], q[1] - was[3]) > 0.3 && (q[0] - was[2]) * (bx - ax) + (q[1] - was[3]) * (bz - az) > 0) out.push([was[2], was[3], q[0], q[1], -nx, -nz]);
      out.push(last[s] = q);
    }
  }
  /* The bay: the port's quay wall (one street ends at it). The rest of the
     shore is sand, which roads only cross, with their own parapet. */
  const hp = (D.data.districts ?? []).find((d) => /HARBOUR/i.test(d.name ?? ''))?.boundary, bay = W.bay;
  for (let i = 0; hp && i < bay.length - 1; i++) {
    const [ax, az] = bay[i], [bx, bz] = bay[i + 1], L = Math.hypot(bx - ax, bz - az), x = (ax + bx) / 2, z = (az + bz) / 2;
    if (Math.abs(ax - bx) < 1 || Math.abs(az - bz) < 1 || !inside(x, z, hp)) continue;
    const s = D.inOpenWater(x - (bz - az) / L, z + (bx - ax) / L) ? 1 : -1;
    out.push([ax, az, bx, bz, (-(bz - az) / L) * s, ((bx - ax) / L) * s]);
  }
  out.push([D.bounds.w + COAST, -60, D.bounds.w + COAST, D.bounds.h + 60, 1, 0]);
  if (D.isRacewayLand) { const [x0, z0, x1, z1] = ISLAND; out.push([x1, z0, x1, z1, 1, 0], [x0, z0, x0, z1, -1, 0], [x0, z0, x1, z0, 0, -1], [x0, z1, x1, z1, 0, 1]); }
  return out;
}

/** [{ ax, az, bx, bz }]: the parapet's pieces, at most PIECE long, on the ground. Cached on the district. */
export function quayRuns(D) {
  if (D._quays) return D._quays;
  const out = D._quays = [];
  if (!D.data?.water?.river?.points?.length || !D.onCarriageway) return out;
  for (const [ax, az, bx, bz, nx, nz] of shores(D)) {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    const wants = (t) => {
      const x = ax + ux * t, z = az + uz * t;
      return !D.onCarriageway(x, z, KEEP_CLEAR) && !D.onCarriageway(x - nx * INSET, z - nz * INSET, KEEP_CLEAR) && !D.inOpenWater(x - nx * 0.7, z - nz * 0.7) && D.inOpenWater(x + nx * 0.7, z + nz * 0.7) && byRoad(D, x, z) && !overDeck(D, x, z);
    };
    let from = null;
    if (D.play && D.play.probe((ax + bx) / 2, (az + bz) / 2).d > 300 + L / 2) continue;      // the compact city: the bank it can see, as riverside.js
    const n = Math.max(1, Math.ceil(L / 0.5));
    for (let i = 0; i <= n + 1; i++) {
      const t = (L * Math.min(i, n)) / n, ok = i <= n && wants(t);
      if (ok && from === null) from = t;
      if (!ok && from !== null) {
        const to = (L * Math.min(i - 1, n)) / n, len = to - from, k = Math.max(1, Math.ceil(len / PIECE));
        if (len > 0.4) for (let j = 0; j < k; j++) {
          const a = from + (len * j) / k, b = from + (len * (j + 1)) / k, ox = -nx * INSET, oz = -nz * INSET;
          out.push({ ax: ax + ux * a + ox, az: az + uz * a + oz, bx: ax + ux * b + ox, bz: az + uz * b + oz });
        }
        from = null;
      }
    }
  }
  return out;
}

/** The lift bridge's twin deck has its own parapets and lands on both banks. */
function overDeck(D, x, z) {
  const s = D.liftSystem;
  if (!s) return false;
  const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1], L = Math.hypot(vx, vz), t = ((x - s.a[0]) * vx + (z - s.a[1]) * vz) / L;
  return t > 0 && t < L && Math.abs((x - s.a[0]) * vz - (z - s.a[1]) * vx) / L < s.width / 2;
}

/** The pieces whose middle lies in `bounds` ({ x0, z0, x1, z1 }): { parts: [{ mat, geo }], solids }, as buildSpan returns them. */
export function buildQuay(D, bounds) {
  const P = new Parts(), solids = [], push = (mat, geo) => { if (geo) P.push(mat, geo); };
  for (const r of quayRuns(D)) {
    const mx = (r.ax + r.bx) / 2, mz = (r.az + r.bz) / 2;
    if (bounds && (mx < bounds.x0 || mx >= bounds.x1 || mz < bounds.z0 || mz >= bounds.z1)) continue;
    const y = Math.max(0, D.elevationAt(mx, mz, 0));
    fence(push, [r.ax, y, r.az], [r.bx, y, r.bz]);
    solids.push({ x: mx, z: mz, hw: Math.hypot(r.bx - r.ax, r.bz - r.az) / 2 + 0.1, hd: 0.32, angle: Math.atan2(r.bz - r.az, r.bx - r.ax), baseY: y });
  }
  return { parts: P.list, solids };
}
