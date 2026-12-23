import * as T from 'three';
import { float, mix, positionViewDirection, normalView, materialOpacity, dot } from 'three/tsl';

/* What a car's paint and glass see and how glass lets you in.

   The city's own environment map is a sky over nothing: a car under forty lit
   signs reflected an ink-blue dome and went black at dusk. Cars carry a map of
   their own instead, `material.envMap`: a street, with walls, windows, lamp
   rows and a road, drawn for the hour. The shader is the one it was (three
   samples ONE environment a material, this one in place of the scene's), so a
   pixel costs what it did; the map is filtered again when the hour changes
   (four times a day, no pass in between). Brightness is baked into the map, so
   nothing has to be set per car and per frame. */
const waiting = new Set();
let street = null;            // the filtered map, once there is a renderer to filter it with
/** Give a material the street to reflect. Before the renderer is up it waits its turn. */
export function reflectStreet(mat, k = 1) {
  mat.envMapIntensity = k;
  if (street) mat.envMap = street; else waiting.add(mat);
  return mat;
}

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Which street it is at this hour. The seams lie where the light itself turns (clock.js). */
export function streetHour(h) { h = ((h % 24) + 24) % 24; return h >= 19.3 || h < 5.6 ? 'night' : h >= 18 || h < 6.6 ? 'dusk' : h >= 16.5 ? 'golden' : 'day'; }
/* Linear-light colours. `lit`: share of windows with somebody in; `lamp`, `sign`: how many times white. */
export const HOURS = {
  day: { top: [0.2, 0.36, 0.68], low: [0.82, 0.9, 1.0], wall: [0.24, 0.235, 0.23], road: [0.085, 0.088, 0.095], lit: 0, lamp: 0, sign: 0.5, sun: [9, 8.6, 7.8] },
  golden: { top: [0.17, 0.27, 0.5], low: [1.0, 0.72, 0.46], wall: [0.2, 0.17, 0.15], road: [0.07, 0.065, 0.062], lit: 0.1, lamp: 0, sign: 0.6, sun: [10, 6, 3] },
  dusk: { top: [0.05, 0.085, 0.2], low: [0.62, 0.34, 0.3], wall: [0.055, 0.05, 0.062], road: [0.03, 0.028, 0.032], lit: 0.45, lamp: 7, sign: 1.9, sun: null },
  night: { top: [0.006, 0.01, 0.026], low: [0.075, 0.05, 0.06], wall: [0.022, 0.02, 0.028], road: [0.016, 0.015, 0.018], lit: 0.5, lamp: 9, sign: 2.3, sun: null },
};
const SIGNS = [[1, 0.18, 0.5], [0.16, 0.75, 1], [1, 0.55, 0.16], [0.95, 0.16, 0.1], [0.9, 0.95, 1], [0.25, 0.95, 0.5]];

/** The street round the car as light, looked up by direction: pure, so that a test can ask it. Two terraces with the sky open along the road both ways. */
export function streetLight(w = 512, h = 256, o = HOURS.day) {
  const px = new Float32Array(w * h * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), put = (i, c) => { px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 1; };
  // roofline: how far up the houses come, by bearing. A street runs four ways from here
  const blocks = Array.from({ length: 30 }, () => 0.55 + rnd() * 0.75), tint = blocks.map(() => 0.7 + rnd() * 0.7);
  for (let x = 0; x < w; x++) {
    const a = x / w * Math.PI * 2, gap = Math.min(...[0, 1, 2, 3, 4].map((k) => Math.abs(a - k * Math.PI / 2))), b = Math.floor(x / w * 30), roof = blocks[b] * clamp((gap - 0.09) / 0.55) ** 0.7;
    for (let y = 0; y < h; y++) {
      const e = (0.5 - (y + 0.5) / h) * Math.PI, i = (y * w + x) * 4;                // elevation, up positive
      if (e < -0.02) { const near = clamp(-e / 0.5); put(i, mixc(o.road.map((v, k) => v * 1.5 + o.low[k] * 0.1), o.road, near)); continue; }
      if (e > roof) { put(i, mixc(o.low, o.top, clamp(e / 0.95) ** 0.62)); continue; }
      const shop = e < 0.11, floor = Math.floor(e / 0.085), bay = Math.floor(a / 0.052), r = Math.abs(Math.sin(floor * 127.1 + bay * 311.7) * 43758.5) % 1, inWin = (e / 0.085) % 1 > 0.32 && (a / 0.052) % 1 > 0.28;
      const wall = o.wall.map((v) => v * tint[b]);
      put(i, shop ? mixc(wall, [0.95, 0.72, 0.45], clamp(o.lit * 1.7) * (0.35 + 0.65 * (Math.abs(Math.sin(b * 7.7)) % 1))) : inWin ? (r < o.lit ? [1.1, 0.72, 0.36].map((v) => v * (0.4 + r)) : wall.map((v, k) => v * 0.45 + o.low[k] * 0.12)) : wall);
    }
  }
  // signs on the walls: upright boards and strips, brighter than white after dark
  for (let k = 0; k < 34; k++) {
    const x0 = Math.floor(rnd() * w), e0 = 0.1 + rnd() * 0.34, up = rnd() < 0.55, ww = up ? 4 : 9 + rnd() * 16, hh = up ? 12 + rnd() * 16 : 4, c = SIGNS[k % SIGNS.length].map((v) => v * o.sign);
    for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) { const yy = Math.floor((0.5 - e0 / Math.PI) * h) - y; if (yy >= 0) put((yy * w + (x0 + x | 0) % w) * 4, c); }
  }
  // two rows of lamps down each street, closing up towards the end of it
  if (o.lamp) for (const way of [0, 1, 2, 3]) for (const side of [-1, 1]) for (let k = 0; k < 6; k++) {
    const d = 5 + k * 17, a = way * Math.PI / 2 + Math.atan2(side * 6, d), e = Math.atan2(6.4, Math.hypot(d, 6)), r = Math.max(1.1, 5.2 - k * 1.1), cx = ((a / (Math.PI * 2)) * w + w) % w, cy = (0.5 - e / Math.PI) * h;
    for (let y = -6; y <= 6; y++) for (let x = -9; x <= 9; x++) if ((x / 1.7) ** 2 + y * y <= r * r) { const X = (Math.round(cx + x) + w) % w, Y = Math.round(cy + y); if (Y >= 0 && Y < h) put((Y * w + X) * 4, [o.lamp, o.lamp * 0.72, o.lamp * 0.42]); }
  }
  return px;
}

/** Filter the street of an hour into the map every car wears. `at(hour)` once a frame; it works only when the street changes. */
export function createCarStreet(renderer) {
  const pmrem = new T.PMREMGenerator(renderer), scene = new T.Scene(), W = 512, H = 256;
  const tex = new T.DataTexture(new Uint16Array(W * H * 4), W, H, T.RGBAFormat, T.HalfFloatType);
  tex.magFilter = tex.minFilter = T.LinearFilter; tex.wrapS = T.RepeatWrapping; tex.flipY = false;
  const dome = new T.Mesh(new T.SphereGeometry(50, 64, 32), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, toneMapped: false, fog: false })), sun = new T.Mesh(new T.CircleGeometry(2.1, 20), new T.MeshBasicMaterial({ toneMapped: false, fog: false }));
  dome.scale.y = -1;       // a data texture starts at its bottom row
  sun.position.set(-26, 34, 16); sun.lookAt(0, 0, 0); scene.add(dome, sun);
  let now = null, rt = null;
  const at = (hour) => {
    const name = streetHour(hour); if (name === now) return now;
    const o = HOURS[name]; now = name;
    const px = streetLight(W, H, o), to = tex.image.data; for (let i = 0; i < px.length; i++) to[i] = T.DataUtils.toHalfFloat(px[i]); tex.needsUpdate = true;
    sun.visible = !!o.sun; if (o.sun) sun.material.color.setRGB(...o.sun);
    try { rt = pmrem.fromScene(scene, 0.012, 1, 100, rt ? { renderTarget: rt } : {}); } catch (e) { console.warn('car street:', e.message); return now; }
    if (!street) { street = rt.texture; for (const m of waiting) { m.envMap = street; m.needsUpdate = true; } waiting.clear(); }
    return now;
  };
  return { at, get texture() { return street; } };
}

/* ------------------------------------------------------------------- glass */
/** How much of what is behind the glass is lost: `a` looking straight in, nearly all of it along the pane, as real glass has it. */
export const glassAlpha = (a) => mix(float(a), float(0.94), slant(3.2));
/** 0 looking straight at a surface, 1 along it. */
export const slant = (p) => dot(positionViewDirection, normalView).abs().clamp().oneMinus().pow(p);
/** Car glass: a dark tint you see the seats through, a clean sheet of street at a slant. */
export function carGlass({ color = 0x0a1013, tint = 0.34, reflect = 1.7, side = T.FrontSide } = {}) {
  const o = { color, metalness: 0, roughness: 0.035, transparent: true, opacity: tint, side };
  const m = T.MeshStandardNodeMaterial ? new T.MeshStandardNodeMaterial(o) : new T.MeshStandardMaterial(o);
  if (m.isNodeMaterial) m.opacityNode = glassAlpha(materialOpacity);
  m.name = 'car_glass';
  return reflectStreet(m, reflect);
}
/** Lacquer on metal: flakes under a clear coat. */
export function carPaint(o) {
  const m = new T.MeshPhysicalMaterial({ roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03, ...o }); m.name = 'car_paint';
  return reflectStreet(m, 1);
}
