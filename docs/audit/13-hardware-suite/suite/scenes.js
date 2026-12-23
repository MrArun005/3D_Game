/**
 * The fixed scenes. Names, hours and places are those of audit/9-runtime (docs/audit/9-runtime/scenes.json), so that
 * its counted draws and these measured times speak of the same views. Every scene has the same start and the same path:
 * `u` runs 0..1 over the scene's window, whatever the frame rate, so a slow machine sees the same pictures, only fewer.
 */
const TOKYO = { eye: [2363, 1.6, 1410], look: [2356, 4, 1520], walk: 14, sway: 0.16 };
export const SCENES = {
  'tokyo-day': { title: 'Little Tokyo by day', hour: 13, ...TOKYO },
  'tokyo-sunset': { title: 'Little Tokyo at sunset', hour: 18.9, ...TOKYO },
  'tokyo-night': { title: 'Little Tokyo at night', hour: 22, ...TOKYO },
  'tokyo-rain': { title: 'Little Tokyo, night and rain', hour: 22, rain: true, ...TOKYO },
  'crossing-crowd': { title: 'The big crossing, full of people', hour: 17.5, eye: [2341, 1.7, 1438], look: [2362, 2.6, 1474], walk: 3, sway: 0.2, gather: true },
  'interior-shop': { title: 'Inside a shop (BAY MART)', hour: 14, store: 'BAY MART', walk: 2.5, sway: 0.3 },
  'heaviest-view': { title: 'The heaviest view known', hour: 15.5, eye: [2359, 5, 1295], look: [2428, 6, 1367], walk: 6, sway: 0.1 },
  'drive-chunks': { title: 'Fast driving into new streets', hour: 15.5, drive: true, min: 12 },
  /* The two far views of docs/audit/12-fog/prototype/shots.mjs, for comparing kinds of haze. `stand`: where the car waits. */
  harbour: { title: 'Across the harbour', hour: 15, eye: [3300, 7, 2985], look: [2750, 70, 1500], stand: [2371, 2463], walk: 8, sway: 0.12 },
  mountain: { title: 'Down from the mountain road', hour: 9, eye: [2262, 81, -103], look: [2150, 60, 300], walk: 3, sway: 0.12 },
};
export const QUICK = ['tokyo-day', 'tokyo-sunset', 'tokyo-night', 'tokyo-rain', 'crossing-crowd', 'interior-shop', 'heaviest-view', 'drive-chunks'];
export const AB = ['tokyo-day', 'tokyo-night', 'heaviest-view', 'drive-chunks'];
/** Forwards, backwards, then from the middle: no scene is always the first (cold) or always the last (warm). */
export function orderOf(names, pass) {
  const a = [...names]; if (pass % 2) a.reverse();
  const k = (Math.floor(pass / 2) * 3) % a.length; return [...a.slice(k), ...a.slice(0, k)];
}

export const SPEED = 33;                                    // m/s, 119 km/h
/** The game's own cinema route as a rail: distance -> place, slower round corners. Pure, so every run drives the same metres. */
export function rail(route, limit = 2200) {
  const P = [route[0]]; let L = 0; const at = [0];
  for (let i = 1; i < route.length && L < limit; i++) { const d = Math.hypot(route[i][0] - P.at(-1)[0], route[i][1] - P.at(-1)[1]); if (d < 0.5) continue; L += d; P.push(route[i]); at.push(L); }
  const find = (s) => { s = Math.max(0, Math.min(L - 0.01, s)); let a = 0, b = at.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (at[m] <= s) a = m; else b = m; } const u = (s - at[a]) / (at[b] - at[a]); return [P[a][0] + (P[b][0] - P[a][0]) * u, P[a][1] + (P[b][1] - P[a][1]) * u]; };
  const head = (s) => { const [x0, z0] = find(s - 3), [x1, z1] = find(s + 5); return Math.atan2(-(z1 - z0), x1 - x0); };        // the game's yaw: 0 is +X, turning towards -Z
  const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const step = 2, v = []; for (let s = 0; s <= L; s += step) v.push(Math.min(SPEED, Math.sqrt(7 / Math.max(1e-4, Math.abs(turn(head(s - 5), head(s + 5))) / 10))));      // 0.7 g at most
  for (let i = v.length - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 8 * step));
  v[0] = Math.min(v[0], 20); for (let i = 1; i < v.length; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * 6 * step));
  const time = [0]; for (let i = 1; i < v.length; i++) time.push(time[i - 1] + 2 * step / (v[i] + v[i - 1]));
  return { length: L, seconds: time.at(-1), at(t) { let a = 0, b = time.length - 1; if (t >= time[b]) return { x: find(L)[0], z: find(L)[1], yaw: head(L), v: 0, s: L }; while (b - a > 1) { const m = (a + b) >> 1; if (time[m] <= t) a = m; else b = m; } const u = (t - time[a]) / (time[b] - time[a]), s = (a + u) * step, [x, z] = find(s); return { x, z, yaw: head(s), v: v[a] + (v[b] - v[a]) * u, s }; } };
}

/** The game's own pedestrians, as many as this preset has, on fixed spots in front of the lens: left to themselves they
 *  are spread over 150 m and nearly nobody is in the picture. Half of those on the pavement walk, the rest stand. */
export function spots(n, eye, look) {
  const d = Math.hypot(look[0] - eye[0], look[2] - eye[2]), fx = (look[0] - eye[0]) / d, fz = (look[2] - eye[2]) / d, out = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const a = 6 + 34 * Math.sqrt((i + 0.5) / n), side = (((i * 0.618034) % 1) - 0.5) * a * 1.1; out.push({ x: eye[0] + fx * a - fz * side, z: eye[2] + fz * a + fx * side, yaw: rnd() * 6.283, speed: i % 2 ? 1 + rnd() * 0.4 : 0 }); }
  return out;
}
/** Set a scene up in the game. Returns { start(ms), stop() }: start() begins the path. */
export function stage(P, name) {
  const w = P.win, S = SCENES[name], ph = w.photo, held = { t0: null, ms: 1 }, now = () => (P.clock ? P.clock() : w.performance.now());      // P.clock: only for taking pictures of the path on a slow machine
  P.lens = null; P.rail = null; if (ph.on) ph.exit(); if (w.onFoot?.active) w.onFoot.enter?.();
  if (P.gathered) { for (const p of w.crowd.people) if (!p.scene) p.live = false; P.gathered = false; }          // home again, or the drive runs into them
  P.calm(); w.__time(S.hour); w.__rain(!!S.rain);
  const u = () => (held.t0 === null ? 0 : Math.min(1, Math.max(0, (now() - held.t0) / held.ms)));
  const start = (ms) => { held.t0 = now(); held.ms = ms; };
  if (S.drive) {
    const R = P.track ??= rail(w.ROUTE), a = R.at(0);
    w.__warp(a.x, a.z, a.yaw);
    P.rail = (c) => {
      const p = R.at(held.t0 === null ? 0 : (now() - held.t0) / 1000);
      c.x = p.x; c.z = p.z; c.yaw = p.yaw; c.vx = Math.cos(p.yaw) * p.v; c.vz = -Math.sin(p.yaw) * p.v; c.yawRate = 0; c.speed = p.v;
      if (c.prevX !== undefined && Math.hypot(c.prevX - p.x, c.prevZ - p.z) > 12) { c.prevX = p.x; c.prevZ = p.z; c.prevYaw = p.yaw; }
      c.impact = 0; c.hitAt = null; c.hitTag = null; c.hitRef = null; c.hitForce = 0; w.traffic.wanted = 0;         // on a rail: a bump is not a crash, and nobody calls the police
      P.metres = p.s;
    };
    return { start, stop: () => { P.rail = null; w.car.vx = w.car.vz = 0; } };
  }
  let { eye, look, stand } = S;
  if (S.store) {
    const s = w.hud.stores.find((x) => (x.name ?? x.spec?.name) === S.store); if (!s) throw new Error(`no shop called ${S.store}`);
    const T = (x, z) => [s.x + x * s.ca - z * s.sa, s.z + x * s.sa + z * s.ca], e = T(3.2, 4.2), l = T(-3, -4);
    eye = [e[0], 1.85, e[1]]; look = [l[0], 1.2, l[1]]; stand = T(3, 13);
  }
  stand ??= [eye[0] - 3, eye[2] - 9];
  w.__warp(stand[0], stand[1], -Math.PI / 2); ph.enter();
  const dx = look[0] - eye[0], dy = look[1] - eye[1], dz = look[2] - eye[2], d = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), pitch = Math.atan2(dy, d);
  const go2 = () => {
    if (!S.gather || !w.crowd) return; P.gathered = true; const all = w.crowd.people, at = spots(all.length, eye, look);
    all.forEach((p, i) => { if (!p.scene) Object.assign(p, at[i], { live: true, met: !!p.met && p.live, hx: at[i].x, hz: at[i].z, down: 0, dead: false, mate: null, panic: 0, watch: 0, cross: null, crossed: true, j: null }, w._world.district.roadDepth(at[i].x, at[i].z) < 1 ? { speed: 0 } : null); });
  };
  go2();
  P.lens = (cam) => {
    const k = u(), y = yaw + Math.sin(k * Math.PI * 2) * S.sway, go = S.walk * k;
    cam.position.set(eye[0] + dx / d * go, eye[1], eye[2] + dz / d * go);
    cam.lookAt(cam.position.x + Math.sin(y) * Math.cos(pitch), cam.position.y + Math.sin(pitch), cam.position.z + Math.cos(y) * Math.cos(pitch)); cam.updateMatrixWorld();
  };
  return { start(ms) { go2(); start(ms); }, stop() {} };
}
