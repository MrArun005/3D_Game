import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { attribute, dFdx, dFdy, positionGeometry, positionLocal, modelWorldMatrixInverse, normalGeometry, normalView, cameraViewMatrix, texture, uv, uniform, vec2, vec3, vec4, float, abs, clamp, dot, fract, max, mix, normalize, pow, sin, smoothstep, select, step, fwidth, cameraPosition, positionWorld, normalWorld, reflect } from 'three/tsl';
import { mulberry32 } from '../core/rng.js';
import { toTex } from './textures.js';

/**
 * What the trains are made of: one livery sheet (cab fronts, seat cloth, line
 * maps, boards, labels), one tiling grime-and-grain map, and one material that
 * reads a vertex's KIND to know whether it is brushed steel, paint, a lamp or
 * the inside of the car.
 */
export const KIND = { plain: 0, steel: 1, paint: 2, inside: 3, head: 4, tail: 5, nose: 6, ribbed: 7, cloth: 8, sign: 9 };
export const LINE_STOPS = { commuter: [['リトル東京', 'Little Tokyo'], ['ハルステッド海岸', 'Halstead Sands']], metro: [['キングスウェイ北', 'Kingsway North'], ['リトル東京', 'Little Tokyo'], ['ハルステッド海岸', 'Halstead Sands']] };
const SIZE = 2048; export const JP = '"Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo","Noto Sans CJK JP",IPAGothic,sans-serif', EN = 'Helvetica,Arial,sans-serif';
export const SHADE = { commuter: { main: '#00897b', two: '#7cc243', dark: '#0b3b39' }, metro: { main: '#1b4fd1', two: '#27c4e8', dark: '#101a3a' } };
export const fill = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
export const rr = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } };
export const text = (g, t, x, y, font, c, max, align = 'center') => { g.font = font; g.fillStyle = c; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y, max); };
export const lin = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
export const led = (t, c, size = 0.7, bg = '#050607') => (g, w, h) => { fill(g, bg, 0, 0, w, h); text(g, t, w / 2, h * 0.54, `700 ${h * size}px ${JP}`, c, w * 0.94); g.fillStyle = 'rgba(0,0,0,.45)'; for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 1.3, h); for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.3); };

/* The cab fronts are painted flat, as seen head on: z -1.45..1.45 across, y 0.6..3.7 up. */
export const FRONT = { z: 1.45, y0: 0.6, y1: 3.7 };
const onFront = (w, h) => ({ X: (z) => ((z + FRONT.z) / (2 * FRONT.z)) * w, Y: (y) => (1 - (y - FRONT.y0) / (FRONT.y1 - FRONT.y0)) * h, m: w / (2 * FRONT.z) });
/* The board over the windscreen, on the front it belongs to. */
const boardC = (t) => (g, w, h) => { const { X, Y, m } = onFront(w, h); g.save(); g.translate(X(-0.74), Y(3.32)); led(t, '#ffb02e', 0.72)(g, 1.48 * m, 0.25 * m); g.restore(); };
const boardM = (t) => (g, w, h) => { const { X, Y, m } = onFront(w, h); g.save(); g.translate(X(-0.8), Y(3.2)); led(t, '#fff4d8', 0.66, '#04060a')(g, 1.12 * m, 0.2 * m); g.restore(); };
function commuterFront(g, w, h) {
  const { X, Y, m } = onFront(w, h), S = SHADE.commuter;
  fill(g, '#eef1f0', 0, 0, w, h);
  g.fillStyle = lin(g, 0, Y(1.62), 0, Y(0.95), S.main, S.dark); g.fillRect(0, Y(1.62), w, h);
  for (let r = 0; r < 7; r++) for (let i = 0; i < 44; i++) { const k = 1 - r / 7; g.globalAlpha = k; g.beginPath(); g.arc(X(-1.45 + i * 0.067 + (r % 2) * 0.033), Y(1.66 + r * 0.05), 0.026 * m * (0.5 + 0.5 * k), 0, 7); g.fillStyle = r % 3 === 1 ? S.two : S.main; g.fill(); } g.globalAlpha = 1;
  /* the black glass mask */
  rr(g, X(-1.2), Y(3.42), 2.4 * m, 1.78 * m, 0.24 * m, '#030405');
  g.strokeStyle = '#8d9594'; g.lineWidth = 0.018 * m; rr(g, X(-1.2), Y(3.42), 2.4 * m, 1.78 * m, 0.24 * m); g.stroke();
  rr(g, X(-1.06), Y(2.98), 2.12 * m, 1.06 * m, 0.1 * m, '#0a1013');                       // windscreen
  g.fillStyle = lin(g, 0, Y(2.98), 0, Y(1.92), '#04070a', '#10181c'); rr(g, X(-1.04), Y(2.96), 2.08 * m, 1.02 * m, 0.09 * m); g.fill();
  for (const [x, a] of [[-0.62, 0.34], [0.34, 0.34]]) { g.strokeStyle = '#1b2326'; g.lineWidth = 0.02 * m; g.strokeRect(X(x), Y(2.3), a * m, 0.3 * m); }     // desk lights inside
  fill(g, '#050607', X(-0.74), Y(3.32), 1.48 * m, 0.25 * m);
  boardC('普通  ハルステッド海岸')(g, w, h);
  text(g, '01H', X(-0.95), Y(3.2), `800 ${0.15 * m}px ${EN}`, '#ffb02e'); text(g, 'HB-02', X(0.95), Y(3.2), `700 ${0.1 * m}px ${EN}`, '#dfe5e4');
  text(g, 'HALSTEAD BAY RAIL', X(0), Y(1.24), `800 ${0.125 * m}px ${EN}`, '#ffffff'); fill(g, 'rgba(255,255,255,.75)', X(-0.75), Y(1.13), 1.5 * m, 0.012 * m);
}
function metroFront(g, w, h) {
  const { X, Y, m } = onFront(w, h), S = SHADE.metro;
  fill(g, '#f3f5f8', 0, 0, w, h);
  /* a visor that sweeps down to the sides, and a blue chin under it */
  const chin = (dy, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(X(-1.45), Y(1.95 + dy)); g.bezierCurveTo(X(-0.9), Y(1.42 + dy), X(0.9), Y(1.42 + dy), X(1.45), Y(1.95 + dy)); g.lineTo(w, h); g.lineTo(0, h); g.fill(); };
  chin(0.07, S.two); chin(0, S.main);
  g.fillStyle = '#04060a'; g.beginPath(); g.moveTo(X(-1.061), Y(3.0)); g.bezierCurveTo(X(-0.8), Y(3.42), X(0.8), Y(3.42), X(1.061), Y(3.0)); g.bezierCurveTo(X(1.299), Y(2.5), X(1.263), Y(2.2), X(1.208), Y(2.08)); g.bezierCurveTo(X(0.8), Y(1.68), X(-0.8), Y(1.68), X(-1.208), Y(2.08)); g.bezierCurveTo(X(-1.263), Y(2.2), X(-1.299), Y(2.5), X(-1.061), Y(3.0)); g.fill();
  g.strokeStyle = '#1c2733'; g.lineWidth = 0.022 * m; g.beginPath(); g.moveTo(X(0.42), Y(3.2)); g.lineTo(X(0.42), Y(1.74)); g.moveTo(X(1.04), Y(3.08)); g.lineTo(X(1.04), Y(1.88)); g.stroke();       // the escape door in the glass
  text(g, 'M', X(0.73), Y(2.02), `900 ${0.2 * m}px ${EN}`, '#e9f2ff');
  boardM('海岸  HALSTEAD SANDS')(g, w, h);
  text(g, '05', X(-1.0), Y(2.02), `800 ${0.14 * m}px ${EN}`, '#e9f2ff');
  text(g, 'BAY METRO', X(0), Y(1.3), `900 ${0.15 * m}px ${EN}`, '#ffffff');
}
/** The strip map over the doors, on two screens side by side: the real stops. */
const lcd = (kind) => (g, w, h) => {
  const S = SHADE[kind], st = LINE_STOPS[kind], n = st.length; fill(g, '#fbfcfd', 0, 0, w, h); fill(g, S.main, 0, 0, w, h * 0.2);
  text(g, kind === 'metro' ? 'ベイメトロ  BAY METRO LINE' : '湾岸線  HARBOUR LINE', w * 0.02, h * 0.1, `700 ${h * 0.13}px ${JP}`, '#fff', w * 0.6, 'left'); text(g, '1 号車  Car 1', w * 0.98, h * 0.1, `700 ${h * 0.12}px ${JP}`, '#fff', w * 0.3, 'right');
  const x = (i) => w * (0.12 + (i / (n - 1)) * 0.76); fill(g, S.main, x(0), h * 0.6, x(n - 1) - x(0), h * 0.09); fill(g, S.two, x(0), h * 0.6, (x(n - 1) - x(0)) * 0.45, h * 0.09);
  st.forEach(([jp, en], i) => { g.beginPath(); g.arc(x(i), h * 0.645, h * 0.085, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = h * 0.03; g.strokeStyle = S.main; g.stroke(); text(g, jp, x(i), h * 0.36, `700 ${h * 0.14}px ${JP}`, '#14181c', w * 0.24); text(g, en, x(i), h * 0.86, `600 ${h * 0.115}px ${EN}`, '#39424a', w * 0.25); });
};
const cloth = (a, b, c, kind) => (g, w, h, r) => {                          // moquette: repeats across a seat
  fill(g, a, 0, 0, w, h);
  if (kind) { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = (x + 0.5) * w / 4, Y = (y + 0.5) * h / 4; g.fillStyle = (x + y) % 2 ? b : c; g.beginPath(); g.moveTo(X, Y - h * 0.09); g.lineTo(X + w * 0.07, Y); g.lineTo(X, Y + h * 0.09); g.lineTo(X - w * 0.07, Y); g.fill(); g.fillStyle = a; g.beginPath(); g.arc(X, Y, w * 0.018, 0, 7); g.fill(); } }
  else for (let i = 0; i < 90; i++) { const X = r() * w, Y = r() * h, s = w * (0.02 + r() * 0.035); g.fillStyle = r() < 0.5 ? b : c; for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) { g.beginPath(); g.ellipse(X + dx, Y + dy, s, s * 0.42, 0.7, 0, 7); g.fill(); } }
  for (let i = 0; i < 5200; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.12)'; g.fillRect(r() * w, r() * h, 1, 3); }
};
const ad = (hue, big, small, kind) => (g, w, h) => {
  g.fillStyle = lin(g, 0, 0, w, h, `hsl(${hue} 80% 58%)`, `hsl(${(hue + 40) % 360} 75% 30%)`); g.fillRect(0, 0, w, h);
  if (kind === 0) { for (let i = 0; i < 5; i++) { g.fillStyle = `hsla(${hue + 170 + i * 12},80%,${72 - i * 9}%,.85)`; g.beginPath(); g.moveTo(0, h * (0.45 + i * 0.1)); g.bezierCurveTo(w * 0.3, h * (0.3 + i * 0.1), w * 0.6, h * (0.62 + i * 0.08), w, h * (0.4 + i * 0.11)); g.lineTo(w, h); g.lineTo(0, h); g.fill(); } g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(w * 0.78, h * 0.25, h * 0.13, 0, 7); g.fill(); }
  if (kind === 1) { g.fillStyle = 'rgba(255,255,255,.93)'; rr(g, w * 0.06, h * 0.16, h * 0.5, h * 0.68, h * 0.09); g.fill(); g.fillStyle = `hsl(${hue} 85% 42%)`; g.beginPath(); g.arc(w * 0.06 + h * 0.25, h * 0.5, h * 0.17, 0, 7); g.fill(); }
  text(g, big, w * 0.62, h * 0.42, `900 ${h * 0.27}px ${JP}`, '#fff', w * 0.7); text(g, small, w * 0.62, h * 0.72, `700 ${h * 0.12}px ${EN}`, '#fff', w * 0.7);
};
/* Where a train is going: [side, front]. The first is what the cars are modelled with, the rest lie elsewhere on the sheet. */
const GOING = {
  commuter: [['普通 Local   ハルステッド海岸  for Halstead Sands', '普通  ハルステッド海岸'], ['普通 Local   リトル東京  for Little Tokyo', '普通  リトル東京'], ['快速 Rapid   ハルステッド海岸  for Halstead Sands', '快速  ハルステッド海岸'], ['回送  Out of service', '回送']],
  metro: [['ベイメトロ   海岸  for Halstead Sands', '海岸  HALSTEAD SANDS'], ['ベイメトロ   北  for Kingsway North', '北  KINGSWAY NORTH']],
};
const FACE_PX = [840, 898], BOARD_PX = { commuter: [203, 108, 434, 78], metro: [186, 143, 330, 64] };      // the front's size, and its board in it: x, y, w, h
const sideOf = (fam, t) => led(t, fam === 'metro' ? '#fff0c8' : '#ffb02e', 0.5), frontOf = (fam, t) => [BOARD_PX[fam][2], BOARD_PX[fam][3], (g, w, h) => { fill(g, fam === 'metro' ? '#04060a' : '#030405', 0, 0, w, h); g.translate(-BOARD_PX[fam][0], -BOARD_PX[fam][1]); (fam === 'metro' ? boardM : boardC)(t)(g, ...FACE_PX); }];
const CELLS = {
  white: [16, 16, (g, w, h) => fill(g, '#fff', 0, 0, w, h)],
  frontC: [...FACE_PX, commuterFront], frontM: [...FACE_PX, metroFront],
  ...Object.fromEntries(Object.entries(GOING).flatMap(([fam, list]) => list.flatMap(([side, front], i) => (i ? [[`side_${fam}${i}`, [620, 78, sideOf(fam, side)]], [`front_${fam}${i}`, frontOf(fam, front)]] : [])))),
  lcdC: [560, 150, lcd('commuter')], lcdM: [560, 150, lcd('metro')],
  seatC: [256, 256, cloth('#155e56', '#7cc243', '#0c3e3a', 0)], seatM: [256, 256, cloth('#26418f', '#27c4e8', '#f0b429', 1)],
  sideC: [620, 78, sideOf('commuter', GOING.commuter[0][0])], sideM: [620, 78, sideOf('metro', GOING.metro[0][0])],
  logoC: [420, 90, (g, w, h) => { g.clearRect(0, 0, w, h); fill(g, '#dfe3e2', 0, 0, w, h); rr(g, 6, 9, 96, 72, 14, SHADE.commuter.main); text(g, 'HB', 54, 47, `900 italic 52px ${EN}`, '#fff'); text(g, 'HALSTEAD BAY RAIL', 116, 47, `800 32px ${EN}`, '#26302e', 296, 'left'); }],
  logoM: [420, 90, (g, w, h) => { fill(g, '#f3f5f8', 0, 0, w, h); g.beginPath(); g.arc(48, 45, 37, 0, 7); g.fillStyle = SHADE.metro.main; g.fill(); text(g, 'M', 48, 48, `900 50px ${EN}`, '#fff'); text(g, 'BAY METRO', 104, 47, `900 48px ${EN}`, '#14224a', 300, 'left'); }],
  numC: [300, 60, (g, w, h) => { fill(g, '#dfe3e2', 0, 0, w, h); text(g, 'クハ HB235-14', w / 2, h / 2, `700 36px ${JP}`, '#26302e', w * 0.94); }], numM: [300, 60, (g, w, h) => { fill(g, '#f3f5f8', 0, 0, w, h); text(g, 'BM 05-112', w / 2, h / 2, `800 40px ${EN}`, '#14224a', w * 0.94); }],
  warn: [120, 120, (g, w, h) => { fill(g, '#f5c400', 0, 0, w, h); g.fillStyle = '#15171a'; g.beginPath(); g.moveTo(66, 12); g.lineTo(32, 66); g.lineTo(56, 66); g.lineTo(46, 108); g.lineTo(90, 50); g.lineTo(64, 50); g.lineTo(80, 12); g.fill(); }],
  fingers: [120, 120, (g, w, h) => { fill(g, '#f7f8f8', 0, 0, w, h); g.beginPath(); g.arc(60, 48, 34, 0, 7); g.lineWidth = 9; g.strokeStyle = '#d3201f'; g.stroke(); fill(g, '#222', 55, 24, 10, 42); g.strokeStyle = '#d3201f'; g.beginPath(); g.moveTo(37, 25); g.lineTo(83, 71); g.stroke(); text(g, 'ドア注意', 60, 103, `800 24px ${JP}`, '#d3201f'); }],
  prio: [260, 90, (g, w, h) => { fill(g, '#fff', 0, 0, w, h); fill(g, '#e23a7a', 0, 0, w, 20); text(g, '優先席', w / 2, 44, `900 32px ${JP}`, '#222'); text(g, 'Priority Seat', w / 2, 74, `700 20px ${EN}`, '#444'); }],
  adA: [400, 150, ad(195, '海へ、25分。', 'HALSTEAD SANDS · BY TRAIN', 0)], adB: [400, 150, ad(14, '柚子サイダー', 'NEW · YUZU CIDER', 1)], adC: [400, 150, ad(268, '夜の音楽祭', 'BAY SOUND · FRI 20:00', 1)], adD: [400, 150, ad(150, '山と湯。', 'WEEKEND RAIL PASS', 0)],
  grille: [256, 128, (g, w, h) => { fill(g, '#fff', 0, 0, w, h); for (let y = 4; y < h; y += 8) { fill(g, '#4b5054', 0, y, w, 4); fill(g, '#d5d9da', 0, y + 4, w, 1); } }],
  louvre: [256, 128, (g, w, h) => { fill(g, '#c9cecf', 0, 0, w, h); for (let y = 4; y < h; y += 16) { g.fillStyle = lin(g, 0, y, 0, y + 12, '#6f777b', '#b9bfc1', '#eef0f0'); g.fillRect(0, y, w, 11); } }],
  fan: [160, 160, (g, w, h) => { fill(g, '#c9cdce', 0, 0, w, h); g.fillStyle = '#23272a'; g.beginPath(); g.arc(80, 80, 72, 0, 7); g.fill(); g.strokeStyle = '#8c9396'; g.lineWidth = 3; for (let r = 14; r < 74; r += 10) { g.beginPath(); g.arc(80, 80, r, 0, 7); g.stroke(); } for (let i = 0; i < 6; i++) { g.save(); g.translate(80, 80); g.rotate(i * Math.PI / 3); fill(g, '#9aa1a4', -2, 0, 4, 72); g.restore(); } }],
  floorC: [256, 256, (g, w, h, r) => floor(g, w, h, r, '#a9aeb0')], floorM: [256, 256, (g, w, h, r) => floor(g, w, h, r, '#8d99a8')],
  aisle: [1024, 64, (g, w, h) => { g.fillStyle = lin(g, 0, 0, 0, h, '#ffffff', '#c7c2b8', '#ffffff'); g.fillRect(0, 0, w, h); }],
};
function floor(g, w, h, r, c) { fill(g, c, 0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = r(); g.fillStyle = v < 0.4 ? 'rgba(255,255,255,.35)' : v < 0.8 ? 'rgba(30,36,40,.3)' : 'rgba(120,90,60,.25)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } g.strokeStyle = 'rgba(40,40,40,.18)'; for (let i = 0; i < 14; i++) { g.lineWidth = 1 + r(); g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + 40 * (r() - 0.5), y + 20, x + 90 * (r() - 0.5), y + 50 * (r() - 0.5)); g.stroke(); } }

/** Pack drawings into one texture: `cell(name)` gives uvs (pure, node can build geometry), `map()` paints on first use. */
export function makeSheet(cells, SIZE = 2048) {
  const AT = {}, PAD = 6; let used = 0, tex = null;
  { let x = 0, y = 0, row = 0; for (const [k, [w, h]] of Object.entries(cells).sort((a, b) => b[1][1] - a[1][1])) { if (x + w + PAD * 2 > SIZE) { x = 0; y += row; row = 0; } AT[k] = [x + PAD, y + PAD, w, h]; x += w + PAD * 2; row = Math.max(row, h + PAD * 2); } used = y + row; }
  return {
    room: SIZE - used,
    corner: (n) => [AT[n][0] / SIZE, 1 - AT[n][1] / SIZE],                                      // top left, in uv
    cell: (n) => { const r = AT[n]; if (!r) throw new Error(`no cell ${n}`); return [(r[0] + 0.5) / SIZE, 1 - (r[1] + r[3] - 0.5) / SIZE, (r[0] + r[2] - 0.5) / SIZE, 1 - (r[1] + 0.5) / SIZE]; },
    map() {
      if (tex) return tex;
      const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'); fill(g, '#808080', 0, 0, SIZE, SIZE);
      for (const [k, [w, h, draw]] of Object.entries(cells)) { const [x, y] = AT[k]; const q = document.createElement('canvas'); q.width = w; q.height = h; draw(q.getContext('2d'), w, h, mulberry32(k.length * 977 + w)); g.drawImage(q, x - PAD, y - PAD, w + 2 * PAD, h + 2 * PAD); g.drawImage(q, x, y); }
      tex = toTex(c); tex.anisotropy = 8; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true; return tex;
    },
    drop() { tex?.dispose(); tex = null; },
  };
}
const CARS = makeSheet(CELLS, SIZE), sheet = CARS.map;
export const cell = CARS.cell, sheetRoom = () => CARS.room;
/** What a train's boards say: which of GOING, by where it is heading (`dir` 1 is to the sea). `boardOf` is for the material: how far to move the side's and the front's picture on the sheet, and where the front's board lies. */
export const goingOf = (id, dir) => (id === 'through' ? 2 : 0) + (dir < 0 ? 1 : 0);
export const goingText = (family, i) => GOING[family][i];
const BOARDS = {};
export function boardOf(family, i) {
  return (BOARDS[family + i] ??= (() => {
    const [c, f] = family === 'metro' ? ['sideM', 'frontM'] : ['sideC', 'frontC'], [x, y, w, h] = BOARD_PX[family].map((v) => v / SIZE), [fx, fy] = CARS.corner(f), at = new THREE.Vector4(fx + x, fy - y - h, fx + x + w, fy - y);
    if (!i) return { move: new THREE.Vector4(), at }; const [a, b] = CARS.corner(c), [p, q] = CARS.corner(`side_${family}${i}`), [u, v] = CARS.corner(`front_${family}${i}`);
    return { move: new THREE.Vector4(p - a, q - b, u - at.x, v - at.w), at };
  })());
}
let GRAIN = null;
/** Tiling detail: r fine grain, g soft blotches, b streaks. */
export function grain() {
  if (GRAIN) return GRAIN;
  const S = 256, r = mulberry32(4711), d = new Uint8Array(S * S * 4), lat = (n) => Array.from({ length: n * n }, r), nets = [8, 16, 32, 64].map((n) => [n, lat(n)]), line = Array.from({ length: S }, r);
  const smooth = (t) => t * t * (3 - 2 * t), at = ([n, a], x, y) => { const X = (x / S) * n, Y = (y / S) * n, i = X | 0, j = Y | 0, u = smooth(X - i), v = smooth(Y - j), q = (p, s) => a[((s % n) * n) + (p % n)]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4, b = at(nets[0], x, y) * 0.5 + at(nets[1], x, y) * 0.27 + at(nets[2], x, y) * 0.15 + at(nets[3], x, y) * 0.08; d[k] = r() * 255; d[k + 1] = b * 255; d[k + 2] = (line[x] * 0.6 + at(nets[2], x, (y >> 3)) * 0.4) * 255; d[k + 3] = 255; }
  GRAIN = new THREE.DataTexture(d, S, S); GRAIN.wrapS = GRAIN.wrapT = THREE.RepeatWrapping; GRAIN.magFilter = THREE.LinearFilter; GRAIN.minFilter = THREE.LinearMipmapLinearFilter; GRAIN.generateMipmaps = true; GRAIN.anisotropy = 4; GRAIN.needsUpdate = true; return GRAIN;
}
export function dropLook() { CARS.drop(); GRAIN?.dispose(); GRAIN = null; }

/* Per object, off userData: doors (Vector2), lamps (-1 tail, 0 off, 1 head), under (0 street .. 1 tunnel), board (boardOf). */
const NIL = new THREE.Vector2(), NIL4 = new THREE.Vector4();
const per = () => ({ doors: uniform(new THREE.Vector2()).onObjectUpdate(({ object }) => object.userData.doors ?? NIL), lamps: uniform(0).onObjectUpdate(({ object }) => object.userData.lamps ?? 0), under: uniform(0).onObjectUpdate(({ object }) => object.userData.under ?? 0), move: uniform(new THREE.Vector4()).onObjectUpdate(({ object }) => object.userData.board?.move ?? NIL4), board: uniform(new THREE.Vector4()).onObjectUpdate(({ object }) => object.userData.board?.at ?? NIL4) });
const is = (k, n) => step(abs(k.sub(n)), 0.5);

export function carMaterial() {
  const m = new MeshStandardNodeMaterial({ envMapIntensity: 1 }), U = per(), fx = attribute('fx', 'vec4'), k = fx.w, P = positionGeometry, N = normalGeometry;
  const flat = abs(N.y).greaterThan(0.75), side = select(flat, P.xz, select(abs(N.x).greaterThan(0.75), P.zy, P.xy));
  const gr = texture(grain(), side.mul(vec2(0.35, 7))), blot = texture(grain(), side.mul(0.31)).g, streak = texture(grain(), vec2(side.x.mul(0.45), side.y.mul(0.06))).b, fine = texture(grain(), side.mul(3.1)).r;
  const steel = max(is(k, KIND.steel), is(k, KIND.ribbed)), paint = is(k, KIND.paint), nose = is(k, KIND.nose), out = clamp(steel.add(paint).add(nose), 0, 1), inside = max(is(k, KIND.inside), is(k, KIND.cloth));
  /* The destination boards: the same picture for every car, looked up further along the sheet. */
  const at = uv(), onBoard = nose.mul(step(U.board.x, at.x)).mul(step(at.x, U.board.z)).mul(step(U.board.y, at.y)).mul(step(at.y, U.board.w)), to = at.add(U.move.xy.mul(is(k, KIND.sign))).add(U.move.zw.mul(onBoard));
  const tex = texture(sheet(), to).grad(dFdx(at), dFdy(at)).rgb, luma = dot(tex, vec3(0.33));
  let col = attribute('color', 'vec3').mul(tex);
  /* Road dirt: thrown up from the wheels, run down from the roof edge and the sills. */
  const low = smoothstep(1.55, 0.85, P.y), dirt = clamp(low.mul(blot.mul(0.9).add(0.25)).add(smoothstep(0.52, 0.85, streak).mul(0.2)).add(smoothstep(3.25, 3.6, P.y).mul(0.4).mul(blot.add(0.4))), 0, 0.72).mul(out).mul(nose.mul(-0.55).add(1));
  col = mix(col.mul(steel.mul(gr.r.sub(0.5)).mul(0.1).add(1)), vec3(0.085, 0.07, 0.055), dirt.mul(0.62));
  const cl = is(k, KIND.cloth); col = col.mul(cl.mul(fine.sub(0.5)).mul(0.3).add(1));
  const lamp = select(k.sub(KIND.head).abs().lessThan(0.5), smoothstep(0.2, 0.6, U.lamps).mul(9).add(0.04), select(k.sub(KIND.tail).abs().lessThan(0.5), smoothstep(-0.2, -0.6, U.lamps).mul(3.4).add(0.05), fx.x));
  /* The saloon carries its own light: tubes in the ceiling, falling off to the floor. */
  const lit = N.y.mul(0.17).add(0.5).mul(smoothstep(0.9, 2.5, P.y).mul(0.4).add(0.6)).mul(smoothstep(1.42, 1.0, abs(P.z)).mul(0.22).add(0.78)).mul(smoothstep(1.1, 1.24, P.y).mul(0.35).add(0.65).max(step(0.9, N.y)));
  /* and the polished floor shows them */
  const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz, view = normalize(P.sub(eye)), hitZ = P.z.add(view.z.mul(float(1.95).div(max(view.y.negate(), 0.04)))), tubes = smoothstep(0.24, 0.05, abs(abs(hitZ).sub(0.63))).mul(step(0.9, N.y)).mul(step(P.y, 1.13)).mul(inside).mul(pow(clamp(view.y.negate(), 0, 1).oneMinus(), 2).mul(0.5).add(0.06)).mul(blot.mul(0.8).add(0.5));
  const tunnel = N.y.mul(0.1).add(0.2).add(smoothstep(2.0, 4.2, P.y).mul(0.1));
  m.colorNode = col.mul(U.under.oneMinus()).mul(inside.mul(-0.55).add(1));
  m.emissiveNode = col.mul(lamp.add(inside.mul(lit)).add(U.under.mul(inside.oneMinus()).mul(tunnel))).add(tubes);
  m.roughnessNode = clamp(fx.y.add(steel.mul(gr.r.sub(0.5)).mul(0.22)).add(dirt.mul(0.5)).sub(nose.mul(smoothstep(0.1, 0.02, luma)).mul(0.3)), 0.04, 1);
  m.metalnessNode = fx.z.mul(dirt.mul(0.8).oneMinus()).mul(U.under.mul(0.9).oneMinus());
  /* Pressed beads along the lower panels, and the ripple every thin sheet has. */
  const bead = sin(P.y.mul(105)).mul(is(k, KIND.ribbed)).mul(smoothstep(0.02, 0.006, fwidth(P.y))).mul(0.34), up = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz;
  m.normalNode = normalize(normalView.add(up.mul(bead.add(out.mul(blot.sub(0.5)).mul(0.035)).add(steel.mul(gr.r.sub(0.5)).mul(0.03)))));
  m.positionNode = positionLocal.add(vec3(dot(attribute('slide', 'vec2'), U.doors), 0, 0));
  m.name = 'rail_car'; return m;
}
/** Tinted panes. Outside they are mostly sky; the lit saloon shows through. */
export function paneMaterial() {
  const m = new MeshStandardNodeMaterial({ roughness: 0.04, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.5 }), U = per();
  const v = normalize(cameraPosition.sub(positionWorld)), f = pow(clamp(dot(v, normalWorld), 0, 1).oneMinus(), 4);
  m.colorNode = vec3(0.018, 0.03, 0.032); m.opacityNode = clamp(f.mul(0.45).add(0.5), 0, 0.94);
  m.positionNode = positionLocal.add(vec3(dot(attribute('slide', 'vec2'), U.doors), 0, 0));
  m.name = 'rail_pane'; return m;
}
