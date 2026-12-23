/* What a shot can ask for, inside the page (injected by remake.mjs after boot). `V` is harness.mjs's.
   Nothing here changes the game's code: it presses its keys, moves its people and car, and holds its camera. */
(() => {
  const F = () => window.onFoot, C = () => window.__car(), T = () => window.__traffic(), P = () => window._crowd.people;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const S = window.S = { mem: {} };
  S.release = () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'Space', 'ShiftLeft']) V.key(k, false); };
  const tap = S.tap = (k) => { V.key(k, true); V.key(k, false); };
  /** Behind the wheel again, whatever the last shot left you in. */
  S.in = () => { const f = F(); if (window._bikes?.riding) window._bikes.ride.drop(); f.sit = null; if (window._rail) { window._rail.at = null; window._rail.ride = null; } if (f.active) f.enter(); };
  /** F at the wheel: out you get (three seconds of it). */
  S.out = () => { if (!F().active) tap('KeyF'); };
  /** Back to nothing going on: no lens of ours, no police, no keys, health full, the hour and weather asked for. */
  S.reset = (o) => {
    S.release(); V.cam = null; V.each = null; V.seed(o.seed ?? 7); S.free(); S.mem = {}; if (window.photo.on) window.photo.exit();
    if (window.photo.preset) window.photo.preset = null;
    const t = T(); if (t.wanted > 0) t.wanted = 0; t.standDown?.(); S.in(); window.__aim(false);
    window.__time(o.hour ?? 13); window.__rain(!!o.rain); document.body.classList.toggle('v-clean', !o.hud); if (F().first) tap('KeyV');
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
  /** A passer-by of this body (looks.js names), standing here for the shot. Returns their number. */
  S.cast = (name, x, z, yaw = 0, seed = 1) => { const B = window._crowd.bodies, v = B.fleet.variants.findIndex((q) => q.name === name), i = S.person(x, z, yaw); if (i < 0) return -1; S.hold(i); const id = B.ids[i]; (S.mem.dressed ??= []).push([id, B.fleet.variant[id], i]); B.fleet.dress(id, v, seed); return i; };
  /** Lens on a face: `d` metres off, `a` radians round from straight ahead. */
  S.face = (i, d = 0.75, a = 0.35, up = 0, fov = 28) => { const p = P()[i], B = window._crowd.bodies.fleet, who = B.variants[B.variant[window._crowd.bodies.ids[i]]], e = V.ground(p.x, p.z) + (window.district.tarmacDepth(p.x, p.z) > 0 ? 0.15 : 0) + who.offsets.slice(0, 6).reduce((n, o) => n + o[1], 0) + 0.06; V.cam = { pos: [p.x + Math.cos(p.yaw + a) * d, e + 0.02 + up, p.z - Math.sin(p.yaw + a) * d], look: [p.x + Math.cos(p.yaw) * 0.05, e, p.z - Math.sin(p.yaw) * 0.05], fov }; };
  S.free = () => { for (const [i] of S.mem.held ?? []) { const p = P()[i]; p.scene = null; p.posture = null; window._crowd.bodies.unstage?.(i); } for (const [id, v, i] of S.mem.dressed ?? []) window._crowd.bodies.fleet.dress(id, v, i + 1); S.mem.held = S.mem.dressed = []; };
  S.near = (n = 1) => P().map((p, i) => [Math.hypot(p.x - F().x, p.z - F().z), i, p]).filter((q) => q[2].live && !q[2].down).sort((a, b) => a[0] - b[0]).slice(0, n);
  /** Lens beside a body: `side` metres to its right, `back` ahead(+), `up`. Follows it. */
  S.track = (who, eye, look, fov = 40, turn = true) => { const y0 = who().yaw; V.cam = () => { const o = who(), q = { x: o.x, z: o.z, yaw: turn ? o.yaw : y0 }; return { pos: V.by(q, eye[0], eye[1], eye[2], o.y), look: V.by(q, look[0], look[1], look[2], o.y), fov }; }; };
  S.me = () => ({ x: F().x, z: F().z, y: F().y || 0, yaw: F().yaw });
  S.mycar = () => { const c = C(); return { x: c.renderX ?? c.x, z: c.renderZ ?? c.z, y: window.__hero().position.y, yaw: c.renderYaw ?? c.yaw }; };
  /** The nearest water to a point, a few metres in from the edge. */
  S.water = (x, z) => { const D = window.district; for (let r = 0; r < 200; r += 4) for (let a = 0; a < 6.28; a += 0.3) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, qx = px + Math.cos(a) * 6, qz = pz + Math.sin(a) * 6; if (D.inWater(px, pz) && D.inWater(qx, qz)) return [qx, qz, -a]; } return [x, z, 0]; };
  /** One of the traffic's cars, standing at a place with its driver in it, held there until `free()` says so. S.mem.c is the car. */
  S.other = (x, z, yaw, free = () => false) => {
    const ok = (c) => c.kit?.body && !c.spec.long, far = (c) => Math.hypot(c.x - x, c.z - z);
    const c = T().cars.find((c) => !c.live && ok(c)) ?? T().cars.filter(ok).sort((a, b) => far(b) - far(a))[0];
    /* The game works a car's place out from its path every frame, so it gets a straight path of its own through this place. */
    const at = 20, dx = Math.cos(yaw), dz = -Math.sin(yaw), path = []; for (let d = 0; d <= 160; d += 8) path.push([x + dx * (d - at), z + dz * (d - at), d]);
    Object.assign(c, { live: true, held: false, empty: false, speed: 0, x, z, yaw, path, gates: [], pathLen: 160, s: at, stuckT: -99, panic: 0, fleeT: 0 }); c.mesh.visible = true; S.mem.c = c;
    V.each = () => { if (!free(c)) { c.s = at; c.speed = 0; c.stuckT = -99; } };
  };
  S.wrap = wrap;
})();
