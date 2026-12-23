/** Ten minutes at the wheel: the car is carried along the road graph through the places below at `v` m/s (default 81 km/h), in real time,
 *  so streaming sees what it would see. Not the physics and not a person: nobody brakes, crashes or gets out. */
const STOPS = [['Little Tokyo', 2160, 1564], ['Halstead Garage', 2505, 1597], ['Regent Street', 2300, 1770], ['Quadrant', 2000, 1720], ['Harbour Point', 1880, 2107], ['Fort Halstead', 2621, 2038], ['Halstead Sands road', 3400, 2150], ['Steelgate', 3662, 1221], ['Downtown', 2350, 1350], ['Old Quarter', 1103, 1291], ['Marrow Hill', 499, 1391], ['Airport', 1181, 1120], ['North Bay', 2350, 450], ['Little Tokyo', 2354, 1408]];
export default async function drive(page, secs, v = 22.4) {
  const plan = await page.evaluate(({ STOPS, v }) => {
    const G = window.district.graph, N = new Map(G.nodes.map((n) => [n.id, [n.x, n.y]])), A = new Map();
    for (const e of G.edges) { const [a, b] = [N.get(e.a), N.get(e.b)]; if (!a || !b) continue; const l = Math.hypot(a[0] - b[0], a[1] - b[1]); (A.get(e.a) ?? A.set(e.a, []).get(e.a)).push([e.b, l]); (A.get(e.b) ?? A.set(e.b, []).get(e.b)).push([e.a, l]); }
    const near = (x, z) => { let b, d = 1e9; for (const [id, p] of N) if (A.has(id)) { const q = Math.hypot(p[0] - x, p[1] - z); if (q < d) { d = q; b = id; } } return b; };
    const route = (s, t) => { const D = new Map([[s, 0]]), P = new Map(), Q = new Set([s]); while (Q.size) { let u, m = 1e9; for (const q of Q) if (D.get(q) < m) { m = D.get(q); u = q; } Q.delete(u); if (u === t) break; for (const [w, l] of A.get(u)) if (m + l < (D.get(w) ?? 1e9)) { D.set(w, m + l); P.set(w, u); Q.add(w); } } const r = []; for (let k = t; k !== undefined; k = P.get(k)) r.unshift(k); return r[0] === s ? r : null; };
    const pts = [[car.x, car.z]], marks = []; let at = near(car.x, car.z); pts.push(N.get(at));
    for (const [name, x, z] of STOPS) { const t = near(x, z), r = route(at, t); if (!r) { marks.push([name, 'no road']); continue; } for (const k of r.slice(1)) pts.push(N.get(k)); at = t; marks.push([name, pts.length - 1]); }
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const W = window.__drive = { t0: performance.now(), frames: 0, d: 0, len: cum.at(-1), late: [] }; let i = 1, last = 0;
    const step = () => { const t = performance.now(), d = W.d = v * (t - W.t0) / 1000; if (last) W.late.push(Math.round(t - last)); last = t; W.frames++; if (d >= W.len || W.stop) return; while (cum[i] < d) i++; const a = pts[i - 1], b = pts[i], k = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      car.x = a[0] + dx * k; car.z = a[1] + dz * k; car.vx = dx / l * v; car.vz = dz / l * v; car.yaw = Math.atan2(dz, dx) * (window.__yawSign ?? 1); car.y = (window.district.elevationAt?.(car.x, car.z) ?? 0) + 0.62; requestAnimationFrame(step); };
    requestAnimationFrame(step); return { len: cum.at(-1), marks: marks.map(([n, k]) => [n, typeof k === 'number' ? Math.round(cum[k]) : k]), start: performance.now() };
  }, { STOPS, v });
  const log = [plan], end = Date.now() + secs * 1000;
  while (Date.now() < end) { await new Promise((r) => setTimeout(r, 15000)); const s = await Promise.race([page.evaluate(() => ({ t: Math.round(performance.now()), d: Math.round(__drive.d), len: Math.round(__drive.len), f: __drive.frames, x: Math.round(car.x), z: Math.round(car.z), chunks: window._world?.chunks?.size, tex: __tex.bytes, cx: __tex.compressed, buf: __tex.buf })).catch(String), new Promise((r) => setTimeout(() => r(null), 30000))]); log.push(s); console.log(JSON.stringify(s)); if (s && s.d >= s.len) break; }
  return log;
}
