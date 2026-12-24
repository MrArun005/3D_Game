import { reflectStreet } from './carLook.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The inside of the car, for the cockpit camera (C four times).
 *
 * The bodies made in code and the free fleet have no cabin worth looking at:
 * the eye saw a shelf, the road through the floor, the front tyres and, through
 * 95% dark glass, hardly any road. This is one cabin, cut to each body's own
 * windscreen, roof and width: dash, instruments, wheel, console, doors,
 * pillars, roof, floor, pedals, seats, rear window.
 *
 * It exists only while you sit in it: built the first time the cockpit view
 * comes up in a body, shown only from inside, freed with the body. At most
 * five draws and about 11k triangles, and the body's own glass and old trim are
 * put away meanwhile.
 *
 * Frame: the car body's, metres. +X forward, +Y up from the road, +Z right.
 * The driver sits on the left (-Z), where the doors and the wheel have him.
 */

/** What a cabin is cut to. `cowl` and `head` are the foot and the top of the
    windscreen, [x, y]; `roof` and `half` the inside height and half-width at the
    window line; `belt` the window line; `back` the rear window's foot; `floor`
    (tall cars only) the height of the floor; `open`: no roof, no pillars behind the screen. */
export function sedanFit({ roof, width, rear }, shift) {
  const at = (x) => shift - x;                                         // sedans.js counts from the front bumper back
  const h = Math.max(roof, 1.27);      // under the 1.18 m roof the road was a slit; nobody sees this roof from outside
  return { cowl: [at(1.64), 0.945], head: [at(2.1), h - 0.02], roof: h + 0.03, half: width - 0.17, belt: 0.93, back: at(rear - 0.3) };
}

/** Top edge of `geos` (each [geometry, x offset, y offset]) along a slice at z = `z`: heights in 5 cm bins from x = -3. */
export function topLine(geos, z = 0.03) {
  const top = new Float32Array(120).fill(-1), P = [0, 1, 2].map(() => new T.Vector3());
  for (const [g, dx, dy] of geos) {
    const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
    for (let i = 0; i + 2 < n; i += 3) {
      for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k);
      let a = null;
      for (let k = 0; k < 3; k++) {
        const u = P[k], v = P[(k + 1) % 3];
        if ((u.z - z) * (v.z - z) > 0 || u.z === v.z) continue;
        const f = (z - u.z) / (v.z - u.z), x = u.x + (v.x - u.x) * f + dx, y = u.y + (v.y - u.y) * f + dy;
        if (!a) { a = [x, y]; continue; }
        const steps = Math.max(1, Math.ceil(Math.abs(x - a[0]) / 0.04));
        for (let s = 0; s <= steps; s++) {
          const b = Math.floor((a[0] + (x - a[0]) * s / steps + 3) / 0.05);
          if (b >= 0 && b < 120) top[b] = Math.max(top[b], a[1] + (y - a[1]) * s / steps);
        }
        break;
      }
    }
  }
  return top;
}

/** Read a cabin's measures off a body's top edge: along the bonnet to where it turns up, then up the screen to the roof. */
export function fitFromLine(top, half = 0.92) {
  const X = (b) => b * 0.05 - 2.975, slope = (b) => (top[b - 3] - top[b]) / 0.15;     // rise per metre going BACK
  let nose = 119; while (nose > 0 && top[nose] < 0.55) nose--;
  /* The screen climbs a hand and a half within an arm's length; the step from
     the bumper onto a truck's bonnet is as steep but leads nowhere. */
  const high = Math.max(...top); let c = nose - 4; while (c > 16 && !(slope(c) > 0.36 && slope(c - 2) > 0.36 && top[c - 14] - top[c] > 0.2 && top[c - 14] > 0.85 * high)) c--;
  let h = c; while (h > 8 && slope(h) > 0.22) h--;
  const roof = Math.max(...top.slice(Math.max(0, h - 14), h + 1));
  /* A sign or a light bar on the roof is not the roof: take the height most of it has. */
  const line = [...top.slice(Math.max(0, h - 14), h + 1)].sort((a, b) => a - b), flat = line[line.length >> 1];
  let r = h - 12; while (r > 4 && top[r] > flat - 0.22) r--;
  const y = Math.min(roof, flat + 0.03);
  return { cowl: [X(c), top[c]], head: [X(h), y - 0.04], roof: y - 0.03, half: half - 0.25, belt: Math.min(top[c] + 0.02, y - 0.3), back: Math.min(X(r), X(h) - 1.1) };
}

/** Where the driver's eye goes in a cabin: under the roof, over the bonnet, an arm and a half from the screen. */
export function eyeOf(f) {
  const y = Math.max(f.cowl[1] + 0.15, Math.min(f.roof - 0.17, f.cowl[1] + 0.34));
  const x = Math.min(f.head[0] - 0.24, f.cowl[0] - 0.86);
  return { x, y, z: -Math.min(0.37, f.half - 0.33) };
}

const C = (hex) => new T.Color(hex);
const DARK = C(0x25282e), SOFT = C(0x353a42), ROOF = C(0x4a4c50), PANEL = C(0x0b0c0f), METAL = C(0xa9b1ba), CARPET = C(0x1b1c1f);

/** The instruments, drawn once: two dials without needles, warning lamps, a small map on the centre screen. */
function drawGauges() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d'); if (!g?.arc) return null;
  g.fillStyle = '#05070a'; g.fillRect(0, 0, 1024, 256);
  const dial = (cx, n, step, red, unit) => {
    g.lineWidth = 3; g.strokeStyle = '#39424f'; g.beginPath(); g.arc(cx, 128, 112, 0, 7); g.stroke();
    for (let i = 0; i <= n * 2; i++) {
      const a = Math.PI * (0.75 + 1.5 * i / (n * 2)), big = i % 2 === 0, hot = i / 2 >= red;
      g.strokeStyle = hot ? '#ff4b32' : '#dfe8f2'; g.lineWidth = big ? 5 : 2;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * (big ? 88 : 96), 128 + Math.sin(a) * (big ? 88 : 96)); g.lineTo(cx + Math.cos(a) * 106, 128 + Math.sin(a) * 106); g.stroke();
      if (big) { g.fillStyle = hot ? '#ff7a62' : '#f2f6fb'; g.font = '700 21px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i / 2 * step), cx + Math.cos(a) * 68, 128 + Math.sin(a) * 68); }
    }
    g.fillStyle = '#8fa0b5'; g.font = '600 16px sans-serif'; g.fillText(unit, cx, 196);
  };
  dial(128, 8, 1, 7, 'x1000'); dial(384, 8, 40, 9, 'km/h');
  g.fillStyle = '#39ffb0'; g.fillRect(250, 30, 12, 6); g.fillStyle = '#ffb27a'; g.fillRect(250, 220, 12, 6);
  g.fillStyle = '#0b1420'; g.fillRect(520, 8, 496, 240);
  g.strokeStyle = '#24384f'; g.lineWidth = 9;
  for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(520, 20 + i * 40); g.lineTo(1016, 4 + i * 44); g.stroke(); g.beginPath(); g.moveTo(560 + i * 68, 8); g.lineTo(540 + i * 74, 248); g.stroke(); }
  g.strokeStyle = '#ffb27a'; g.lineWidth = 8; g.beginPath(); g.moveTo(770, 248); g.lineTo(764, 140); g.lineTo(884, 132); g.lineTo(888, 8); g.stroke();
  g.fillStyle = '#39ffb0'; g.beginPath(); g.moveTo(767, 150); g.lineTo(785, 190); g.lineTo(749, 190); g.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Build the cabin for measures `f`. `trim` colours the seats and the door cards. */
export function buildCabin(f, trim = 0x3a3d44) {
  const group = new T.Group(); group.name = 'cabin';
  const eye = eyeOf(f), parts = [], TRIM = C(trim), Z = eye.z;
  const put = (g, col) => {
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    parts.push(g);
  };
  const box = (col, x, y, z, l, h, w, rad = 0.012, rz = 0, ry = 0, rx = 0) => {
    const g = new RoundedBoxGeometry(l, h, w, 1, Math.min(rad, l * 0.49, h * 0.49, w * 0.49));
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
    put(g.translate(x, y, z), col);
  };
  /* A side view [x, y][] pulled across the car. */
  const pull = (col, pts, z0, z1) => {
    const g = new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), { depth: z1 - z0, bevelEnabled: false });
    put(g.translate(0, 0, z0), col);
  };
  /* A square bar from a to b. */
  const bar = (col, a, b, w, d) => {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B), g = new RoundedBoxGeometry(w, L, d, 1, Math.min(w, d) * 0.3);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).divideScalar(L)));
    put(g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), col);
  };
  const [cx, cy] = f.cowl, [hx, hy] = f.head, H = f.half, top = Math.max(f.roof, eye.y + 0.13), Ht = H - 0.13, floor = f.floor ?? Math.min(0.36, eye.y - 0.7);
  const face = eye.x + 0.62, lip = cy - 0.035, back = Math.min(f.back, eye.x - 0.95), B = f.belt;

  // the dash: from the screen's foot to a rolled lip, down its face and away to the footwell
  const roll = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 2 + i / 5 * Math.PI * 0.62; return [face + 0.05 + Math.cos(a) * 0.05, lip - 0.05 + Math.sin(a) * 0.05]; });
  pull(DARK, [[cx + 0.12, cy - 0.3], [cx + 0.12, cy - 0.012], [cx - 0.05, cy - 0.012], ...roll, [face + 0.05, lip - 0.16], [face + 0.09, lip - 0.27], [face + 0.24, lip - 0.36]], -H - 0.02, H + 0.02);
  box(TRIM, face + 0.035, lip - 0.135, 0, 0.03, 0.045, H * 2, 0.01, 0.2);
  box(METAL, face + 0.02, lip - 0.107, 0, 0.012, 0.006, H * 2, 0.002);
  for (const z of [-H + 0.1, H - 0.1, -0.1, 0.1]) {                                                  // vents
    box(PANEL, face + 0.012, lip - 0.068, z, 0.03, 0.05, 0.13, 0.012);
    for (let i = 0; i < 3; i++) box(METAL, face - 0.004, lip - 0.082 + i * 0.014, z, 0.006, 0.003, 0.112, 0.001);
  }
  // the hood over the instruments
  const gx = face - 0.02, gy = lip + 0.035;
  for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; box(DARK, gx + 0.02, gy - 0.045 + Math.sin(a) * 0.085, Z + Math.cos(a) * 0.19, 0.15, 0.016, 0.066, 0.006, 0, 0, Math.atan2(Math.cos(a) * 0.085, Math.sin(a) * 0.19)); }
  box(PANEL, gx + 0.055, gy - 0.02, Z, 0.03, 0.13, 0.36, 0.01);
  bar(DARK, [face + 0.1, lip - 0.12, Z], [eye.x + 0.44, eye.y - 0.34, Z], 0.06, 0.07);              // the column
  for (const s of [-1, 1]) bar(PANEL, [eye.x + 0.5, eye.y - 0.31, Z + s * 0.03], [eye.x + 0.48, eye.y - 0.29, Z + s * 0.17], 0.018, 0.012);   // stalks
  // centre screen, console, lever
  box(PANEL, face + 0.02, lip + 0.02, 0.02, 0.022, 0.15, 0.27, 0.01, -0.12);
  pull(DARK, [[face + 0.12, lip - 0.12], [face + 0.02, lip - 0.15], [face - 0.05, floor + 0.3], [eye.x - 0.1, floor + 0.27], [eye.x - 0.3, floor + 0.34], [eye.x - 0.3, floor], [face + 0.2, floor]], -0.115, 0.115);
  for (let i = 0; i < 3; i++) { const g = new T.CylinderGeometry(0.018, 0.02, 0.02, 14); g.rotateZ(Math.PI / 2 - 0.2); put(g.translate(face - 0.012, lip - 0.2, -0.06 + i * 0.06), METAL); }
  box(PANEL, face - 0.16, floor + 0.295, 0, 0.16, 0.012, 0.15, 0.004);
  bar(METAL, [face - 0.17, floor + 0.29, 0], [face - 0.2, floor + 0.38, 0], 0.014, 0.014);
  put(new T.SphereGeometry(0.024, 12, 8).translate(face - 0.2, floor + 0.39, 0), DARK);

  // floor, footwell, pedals
  box(CARPET, (cx + back) / 2, floor - 0.03, 0, cx - back + 0.7, 0.06, H * 2 + 0.16, 0.01);
  pull(CARPET, [[cx + 0.05, floor], [cx + 0.16, cy - 0.2], [cx + 0.2, cy - 0.2], [cx + 0.2, floor - 0.05]], -H - 0.05, H + 0.05);
  for (const [z, w] of [[-0.09, 0.06], [0.02, 0.09], [0.12, 0.055]]) box(METAL, cx - 0.08, floor + 0.16, Z + z, 0.018, 0.12, w, 0.004, -0.5);

  for (const s of [-1, 1]) {
    // door: card, trim, armrest, handle, sill
    const z = s * H, x0 = cx + 0.05, x1 = back;
    box(SOFT, (x0 + x1) / 2, (B + floor) / 2 - 0.02, z + s * 0.03, x0 - x1, B - floor + 0.02, 0.05, 0.012);
    box(TRIM, face - 0.42, B - 0.17, z, 0.86, 0.15, 0.03, 0.014);
    box(DARK, face - 0.45, B - 0.27, z - s * 0.025, 0.62, 0.045, 0.085, 0.018);
    box(METAL, face - 0.2, B - 0.14, z - s * 0.02, 0.12, 0.016, 0.014, 0.005);
    box(PANEL, face - 0.12, floor + 0.17, z, 0.17, 0.17, 0.03, 0.06);
    box(DARK, (x0 + x1) / 2, B, z + s * 0.035, x0 - x1, 0.026, f.open ? 0.16 : 0.09, 0.01);
    // pillars and the rail over the doors
    const zt = s * Ht, xb = eye.x - 0.38;
    if (!f.open) bar(SOFT, [cx - 0.02, B - 0.03, s * (H + 0.03)], [hx, hy + 0.01, zt], 0.075, 0.05);      // an open car stands its own screen and mirror on its nose: they are seen from inside too
    if (!f.open) {
    bar(SOFT, [hx + 0.02, top - 0.012, zt], [back + 0.2, top - 0.02, zt], 0.05, 0.07);
    bar(SOFT, [xb, B - 0.02, s * (H + 0.03)], [xb - 0.05, top - 0.01, zt], 0.12, 0.05);
    bar(SOFT, [back, B - 0.02, s * (H + 0.02)], [back + 0.32, top - 0.02, zt], 0.16, 0.05);
    }
    // seats: cushion, wings, back, headrest. Yours is behind the eye
    const S = s * 0.37 * Math.min(1, H / 0.76), sx = eye.x - 0.02;
    box(TRIM, sx + 0.08, floor + 0.2, S, 0.52, 0.15, 0.4, 0.05, 0.1);
    for (const q of [-1, 1]) { box(DARK, sx + 0.1, floor + 0.24, S + q * 0.2, 0.46, 0.15, 0.07, 0.03, 0.1); box(DARK, sx - 0.3, floor + 0.5, S + q * 0.2, 0.13, 0.5, 0.08, 0.03, 0.24); }
    box(TRIM, sx - 0.3, floor + 0.5, S, 0.12, 0.6, 0.36, 0.045, 0.24);
    box(DARK, sx - 0.42, Math.min(top - 0.16, floor + 0.9), S, 0.09, 0.16, 0.25, 0.04, 0.16);
    if (!f.open) box(SOFT, hx - 0.06, top - 0.01, s * 0.36, 0.09, 0.012, 0.3, 0.005);                                // sun visor, folded
  }
  // roof, screen rail, mirror, shelf and the wall behind
  if (!f.open) box(ROOF, (hx + back + 0.3) / 2, top + 0.012, 0, hx - back - 0.22, 0.03, Ht * 2 + 0.06, 0.01);
  if (!f.open) bar(SOFT, [hx, hy + 0.012, -Ht], [hx, hy + 0.012, Ht], 0.05, 0.07);
  if (top - hy > 0.03 && !f.open) box(ROOF, hx - 0.02, (top + hy) / 2 + 0.01, 0, 0.03, top - hy, Ht * 2, 0.008);
  const my = Math.min(hy - 0.035, eye.y + 0.12);
  if (!f.open) {
  bar(DARK, [hx + 0.02, hy, 0.02], [hx - 0.01, my, 0.02], 0.016, 0.016);
  box(DARK, hx - 0.01, my, 0.02, 0.03, 0.052, 0.19, 0.012, 0, 0.12);
  box(METAL, hx - 0.0265, my, 0.018, 0.003, 0.04, 0.172, 0.001, 0, 0.12);
  }
  box(SOFT, back + 0.05, B - 0.05, 0, 0.45, 0.03, H * 2, 0.01);
  box(TRIM, back + 0.24, (B + floor) / 2 - 0.05, 0, 0.12, B - floor, H * 1.8, 0.04, 0.12);
  if (!f.open) bar(SOFT, [back + 0.3, top - 0.015, -Ht], [back + 0.3, top - 0.015, Ht], 0.06, 0.05);

  const mat = reflectStreet(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.04 }), 1.5);   // the street's light comes in through the glass: under the sky alone it was a black hole after dusk
  const shell = new T.Mesh(mergeGeometries(parts.map((g) => { const o = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) o.setAttribute(k, g.attributes[k]); return o; })), mat);
  shell.receiveShadow = true; group.add(shell);

  // the wheel: leans back 20 degrees, turns about its own axis
  const pivot = new T.Group(), wheel = new T.Group(), ring = [];
  const col = (g, c) => { if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); ring.push(g); };
  col(new T.TorusGeometry(0.178, 0.0155, 10, 44), DARK);
  for (const a of [0, Math.PI, -Math.PI / 2]) { const g = new RoundedBoxGeometry(0.115, 0.034, 0.014, 1, 0.005); g.translate(0.11, 0, 0.006); g.rotateZ(a); col(g, a === -Math.PI / 2 ? METAL : DARK); }
  col(new RoundedBoxGeometry(0.13, 0.095, 0.036, 2, 0.017), SOFT);
  { const g = new T.CylinderGeometry(0.02, 0.02, 0.006, 20); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.02); col(g, METAL); }
  { const g = new RoundedBoxGeometry(0.02, 0.026, 0.034, 1, 0.004); g.translate(0, 0.178, 0); col(g, C(0xff5232)); }   // top mark: you can see it turn
  const rim = new T.Mesh(mergeGeometries(ring), mat); wheel.add(rim);
  pivot.position.set(eye.x + 0.44, eye.y - 0.33, Z);
  pivot.rotation.set(0, -Math.PI / 2, 0);                         // the wheel's face (+Z) looks back at you
  wheel.rotation.order = 'XYZ'; wheel.rotation.x = -0.34; pivot.add(wheel); group.add(pivot);

  // instruments and the centre screen: one picture, one draw
  const map = drawGauges(), lit = new T.MeshStandardMaterial({ color: 0x000000, roughness: 0.35, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: map ? 0.85 : 0 });
  const plate = (w, h, u0, u1) => { const g = new T.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, u0 + (u1 - u0) * uv.getX(i)); g.rotateY(-Math.PI / 2); return g; };
  const dials = plate(0.25, 0.125, 0, 0.5).translate(gx + 0.036, gy - 0.02, Z);
  const nav = plate(0.244, 0.122, 0.505, 0.995).rotateZ(-0.12).translate(face + 0.006, lip + 0.018, 0.02);
  group.add(new T.Mesh(mergeGeometries([dials, nav]), lit));
  const red = new T.MeshBasicMaterial({ color: 0xff5232, toneMapped: false }), needles = [];
  for (const s of [-1, 1]) {
    const g = new T.BoxGeometry(0.05, 0.004, 0.002); g.translate(0.019, 0, 0);
    const n = new T.Mesh(g, red), h = new T.Group(); h.position.set(gx + 0.033, gy - 0.02, Z + s * 0.0625); h.rotation.y = -Math.PI / 2; h.add(n); group.add(h); needles.push(n);
  }
  return { group, eye, fit: f, wheel: rim, needles, mats: [mat, lit, red], map };
}

/** Needle angle for a share 0..1 of the dial (the picture runs 0.75 pi to 2.25 pi, y down). */
const sweep = (k) => -Math.PI * (0.75 + 1.5 * Math.max(0, Math.min(1, k)));

function free(k) {
  k.group.removeFromParent();
  k.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  k.map?.dispose(); for (const m of k.mats) m.dispose();
}

/**
 * Once a frame: is the lens inside the car? Swaps what is seen from outside
 * (driver, glass, old trim) for the cabin, and puts back exactly what it took
 * away. A driver the body had hidden stays hidden: turning him on by hand sent
 * his head out through the roof of the low cars.
 */
export function seatView(hero, inside, car = null) {
  const u = hero?.userData; if (!u?.body) return;
  let v = u.seat;
  if (v && v.skin !== u.skin) { if (v.cabin) free(v.cabin); v.twin?.dispose(); v = u.seat = null; }     // another body: it set its own visibility
  if (!inside && !v?.on) return;
  v ??= u.seat = { skin: u.skin, on: false, cabin: null, away: [] };
  if (inside !== v.on) {
    v.on = inside;
    if (!inside) { for (const o of v.away) o.visible = true; v.away.length = 0; if (v.paint) { v.mesh.material = v.paint; v.paint = null; } } else {
      if (!v.cabin && !u.cockpit) {                                     // a body that brings its own interior keeps it
        v.cabin = buildCabin(u.cabinFit ?? measure(u), u.cabinTrim);
        u.body.add(v.cabin.group);
      }
      const hide = (o) => { if (o?.visible) { o.visible = false; v.away.push(o); } };
      hide(u.driver);
      /* Fleet paint is drawn from both sides: from the seat that is a wall. Its
         twin shows the bonnet and lets the eye out; the colour is one object. */
      if (v.cabin && u.skin && u.hull?.parent === u.skin && u.hull.material.side === T.DoubleSide) {
        if (!v.twin) { v.twin = u.hull.material.clone(); v.twin.side = T.FrontSide; v.twin.color = u.hull.material.color; }
        v.mesh = u.hull; v.paint = v.mesh.material; v.mesh.material = v.twin;
      }
      if (v.cabin) { u.shell.traverse((o) => { if (o.isMesh) hide(o); }); for (const o of u.cabinHides ?? []) hide(o); }
    }
    if (v.cabin) v.cabin.group.visible = inside;
  }
  if (inside && v.cabin && car) {
    v.cabin.wheel.rotation.z = (car.steer || 0) * 2.6;
    v.cabin.needles[0].rotation.z = sweep((car.rpm ?? 0) / 8000);
    v.cabin.needles[1].rotation.z = sweep(Math.abs(car.fwdSpeed ?? car.speed ?? 0) * 3.6 / 320);
  }
}

/** Measures of a fleet body, off its own shape. */
function measure(u) {
  const geos = []; u.skin?.traverse((o) => { if (o.isMesh) geos.push([o.geometry, u.skin.position.x, u.skin.position.y]); });
  if (!geos.length) return { cowl: [0.62, 0.93], head: [0.1, 1.24], roof: 1.31, half: 0.76, belt: 0.92, back: -1.3 };   // the lofted body
  return fitFromLine(topLine(geos));
}

/** The eye of the body being worn, in its own frame, or null: camera.js sits there. */
export const seatEye = (hero) => hero?.userData?.seat?.cabin?.eye ?? null;
