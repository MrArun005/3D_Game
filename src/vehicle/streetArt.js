import * as T from 'three';
import { toTex } from '../world/textures.js';

/* What is drawn ON a street car instead of being cut into it. Two pictures for
   the whole fleet, painted once on a canvas:

     paint   how much light each spot of the painted skin keeps: shut lines,
             handles, the filler, the dirt of light under the sill. One strip a
             shape, seen from the side and laid through the car, so it takes no
             triangle and falls on both flanks.
     detail  number plates, the insides of the lamps, seats behind the shut
             glass of a parked car, a wheel, a tyre's wall and tread.

   The parked cars gain most: they had no door on them at all, black panes, and
   nothing on the plate. UVs are written here (`paintUV`, `artUV`), so the test
   can check them without a canvas. */
export const SHAPES = ['h-saloon', 'h-hatch', 'h-estate', 'h-suv', 'h-van'], TALL = 2.1;
export const row = (spec, id) => SHAPES.indexOf(spec.shape ?? id);
/** A spot of the skin, in metres back from the nose and up, on the paint strip of its shape. */
export const paintUV = (id, spec, x, y) => [Math.max(0.002, Math.min(0.998, x / spec.length)), (row(spec, id) + Math.max(0.01, Math.min(0.99, y / TALL))) / SHAPES.length];

/* Cells of the detail sheet: x, y (from the top), width, height, in pixels of 1024. */
export const CELL = {
  plain: [280, 984, 32, 32], plate: [0, 0, 256, 64], head: [264, 8, 368, 184], tail: [640, 8, 376, 184], side: [264, 200, 480, 208], screen: [752, 200, 264, 208],
  wheel: [264, 416, 320, 320], tyre: [592, 416, 424, 160], name: [592, 584, 424, 200], grille: [592, 792, 424, 176],
};
export const PLATES = 16;
/** Where (a, b) of a cell lies on the sheet, a to the right and b up, both 0 to 1. */
export const artUV = (cell, a, b) => { const [x, y, w, h] = CELL[cell], p = 1.5; return [(x + p + Math.max(0, Math.min(1, a)) * (w - 2 * p)) / 1024, 1 - (y + p + (1 - Math.max(0, Math.min(1, b))) * (h - 2 * p)) / 1024]; };

const canvas = (w, h) => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); return g?.getImageData ? [c, g] : null; };
const path = (g, pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };

let paint, detail;
/** `lines`: per shape { spec, b, marks }: the drawings of bodyShapes.js, which the cut near car is made from too. */
export function paintSheet(lines) {
  if (paint !== undefined) return paint;
  const W = 2048, H = 2048, c = canvas(W, H); if (!c) return (paint = null);
  const [, g] = c, R = H / SHAPES.length; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  SHAPES.forEach((id, i) => {
    const { spec, b, marks, floor } = lines(id), kx = W / spec.length, ky = R / TALL, y0 = H - i * R;
    g.save(); g.beginPath(); g.rect(0, y0 - R, W, R); g.clip(); g.setTransform(kx, 0, 0, -ky, 0, y0); g.lineJoin = 'round';
    // light is lost low on the flank and round the arches
    const f = g.createLinearGradient(0, floor, 0, floor + 0.3); f.addColorStop(0, 'rgba(0,0,0,.5)'); f.addColorStop(0.4, 'rgba(0,0,0,.16)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, spec.length, floor + 0.3);
    for (const [x, r] of [[spec.front, spec.tyre[0]], [spec.rear, spec.tyre[1]]]) for (const [w, a] of [[0.16, 0.1], [0.09, 0.16], [0.04, 0.3]]) { g.strokeStyle = `rgba(0,0,0,${a})`; g.lineWidth = w; g.beginPath(); g.arc(x, r, r + (b.archGap ?? 0.05) + (b.clad ?? 0), 0, 7); g.stroke(); }
    const seam = (pts, close) => { for (const [w, a] of [[0.026, 0.13], [0.0085, 0.9]]) { g.strokeStyle = `rgba(4,5,7,${a})`; g.lineWidth = w; path(g, pts, close); g.stroke(); } };
    if (b.door) seam(b.door, true);
    for (const [view, pts] of b.shut ?? []) if (view === 'side') seam(pts);
    for (const m of marks) {
      if (m[0] === 'flap') { const [, x, y] = m; seam([[x, y], [x + 0.17, y], [x + 0.17, y + 0.16], [x, y + 0.16]], true); continue; }
      const [, x, y, w] = m;                                       // the dish, the bar over it, the shade the bar throws
      g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.ellipse(x + w * 0.42, y + 0.012, w * 0.5, 0.036, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(x, y - 0.012, w, 0.014); g.fillStyle = '#fff'; g.fillRect(x, y, w, 0.026); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y, w, 0.007);
    }
    g.restore();
  });
  // one channel is all it is: a quarter of the memory
  const px = g.getImageData(0, 0, W, H).data, one = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) one[(H - 1 - y) * W + x] = px[(y * W + x) * 4];
  paint = new T.DataTexture(one, W, H, T.RedFormat, T.UnsignedByteType); paint.generateMipmaps = true; paint.minFilter = T.LinearMipmapLinearFilter; paint.magFilter = T.LinearFilter; paint.anisotropy = 8; paint.colorSpace = T.NoColorSpace; paint.unpackAlignment = 1; paint.needsUpdate = true;
  return paint;
}

export function detailSheet() {
  if (detail !== undefined) return detail;
  const c = canvas(1024, 1024); if (!c) return (detail = null);
  const [cv, g] = c, at = (name, fn) => { const [x, y, w, h] = CELL[name]; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); fn(w, h); g.restore(); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024);
  let seed = 902170341; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, L = 'ABCDEFGHJKLMNPRSTVWXY', ch = () => L[Math.floor(rnd() * L.length)], dig = () => Math.floor(rnd() * 10);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < PLATES; i++) {
    const y = i * 64; g.fillStyle = '#15171a'; g.fillRect(0, y, 256, 64); g.fillStyle = '#e6e7de'; g.beginPath(); g.roundRect(5, y + 5, 246, 54, 6); g.fill();
    g.fillStyle = '#1d4f9c'; g.fillRect(8, y + 8, 20, 48); g.fillStyle = '#e8c33a'; g.beginPath(); g.arc(18, y + 22, 5, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 12px sans-serif'; g.fillText('HB', 18, y + 44);
    g.fillStyle = '#14181f'; g.font = '700 46px ui-monospace,monospace'; g.fillText(`${ch()}${ch()}·${dig()}${dig()}${dig()}${dig()}`, 140, y + 34);
  }
  const ball = (x, y, r) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, '#f4f8ff'); f.addColorStop(0.35, '#b9c6d4'); f.addColorStop(0.62, '#39424c'); f.addColorStop(0.8, '#0b0d10'); f.addColorStop(0.9, '#aab4be'); f.addColorStop(1, '#2a3036'); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  at('head', (w, h) => {                                             // inner end left: chrome bowl, two projectors, a light blade along the foot
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#0e1114'); f.addColorStop(0.5, '#3b434b'); f.addColorStop(1, '#14181c'); g.fillStyle = f; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(190,205,220,.25)'; g.lineWidth = 3; for (let x = -h; x < w; x += 22) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
    ball(w * 0.42, h * 0.5, h * 0.27); ball(w * 0.7, h * 0.46, h * 0.31); g.fillStyle = '#eef4fb'; g.fillRect(0, h * 0.86, w, h * 0.09); g.fillStyle = '#c56a12'; g.fillRect(w * 0.9, h * 0.1, w * 0.07, h * 0.68); g.strokeStyle = '#06080a'; g.lineWidth = 6; g.strokeRect(0, 0, w, h);
  });
  at('tail', (w, h) => {                                             // red cells behind a ribbed cover
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#c81410'); f.addColorStop(0.5, '#ff4a38'); f.addColorStop(1, '#7c0a0a'); g.fillStyle = f; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(40,0,0,.55)'; for (let x = 0; x < w; x += 24) g.fillRect(x, 0, 7, h); g.fillStyle = 'rgba(255,190,170,.5)'; for (let x = 11; x < w; x += 24) g.fillRect(x, h * 0.2, 5, h * 0.6); g.strokeStyle = '#2a0303'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
  });
  // into a parked car, dimly: far window, seat backs, headrests, wheel. Brighter where the light of the other side comes through
  const seatback = (x, y, w, h) => { g.fillStyle = '#33383f'; g.beginPath(); g.roundRect(x, y, w, h, w * 0.22); g.fill(); g.fillStyle = '#454c55'; g.beginPath(); g.roundRect(x + w * 0.12, y + h * 0.06, w * 0.3, h, w * 0.1); g.fill(); g.fillStyle = '#2b3036'; g.beginPath(); g.roundRect(x + w * 0.2, y - h * 0.24, w * 0.6, h * 0.22, 7); g.fill(); };
  at('side', (w, h) => {
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#0b0d10'); f.addColorStop(0.16, '#59656f'); f.addColorStop(0.62, '#465059'); f.addColorStop(0.7, '#14171a'); f.addColorStop(1, '#090b0d'); g.fillStyle = f; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0c0e11'; g.fillRect(w * 0.47, 0, w * 0.035, h * 0.7); g.fillRect(0, 0, w, h * 0.1); g.strokeStyle = '#0a0b0d'; g.lineWidth = 9; g.beginPath(); g.ellipse(w * 0.22, h * 0.78, 13, 44, -0.3, 0, 7); g.stroke(); seatback(w * 0.36, h * 0.44, 62, 130); seatback(w * 0.66, h * 0.5, 70, 130);
  });
  at('screen', (w, h) => {
    const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#0a0c0e'); f.addColorStop(0.18, '#58646e'); f.addColorStop(0.55, '#3f4952'); f.addColorStop(0.72, '#101316'); f.addColorStop(1, '#07090a'); g.fillStyle = f; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0b0d10'; g.fillRect(w * 0.43, h * 0.08, w * 0.14, h * 0.12); seatback(w * 0.13, h * 0.5, 66, 120); seatback(w * 0.62, h * 0.5, 66, 120); g.strokeStyle = '#08090b'; g.lineWidth = 8; g.beginPath(); g.ellipse(w * 0.74, h * 0.86, 38, 34, 0, 0, 7); g.stroke();
  });
  at('wheel', (w) => {
    const m = w / 2; g.translate(m, m); g.fillStyle = '#07090a'; g.fillRect(-m, -m, w, w); g.fillStyle = '#5c646c'; g.beginPath(); g.arc(0, 0, m * 0.55, 0, 7); g.fill(); g.fillStyle = '#0d0f11'; g.beginPath(); g.arc(0, 0, m * 0.3, 0, 7); g.fill();   // the disc, seen between the spokes
    for (let i = 0; i < 10; i++) { g.save(); g.rotate(i * Math.PI / 5); const f = g.createLinearGradient(-m * 0.1, 0, m * 0.1, 0); f.addColorStop(0, '#59616a'); f.addColorStop(0.3, '#e8eef4'); f.addColorStop(0.7, '#cfd7de'); f.addColorStop(1, '#5a626b'); g.fillStyle = f; path(g, [[-m * 0.095, -m * 0.12], [m * 0.095, -m * 0.12], [m * 0.075, -m * 0.95], [-m * 0.075, -m * 0.95]], true); g.fill(); g.restore(); }
    for (const [r, l, col] of [[0.965, 0.07, '#d9e0e6'], [0.905, 0.03, '#4b535b']]) { g.strokeStyle = col; g.lineWidth = m * l; g.beginPath(); g.arc(0, 0, m * r, 0, 7); g.stroke(); }
    g.fillStyle = '#c9d1d8'; g.beginPath(); g.arc(0, 0, m * 0.2, 0, 7); g.fill(); g.fillStyle = '#30363c'; g.beginPath(); g.arc(0, 0, m * 0.1, 0, 7); g.fill(); for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(m * 0.15 * Math.cos(i * 1.2566), m * 0.15 * Math.sin(i * 1.2566), m * 0.02, 0, 7); g.fill(); }
  });
  at('tyre', (w, h) => {                                             // a third each: inner wall, tread, outer wall (up)
    g.fillStyle = '#26282b'; g.fillRect(0, 0, w, h); const a = h / 3;
    g.fillStyle = '#17181a'; g.fillRect(0, a, w, a); g.fillStyle = '#070808'; for (const k of [0.18, 0.4, 0.6, 0.82]) g.fillRect(0, a + a * k - 2, w, 4); for (let x = 0; x < w; x += 9) { g.fillRect(x, a, 3, a * 0.17); g.fillRect(x + 4, a + a * 0.83, 3, a * 0.17); g.fillRect(x + 2, a + a * 0.42, 2, a * 0.16); }
    g.fillStyle = '#3a3d41'; g.fillRect(0, a - 5, w, 2); g.fillRect(0, 6, w, 2); g.fillStyle = '#6b6f74'; g.font = '700 19px sans-serif'; for (const [x, s] of [[w * 0.25, 'TARNWAY  GT'], [w * 0.75, '205 / 55']]) { g.save(); g.translate(x, a * 0.54); g.fillText(s, 0, 0); g.restore(); }
  });
  at('grille', (w, h) => {                                           // slats, each lit along its top edge, and uprights behind them
    g.fillStyle = '#040506'; g.fillRect(0, 0, w, h); g.fillStyle = '#121518'; for (let x = 8; x < w; x += 34) g.fillRect(x, 0, 6, h);
    for (let y = 4; y < h; y += 19) { const f = g.createLinearGradient(0, y, 0, y + 11); f.addColorStop(0, '#8d979f'); f.addColorStop(0.3, '#3c4349'); f.addColorStop(1, '#0c0e10'); g.fillStyle = f; g.fillRect(0, y, w, 11); }
  });
  at('name', (w, H) => ['HALE', 'PIP', 'HALE', 'TARN', 'PORTER'].forEach((word, i) => { const h = H / SHAPES.length; g.setTransform(1, 0, 0, 1, CELL.name[0], CELL.name[1] + H - (i + 1) * h); const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#50575e'); f.addColorStop(0.25, '#15181b'); f.addColorStop(1, '#0a0b0d'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.fillStyle = '#dfe5ea'; g.font = '700 29px sans-serif'; g.letterSpacing = '14px'; g.fillText(word, w / 2 + 7, h * 0.56); }));
  detail = toTex(cv); detail.name = 'street_car_detail'; return detail;
}
