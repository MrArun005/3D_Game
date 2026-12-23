import { cv, toTex } from './textures.js';
import { mulberry32 } from '../core/rng.js';

/**
 * What stands behind Little Tokyo's (and Regent Street's) shop windows, and the
 * things that hang on its walls: one 2048 x 3072 atlas, painted at boot, that
 * tokyoFacadeMaterial reads. No mesh of its own and no draw.
 *
 *   FRONT  8 cells of 1024 x 512, two a row     what stands near the glass, on
 *                                               nothing (alpha): counters, stools,
 *                                               rails of clothes, people
 *   BACK   8 cells of 512 x 256, four a row     the back wall of the same shop
 *   WALL   2048 x 512, WALL_ART rectangles      doors, meters, shutters, menus
 *
 * A room cell is ROOM_W x ROOM_H metres. The shader (tokyo.js, SURF.DISPLAY)
 * puts the BACK cell at the end of a box behind the pane and the FRONT cell on
 * a plane between, so the two slide over each other as you walk past.
 *
 * Names on things are general words or made up. No brand of anybody's.
 */
export const ATLAS_W = 2048, ATLAS_H = 3072;
export const ROOM_W = 6, ROOM_H = 3;
export const ROOMS = ['ramen', 'books', 'konbini', 'clothes', 'pachinko', 'pharmacy', 'cafe', 'izakaya'];
const FW = 1024, FH = 512, BW = 512, BH = 256, BACK_Y = 2048, WALL_Y = 2560;

/** WALL region rectangles [x, y, w, h] in atlas pixels, about 170 px a metre. */
export const WALL_ART = {
  doorWood:  [0, 2560, 190, 376],      doorSteel: [196, 2560, 170, 376],
  doorGlass: [372, 2560, 190, 376],    vendA:     [568, 2560, 176, 316],
  vendB:     [750, 2560, 176, 316],    shutterA:  [932, 2560, 440, 400],
  shutterB:  [1378, 2560, 440, 400],   meters:    [1824, 2560, 104, 316],
  vent:      [1934, 2560, 112, 210],
  norenRed:  [0, 2942, 372, 124],      norenBlue: [378, 2942, 372, 124],
  menu:      [756, 2882, 170, 184],    posters:   [932, 2966, 200, 104],
  aircon:    [1138, 2966, 150, 104],   window:    [1294, 2966, 150, 104],
  boxes:     [1450, 2966, 160, 104],   menuWide:  [1616, 2966, 330, 104],
};

/** The 0..1 `r` that display() takes for a given room: the shader reads room and variant back out of it. Pure. */
export const roomSeed = (room, variant = 0) => ((typeof room === 'string' ? ROOMS.indexOf(room) : room) * 8 + (variant & 7) + 0.5) / 64;
/** The room a pane seeded with `r` shows in its first unit. */
export const roomOf = (r) => ROOMS[Math.floor(Math.max(0, Math.min(0.9999, r)) * 8)];
/** How many shops the shader cuts a front of `w` metres into, and which one stands `frac` (0..1) along it. The same sums as behindGlass (tokyo.js). */
export const unitsIn = (w) => Math.max(1, Math.floor(w / 5.2 + 0.5));
export const roomAt = (r, w, frac) => { const n = unitsIn(w); return ROOMS[(Math.floor(Math.max(0, Math.min(0.9999, r)) * 8) + Math.min(n - 1, Math.max(0, Math.floor(frac * n))) * 3) % 8]; };
/** The fascia (tokyoSigns.js, h tiles) that says what is in the window. */
export const ROOM_SIGN = { ramen: 2, books: 17, konbini: 11, clothes: 16, pachinko: 6, pharmacy: 5, cafe: 12, izakaya: 3 };
/** (u0, v0, u1, v1) of a WALL picture; canvas y runs down, v up. A pixel in, so the mips do not bleed. */
export function wallUV(name) {
  const [x, y, w, h] = WALL_ART[name];
  return [(x + 1) / ATLAS_W, 1 - (y + h - 1) / ATLAS_H, (x + w - 1) / ATLAS_W, 1 - (y + 1) / ATLAS_H];
}
/** (u0, v0) of a room's FRONT and BACK cell: the shader does the same sum. */
export const frontCell = (i) => [(i % 2) * FW / ATLAS_W, 1 - (Math.floor(i / 2) + 1) * FH / ATLAS_H];
export const backCell = (i) => [(i % 4) * BW / ATLAS_W, 1 - (BACK_Y + (Math.floor(i / 4) + 1) * BH) / ATLAS_H];
export const CELL = { front: [FW / ATLAS_W, FH / ATLAS_H], back: [BW / ATLAS_W, BH / ATLAS_H] };

/* ---------------------------------------------------------------- the brush */
const JP = '"Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", YuGothic, Meiryo, "Noto Sans JP", "Noto Sans CJK JP", sans-serif';
let g, rnd;
const pick = (a) => a[Math.floor(rnd() * a.length)], R = (a, b) => a + (b - a) * rnd();
const box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const grad = (x, y, w, h, a, b, across = false) => { const q = across ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); };
const oval = (c, x, y, rx, ry = rx) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
const round = (c, x, y, w, h, r) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fill(); };
const text = (t, x, y, s, c, w = 900) => { g.font = `${w} ${s}px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y); };
const down = (t, x, y, s, c) => [...t].forEach((ch, i) => text(ch === 'ー' ? '｜' : ch, x, y + s * 1.08 * (i + 0.5), s, c));
const glow = (x, y, r, c, a = 0.5) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; };
/** Round things look round: a light edge and a dark one over what is there. */
const shadeX = (x, y, w, h, k = 0.35) => { const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, `rgba(0,0,0,${k})`); q.addColorStop(0.3, `rgba(255,255,255,${k * 0.5})`); q.addColorStop(1, `rgba(0,0,0,${k * 1.2})`); g.fillStyle = q; g.fillRect(x, y, w, h); };

const SKIN = ['#e6b48c', '#d9a075', '#c98f66'], HAIR = ['#17130f', '#2a1d14', '#3d2a1b', '#101014'], CLOTH = ['#2c3748', '#7c2f2c', '#d8d2c2', '#3f5a48', '#54436a', '#b98a3a', '#1f2126', '#8fa3b3'];
/** A person from the waist up (or whole), seen from behind or in front: head at (x, y), `s` the head's height in px. */
function person(x, y, s, { back = true, coat = pick(CLOTH), hair = pick(HAIR), legs = 0, arm = 0 } = {}) {
  const w = s * 1.95;
  if (legs) { box('#23262e', x - w * 0.27, y + s * 3.2, w * 0.24, legs); box('#1c1e25', x + w * 0.03, y + s * 3.2, w * 0.24, legs); box('#141416', x - w * 0.31, y + s * 3.2 + legs - s * 0.2, w * 0.3, s * 0.22); box('#141416', x + w * 0.03, y + s * 3.2 + legs - s * 0.2, w * 0.3, s * 0.22); }
  // shoulders, sleeves and a waist: a body, not a barrel
  const X = (k) => x + w * k, Y = (k) => y + s * k;
  g.fillStyle = coat; g.beginPath(); g.moveTo(X(-0.12), Y(0.62)); g.quadraticCurveTo(X(-0.47), Y(0.7), X(-0.5), Y(1.15)); g.lineTo(X(-0.56), Y(2.5)); g.lineTo(X(-0.4), Y(2.6)); g.lineTo(X(-0.36), Y(1.9)); g.lineTo(X(-0.35), Y(3.45));
  g.lineTo(X(0.35), Y(3.45)); g.lineTo(X(0.36), Y(1.9)); g.lineTo(X(0.4), Y(2.6)); g.lineTo(X(0.56), Y(2.5)); g.lineTo(X(0.5), Y(1.15)); g.quadraticCurveTo(X(0.47), Y(0.7), X(0.12), Y(0.62)); g.closePath(); g.fill();
  g.save(); g.clip(); shadeX(X(-0.56), Y(0.6), w * 1.12, s * 2.9, 0.3); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = s * 0.05;
  for (const k of [-1, 1]) { g.beginPath(); g.moveTo(X(0.36 * k), Y(1.25)); g.lineTo(X(0.36 * k), Y(2.6)); g.stroke(); g.beginPath(); g.moveTo(X(0.1 * k), Y(3.4)); g.quadraticCurveTo(X(0.2 * k), Y(2.6), X(0.3 * k), Y(2.3)); g.stroke(); }
  g.restore();
  if (arm) { g.lineWidth = s * 0.4; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = coat; g.beginPath(); g.moveTo(x + arm * w * 0.42, y + s * 1.2); g.lineTo(x + arm * w * 0.6, y + s * 2.05); g.lineTo(x + arm * w * 0.24, y + s * 2.1); g.stroke(); oval(pick(SKIN), x + arm * w * 0.18, y + s * 2.1, s * 0.16); }
  const sk = pick(SKIN);
  box(sk, x - s * 0.17, y + s * 0.4, s * 0.34, s * 0.42);
  oval(sk, x, y, s * 0.38, s * 0.5);
  if (back) oval(hair, x, y - s * 0.07, s * 0.43, s * 0.5);
  else { oval(hair, x, y - s * 0.25, s * 0.42, s * 0.3); box(hair, x - s * 0.42, y - s * 0.25, s * 0.1, s * 0.4); box(hair, x + s * 0.32, y - s * 0.25, s * 0.1, s * 0.4); oval('#2a2019', x - s * 0.15, y + s * 0.02, s * 0.045); oval('#2a2019', x + s * 0.15, y + s * 0.02, s * 0.045); box('#a8604c', x - s * 0.09, y + s * 0.25, s * 0.18, s * 0.035); }
}
const bottle = (x, y, w, h, c, cap = '#e8e4da', label = '#f2efe4') => { round(c, x, y - h * 0.68, w, h * 0.68, w * 0.2); box(c, x + w * 0.32, y - h, w * 0.36, h * 0.4); box(cap, x + w * 0.29, y - h, w * 0.42, h * 0.09); box(label, x + w * 0.04, y - h * 0.46, w * 0.92, h * 0.24); shadeX(x, y - h * 0.68, w, h * 0.68, 0.32); };
const DRINK = ['#1f8a4c', '#b5271f', '#d98d1a', '#2f6fb8', '#5b3420', '#dfe8ec', '#7fae35', '#11151a'];
const wood = (x, y, w, h, a = '#6b4527', b = '#4c2f1a') => { grad(x, y, w, h, a, b); g.globalAlpha = 0.16; for (let i = 0; i < h; i += 3) box(rnd() < 0.5 ? '#000' : '#d9a871', x, y + i, w, R(0.6, 1.6)); g.globalAlpha = 1; };
const planks = (x, y, w, h, n, a, b) => { box('#20140b', x, y, w, h); for (let i = 0; i < n; i++) { wood(x + (w * i) / n, y, w / n - 1.5, h, a, b); } };
/** A folded or packed box of something: face, band of colour, a mark. */
const pack = (x, y, w, h, c, ink = '#fff') => { round(c, x, y - h, w, h, 1.5); box(ink, x + w * 0.14, y - h * 0.72, w * 0.72, h * 0.2); g.globalAlpha = 0.55; box(ink, x + w * 0.2, y - h * 0.4, w * 0.45, h * 0.08); g.globalAlpha = 1; box('rgba(255,255,255,.22)', x, y - h, w, 1.5); box('rgba(0,0,0,.28)', x + w - 1.5, y - h, 1.5, h); };
const PACK = ['#d8352b', '#f0b81f', '#2a7fc0', '#2f9a57', '#f3efe4', '#e77a22', '#7a4a9c', '#e9608d', '#39b0b4', '#7b4a2a'];
const card = (t, x, y, w, h, bg, ink, s = h * 0.62) => { box(bg, x, y, w, h); text(t, x + w / 2, y + h / 2 + 1, s, ink); };
/** Hanging garment, shoulder line at (x, y). */
function garment(x, y, w, h, c, long = true) {
  g.strokeStyle = '#8b8f93'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - h * 0.13); g.lineTo(x - w * 0.4, y); g.lineTo(x + w * 0.4, y); g.closePath(); g.stroke();
  poly(c, [x - w * 0.16, y - 2], [x + w * 0.16, y - 2], [x + w * 0.5, y + h * 0.1], [x + w * 0.62, y + h * (long ? 0.7 : 0.34)], [x + w * 0.42, y + h * (long ? 0.72 : 0.36)], [x + w * 0.36, y + h * 0.3], [x + w * 0.4, y + h], [x - w * 0.4, y + h], [x - w * 0.36, y + h * 0.3], [x - w * 0.42, y + h * (long ? 0.72 : 0.36)], [x - w * 0.62, y + h * (long ? 0.7 : 0.34)], [x - w * 0.5, y + h * 0.1]);
  g.globalAlpha = 0.25; for (const k of [-0.2, 0.05, 0.24]) box('#000', x + w * k, y + h * 0.3, 2, h * 0.68); g.globalAlpha = 1;
}
const stool = (x, y, h, seat = '#9c2f28') => { box('#6f7478', x - 4, y - h, 8, h); oval('#55595c', x, y - 3, 26, 6); g.strokeStyle = '#8b9094'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y - h * 0.35, 18, 5, 0, 0, 7); g.stroke(); round(seat, x - 30, y - h - 12, 60, 15, 7); box('rgba(255,255,255,.25)', x - 24, y - h - 11, 48, 3); };
/** A lit floor strip along the foot of a BACK cell: the shader takes the floor's colour from it. */
const foot = (c) => box(c, 0, BH - 12, BW, 12);

/* ------------------------------------------------- the back walls (512 x 256) */
const BACKS = [
  () => {   // ramen: the kitchen behind its counter
    planks(0, 0, BW, BH, 22, '#8a5a32', '#6b4426'); box('#c9c6bc', 0, 96, BW, 74);
    for (let y = 96; y < 170; y += 12) for (let x = (y / 12) % 2 * 8; x < BW; x += 16) { box('#e2dfd4', x, y, 15, 11); }
    grad(120, 62, 190, 40, '#a7acb0', '#6c7175'); box('#4b5054', 120, 100, 190, 5);                       // the hood
    for (const [x, s] of [[150, 22], [205, 27], [262, 22]]) { box('#8d9296', x - s, 142, 2 * s, 30); box('#c3c8cb', x - s, 142, 2 * s, 4); glow(x, 128, 34, '#fff', 0.35); }   // stock pots, steam
    for (let i = 0; i < 17; i++) { const x = 8 + i * 30; if (x > 108 && x < 312) continue; box('#f2e8cc', x, 20, 20, 66); down(pick(['味噌', '醤油', '塩味', '餃子', '炒飯', '特製', '大盛', '冷麺']), x + 10, 26, 15, '#7a1812'); box('#c22a1e', x + 4, 66, 12, 12); }
    box('#5a3a20', 330, 122, 170, 5); for (let i = 0; i < 9; i++) { oval('#f0ece0', 345 + i * 18, 117, 8, 5); oval('#b9241c', 345 + i * 18, 115, 8, 2); }
    for (let i = 0; i < 8; i++) bottle(10 + i * 12, 168, 9, 34, pick(DRINK));
    person(228, 108, 25, { back: false, coat: '#f1efe8', hair: '#f1efe8' }); box('#c22a1e', 217, 95, 22, 5);
    wood(0, 172, BW, 84, '#4a2e1a', '#2c1b10'); foot('#5e5348');
  },
  () => {   // books: shelves to the ceiling, five boards, every spine its own
    box('#4a3a2a', 0, 0, BW, BH);
    for (let k = 0; k < 5; k++) {
      const y1 = 48 + k * 48;
      for (let x = 2; x < BW - 6;) {
        if (rnd() < 0.06) { const w = 24; box(pick(PACK), x, y1 - 36, w, 34); box('#fff', x + 4, y1 - 31, w - 8, 7); oval(pick(PACK), x + w / 2, y1 - 13, 7); x += w + 2; continue; }   // one face out
        const w = R(3.4, 8), h = R(26, 38), c = pick(['#8c2f2a', '#2d4a70', '#d9cfb4', '#3d6a4b', '#c79a3b', '#e9e5da', '#5a4066', '#222831', '#b9643b', '#7f99ad']);
        box(c, x, y1 - h - 2, w - 0.7, h); box('rgba(255,255,255,.5)', x + w * 0.25, y1 - h + 4, w * 0.4, h * 0.3); x += w;
      }
      box('#7a5c3c', 0, y1 - 2, BW, 5); box('#2a2018', 0, y1 + 3, BW, 5);
    }
    for (let i = 0; i < 4; i++) { box('#8a6a46', i * 128, 0, 6, BH); card(pick(['文庫', '漫画', '新刊', '雑誌', '写真', '旅']), i * 128 + 44, 1, 46, 13, '#1f4a3a', '#f4efdf', 10); }
    foot('#8b7a62');
  },
  () => {   // konbini: the wall of fridges
    box('#e9edf0', 0, 0, BW, BH); box('#1f8a5c', 0, 14, BW, 10); box('#f08a1d', 0, 24, BW, 5);
    text('飲み物', 90, 7, 11, '#2b5a48'); text('お弁当', 340, 7, 11, '#2b5a48');
    for (let d = 0; d < 6; d++) {
      const x = 4 + d * 85; box('#aab2b8', x, 34, 81, 206); grad(x + 4, 38, 73, 198, '#f6fbff', '#cfdde6');
      for (let k = 0; k < 5; k++) {
        const y = 76 + k * 39;
        for (let i = 0; i < 7; i++) { const c = DRINK[(d * 3 + k * 2 + (i >> 1)) % DRINK.length]; bottle(x + 6 + i * 10, y, 8.4, d % 2 ? 24 : 31, c); }
        box('#9aa3a9', x + 4, y, 73, 2.5); box('#fff', x + 4, y + 2.5, 73, 4); for (let i = 0; i < 6; i++) box('#d8352b', x + 8 + i * 12, y + 3.2, 6, 2.6);
      }
      box('rgba(255,255,255,.35)', x + 60, 38, 7, 198); box('#5d666c', x + 74, 100, 3, 60);
    }
    foot('#c9ccca');
  },
  () => {   // clothes: a pale wall, a long rail, folded shelves, a mirror
    grad(0, 0, BW, BH, '#e4ddcf', '#c8bfae'); box('#6d5a45', 0, 60, 330, 4);
    for (let i = 0; i < 22; i++) garment(14 + i * 14.4, 70, 17, R(74, 116), pick(['#2b3447', '#c8b79a', '#7a3b34', '#e8e4da', '#4c5b4a', '#8a8d92', '#1e1f24', '#b77a3e', '#94a9bb']));
    for (let k = 0; k < 4; k++) { box('#8b6f50', 344, 74 + k * 40, 106, 5); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) box(pick(['#33415c', '#d9d2c1', '#8c4038', '#5b6b52', '#b8bcc0', '#22252b']), 348 + i * 26, 68 + k * 40 - j * 6, 22, 5); }
    box('#5d4a36', 462, 60, 44, 170); grad(466, 64, 36, 162, '#b9c6cc', '#7d8a90');
    text('古着', 170, 28, 26, '#4a3a2a'); foot('#a48a68');
  },
  () => {   // pachinko: a wall of machines, every one lit
    grad(0, 0, BW, BH, '#3a1040', '#160a24'); for (let i = 0; i < 26; i++) oval(pick(['#ff4fa0', '#ffd23c', '#4fd8ff']), 10 + i * 20, 9, 4);
    text('大当り', 128, 30, 24, '#ffe04a'); text('777', 384, 30, 27, '#ff5a4a');
    for (let i = 0; i < 9; i++) {
      const x = 3 + i * 57; round('#c9b26a', x, 50, 52, 130, 6); box(pick(['#b01838', '#1c3f9c', '#5a1f86', '#0d7a62']), x + 4, 55, 44, 88);
      oval('#0c1226', x + 26, 98, 19, 31); box(pick(['#57e0ff', '#ff7ad0', '#ffe45c', '#8bff9a']), x + 15, 82, 22, 17); text(pick(['7', '3', '★']), x + 26, 91, 14, '#fff');
      for (let k = 0; k < 16; k++) oval('#e8edf2', x + R(11, 41), R(104, 126), 1); for (const q of [59, 132]) for (let k = 0; k < 5; k++) oval('#fff3a8', x + 9 + k * 8.6, q, 2.2);
      box('#e6e2d8', x + 6, 146, 40, 10); oval('#d8352b', x + 40, 168, 6); box('#24262c', x + 6, 160, 26, 12); glow(x + 26, 95, 36, '#8fb8ff', 0.35);
    }
    box('#2a1a30', 0, 180, BW, 76); foot('#7a2f3c');
  },
  () => {   // pharmacy: white shelves of small boxes, a green cross, the counter
    box('#f4f6f4', 0, 0, BW, BH); box('#0f8f58', 0, 0, BW, 26); text('処方せん', 100, 13, 17, '#fff'); text('くすり', 300, 13, 17, '#fff'); box('#fff', 440, 9, 24, 8); box('#fff', 448, 1, 8, 24);
    for (let k = 0; k < 5; k++) {
      const y = 66 + k * 38;
      for (let x = 4; x < BW - 14;) { const w = R(9, 19), h = R(15, 27), n = 1 + Math.floor(rnd() * 3), c = pick(['#ffffff', '#e94f6b', '#2a9bd0', '#f3c62c', '#5cb85c', '#f7f1e2', '#8a6fd0', '#ef8b3a']); for (let i = 0; i < n && x < BW - 14; i++, x += w + 1) pack(x, y, w, h, c, c === '#ffffff' || c === '#f7f1e2' ? '#2a6fb0' : '#fff'); }
      box('#c8cfd2', 0, y, BW, 3); box('#ffe03a', 0, y + 3, BW, 5); for (let i = 0; i < 20; i++) box('#d8352b', 6 + i * 26, y + 4, 12, 3);
    }
    foot('#d6dad8');
  },
  () => {   // cafe: a brick wall, a chalk board, the machine on its bar
    box('#7b4a38', 0, 0, BW, BH); for (let y = 0; y < BH; y += 9) for (let x = (y / 9) % 2 * 12 - 12; x < BW; x += 24) box(pick(['#8f5642', '#a0634c', '#83503e', '#96604e']), x, y, 22.5, 7.6);
    box('#3a2a1c', 116, 34, 176, 92); box('#20302a', 121, 39, 166, 82); text('珈琲と甘いもの', 204, 54, 16, '#efe9da', 700); for (let i = 0; i < 4; i++) { box('#cfd4c6', 134, 70 + i * 12, R(50, 74), 3); text(`¥${pick([420, 480, 550, 620])}`, 256, 72 + i * 12, 10, '#ffd77a', 700); }
    for (const y of [70, 108]) { box('#4b3322', 316, y, 184, 6); for (let i = 0; i < 12; i++) { const c = pick(['#e9e2d2', '#6d3b22', '#33594e', '#b98347']); round(c, 320 + i * 15, y - 19, 11, 19, 3); } }
    wood(0, 168, BW, 88, '#6a4527', '#3f2817'); box('#d9cbb0', 0, 160, BW, 9);
    grad(28, 118, 76, 42, '#dfe3e5', '#8c9296'); box('#22262a', 34, 138, 64, 16); oval('#c22a1e', 40, 128, 4); glow(66, 120, 26, '#fff', 0.4);
    person(196, 118, 24, { back: false, coat: '#2f3a34' }); foot('#7d6248');
  },
  () => {   // izakaya: sake bottles lit from behind, paper slips, lanterns
    planks(0, 0, BW, BH, 18, '#54341d', '#38220f');
    for (const y of [72, 128]) { grad(8, y - 50, 330, 50, '#f3b257', '#c97a2a'); for (let i = 0; i < 24; i++) bottle(13 + i * 13.5, y, 10.5, R(38, 46), pick(['#3d2513', '#1f4a2c', '#14181d', '#5b3a1c', '#d8e6df', '#274a6a']), pick(['#d8b23a', '#c22a1e', '#ece7da'])); box('#2a190c', 4, y, 338, 6); }
    for (let i = 0; i < 9; i++) { box('#f2e6c4', 356 + i * 17, 30, 13, 74); down(pick(['焼鳥', '枝豆', '刺身', '冷奴', '串揚', '熱燗', '生酒']), 362.5 + i * 17, 38, 11, '#33201a'); }
    for (const x of [380, 430, 480]) { round('#d5301f', x - 14, 116, 28, 36, 12); for (let k = 0; k < 5; k++) box('rgba(0,0,0,.22)', x - 14, 121 + k * 6, 28, 1.5); text('酒', x, 134, 15, '#1d0f0a'); glow(x, 134, 34, '#ff7a3a', 0.45); }
    person(118, 146, 24, { back: false, coat: '#23304a' }); box('#e8e4da', 106, 133, 24, 5);
    wood(0, 176, BW, 80, '#63401f', '#2f1c0d'); foot('#4f4034');
  },
];

/* ------------------------------------- what stands near the glass (1024 x 512) */
const FY = 498;   // the floor line
const FRONTS = [
  () => {   // ramen: the counter, the bowls on it, people on stools with their backs to you
    for (let i = 0; i < 5; i++) stool(150 + i * 178, FY, 116, '#a8332b');
    wood(0, 300, FW, 26, '#c08a52', '#8f5f34'); planks(0, 326, FW, 120, 30, '#7d5130', '#5b3920'); box('#2a1a0f', 0, 446, FW, 12);
    for (const x of [90, 268, 446, 802]) { oval('#1d1a18', x, 292, 34, 12); box('#b9241c', x - 32, 282, 64, 8); oval('#e9d9ae', x, 281, 29, 7); g.lineWidth = 3; g.strokeStyle = '#d8b878'; g.beginPath(); g.moveTo(x + 6, 282); g.lineTo(x + 40, 262); g.stroke(); glow(x, 256, 34, '#fff', 0.22); }
    for (const x of [178, 536, 712, 900]) { bottle(x, 300, 14, 40, '#22160f', '#c22a1e'); bottle(x + 18, 300, 13, 32, '#c4731e', '#f0ece0'); box('#8b5a30', x + 36, 268, 20, 32); for (let k = 0; k < 6; k++) box('#e8cfa0', x + 37 + k * 3, 248, 1.8, 24); }
    for (const [x, c] of [[150, '#2c3748'], [506, '#d8d2c2'], [684, '#3a3f49']]) { person(x, 232, 48, { back: true, coat: c }); }
    for (const x of [230, 512, 794]) { box('#1a1a1a', x - 1, 0, 2, 66); poly('#2b2b2b', [x - 26, 96], [x - 11, 64], [x + 11, 64], [x + 26, 96]); oval('#fff2c8', x, 97, 22, 5); glow(x, 100, 70, '#ffd58a', 0.5); }
  },
  () => {   // books: tables of face-out stacks, a rack by the glass, two readers
    person(318, 196, 50, { coat: '#5b6f86', legs: 150, arm: 1 }); person(742, 210, 48, { coat: '#b3a184', legs: 144, arm: -1 });
    for (const [x0, w] of [[20, 250], [396, 280], [808, 200]]) {
      wood(x0, 384, w, 14, '#a67c50', '#7f5a36'); planks(x0 + 8, 398, w - 16, FY - 398, 6, '#74532f', '#58401f');
      for (let i = 0; i < Math.floor(w / 44); i++) { const x = x0 + 6 + i * 44, n = 3 + Math.floor(rnd() * 7), c = pick(PACK), c2 = pick(PACK); for (let k = 0; k < n; k++) { box(k % 2 ? '#efe9da' : c, x, 384 - (k + 1) * 5, 38, 4.4); } poly(c, [x + 2, 384 - n * 5], [x + 36, 384 - n * 5], [x + 33, 384 - n * 5 - 46], [x + 5, 384 - n * 5 - 46]); box('#fff', x + 8, 384 - n * 5 - 41, 22, 7); oval(c2, x + 19, 384 - n * 5 - 19, 10); }
      card(pick(['新刊', '話題の本', '店長おすすめ', '100円']), x0 + w / 2 - 62, 402, 124, 26, '#ffe03a', '#c22a1e', 16);
    }
    for (let i = 0; i < 3; i++) { box('#1a1a1a', 170 + i * 340, 0, 2, 40); box('#f7f4e6', 110 + i * 340, 40, 122, 8); glow(171 + i * 340, 46, 80, '#fff3d0', 0.4); }
  },
  () => {   // konbini: gondolas of packets, a magazine rack at the glass, the till's end
    for (const [x0, w] of [[14, 440], [530, 300]]) {
      box('#d5dadd', x0, 236, w, FY - 236); for (let k = 0; k < 4; k++) {
        const y = 300 + k * 62; box('#f7fafb', x0 + 5, y - 52, w - 10, 52);
        for (let x = x0 + 9; x < x0 + w - 32;) { const c = pick(PACK), tw = k === 0 ? 34 : k === 3 ? 46 : 28, n = 2 + Math.floor(rnd() * 2); for (let i = 0; i < n && x < x0 + w - 12 - tw; i++, x += tw + 3) {
          if (k === 0) { poly('#fbfbf6', [x, y - 3], [x + tw, y - 3], [x + tw / 2, y - 36]); poly('#1b2620', [x + 6, y - 3], [x + tw - 6, y - 3], [x + tw - 11, y - 14], [x + 11, y - 14]); box(c, x + tw / 2 - 4, y - 28, 8, 10); }       // rice balls
          else if (k === 1) { poly(c, [x + 3, y - 3], [x + tw - 3, y - 3], [x + tw, y - 38], [x, y - 38]); box('#f7f4ea', x - 0.5, y - 40, tw + 1, 6); box('#fff', x + 5, y - 27, tw - 10, 9); }                                                 // cup noodles
          else pack(x, y - 3, tw, k === 2 ? 42 : 45, c); } x += 3; }
        box('#eef2f4', x0, y, w, 8); for (let i = 0; i < w / 44; i++) { box('#ffe03a', x0 + 8 + i * 44, y, 26, 8); box('#c22a1e', x0 + 12 + i * 44, y + 2.5, 16, 3); }
      }
      box('#1f8a5c', x0, 214, w, 22); text(x0 < 100 ? 'おにぎり ・ お菓子' : '日用品', x0 + w / 2, 226, 15, '#fff');
    }
    person(490, 206, 48, { coat: '#404b5c', legs: 150 });
    box('#c9ced2', 850, 330, 160, FY - 330); box('#eceff1', 844, 316, 172, 16); round('#33383d', 880, 270, 52, 40, 4); box('#7fd4e8', 885, 275, 42, 24); person(966, 214, 46, { back: false, coat: '#1f8a5c' }); box('#f08a1d', 922, 276, 88, 8);
    box('#c9ced2', 844, 332, 172, 5);
    for (let i = 0; i < 4; i++) { box('#fdfefe', 60 + i * 256, 12, 170, 11); glow(145 + i * 256, 18, 96, '#ffffff', 0.4); }
  },
  () => {   // clothes: mannequins in the window, a round rail, a bench of shoes
    const man = (x, top, coat, legs, skirt) => { box('#33363a', x - 3, 440, 6, 50); oval('#2b2d31', x, FY - 4, 42, 8); if (skirt) poly(legs, [x - 26, 296], [x + 26, 296], [x + 44, 424], [x - 44, 424]); else { box(legs, x - 27, 300, 24, 150); box(legs, x + 3, 300, 24, 150); } box('#e3d8c8', x - 8, 162, 16, 24); oval('#e8ddcd', x, 142, 19, 25);
      poly(coat, [x - 14, 180], [x + 14, 180], [x + 46, 194], [x + 58, 306], [x + 40, 308], [x + 32, 236], [x + 32, 318], [x - 32, 318], [x - 32, 236], [x - 40, 308], [x - 58, 306], [x - 46, 194]); shadeX(x - 32, 190, 64, 128, 0.25); box(top, x - 7, 182, 14, 60); };
    man(130, '#e8e2d4', '#8a5a34', '#2b3447', false); man(262, '#c22a1e', '#23262d', '#a89b84', true); man(836, '#f2efe6', '#4a5d4c', '#3a3d44', false);
    box('#a9adb0', 372, 206, 330, 6); for (const x of [380, 694]) box('#8d9195', x - 3, 206, 6, FY - 212); for (const x of [380, 694]) box('#6a6e72', x - 26, FY - 8, 52, 8);
    for (let i = 0; i < 17; i++) garment(394 + i * 17.6, 222, 30, R(150, 200), pick(['#8c2f2a', '#dcd3c0', '#2f4560', '#6d7a5e', '#c99a4a', '#3b3b40', '#a9b7c4', '#efe9de', '#5d3f58']));
    card('SALE 30%', 496, 168, 86, 28, '#d8352b', '#fff', 16);
    wood(900, 420, 116, 14, '#a98459', '#80603c'); box('#4b3a28', 908, 434, 8, 60); box('#4b3a28', 1000, 434, 8, 60); for (let i = 0; i < 3; i++) { round(pick(['#3b2416', '#e6e2d8', '#8c2f2a']), 906 + i * 36, 402, 28, 18, 7); }
    for (let i = 0; i < 5; i++) { box('#2a2a2a', 120 + i * 196, 0, 12, 22); glow(126 + i * 196, 28, 70, '#fff0d0', 0.5); }
  },
  () => {   // pachinko: players on stools, boxes of balls, a banner
    for (let i = 0; i < 5; i++) { const x = 110 + i * 200; stool(x, FY, 100, '#c22a1e'); if (i !== 2) { person(x, 250, 48, { coat: ['#2c3748', '#7a6a50', '', '#3c3f46', '#6b2f3c'][i] }); } for (let k = 0; k < (i * 7) % 4 + 1; k++) { round('#d9a22a', x + 48, 470 - k * 24, 62, 22, 3); box('#e8edf2', x + 53, 470 - k * 24, 52, 6); } }
    for (let i = 0; i < 4; i++) { const x = 60 + i * 256; box('#e5007e', x, 0, 110, 58); box('#ffd200', x, 50, 110, 8); text(['新台入替', '本日開店', '出玉', '1円'][i], x + 55, 27, 24, '#fff'); }
    for (let i = 0; i < 40; i++) oval(['#ffd23c', '#ff5aa8', '#5ad8ff'][i % 3], 12 + i * 26, 68, 5);
  },
  () => {   // pharmacy: baskets on the pavement side, towers of paper, price cards on everything
    for (const [x0, w, h] of [[16, 210, 190], [262, 210, 140], [520, 230, 200], [790, 216, 150]]) {
      const y = FY - h; box('#e8ecec', x0, y, w, h); for (let k = 0; k < Math.floor(h / 62); k++) { const yy = y + 56 + k * 62, c = pick(PACK), c2 = pick(PACK); for (let i = 0; i < Math.floor(w / 25); i++) { if (rnd() < 0.5) bottle(x0 + 5 + i * 25, yy, 19, 48, i % 6 < 3 ? c : c2, '#fff'); else pack(x0 + 4 + i * 25, yy, 21, 40, i % 6 < 3 ? c : c2); } box('#b9c2c4', x0, yy, w, 6); }
      card(pick(['激安 298円', '特売 98円', '2個で500円', '本日限り']), x0 + 14, y - 40, w - 28, 38, '#ffe000', '#d6141c', 24);
    }
    for (let k = 0; k < 3; k++) for (let i = 0; i < 3 - k; i++) { round('#f4f7fa', 274 + i * 60 + k * 30, 316 - k * 46 - 44, 56, 43, 4); box('#4aa3dc', 280 + i * 60 + k * 30, 316 - k * 46 - 28, 44, 13); }
    person(488, 212, 47, { coat: '#c9bfae', legs: 150 });
    for (let i = 0; i < 6; i++) { const x = 24 + i * 170; card(pick(['ポイント10倍', '安い!', '大特価', '免税']), x, 8, 142, 36, i % 2 ? '#d6141c' : '#ffe000', i % 2 ? '#fff' : '#d6141c', 21); }
    for (let i = 0; i < 4; i++) glow(128 + i * 256, 60, 110, '#ffffff', 0.25);
  },
  () => {   // cafe: tables in the window, a case of cakes, plants
    const table = (x) => { oval('#8a6238', x, 372, 62, 10); box('#6b4a2a', x - 60, 372, 120, 7); box('#33302c', x - 4, 379, 8, 110); oval('#33302c', x, FY - 4, 34, 7); oval('#f4f0e6', x - 22, 366, 13, 5); round('#f4f0e6', x - 31, 351, 18, 15, 4); oval('#4a2a18', x - 22, 352, 8, 2.5); glow(x - 22, 338, 20, '#fff', 0.3); };
    person(118, 226, 48, { back: false, coat: '#a94f3c' }); table(196); person(296, 230, 47, { back: true, coat: '#e2dccd' }); round('#5a3f28', 60, 372, 104, 10, 4); box('#4a3320', 70, 382, 8, 108); box('#4a3320', 148, 382, 8, 108); round('#5a3f28', 250, 372, 96, 10, 4); box('#4a3320', 260, 382, 8, 108); box('#4a3320', 330, 382, 8, 108);
    wood(430, 384, 310, FY - 384, '#6d4a2b', '#4c321c'); box('rgba(214,232,238,.35)', 430, 268, 310, 116); box('#cfd6d8', 430, 262, 310, 7); for (const y of [322, 380]) { box('#dfe5e7', 434, y, 302, 4); for (let i = 0; i < 8; i++) { const x = 442 + i * 37, q = (i + (y > 350)) % 4; if (q === 0) { poly('#f6e8c8', [x, y], [x + 28, y], [x + 28, y - 22], [x, y - 12]); box('#d8352b', x + 16, y - 26, 7, 7); } else if (q === 1) { oval('#c98a45', x + 14, y - 8, 15, 9); oval('#e0a860', x + 12, y - 11, 9, 4); } else if (q === 2) { round('#5a2f1c', x, y - 22, 28, 22, 3); box('#f6efe2', x, y - 14, 28, 4); } else { round('#8fb45a', x + 2, y - 20, 24, 20, 3); oval('#fff', x + 14, y - 21, 7, 4); } } }
    table(872); person(958, 230, 47, { back: true, coat: '#33455c' }); round('#5a3f28', 912, 372, 96, 10, 4); box('#4a3320', 920, 382, 8, 108); box('#4a3320', 992, 382, 8, 108);
    for (const x of [784, 396]) { poly('#b8653c', [x - 22, 440], [x + 22, 440], [x + 15, FY], [x - 15, FY]); for (let i = 0; i < 16; i++) { g.save(); g.translate(x, 440); g.rotate(R(-1.1, 1.1)); oval(pick(['#3f6b34', '#4f7a3a', '#2f5a30']), 0, -R(40, 92), 9, 30); g.restore(); } }
    for (const x of [196, 585, 872]) { box('#1a1a1a', x - 1, 0, 2, 78); oval('#e9b44a', x, 98, 24, 22); oval('#fff3cf', x, 102, 14, 13); glow(x, 100, 90, '#ffcf85', 0.55); }
  },
  () => {   // izakaya: a low lattice, lanterns along the top, a table of friends, crates
    for (let i = 0; i < 9; i++) { const x = 58 + i * 114; box('#1a120c', x - 1, 0, 2, 16); round('#d8351f', x - 25, 16, 50, 66, 22); box('#1a120c', x - 14, 12, 28, 7); box('#1a120c', x - 14, 79, 28, 6); for (let k = 0; k < 7; k++) box('rgba(60,0,0,.28)', x - 25, 25 + k * 8, 50, 2); text(['酒', '焼', '肴'][i % 3], x, 49, 27, '#1d0b06'); glow(x, 49, 66, '#ff8a4a', 0.42); }
    person(330, 236, 48, { back: false, coat: '#3a4a63', arm: 1 }); person(440, 244, 47, { back: false, coat: '#8a5a3c' }); person(610, 240, 48, { back: false, coat: '#d8d2c2', arm: -1 });
    wood(250, 370, 440, 16, '#9a6c3e', '#6f4a28'); box('#4b3019', 268, 386, 14, 110); box('#4b3019', 658, 386, 14, 110);
    for (const x of [300, 392, 500, 640]) { round('#f0b72c', x, 330, 24, 40, 3); round('#fdf8ea', x - 2, 322, 28, 12, 5); box('rgba(255,255,255,.4)', x + 3, 336, 4, 28); } for (const x of [350, 448, 560]) { oval('#e9e4d8', x + 8, 367, 26, 6); for (let k = 0; k < 4; k++) box('#7a4320', x - 8 + k * 9, 356, 7, 9); }
    person(388, 300, 50, { back: true, coat: '#1f2126' }); person(548, 304, 50, { back: true, coat: '#6b2f2c' });
    for (const x of [22, 806]) { const n = x < 100 ? 11 : 12; for (let i = 0; i < n; i++) wood(x + i * 17, 270, 8, FY - 270, '#7a5230', '#4c321c'); wood(x - 4, 264, n * 17 + 6, 10, '#7a5230', '#5c3d22'); wood(x - 4, 400, n * 17 + 6, 8, '#7a5230', '#5c3d22'); }
    for (let k = 0; k < 2; k++) { round('#d8b21c', 726, 440 - k * 54, 72, 50, 3); for (let i = 0; i < 4; i++) { box('#8a6a10', 732 + i * 17, 450 - k * 54, 11, 16); } }
  },
];

/* ------------------------------------------------------- what is on the walls */
const WALLS = {
  doorWood(w, h) { wood(0, 0, w, h, '#4e3220', '#33200f'); for (const x of [8, w / 2 + 3]) { box('#e9c98a', x, 12, w / 2 - 11, h - 120); grad(x, 12, w / 2 - 11, h - 120, '#f4dba4', '#c9995a'); for (let i = 1; i < 5; i++) box('#3a2413', x + (i * (w / 2 - 11)) / 5 - 2, 12, 4, h - 120); for (let i = 1; i < 6; i++) box('#3a2413', x, 12 + (i * (h - 120)) / 6, w / 2 - 11, 3); } box('#2a180b', w / 2 - 3, 0, 6, h); box('#b9b2a0', w / 2 - 15, h * 0.52, 6, 26); box('#b9b2a0', w / 2 + 9, h * 0.52, 6, 26); card('営業中', w * 0.18, 60, 44, 20, '#f4efe0', '#a81f16', 13); },
  doorSteel(w, h) { grad(0, 0, w, h, '#8f979b', '#6c7478'); box('#4a5054', 0, 0, w, 7); box('#4a5054', 0, 0, 7, h); box('#4a5054', w - 7, 0, 7, h); box('#39444c', w / 2 - 18, 60, 36, 74); box('#7f99a8', w / 2 - 14, 64, 28, 66); box('#c5c9ca', w - 34, h * 0.52, 18, 8); box('#c5c9ca', w - 30, h * 0.5, 8, 22); card('関係者以外立入禁止', 22, 150, w - 44, 18, '#f2f0e6', '#b3201a', 11); box('#5b3a28', 7, h - 26, w - 14, 26); g.globalAlpha = 0.35; for (let i = 0; i < 9; i++) grad(R(8, w - 14), R(30, h - 120), R(3, 8), 100, 'rgba(96,58,30,.8)', 'rgba(96,58,30,0)'); g.globalAlpha = 1; },
  doorGlass(w, h) { box('#2b3034', 0, 0, w, h); for (const x of [8, w / 2 + 3]) { grad(x, 10, w / 2 - 11, h - 26, '#f4e6c2', '#b99a68'); box('rgba(255,255,255,.35)', x + 10, 10, 14, h - 26); } box('#d6dadc', w / 2 - 16, h * 0.42, 5, 90); box('#d6dadc', w / 2 + 11, h * 0.42, 5, 90); card('自動', w / 2 + 16, 150, 46, 20, '#1f6fb0', '#fff', 13); card('OPEN', 20, 88, 56, 24, '#c22a1e', '#fff', 16); box('#e8e4d6', 14, 200, 58, 60); for (let i = 0; i < 5; i++) box('#5b5b55', 20, 210 + i * 9, 44, 2.5); },
  vend(w, h, body, k) { round(body, 0, 0, w, h, 5); box('rgba(0,0,0,.25)', w - 6, 0, 6, h); grad(10, 12, w - 20, 176, '#ffffff', '#dcebf4'); for (let r = 0; r < 3; r++) { for (let i = 0; i < 8; i++) { const c = DRINK[(i * 3 + r * 5 + k) % DRINK.length]; bottle(15 + i * 18.4, 62 + r * 56, 14, r === 2 ? 36 : 44, c); } box('#9fb0ba', 10, 62 + r * 56, w - 20, 3); for (let i = 0; i < 8; i++) box(r === 2 ? '#d8352b' : '#2a7fc0', 16 + i * 18.4, 67 + r * 56, 11, 5); } box('#20262b', 14, 200, 62, 40); text('つめたい', 45, 212, 11, '#8fd4ff'); box('#c8ced2', 96, 200, 66, 46); box('#15191c', 104, 208, 24, 5); oval('#8b9296', 146, 224, 9); box('#15191c', 14, 254, w - 28, 40); box('#3a4146', 14, 254, w - 28, 6); },
  vendA(w, h) { WALLS.vend(w, h, '#e7e9e8', 0); }, vendB(w, h) { WALLS.vend(w, h, '#b3282d', 3); },
  shutter(w, h, c, art) { box(c, 0, 0, w, h); for (let y = 0; y < h; y += 13) { box('rgba(255,255,255,.2)', 0, y, w, 3); box('rgba(0,0,0,.28)', 0, y + 9, w, 4); } art(); g.globalAlpha = 0.5; for (let i = 0; i < 16; i++) grad(R(0, w), R(0, h * 0.4), R(3, 12), R(60, 200), 'rgba(70,48,30,.55)', 'rgba(70,48,30,0)'); grad(0, h - 70, w, 70, 'rgba(30,26,22,0)', 'rgba(30,26,22,.85)'); g.globalAlpha = 1; box('#4e5356', 0, h - 9, w, 9); box('#2c2f31', w / 2 - 14, h - 24, 28, 9); },
  shutterA(w, h) { WALLS.shutter(w, h, '#8f989a', () => { card('テナント募集', 130, 110, 180, 92, '#f6f3e8', '#c22a1e', 27); text('03-0000-0000', 220, 186, 14, '#333', 700); box('#efe9d6', 330, 150, 54, 74); box('#3a63a0', 335, 156, 44, 24); }); },
  shutterB(w, h) { WALLS.shutter(w, h, '#6f8791', () => { g.lineJoin = 'round'; g.globalAlpha = 0.85; for (const [c, lw] of [['#16181c', 30], ['#e8c22c', 19], ['#d8452f', 8]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(60, 300); g.bezierCurveTo(60, 120, 150, 120, 150, 210); g.bezierCurveTo(150, 320, 230, 320, 240, 180); g.bezierCurveTo(250, 100, 330, 120, 300, 220); g.bezierCurveTo(280, 300, 380, 300, 390, 170); g.stroke(); } g.globalAlpha = 1; }); },
  meters(w, h) { box('#a9a69c', 0, 0, w, h); for (const x of [16, 40, 84]) { box('#8d9092', x, 0, 9, h); box('rgba(255,255,255,.3)', x + 1, 0, 2, h); } for (const [x, y] of [[8, 30], [52, 30], [8, 128], [52, 128]]) { round('#c9cdce', x, y, 42, 72, 5); oval('#30363a', x + 21, y + 26, 16); oval('#dfe8ea', x + 21, y + 26, 13); box('#22272a', x + 11, y + 22, 20, 7); box('#7a8083', x + 6, y + 54, 30, 9); } round('#b3b0a4', 14, 224, 76, 64, 4); box('#e8c21c', 40, 240, 24, 22); text('⚡', 52, 251, 15, '#111'); },
  vent(w, h) { box('#8d9296', 0, 0, w, 110); for (let i = 0; i < 9; i++) { box('#4c5155', 8, 10 + i * 11, w - 16, 7); box('#b8bdc0', 8, 9 + i * 11, w - 16, 2); } box('#6a6860', 0, 110, w, h - 110); grad(0, 110, w, h - 110, '#2e2820', '#77746a'); for (let i = 0; i < 12; i++) grad(R(4, w - 8), 110, R(3, 9), R(40, 98), 'rgba(24,18,12,.8)', 'rgba(24,18,12,0)'); },
  noren(w, h, c, t) { box('#2a1c10', 0, 0, w, 8); for (let i = 0; i < 4; i++) { const x = (i * w) / 4; grad(x + 1.5, 8, w / 4 - 3, h - 8, c, c); shadeX(x + 1.5, 8, w / 4 - 3, h - 8, 0.2); oval('#f4efe2', x + w / 8, 66, 35); text(t[i], x + w / 8, 68, 45, c); } },
  norenRed(w, h) { WALLS.noren(w, h, '#a3221a', 'らーめん'); }, norenBlue(w, h) { WALLS.noren(w, h, '#22335f', '酒と肴処'); },
  menu(w, h) { box('#3a2616', 0, 0, w, h); box('#f7f1e0', 8, 8, w - 16, h - 16); text('お品書き', w / 2, 24, 18, '#a81f16'); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = 14 + j * 74, y = 40 + i * 34; box('#8a4a24', x, y, 40, 26); oval(pick(['#f0ece0', '#c22a1e', '#1d1a18']), x + 20, y + 13, 16, 10); oval(pick(['#e0a24a', '#b9592a', '#8fae4a']), x + 20, y + 12, 11, 6); box('#3a3a36', x + 44, y + 4, 24, 3); text(pick(['780', '850', '420', '980']), x + 56, y + 18, 11, '#c22a1e'); } },
  menuWide(w, h) { box('#20262a', 0, 0, w, h); for (let i = 0; i < 5; i++) { const x = 6 + i * 64.6; box('#fff8e4', x, 6, 60, h - 12); box(pick(['#7a2f1a', '#33462c', '#5a3a20']), x + 4, 10, 52, 48); oval('#f0ece0', x + 30, 34, 23, 17); oval(pick(['#d8903a', '#b5402a', '#e6cf8a', '#7c9a3c']), x + 30, 32, 17, 11); oval('#fff', x + 24, 28, 4, 3); text(pick(['¥680', '¥880', '¥1,200', '¥550']), x + 30, 72, 16, '#c22a1e'); box('#55554e', x + 12, 84, 36, 3); } },
  posters(w, h) { box('#b9b4a6', 0, 0, w, h); for (let i = 0; i < 3; i++) { const x = 6 + i * 65; box(pick(['#e94f6b', '#2a7fc0', '#f3c62c', '#3f9a63']), x, 6, 58, h - 14); oval('#fff', x + 29, 40, 18); text(['祭', '夏', '市'][i], x + 29, 41, 23, '#1c2126'); box('#fff', x + 8, 70, 42, 5); box('rgba(255,255,255,.6)', x + 8, 79, 30, 4); } },
  aircon(w, h) { box('#cfd3d2', 0, 0, w, h); box('#9aa0a1', 0, 0, w, 4); box('#8f9596', 0, h - 7, w, 7); oval('#7c8385', 54, 52, 44); oval('#2a2f32', 54, 52, 40); for (let i = 0; i < 6; i++) { g.save(); g.translate(54, 52); g.rotate((i * Math.PI) / 3); poly('#4c5457', [0, -5], [38, -13], [38, 6], [0, 5]); g.restore(); } g.strokeStyle = '#a9b0b1'; g.lineWidth = 1.6; for (const r of [12, 22, 32, 40]) { g.beginPath(); g.arc(54, 52, r, 0, 7); g.stroke(); } for (let i = 0; i < 6; i++) box('#8b9293', 108, 18 + i * 7, 32, 3); card('HALTEC', 106, 72, 36, 12, '#e4e7e6', '#2a5f9c', 9); grad(0, 60, w, 44, 'rgba(110,70,40,0)', 'rgba(110,70,40,.32)'); },
  window(w, h) { box('#b9bdbe', 0, 0, w, h); for (const x of [7, w / 2 + 3]) { grad(x, 7, w / 2 - 10, h - 14, '#5d6f7a', '#34424b'); } for (let x = 12; x < w; x += 15) box('#d2d6d6', x, 0, 4, h); box('#d2d6d6', 0, 30, w, 4); box('#d2d6d6', 0, 70, w, 4); },
  boxes(w, h) { box('#77746a', 0, 0, w, h); for (const [x, c, y] of [[4, '#b98a55', 40], [54, '#a87a48', 52], [100, '#c49a66', 30]]) { box(c, x, y, 50, h - y); box('rgba(255,255,255,.35)', x + 21, y, 9, h - y); box('rgba(0,0,0,.25)', x + 46, y, 4, h - y); } },
};

/** Paint the whole atlas. Same seed, same shops. */
export function paintShopAtlas() {
  const c = cv(ATLAS_W, ATLAS_H); g = c.getContext('2d'); rnd = mulberry32(0x5b0b);
  const cell = (x, y, w, h, draw) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
  FRONTS.forEach((d, i) => cell((i % 2) * FW, Math.floor(i / 2) * FH, FW, FH, d));
  BACKS.forEach((d, i) => cell((i % 4) * BW, BACK_Y + Math.floor(i / 4) * BH, BW, BH, d));
  box('#6f6d66', 0, WALL_Y, ATLAS_W, ATLAS_H - WALL_Y);
  for (const [k, [x, y, w, h]] of Object.entries(WALL_ART)) cell(x, y, w, h, WALLS[k]);
  g = null;
  return c;
}
let ATLAS = null;
export function shopAtlas() {
  if (ATLAS) return ATLAS;
  ATLAS = toTex(paintShopAtlas());
  ATLAS.premultiplyAlpha = true;   // the FRONT cells stand on nothing: straight alpha leaves a dark line round everything
  ATLAS.name = 'shop_atlas';
  return ATLAS;
}
