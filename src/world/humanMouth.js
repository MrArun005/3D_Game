/**
 * A mouth that opens (2026-12-23). The bodies come with lips that are cut apart
 * and a hollow head behind them. At load this finds the cut, works out how much
 * every point of the face goes with the lower jaw, and puts something behind the
 * lips: a dark mouth, two rows of teeth and a tongue. Near bodies only; about 150 triangles
 * in the same draw. The moving is done in humanLook.js.
 */
const SKIN = 7, KIT = 8, HEAD = 5;
/** How a point goes with the mouth, both 0..255, as one number 0..1 a float keeps exactly enough of. */
export const mouthCode = (jaw, lip) => (Math.round((jaw / 255) * 63) + (lip / 255) * 0.98) / 64;
export const mouthDecode = (c) => [Math.floor(c * 64) / 63, (c * 64 - Math.floor(c * 64)) / 0.98];

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const packed = (r, g, b) => r + g * 256 + b * 65536;

/** The edge of the skin between the lips: { up, low } from corner to corner, vertices of `m`, or null. */
export function slitOf(m, eye) {
  const { pos: P, index: I } = m, same = new Map(), id = new Int32Array(m.n);
  for (let i = 0; i < m.n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; if (!same.has(k)) same.set(k, i); id[i] = same.get(k); }
  const seen = new Map();
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = id[I[t + k]], b = id[I[t + ((k + 1) % 3)]]; if (a === b) continue; const e = a < b ? a * m.n + b : b * m.n + a; seen.set(e, (seen.get(e) ?? 0) + 1); }
  const next = new Map(), link = (a, b) => next.set(a, [...(next.get(a) ?? []), b]);
  const here = (v) => { const dy = P[v * 3 + 1] - eye[1]; return m.look[v * 4] === SKIN && dy < -0.05 && dy > -0.1 && P[v * 3] > eye[0] - 0.045 && Math.abs(P[v * 3 + 2]) < 0.04; };
  for (const [e, n] of seen) { const a = Math.floor(e / m.n), b = e % m.n; if (n === 1 && here(a) && here(b)) { link(a, b); link(b, a); } }
  if (next.size < 8) return null;
  /* once round it */
  let best = null; const done = new Set();
  for (const s of next.keys()) {
    if (done.has(s)) continue;
    const loop = [s]; done.add(s);
    for (let v = s; ;) { const n = next.get(v).find((x) => !done.has(x)); if (n === undefined) break; done.add(n); loop.push(n); v = n; }
    if (loop.length > (best?.length ?? 7)) best = loop;
  }
  if (!best) return null;
  const z = (v) => P[v * 3 + 2]; let a = 0, b = 0; best.forEach((v, i) => { if (z(v) < z(best[a])) a = i; if (z(v) > z(best[b])) b = i; });
  const walk = (from, to, step) => { const o = []; for (let i = from; ; i = (i + step + best.length) % best.length) { o.push(best[i]); if (i === to) return o; } };
  const one = walk(a, b, 1), two = walk(a, b, -1), mean = (l) => l.reduce((s, v) => s + P[v * 3 + 1], 0) / l.length;
  if (one.length < 3 || two.length < 3 || z(best[b]) - z(best[a]) < 0.03) return null;
  return mean(one) > mean(two) ? { up: one, low: two, id } : { up: two, low: one, id };
}
/** x and y of a line of vertices at `z`. */
const along = (P, line, z) => {
  for (let i = 1; i < line.length; i++) { const a = line[i - 1] * 3, b = line[i] * 3; if (z <= P[b + 2] || i === line.length - 1) { const t = Math.min(1, Math.max(0, (z - P[a + 2]) / (P[b + 2] - P[a + 2] || 1))); return [P[a] + (P[b] - P[a]) * t, P[a + 1] + (P[b + 1] - P[a + 1]) * t]; } }
  return [P[line[0] * 3], P[line[0] * 3 + 1]];
};

/** Writes how each point of `m` goes with the mouth into look[2] (jaw) and look[3] (lips), and returns what is inside it. */
export function openMouth(m, eye, blank) {
  const S = slitOf(m, eye); if (!S) return null;
  const P = m.pos, { up, low, id } = S, half = Math.min(P[low[low.length - 1] * 3 + 2], -P[low[0] * 3 + 2]), lipY = along(P, low, 0)[1], face = along(P, low, 0)[0];
  /* Above the cut or below it? By the way over the skin, not by height: the lower lip stands higher in the middle than the corner of the upper. */
  const far = [new Float32Array(m.n).fill(9), new Float32Array(m.n).fill(9)], near = new Map();
  const add = (a, b) => near.set(a, [...(near.get(a) ?? []), b]);
  for (let t = 0; t < m.index.length; t += 3) for (let k = 0; k < 3; k++) { const a = id[m.index[t + k]], b = id[m.index[t + ((k + 1) % 3)]]; if (a !== b && Math.abs(P[a * 3 + 1] - lipY) < 0.05 && P[a * 3] > face - 0.06) { add(a, b); add(b, a); } }
  [up.slice(1, -1), low.slice(1, -1)].forEach((line, s) => {
    let front = line.slice(); for (const v of front) far[s][v] = 0;
    while (front.length) { const n = []; for (const a of front) for (const b of near.get(a) ?? []) { const d = far[s][a] + Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); if (d < far[s][b] - 1e-6) { far[s][b] = d; n.push(b); } } front = n; }
  });
  const corner = new Set([up[0], up[up.length - 1]]);
  for (let i = 0; i < m.n; i++) {
    if (m.look[i * 4] !== SKIN || m.joints[i * 4] < HEAD - 1 || m.joints[i * 4] > HEAD) continue;
    const v = id[i], x = P[i * 3], y = P[i * 3 + 1], az = Math.abs(P[i * 3 + 2]), down = lipY - y;
    if (down > 0.085 || down < -0.03 || x < face - 0.1) continue;
    const under = corner.has(v) ? false : far[0][v] < 9 && far[1][v] < 9 && Math.abs(far[0][v] - far[1][v]) > 1e-6 && Math.min(far[0][v], far[1][v]) < 0.03 ? far[1][v] < far[0][v] : down > 0;
    /* the jaw: all of the chin, less towards the corners the nearer the lips, less towards the ears, and the throat stays */
    const d = Math.max(0, down), wide = half * (1 + d / 0.02);
    const jaw = under ? (1 - smooth(0.25, 1, az / wide)) * smooth(face - 0.09, face - 0.03, x) * (1 - smooth(0.05, 0.08, down)) : 0;
    const r = Math.hypot(Math.max(0, az - half * 0.7) / 1.1, down < 0 ? down * 1.2 : down), lip = (1 - smooth(0.006, 0.024, r)) * smooth(face - 0.03, face - 0.014, x);
    m.look[i * 4 + 2] = Math.round(jaw * 255); m.look[i * 4 + 3] = Math.round(lip * 255);
  }

  /* inside: a bag from the lips' edge back, teeth and a tongue */
  const pos = [], nrm = [], uv = [], look = [], index = [];
  const put = (x, y, z, n, colour, rough, jaw, lip, ao = 255) => { pos.push(x, y, z); nrm.push(...n); uv.push(colour, rough); look.push(KIT, ao, jaw, lip); return pos.length / 3 - 1; };
  const DARK = packed(20, 4, 4), DEEP = packed(3, 1, 1), TOOTH = packed(112, 101, 82), GUM = packed(50, 15, 13), TONGUE = packed(70, 20, 18);
  const ring = [...up, ...low.slice(1, -1).reverse()], n = ring.length, rows = [];
  for (const [back, tall, narrow, colour] of [[0.0005, 1, 1, DARK], [0.009, 1, 0.98, DARK], [0.03, 0.7, 0.8, DEEP]]) rows.push(ring.map((v, i) => {
    const top = i < up.length, k = back > 0.005 ? (top ? 0.005 : -0.007) * tall : 0;
    return put(P[v * 3] - back, P[v * 3 + 1] + k * (corner.has(v) ? 0 : 1), P[v * 3 + 2] * narrow, [1, 0, 0], colour, 0.75, m.look[v * 4 + 2], Math.round(m.look[v * 4 + 3] * (back > 0.02 ? 0.4 : 1)), back > 0.005 ? 70 : 140);
  }));
  for (let r = 1; r < rows.length; r++) for (let i = 0; i < n; i++) { const a = rows[r - 1][i], b = rows[r - 1][(i + 1) % n], c = rows[r][i], d = rows[r][(i + 1) % n]; index.push(a, b, c, b, d, c); }
  const [bx, by] = along(P, low, 0), end = put(bx - 0.034, by, 0, [1, 0, 0], DEEP, 0.9, 120, 0, 60); for (let i = 0; i < n; i++) index.push(rows[2][i], rows[2][(i + 1) % n], end);
  const N = 10, w = half * 0.82, strip = (line, set, y0, y1, c0, c1, jaw) => {
    let was = null;
    for (let i = 0; i <= N; i++) {
      const z = (i / N * 2 - 1) * w, [x] = along(P, line, z), [, y] = along(P, line, 0), t = z / w, bow = set + 0.002 * t * t, nn = [Math.sqrt(1 - 0.5 * t * t), 0, 0.707 * t], shade = Math.round(165 * (1 - 0.6 * t * t));
      const now = [put(x - bow, y + y0, z, nn, c0, 0.35, jaw, 0, shade), put(x - bow, y + y1, z, nn, c1, 0.35, jaw, 0, shade)];
      if (was) index.push(was[0], was[1], now[0], now[0], was[1], now[1]); was = now;
    }
  };
  strip(up, 0.0052, 0.008, 0.004, GUM, TOOTH, 0); strip(up, 0.0052, 0.004, -0.0016, TOOTH, TOOTH, 0);
  strip(low, 0.0072, -0.0028, -0.0085, TOOTH, GUM, 235);
  { let was = null; for (let i = 0; i <= 6; i++) { const t = i / 3 - 1, z = t * half * 0.5, y = by - 0.0055 - 0.0025 * t * t, now = [put(bx - 0.0115 - 0.004 * t * t, y - 0.001, z, [0.6, 0.8, 0], TONGUE, 0.4, 225, 0, 150), put(bx - 0.026, y + 0.002, z, [0.2, 0.98, 0], DARK, 0.5, 170, 0)]; if (was) index.push(was[0], now[0], was[1], now[0], now[1], was[1]); was = now; } }
  const g = blank(pos.length / 3); g.pos.set(pos); g.nrm.set(nrm); g.uv.set(uv); g.look.set(look); g.index = Uint32Array.from(index);
  for (let i = 0; i < g.n; i++) { g.joints[i * 4] = HEAD; g.weights[i * 4] = 255; }
  return g;
}
