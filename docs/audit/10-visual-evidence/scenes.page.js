/* What a shot can ask for, inside the page (injected by remake.mjs after boot). `V` is harness.mjs's.
   Nothing here changes the game's code: it presses its keys, moves its people and car, and holds its camera. */
(() => {
  const F = () => window.onFoot, C = () => window.__car(), T = () => window.__traffic(), P = () => window._crowd.people;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const S = window.S = { mem: {} };
  S.release = () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'Space', 'ShiftLeft']) V.key(k, false); };
  /** Back to nothing going on: no lens of ours, no police, no keys, health full, the hour and weather asked for. */
  S.reset = (o) => {
    S.release(); V.cam = null; V.each = null; V.seed(o.seed ?? 7); S.mem = {}; if (window.photo.on) window.photo.exit();
    if (window.photo.preset) window.photo.preset = null;
    const t = T(); if (t.wanted > 0) t.wanted = 0; t.standDown?.();
    window.__time(o.hour ?? 13); window.__rain(!!o.rain); document.body.classList.toggle('v-clean', !o.hud); if (F().first) V.key('KeyV', true), V.key('KeyV', false);
  };
  S.hour = (h) => window.__time(h);
  /** The car, standing at a place. */
  S.car = (x, z, yaw) => { window.__warp(x, z, yaw); };
  /** On foot, standing at a place: the car waits behind, or where `car` says. */
  S.foot = (x, z, yaw = 0) => { const f = F(); f.x = x; f.z = z; f.y = f.groundY = V.ground(x, z); f.yaw = f.camYaw = yaw; f.camPitch = 0.08; f.vx = f.vz = 0; f.camSnap = true; };
  /** A stretch of traffic and crowd kept out of a circle, so a posed picture is not walked through. */
  S.clear = (x, z, r, keep = []) => { for (const p of P()) if (p.live && !p.scene && !keep.includes(p) && Math.hypot(p.x - x, p.z - z) < r) { p.live = false; window._crowd.gone(P().indexOf(p)); } for (const c of T().cars) if (c.live && Math.hypot(c.x - x, c.z - z) < r) { c.live = false; c.mesh.visible = false; } };
  /** One of the story's people, or a look, standing here (castPeople.js's placePerson, on the game's own officer class). */
  S.person = (x, z, yaw = 0) => { const p = window._crowd.stepOut(x, z, yaw, { x: 1e4, z: 1e4 }); return p ? P().indexOf(p) : -1; };
  /** Hold a borrowed passer-by for the shot: `script(p, dt, i)` each frame, or stand still. */
  S.hold = (i, script = null) => { const p = P()[i], a = { cast: [], kind: 'shot', leave() {} }; Object.assign(p, { scene: a, want: 0, dir: 0, posture: 'normal', lift: 0, up: 0, lean: 0, headYaw: 0, headNod: 0, pin: false, panic: 0, watch: 0, mate: null }); (S.mem.held ??= []).push([i, script]); return p; };
  S.free = () => { for (const [i] of S.mem.held ?? []) { const p = P()[i]; p.scene = null; p.posture = null; window._crowd.bodies.unstage?.(i); } S.mem.held = []; };
  S.near = (n = 1) => P().map((p, i) => [Math.hypot(p.x - F().x, p.z - F().z), i, p]).filter((q) => q[2].live && !q[2].down).sort((a, b) => a[0] - b[0]).slice(0, n);
  /** Lens beside a body: `side` metres to its right, `back` ahead(+), `up`. Follows it. */
  S.track = (who, eye, look, fov = 40, turn = true) => { const y0 = who().yaw; V.cam = () => { const o = who(), q = { x: o.x, z: o.z, yaw: turn ? o.yaw : y0 }; return { pos: V.by(q, eye[0], eye[1], eye[2], o.y), look: V.by(q, look[0], look[1], look[2], o.y), fov }; }; };
  S.me = () => ({ x: F().x, z: F().z, y: F().y || 0, yaw: F().yaw });
  S.mycar = () => { const c = C(); return { x: c.renderX ?? c.x, z: c.renderZ ?? c.z, y: window.__hero().position.y, yaw: c.renderYaw ?? c.yaw }; };
  S.wrap = wrap;
})();
