/** Arithmetic only: shared by the page, tools/compare.mjs and the tests. Times are milliseconds. */
export const round = (x, d = 2) => (Number.isFinite(x) ? +x.toFixed(d) : null);
const up = (a) => [...a].sort((x, y) => x - y);
/** Nearest rank: p95 of 100 frames is the 95th slowest, a frame that really happened. */
export const quantile = (a, q) => { if (!a.length) return null; const s = up(a); return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))]; };
export const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export const median = (a) => quantile(a, 0.5);
export const gaps = (t) => { const o = []; for (let i = 1; i < t.length; i++) o.push(t[i] - t[i - 1]); return o; };

/** `low1` is the game's own definition (src/game/bench.js): the slowest one per cent of frames, averaged, as frames a second. */
export function frames(ms, refresh = null) {
  const n = ms.length; if (n < 2) return null;
  const total = ms.reduce((s, x) => s + x, 0), slow = up(ms).slice(-Math.max(1, Math.round(n * 0.01)));
  const over = (x) => ms.filter((v) => v > x).length;
  return {
    n, seconds: round(total / 1000), fps: round(n * 1000 / total, 1), low1: round(1000 / mean(slow), 1),
    mean: round(total / n), p50: round(median(ms)), p95: round(quantile(ms, 0.95)), p99: round(quantile(ms, 0.99)), worst: round(quantile(ms, 1)),
    over16: over(16.7), over33: over(33.4), late: refresh ? over(refresh * 1.5) : null,      // `late`: at least one screen refresh was missed
  };
}
export const spreadOf = (ms) => (ms.length ? { p50: round(median(ms)), p95: round(quantile(ms, 0.95)), worst: round(quantile(ms, 1)), n: ms.length } : null);

/** The screen's rhythm from animation ticks in an empty page: snapped to a rate a screen can have. */
export function refreshOf(ticks) {
  const g = gaps(ticks).filter((x) => x > 1); if (g.length < 20) return null;
  const mid = up(g).slice(Math.floor(g.length * 0.2), Math.ceil(g.length * 0.8)), hz = 1000 / mean(mid);         // the middle, so one hiccup does not count
  const near = [30, 48, 50, 60, 75, 90, 100, 120, 144, 165, 240].find((x) => Math.abs(hz / x - 1) < 0.04);
  return { hz: near ?? round(hz, 1), measured: round(hz, 1), ms: round(1000 / (near ?? hz), 3) };
}
/** The smallest step the clock can show: Safari rounds to a whole millisecond. */
export function clockStep(now = () => performance.now(), want = 40) {
  let a = now(), least = Infinity; const stop = a + 250;
  for (let k = 0; k < want && a < stop;) { const b = now(); if (b > a) { least = Math.min(least, b - a); a = b; k++; } }
  return Number.isFinite(least) ? round(least, 4) : null;
}

/** Every visit to a scene -> one line. The middle visit speaks; `noise` is how far apart the visits lay. */
export function combine(visits) {
  const good = visits.filter((v) => v.ok && v.frames), out = { visits: visits.length, good: good.length };
  if (!good.length) return out;
  const each = (f) => good.map(f).filter((x) => Number.isFinite(x)), half = (a) => { const s = up(a), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const put = (k, f, d = 2) => { const a = each(f); if (a.length) { out[k] = round(half(a), d); out.noise[k] = a.length > 1 && half(a) ? round((Math.max(...a) - Math.min(...a)) / half(a), 4) : null; } };
  out.noise = {};
  for (const k of ['fps', 'low1', 'mean', 'p50', 'p95', 'p99', 'worst']) put(k, (v) => v.frames[k]);
  put('cpu', (v) => v.cpu?.p50); put('cpu95', (v) => v.cpu?.p95); put('gpu', (v) => v.gpu?.pass?.p50); put('compute', (v) => v.gpu?.compute?.p50); put('queue', (v) => v.gpu?.queue?.p50);
  put('draws', (v) => v.draws, 0); put('tris', (v) => v.tris, 0);
  for (const k of ['n', 'over16', 'over33', 'late']) out[k] = good.reduce((s, v) => s + (v.frames[k] ?? 0), 0);
  out.long = good.every((v) => v.long) ? good.reduce((s, v) => s + v.long.n, 0) : null;
  out.script50 = good.reduce((s, v) => s + (v.script50 ?? 0), 0);
  return out;
}

/** Did it get slower while it got warm? Same work at the start and at the end; `slower` is the share the median frame (or its script or GPU time) grew. */
export function heat(rows) {
  if (rows.length < 2) return null;
  const k = Math.max(1, Math.floor(rows.length / 5)), head = rows.slice(0, k), tail = rows.slice(-k), out = {};
  for (const [name, f] of Object.entries({ frame: (r) => r.mean, p95: (r) => r.p95, cpu: (r) => r.cpu, gpu: (r) => r.gpu, probe: (r) => r.probe })) {
    const a = median(head.map(f).filter(Number.isFinite)), b = median(tail.map(f).filter(Number.isFinite)); out[name] = a && b ? round(b / a - 1, 3) : null;
  }
  /* Script time alone wanders; it counts only when the fixed sum slowed down with it. */
  const worst = Math.max(out.frame ?? 0, out.gpu ?? 0, Math.min(out.cpu ?? 0, out.probe ?? 0));
  out.verdict = rows.length < 5 ? 'too few minutes to say' : worst > 0.15 ? 'slower when warm' : worst > 0.07 ? 'perhaps a little slower when warm' : 'no slowing seen';
  return out;
}

/* ---- many options in one run -------------------------------------------- */
const OF = { mean: (v) => v.frames?.mean, p95: (v) => v.frames?.p95, low1: (v) => v.frames?.low1, cpu: (v) => v.cpu?.p50, gpu: (v) => v.gpu?.pass?.p50, queue: (v) => v.gpu?.queue?.p50, draws: (v) => v.draws, tris: (v) => v.tris };
/** visits: segments with { option, boot, scene }; ids[0] is the base. Every visit is held against the base as it was AT THAT MOMENT (a straight line
 *  between the starts of the base before and after it), so a machine that slows down as it gets warm hurts no option more than another.
 *  `allow`: the two visits of an option differ by this much, or the base strays this far from its own line, or it is too small to mean anything. */
export function series(ids, visits) {
  const good = visits.filter((v) => v.ok && v.frames), rows = [], drift = {}, base = ids[0], scenes = [...new Set(visits.map((v) => v.scene))];
  const on = (pts, x) => { const a = pts.filter((p) => p[0] <= x).at(-1), b = pts.find((p) => p[0] >= x); if (!a || !b) return (a ?? b)[1]; return a[0] === b[0] ? a[1] : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
  for (const scene of scenes) for (const [k, better, share, floor] of [...RULES.filter(([m]) => OF[m]), ['queue', -1, 0.1, 0.8]]) {
    const pts = good.filter((v) => v.scene === scene && v.option === base && Number.isFinite(OF[k](v))).map((v) => [v.boot, OF[k](v)]).sort((a, b) => a[0] - b[0]); if (!pts.length || pts.some((p) => !(p[1] > 0))) continue;
    const stray = Math.max(0, ...pts.slice(1, -1).map((p, i) => Math.abs(p[1] / on(pts.filter((_, j) => j !== i + 1), p[0]) - 1)));
    if (pts.length > 1 && (k === 'mean' || k === 'gpu')) (drift[scene] ??= {})[k] = round(pts.at(-1)[1] / pts[0][1] - 1, 3);
    for (const option of ids.slice(1)) {
      const mine = good.filter((v) => v.scene === scene && v.option === option && Number.isFinite(OF[k](v))); if (!mine.length) continue;
      const was = mean(mine.map((v) => on(pts, v.boot))), now = mean(mine.map(OF[k])), r = mine.map((v) => OF[k](v) / on(pts, v.boot)), apart = Math.max(...r) - Math.min(...r);
      const allow = Math.max(share * was, floor, apart * was, stray * was), diff = (now - was) * -better, sure = mine.length > 1 && pts.length > 2;      // one visit alone proves nothing
      rows.push({ option, scene, metric: k, base: round(was), next: round(now), more: round(now - was), change: round(now / was - 1, 4), allow: round(allow / was, 4), verdict: !sure ? 'unsure' : diff > allow ? 'worse' : -diff > allow ? 'better' : 'same', visits: mine.length, noiseKnown: sure });
    }
  }
  return { base, rows, drift };
}

/* ---- two results -------------------------------------------------------- */
/** What must be the same before two runs may be held side by side. */
const SAME = [['software', 'real graphics chip or software'], ['backend', 'WebGPU or WebGL'], ['gpu', 'graphics chip'], ['browser', 'browser'], ['os', 'system'], ['hz', 'screen refresh rate'], ['quality', 'quality preset'], ['drawn', 'drawn resolution'], ['view', 'window size'], ['clockMs', 'fineness of the clock']];
/** better: +1 more is better, -1 less is better. floor: a change smaller than this is never called one. */
export const RULES = [
  ['mean', -1, 0.05, 0.4], ['p95', -1, 0.08, 0.8], ['p99', -1, 0.15, 1.5], ['low1', 1, 0.12, 1.5], ['cpu', -1, 0.08, 0.4], ['gpu', -1, 0.08, 0.4],
  ['draws', -1, 0.05, 10], ['tris', -1, 0.05, 20000],
];
export function identity(run) {
  const d = run.device ?? {}, a = run.about ?? {}; const major = (s) => String(s ?? '').replace(/(\d+)\.[\d.]+/, '$1');
  return { software: !!run.software, backend: a.backend, gpu: a.gpu ?? null, browser: major(d.browser), os: major(d.os), hz: d.refresh?.hz, quality: a.quality, drawn: a.drawn?.join('x'), view: a.view?.join('x'), clockMs: d.clockMs >= 0.9 ? 'whole ms' : 'fine' };
}
/** How draws and triangles were counted. Results from before `counts` was noted hold the city twice on WebGL. */
const counted = (r) => r.about?.counts ?? (r.about?.backend === 'WebGPU' ? 'chunks added' : 'chunks twice');
export function compare(base, next, { ab = false, scale = 1 } = {}) {
  const A = identity(base), B = identity(next), rows = [], differ = SAME.filter(([k]) => A[k] !== B[k]).map(([k, say]) => ({ key: k, say, base: A[k], next: B[k] }));
  if (base.kind !== 'nightfall-bench' || next.kind !== 'nightfall-bench' || base.version !== next.version) differ.push({ key: 'version', say: 'version of the benchmark', base: base.version, next: next.version });
  const alike = counted(base) === counted(next);
  const names = [...new Set([...Object.keys(base.scenes ?? {}), ...Object.keys(next.scenes ?? {})])], missing = [];
  for (const s of names) {
    const a = base.scenes?.[s], b = next.scenes?.[s];
    if (!a?.good || !b?.good) { missing.push({ scene: s, base: !!a?.good, next: !!b?.good }); continue; }
    for (const [k, better, share, floor] of RULES) {
      const x = a[k], y = b[k]; if (!Number.isFinite(x) || !Number.isFinite(y) || (!alike && (k === 'draws' || k === 'tris'))) continue;
      const known = a.noise?.[k] != null && b.noise?.[k] != null, noise = Math.max(a.noise?.[k] ?? 0, b.noise?.[k] ?? 0), allow = Math.max(share * scale * x, floor * scale, noise * x), diff = (y - x) * -better;       // diff > 0: worse
      rows.push({ scene: s, metric: k, base: x, next: y, change: round(y / x - 1, 4), allow: round(allow / x, 4), verdict: diff > allow ? 'worse' : -diff > allow ? 'better' : 'same', noiseKnown: known });
    }
  }
  const worse = rows.filter((r) => r.verdict === 'worse');
  const lost = missing.filter((m) => m.base && !m.next);                                       // it ran before and does not any more: that is a regression too
  const block = ab ? [] : differ;
  return { rows, differ, missing, lost, comparable: !block.length && !A.software && !B.software && rows.length > 0, worse: worse.length + lost.length, better: rows.filter((r) => r.verdict === 'better').length };
}
