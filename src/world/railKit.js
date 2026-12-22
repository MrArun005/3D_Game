import * as THREE from 'three';
import { MeshStandardNodeMaterial, MeshBasicNodeMaterial } from 'three/webgpu';
import { attribute, positionLocal, positionWorld, normalLocal, cameraPosition, texture, uv, uniform, vec2, vec3, float, abs, clamp, dot, max, mix, normalize, pow, smoothstep, select, varying } from 'three/tsl';
import { mulberry32 } from '../core/rng.js';
import { toTex } from './textures.js';

/**
 * The railway's one paint box (see tokyoRail.js): a mesh builder, one canvas
 * atlas for every sign, shopfront, poster and train panel, and the materials.
 * A vertex carries colour x atlas (uv) and `fx` = (glow, roughness, metalness),
 * so a whole station is one mesh and one draw.
 */

/* ------------------------------------------------------------------ the atlas */
const SIZE = 2048, PAD = 6, JP = '"Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo","Noto Sans CJK JP",IPAGothic,sans-serif', EN = 'Helvetica,Arial,sans-serif';
const GREEN = '#0f8a4a', BLUE = '#1450a8', NAVY = '#0d1f3c';
const fill = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const text = (g, t, x, y, font, c, max, align = 'center') => { g.font = font; g.fillStyle = c; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y, max); };
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const grad = (g, w, h, a, b) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); };

const board = (jp, en, code, next, prev) => (g, w, h) => {         // the platform name board
  fill(g, '#f7f8f6', 0, 0, w, h); fill(g, GREEN, 0, h * 0.64, w, h * 0.17); fill(g, '#0a5c31', w * 0.44, h * 0.64, w * 0.12, h * 0.17);
  text(g, jp, w / 2, h * 0.26, `700 ${h * 0.31}px ${JP}`, '#15181b', w * 0.7); text(g, en, w / 2, h * 0.53, `700 ${h * 0.13}px ${EN}`, '#15181b', w * 0.6);
  g.strokeStyle = GREEN; g.lineWidth = 6; g.strokeRect(w * 0.035, h * 0.1, h * 0.36, h * 0.36); text(g, code, w * 0.035 + h * 0.18, h * 0.285, `800 ${h * 0.13}px ${EN}`, '#15181b', h * 0.32);
  text(g, `◀ ${prev}`, w * 0.03, h * 0.91, `600 ${h * 0.1}px ${EN}`, '#15181b', w * 0.42, 'left'); text(g, `${next} ▶`, w * 0.97, h * 0.91, `600 ${h * 0.1}px ${EN}`, '#15181b', w * 0.42, 'right');
};
const metroBar = (jp, en, tag) => (g, w, h) => {
  fill(g, BLUE, 0, 0, w, h); fill(g, '#fff', 0, h * 0.86, w, h * 0.05);
  disc(g, h * 0.5, h * 0.44, h * 0.34, '#fff'); text(g, 'M', h * 0.5, h * 0.46, `900 ${h * 0.44}px ${EN}`, BLUE);
  text(g, jp, h, h * 0.29, `700 ${h * 0.33}px ${JP}`, '#fff', w - h * 2.1, 'left'); text(g, en, h, h * 0.63, `700 ${h * 0.24}px ${EN}`, '#dfe9ff', w - h * 2.1, 'left');
  fill(g, '#ffd21f', w - h * 0.92, h * 0.14, h * 0.74, h * 0.6); text(g, tag, w - h * 0.55, h * 0.45, `900 ${h * 0.4}px ${EN}`, '#111', h * 0.68);
};
const led = (a, b) => (g, w, h) => {
  fill(g, '#07090a', 0, 0, w, h);
  const o = '#ffa52b', r = '#ff4a35', e = '#57e07a';
  [a, b].forEach((row, i) => { const y = h * (0.3 + i * 0.42), f = `700 ${h * 0.27}px ${JP}`; text(g, row[0], w * 0.03, y, f, i ? o : e, w * 0.2, 'left'); text(g, row[1], w * 0.25, y, f, o, w * 0.22, 'left'); text(g, row[2], w * 0.97, y, f, i ? o : r, w * 0.47, 'right'); });
  g.fillStyle = 'rgba(0,0,0,.4)'; for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
};
/** A small restaurant seen from the street: back wall, bottles, a cook, the counter. */
const shop = (o) => (g, w, h, r) => {
  grad(g, w, h, o.top, o.low);
  for (let i = 0; i < 9; i++) fill(g, `rgba(0,0,0,${0.05 + r() * 0.08})`, i * w / 9, 0, 2, h);
  for (const y of [0.24, 0.4]) { fill(g, o.wood, w * 0.06, h * y, w * 0.88, 7); for (let x = w * 0.08; x < w * 0.92; x += 9 + r() * 12) { const t = 16 + r() * 26; fill(g, `hsl(${o.hue + r() * 80} ${40 + r() * 40}% ${28 + r() * 45}%)`, x, h * y - t, 6 + r() * 6, t); } }
  for (let i = 0; i < 6; i++) { fill(g, '#f8ecd0', w * (0.08 + i * 0.15), h * 0.47, w * 0.08, h * 0.13); text(g, o.menu[i % o.menu.length], w * (0.12 + i * 0.15), h * 0.535, `700 15px ${JP}`, '#a3201a', w * 0.075); }
  for (const [x, c] of [[0.3, '#f2efe8'], [0.66, o.apron]]) {       // the people inside
    disc(g, w * x, h * 0.56, h * 0.062, '#d9a27c'); fill(g, '#22201f', w * x - h * 0.062, h * 0.5, h * 0.124, h * 0.045); fill(g, c, w * x - h * 0.1, h * 0.62, h * 0.2, h * 0.2);
  }
  fill(g, o.counter, 0, h * 0.77, w, h * 0.23); fill(g, 'rgba(255,240,210,.55)', 0, h * 0.77, w, 5);
  for (let x = 14; x < w; x += 44) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 30, h * 0.8, 3, h * 0.2); }
  for (const x of [0.2, 0.5, 0.8]) { const q = g.createRadialGradient(w * x, h * 0.05, 2, w * x, h * 0.05, h * 0.75); q.addColorStop(0, 'rgba(255,226,160,.75)'); q.addColorStop(1, 'rgba(255,226,160,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
};
const banner = (t, bg, ink) => (g, w, h) => { fill(g, bg, 0, 0, w, h); fill(g, ink, 0, h * 0.06, w, 3); fill(g, ink, 0, h * 0.92, w, 3); text(g, t, w * 0.5, h * 0.5, `900 ${h * 0.62}px ${JP}`, ink, w * 0.92); };
const vert = (t, bg, ink) => (g, w, h) => { fill(g, bg, 0, 0, w, h); g.strokeStyle = ink; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); const n = [...t], s = Math.min(w * 0.74, (h - 20) / n.length); n.forEach((c, i) => text(g, c, w / 2, h / 2 + (i - (n.length - 1) / 2) * s, `900 ${s * 0.92}px ${JP}`, ink)); };
const poster = (hue, big, small, kind) => (g, w, h) => {
  grad(g, w, h, `hsl(${hue} 78% 56%)`, `hsl(${(hue + 50) % 360} 74% 28%)`);
  if (kind === 0) { disc(g, w * 0.5, h * 0.42, w * 0.3, 'rgba(255,255,255,.9)'); disc(g, w * 0.5, h * 0.42, w * 0.2, `hsl(${hue} 85% 45%)`); }
  else if (kind === 1) { for (let i = 0; i < 6; i++) { g.fillStyle = `hsla(${hue + i * 22}, 90%, 70%, .55)`; g.beginPath(); g.moveTo(0, h * (0.3 + i * 0.07)); g.bezierCurveTo(w * 0.3, h * (0.12 + i * 0.08), w * 0.6, h * (0.52 + i * 0.03), w, h * (0.25 + i * 0.08)); g.lineTo(w, h * 0.8); g.lineTo(0, h * 0.8); g.fill(); } }
  else { g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.moveTo(w * 0.1, h * 0.62); g.lineTo(w * 0.42, h * 0.2); g.lineTo(w * 0.56, h * 0.36); g.lineTo(w * 0.66, h * 0.28); g.lineTo(w * 0.92, h * 0.62); g.fill(); disc(g, w * 0.76, h * 0.17, w * 0.08, '#ffe9a8'); }
  text(g, big, w / 2, h * 0.76, `900 ${h * 0.13}px ${JP}`, '#fff', w * 0.88); text(g, small, w / 2, h * 0.89, `700 ${h * 0.06}px ${EN}`, 'rgba(255,255,255,.92)', w * 0.88);
};
const vending = (body, hue) => (g, w, h, r) => {
  fill(g, body, 0, 0, w, h); fill(g, '#f4fbff', w * 0.07, h * 0.05, w * 0.86, h * 0.52);
  for (let y = 0; y < 3; y++) { for (let x = 0; x < 7; x++) { const c = `hsl(${(hue + r() * 220) % 360} 78% ${36 + r() * 24}%)`; fill(g, c, w * (0.1 + x * 0.116), h * (0.075 + y * 0.17), w * 0.075, h * 0.1); fill(g, 'rgba(255,255,255,.55)', w * (0.1 + x * 0.116), h * (0.1 + y * 0.17), w * 0.075, h * 0.03); fill(g, '#c62828', w * (0.1 + x * 0.116), h * (0.187 + y * 0.17), w * 0.075, 5); } fill(g, '#aab4ba', w * 0.07, h * (0.2 + y * 0.17), w * 0.86, 3); }
  fill(g, '#22282c', w * 0.1, h * 0.8, w * 0.55, h * 0.11); fill(g, '#dfe4e6', w * 0.74, h * 0.6, w * 0.16, h * 0.15); fill(g, '#101416', w * 0.77, h * 0.63, w * 0.1, h * 0.03); text(g, 'つめた〜い', w * 0.4, h * 0.68, `900 ${h * 0.07}px ${JP}`, '#fff', w * 0.6);
};
const strip = (t, bg, ink, disc1 = null) => (g, w, h) => { fill(g, bg, 0, 0, w, h); if (disc1) { disc(g, 40, h / 2, 26, ink); text(g, disc1, 40, h * 0.54, `900 40px ${EN}`, bg); text(g, t, w * 0.13, h * 0.53, `700 32px ${JP}`, ink, w * 0.84, 'left'); } else text(g, t, w / 2, h * 0.53, `800 34px ${JP}`, ink, w * 0.95); };
const RECTS = {
  white: [24, 24, (g, w, h) => fill(g, '#fff', 0, 0, w, h)],
  via: [1024, 112, (g, w, h) => { fill(g, '#f4f6f3', 0, 0, w, h); fill(g, GREEN, 0, h * 0.86, w, h * 0.14); fill(g, GREEN, 14, 14, 74, 68); text(g, 'HR', 51, 50, `900 50px ${EN}`, '#fff'); text(g, 'リトル東京駅', 112, 50, `900 62px ${JP}`, '#12161a', 380, 'left'); text(g, 'LITTLE TOKYO STATION', 1006, 50, `800 40px ${EN}`, '#12161a', 480, 'right'); }],
  low: [1024, 56, (g, w, h) => { fill(g, '#f7c40c', 0, 0, w, h); for (let x = -40; x < w; x += 56) { g.fillStyle = '#15171a'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 28, h); g.lineTo(x + 56, 0); g.lineTo(x + 28, 0); g.fill(); } fill(g, '#f7c40c', w * 0.28, 0, w * 0.44, h); text(g, '桁下 6.3m  LOW BRIDGE', w / 2, h * 0.53, `900 36px ${JP}`, '#15171a', w * 0.42); }],
  board0: [600, 200, board('リトル東京', 'Little Tokyo', 'H 01', 'Kingsway North', 'Bay Terminal')],
  board1: [600, 200, board('キングスウェイ北', 'Kingsway North', 'H 02', 'Northline', 'Little Tokyo')],
  metro0: [1024, 128, metroBar('地下鉄 リトル東京駅', 'Metro  Little Tokyo Sta.', 'A1')],
  metro1: [1024, 128, metroBar('地下鉄 キングスウェイ北駅', 'Metro  Kingsway North Sta.', 'B2')],
  m: [224, 224, (g, w, h) => { fill(g, BLUE, 0, 0, w, h); disc(g, w / 2, h / 2, w * 0.4, '#fff'); disc(g, w / 2, h / 2, w * 0.33, BLUE); text(g, 'M', w / 2, h * 0.52, `900 ${h * 0.44}px ${EN}`, '#fff'); }],
  ad: [840, 320, (g, w, h) => { grad(g, w, h, '#0c1c46', '#e0592a'); disc(g, w * 0.76, h * 0.62, h * 0.33, '#ffd36a'); g.fillStyle = '#0a1024'; for (let i = 0; i < 30; i++) g.fillRect(i * w / 30, h * (0.62 - ((i * 37) % 11) * 0.03), w / 30 - 3, h); fill(g, '#f4f6f3', 0, h * 0.8, w, 30); fill(g, GREEN, 0, h * 0.84, w, 9); for (let x = 20; x < w; x += 46) fill(g, '#16202c', x, h * 0.81, 30, 11); text(g, 'HALSTEAD RAIL', w * 0.04, h * 0.2, `900 62px ${EN}`, '#fff', w * 0.62, 'left'); text(g, '海の街へ、つながる。', w * 0.04, h * 0.42, `800 38px ${JP}`, '#ffe3b0', w * 0.6, 'left'); }],
  ramen: [448, 300, shop({ top: '#a8481f', low: '#4a1d10', wood: '#6b3a1c', hue: 10, menu: ['醤油', '味噌', '塩', '餃子', '特盛', '替玉'], apron: '#17202b', counter: '#7b4322' })],
  izakaya: [448, 300, shop({ top: '#8a5a22', low: '#33200f', wood: '#4d2f16', hue: 30, menu: ['焼鳥', '生中', '枝豆', '串揚', '日本酒', '刺身'], apron: '#7c1f22', counter: '#5a3a1e' })],
  coffee: [448, 300, shop({ top: '#e2c9a0', low: '#7d5a3a', wood: '#3f2a1c', hue: 20, menu: ['珈琲', 'ラテ', '紅茶', 'ケーキ'], apron: '#1f4d3a', counter: '#33241a' })],
  game: [448, 300, (g, w, h, r) => { grad(g, w, h, '#2b1466', '#0a0820'); for (let i = 0; i < 6; i++) { const x = w * (0.02 + i * 0.165), q = [320, 190, 50, 280, 140, 10][i]; fill(g, `hsl(${q} 85% 48%)`, x, h * 0.18, w * 0.145, h * 0.78); fill(g, '#eaf6ff', x + 8, h * 0.28, w * 0.145 - 16, h * 0.34); for (let k = 0; k < 9; k++) disc(g, x + 14 + r() * (w * 0.145 - 28), h * (0.5 + r() * 0.1), 9, `hsl(${r() * 360} 85% 62%)`); fill(g, '#15121f', x + 8, h * 0.68, w * 0.145 - 16, h * 0.06); text(g, 'UFO', x + w * 0.0725, h * 0.23, `900 18px ${EN}`, '#fff'); } fill(g, '#ff3fa4', 0, 0, w, 8); }],
  sRamen: [512, 76, banner('らーめん 高架下', '#b3161b', '#ffe9b8')], sIzakaya: [512, 76, banner('居酒屋 終電', '#1b1511', '#ffb347')], sCoffee: [512, 76, banner('COFFEE STAND UNDERPASS', '#173a2c', '#f2e6cf')], sGame: [512, 76, banner('ゲーム GAME ZONE', '#5b0fa8', '#fff36b')],
  noren: [448, 84, (g, w, h) => { for (let i = 0; i < 4; i++) { fill(g, '#1d3f78', i * w / 4, 0, w / 4, h); fill(g, '#0e2347', i * w / 4, 0, 5, h); text(g, 'らーめん'[i], (i + 0.5) * w / 4, h * 0.52, `900 54px ${JP}`, '#fff'); } }],
  vRamen: [72, 288, vert('拉麺', '#ffdf4d', '#b3161b')], vBar: [72, 288, vert('酒場', '#b3161b', '#fff')], vPark: [72, 288, vert('駐輪場', '#1450a8', '#fff')],
  mural: [1024, 224, (g, w, h, r) => { grad(g, w, h, '#f1b48a', '#23558f'); disc(g, w * 0.7, h * 0.4, h * 0.24, '#e2412d'); for (let k = 0; k < 6; k++) { g.fillStyle = ['#173a6b', '#1e4f8c', '#2a6aa8', '#1b4479', '#3b82ba', '#12305a'][k]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * (0.5 + k * 0.085) + Math.sin(x / (52 + k * 13) + k * 1.9) * h * 0.1); g.lineTo(w, h); g.fill(); } for (let i = 0; i < 70; i++) disc(g, r() * w, h * (0.42 + r() * 0.26), 2 + r() * 5, 'rgba(255,255,255,.85)'); for (const [x, y, s, c] of [[0.24, 0.66, 1, '#f26b2b'], [0.44, 0.78, -1, '#f5f0e6']]) { g.save(); g.translate(w * x, h * y); g.scale(s, 1); g.rotate(-0.25); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 58, 20, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-50, 0); g.lineTo(-88, -24); g.lineTo(-82, 24); g.fill(); disc(g, 40, -5, 4, '#111'); disc(g, 5, -4, 11, '#c62f1c'); g.restore(); } text(g, 'LITTLE TOKYO', w * 0.985, h * 0.15, `900 50px ${EN}`, 'rgba(255,255,255,.95)', 400, 'right'); }],
  shutter: [320, 240, (g, w, h) => { fill(g, '#8b9296', 0, 0, w, h); for (let y = 0; y < h; y += 10) { fill(g, 'rgba(0,0,0,.28)', 0, y, w, 3); fill(g, 'rgba(255,255,255,.2)', 0, y + 4, w, 2); } g.save(); g.translate(w / 2, h * 0.56); g.rotate(-0.12); g.font = `900 78px ${EN}`; g.textAlign = 'center'; g.lineWidth = 16; g.lineJoin = 'round'; g.strokeStyle = '#1b0f3a'; g.strokeText('BAYSIDE', 0, 0, w * 0.86); g.fillStyle = '#25d0c6'; g.fillText('BAYSIDE', 0, 0, w * 0.86); g.restore(); }],
  vend0: [208, 320, vending('#c7202a', 200)], vend1: [208, 320, vending('#1d63b8', 20)],
  lockers: [320, 240, (g, w, h) => { fill(g, '#dfe3e4', 0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) { fill(g, y < 3 ? '#f0a52a' : '#e8e9e6', x * 64 + 4, y * 60 + 4, 56, 52); fill(g, '#23282c', x * 64 + 44, y * 60 + 22, 9, 14); text(g, `${y * 5 + x + 1}`, x * 64 + 20, y * 60 + 18, `700 16px ${EN}`, '#2a2a2a'); } }],
  p0: [160, 224, poster(350, '花火大会', 'HALSTEAD BAY 8.12', 0)], p1: [160, 224, poster(200, '夏の海へ', 'BAY LINE DAY PASS $5', 1)], p2: [160, 224, poster(150, '温泉旅', 'KESAR PASS HOT SPRING', 2)], p3: [160, 224, poster(280, '新発売', 'YUZU SODA', 0)], p4: [160, 224, poster(24, '拉麺祭', 'NOODLE WEEK', 1)], p5: [160, 224, poster(225, '夜の街', 'NIGHT BUS 24H', 2)],
  ledEl: [512, 112, led(['快速', '12:04', 'BAY TERMINAL'], ['各停', '12:09', 'HARBOUR PT'])], led0: [512, 112, led(['各停', '次発', 'KINGSWAY NORTH'], ['各停', '続行', 'KINGSWAY NORTH'])], led1: [512, 112, led(['各停', '次発', 'LITTLE TOKYO'], ['各停', '続行', 'LITTLE TOKYO'])],
  dEl: [256, 56, (g, w, h) => { fill(g, '#06080a', 0, 0, w, h); text(g, '各駅停車 BAY TERMINAL', w / 2, h * 0.53, `800 30px ${JP}`, '#ffb13b', w * 0.94); }], dMe: [256, 56, (g, w, h) => { fill(g, '#06080a', 0, 0, w, h); text(g, 'H  リトル東京 ⇄ 北', w / 2, h * 0.53, `800 32px ${JP}`, '#7dffb0', w * 0.94); }],
  exit0: [640, 72, strip('↑ 出口 EXIT A1   Tokyo Street · Flyover', '#ffd21f', '#111')], exit1: [640, 72, strip('↑ 出口 EXIT B2   Kingsway Wines', '#ffd21f', '#111')],
  to0: [640, 72, strip('キングスウェイ北  for Kingsway North', NAVY, '#fff', '1')], to1: [640, 72, strip('リトル東京  for Little Tokyo', NAVY, '#fff', '1')],
  map: [768, 96, (g, w, h) => { fill(g, '#fafbfa', 0, 0, w, h); fill(g, GREEN, 40, h * 0.42, w - 80, 12); ['Bay Terminal', 'Little Tokyo', 'Kingsway North', 'Northline', 'Old Quarter', 'Harbour Pt'].forEach((t, i) => { const x = 60 + i * (w - 120) / 5; disc(g, x, h * 0.42 + 6, 12, '#fff'); g.strokeStyle = '#15181b'; g.lineWidth = 4; g.stroke(); text(g, t, x, h * 0.8, `700 18px ${EN}`, '#15181b', 118); }); }],
  tactile: [512, 32, (g, w, h) => { fill(g, '#e9b50c', 0, 0, w, h); for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 16) { disc(g, x, y, 4.6, '#c08f00'); disc(g, x - 1, y - 1, 3.6, '#ffdd55'); } }],
  hazard: [128, 64, (g, w, h) => { fill(g, '#f7c40c', 0, 0, w, h); for (let x = -64; x < w; x += 64) { g.fillStyle = '#17191b'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 96, 0); g.lineTo(x + 64, 0); g.fill(); } }],
  grille: [128, 64, (g, w, h) => { fill(g, '#8d9498', 0, 0, w, h); for (let x = 4; x < w; x += 8) fill(g, '#30363a', x, 5, 4, h - 10); }],
  seat: [128, 64, (g, w, h, r) => { fill(g, '#1f7a55', 0, 0, w, h); for (let i = 0; i < 60; i++) fill(g, r() < 0.5 ? '#2b9a6c' : '#155c3f', Math.floor(r() * 32) * 4, Math.floor(r() * 16) * 4, 4, 4); }],
  gate: [256, 128, (g, w, h) => { fill(g, '#d9dee0', 0, 0, w, h); fill(g, '#1450a8', 0, 0, w, 18); fill(g, '#0b0d10', 30, 34, 120, 62); text(g, 'きっぷ Tickets', 90, 65, `700 22px ${JP}`, '#7fd8ff', 112); fill(g, '#2a2f33', 172, 40, 54, 14); fill(g, '#2a2f33', 172, 66, 54, 30); disc(g, 200, 112, 7, '#37d067'); }],
};
/* Shelf packing, tallest first: pure, so node can build geometry with real uvs. */
const AT = {};
let USED = 0;
{
  let x = 0, y = 0, row = 0;
  for (const [k, [w, h]] of Object.entries(RECTS).sort((a, b) => b[1][1] - a[1][1] || b[1][0] - a[1][0])) {
    if (x + w + PAD * 2 > SIZE) { x = 0; y += row; row = 0; }
    AT[k] = [x + PAD, y + PAD, w, h]; x += w + PAD * 2; row = Math.max(row, h + PAD * 2);
  }
  USED = y + row;
}
export const atlasRoom = () => SIZE - USED;
let ATLAS = null;
function atlas() {
  if (ATLAS) return ATLAS;
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const g = c.getContext('2d');
  g.fillStyle = '#777'; g.fillRect(0, 0, SIZE, SIZE);
  for (const [k, [w, h, draw]] of Object.entries(RECTS)) {
    const s = document.createElement('canvas'); s.width = w; s.height = h; draw(s.getContext('2d'), w, h, mulberry32(k.length * 977 + w + k.charCodeAt(0)));
    const [x, y] = AT[k];
    g.drawImage(s, x - PAD, y - PAD, w + PAD * 2, h + PAD * 2);      // bleed, for the mip levels
    g.drawImage(s, x, y);
  }
  ATLAS = toTex(c);
  ATLAS.name = 'rail_atlas';
  return ATLAS;
}
function repeatTex(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size, mulberry32(size + 5)); return toTex(c); }
const wallTiles = () => repeatTex(512, (g, S, r) => {              // 1.2 m: glazed bricks, half bond
  fill(g, '#a9aca8', 0, 0, S, S);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 6; x++) { const v = 226 + r() * 22, w = S / 6, h = S / 12, X = (x + (y % 2) / 2) * w; for (const q of [X, X - S]) { fill(g, `rgb(${v},${v},${v - 5})`, q + 2, y * h + 2, w - 4, h - 4); fill(g, 'rgba(255,255,255,.5)', q + 4, y * h + 4, w - 9, 3); } }
});
const floorTiles = () => repeatTex(512, (g, S, r) => {             // 1.2 m: four terrazzo slabs
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const v = 176 + r() * 16; fill(g, `rgb(${v},${v - 2},${v - 6})`, x * S / 2, y * S / 2, S / 2, S / 2); }
  for (let i = 0; i < 2600; i++) fill(g, `rgba(${r() < 0.5 ? '60,58,56' : '250,248,240'},${r() * 0.35})`, r() * S, r() * S, 1 + r() * 4, 1 + r() * 3);
  g.strokeStyle = 'rgba(70,70,70,.8)'; g.lineWidth = 3; for (const k of [0, 0.5, 1]) { g.beginPath(); g.moveTo(k * S, 0); g.lineTo(k * S, S); g.moveTo(0, k * S); g.lineTo(S, k * S); g.stroke(); }
});

/* ------------------------------------------------------------------ materials */
/* What a train tells its shader: how far its doors stand open on each side (x:
   its -z side, y: +z), which way it is going, and where it is in its frame. */
const NIL2 = new THREE.Vector2(), NIL3 = new THREE.Vector3();
const doors = () => uniform(new THREE.Vector2()).onObjectUpdate(({ object }) => object.userData.doors ?? NIL2);
const going = () => uniform(0).onObjectUpdate(({ object }) => object.userData.dir ?? 0);
const placed = () => uniform(new THREE.Vector3()).onObjectUpdate(({ object }) => (object.userData.doors ? object.position : NIL3));
const slid = () => { const s = attribute('slide', 'vec2'); return positionLocal.add(vec3(dot(s, doors()), 0, 0)); };
/** `fx.x`: 0..3 is glow; 11 lights when the train goes +x, 12 when it goes -x. */
const glowOf = () => { const g = attribute('fx', 'vec3').x, d = going(); return select(g.greaterThan(11.5), select(d.lessThan(0), float(2.4), float(0.05)), select(g.greaterThan(10.5), select(d.greaterThan(0), float(2.4), float(0.05)), g)); };
const masked = ([f, a, b]) => { const u = positionWorld.x.sub(f.x).mul(f.c).add(positionWorld.z.sub(f.z).mul(f.s)); return u.greaterThan(a).and(u.lessThan(b)); };

/** Out of doors: the scene's sun, sky and lamps, plus each surface's own glow. `mask` = [frame, x0, x1]: seen only between. */
export function outdoor({ train = false, mask = null } = {}) {
  const m = new MeshStandardNodeMaterial({ map: atlas(), vertexColors: true, envMapIntensity: 0.8 }), fx = attribute('fx', 'vec3');
  m.emissiveNode = attribute('color', 'vec3').mul(texture(atlas(), uv()).rgb).mul(train ? glowOf() : fx.x);
  m.roughnessNode = fx.y; m.metalnessNode = fx.z;
  if (train) m.positionNode = slid();
  if (mask) m.maskNode = masked(mask);
  m.name = train ? 'rail_train' : 'rail_kit';
  return m;
}
export function trainGlass({ mask = null, under = false } = {}) {
  const m = under ? new MeshBasicNodeMaterial({ color: 0x8fb0b8, transparent: true, opacity: 0.12, depthWrite: false })
    : new MeshStandardNodeMaterial({ color: 0x24343a, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 1.6 });
  m.positionNode = slid();
  if (mask) m.maskNode = masked(mask);
  m.name = 'rail_glass';
  return m;
}
/**
 * Underground: nothing up there reaches down here, so the hall lights itself.
 * Two rows of tubes run the length of the ceiling; each fragment works out what
 * they give it (an endless line lamp is one division), the floor also mirrors
 * them, and past the platform ends it is dark. No lights, no bakes, no sun.
 */
export const LAMPS = [1.9, 5.6];
export function underground({ map = null, metres = 0, train = false, gloss = 0, hall }) {
  const m = new MeshBasicNodeMaterial(), fx = attribute('fx', 'vec3');
  const p = varying(positionLocal.add(placed())), n = normalLocal, tex = texture(map ?? atlas(), metres ? uv().div(metres) : uv()).rgb;
  let light = float(0.16).add(n.y.mul(0.05));
  for (const z of LAMPS) {
    const d = vec2(float(hall.ceil).sub(p.y), float(z).sub(p.z)), l2 = max(dot(d, d), 0.35), c = d.x.mul(n.y).add(d.y.mul(n.z)).div(l2.sqrt());
    light = light.add(clamp(c.mul(0.8).add(abs(n.x).mul(0.45)).add(0.24), 0.05, 1).mul(0.92).div(l2.sqrt().mul(0.62).add(0.35)));
  }
  const lit = smoothstep(hall.hx - 1.5, hall.hx + 9, abs(p.x)).oneMinus();
  let col = attribute('color', 'vec3').mul(tex).mul(max(light.mul(mix(float(0.05), float(1), lit)), train ? glowOf() : fx.x));
  if (gloss) {
    const v = normalize(positionWorld.sub(cameraPosition)), t = float(hall.ceil).div(max(v.y.negate(), 0.03));
    /* the hall may be turned: its own z axis against the view ray */
    const dz = v.x.mul(-hall.s).add(v.z.mul(hall.c)), z = p.z.add(dz.mul(t));
    const streak = LAMPS.reduce((s, q) => s.add(smoothstep(0.1, 0.75, abs(z.sub(q))).oneMinus()), float(0)), fres = pow(float(1).sub(clamp(v.y.negate(), 0, 1)), 3);
    col = col.add(vec3(1, 0.97, 0.9).mul(streak).mul(fres.mul(gloss).add(gloss * 0.12)).mul(lit).mul(max(n.y, 0)).mul(tex.x));
  }
  m.colorNode = col;
  if (train) m.positionNode = slid();
  m.name = 'rail_under';
  return m;
}
export const hallMaps = () => ({ wall: wallTiles(), floor: floorTiles() });
export function dropAtlas() { ATLAS?.dispose(); ATLAS = null; }

/* --------------------------------------------------------------- mesh builder */
const lin = new Map(), C = new THREE.Color();
const rgb = (hex) => { let v = lin.get(hex); if (!v) { C.set(hex); lin.set(hex, (v = [C.r, C.g, C.b])); } return v; };
/** Options: c colour, k its strength, t atlas cell, g glow, r roughness, m metalness, s door travel, uv cell part [u0,v0,u1,v1]. */
export class Mesher {
  constructor({ metres = false } = {}) { this.p = []; this.n = []; this.u = []; this.col = []; this.fx = []; this.sl = []; this.i = []; this.metres = metres; this.at(); }
  at(x = 0, y = 0, z = 0, turn = 0) { this.o = [x, y, z, Math.cos(turn), Math.sin(turn)]; return this; }      // turn: +x towards +z
  #pt(a) { const [x, y, z, c, s] = this.o; return [x + a[0] * c - a[2] * s, y + a[1], z + a[0] * s + a[2] * c]; }
  /** Bottom left, bottom right, top right, top left, as seen from the front. */
  quad(a, b, c, d, o = {}) {
    const q = [a, b, c, d].map((v) => this.#pt(v)), k = this.p.length / 3, sub = (i, j) => [q[i][0] - q[j][0], q[i][1] - q[j][1], q[i][2] - q[j][2]];
    let e = sub(1, 0), f = sub(3, 0); if (Math.hypot(...f) < 1e-6) f = sub(2, 0); if (Math.hypot(...e) < 1e-6) e = sub(2, 0);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, nn = n.map((v) => v / l);
    const el = Math.hypot(...e) || 1, up = [nn[1] * e[2] - nn[2] * e[1], nn[2] * e[0] - nn[0] * e[2], nn[0] * e[1] - nn[1] * e[0]].map((v) => v / el);
    const r = this.metres ? null : AT[o.t ?? 'white'], w = o.uv ?? [0, 0, 1, 1], col = rgb(o.c ?? 0xffffff).map((q) => q * (o.k ?? 1));
    q.forEach((v, j) => {
      this.p.push(...v); this.n.push(...nn); this.col.push(...col); this.fx.push(o.g ?? 0, o.r ?? 0.7, o.m ?? 0);
      const s = (o.s ?? 0) * this.o[3]; this.sl.push(q[0][2] < 0 ? s : 0, q[0][2] < 0 ? 0 : s);
      if (r) { const U = j === 1 || j === 2 ? w[2] : w[0], V = j > 1 ? w[3] : w[1]; this.u.push((r[0] + (o.t ? U : 0.2 + U * 0.6) * r[2]) / SIZE, 1 - (r[1] + (1 - (o.t ? V : 0.2 + V * 0.6)) * r[3]) / SIZE); }
      else this.u.push((v[0] * e[0] + v[1] * e[1] + v[2] * e[2]) / el, v[0] * up[0] + v[1] * up[1] + v[2] * up[2]);
    });
    this.i.push(k, k + 1, k + 2); if (d !== a) this.i.push(k, k + 2, k + 3);       // d === a: a triangle
    return this;
  }
  /** Faces: x X (min, max), y Y, z Z; `over` gives a face its own options. */
  box(x0, x1, y0, y1, z0, z1, o = {}, faces = 'xXyYzZ', over = {}) {
    const f = (k, a, b, c, d) => { if (faces.includes(k)) this.quad(a, b, c, d, over[k] ? { ...o, ...over[k] } : o); };
    f('z', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); f('Z', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    f('x', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); f('X', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    f('Y', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); f('y', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }
  /** A convex section [z, y] seen from +x going round clockwise (z to the left), run from x0 to x1. */
  prism(sec, x0, x1, o = {}, caps = true) {
    let area = 0; sec.forEach(([z, y], j) => { const [z2, y2] = sec[(j + 1) % sec.length]; area += z * y2 - z2 * y; });
    const s = area < 0 ? sec : sec.slice().reverse();
    s.forEach(([z, y], j) => { const [z2, y2] = s[(j + 1) % s.length]; this.quad([x0, y, z], [x1, y, z], [x1, y2, z2], [x0, y2, z2], o); });
    if (caps) for (let j = 1; j < s.length - 1; j++) { const [a, b, c] = [s[0], s[j], s[j + 1]], A1 = [x1, a[1], a[0]], A0 = [x0, a[1], a[0]]; this.quad(A1, [x1, c[1], c[0]], [x1, b[1], b[0]], A1, o); this.quad(A0, [x0, b[1], b[0]], [x0, c[1], c[0]], A0, o); }
    return this;
  }
  /** A round bar from a to b. */
  bar(a, b, rad, o = {}, sides = 6, cap = false) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u);
    const at = (p, t) => { const c = Math.cos(t) * rad, s = Math.sin(t) * rad; return [p[0] + u.x * c + v.x * s, p[1] + u.y * c + v.y * s, p[2] + u.z * c + v.z * s]; };
    for (let i = 0; i < sides; i++) { const t = (i / sides) * Math.PI * 2, t2 = ((i + 1) / sides) * Math.PI * 2; this.quad(at(a, t), at(a, t2), at(b, t2), at(b, t), o); if (cap) { this.quad(b, at(b, t), at(b, t2), b, o); this.quad(a, at(a, t2), at(a, t), a, o); } }
    return this;
  }
  /** A picture on a wall: centre, size, which way it looks (z, Z, x, X). */
  pic(t, x, y, z, w, h, face, o = {}) {
    const a = w / 2, b = h / 2, q = { Z: [[-a, 0], [a, 0]], z: [[a, 0], [-a, 0]], X: [[0, a], [0, -a]], x: [[0, -a], [0, a]] }[face];
    return this.quad([x + q[0][0], y - b, z + q[0][1]], [x + q[1][0], y - b, z + q[1][1]], [x + q[1][0], y + b, z + q[1][1]], [x + q[0][0], y + b, z + q[0][1]], { t, ...o });
  }
  get tris() { return this.i.length / 3; }
  geometry(train = false) {
    const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n));
    f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.col, 3); f('fx', this.fx, 3); if (train) f('slide', this.sl, 2);
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    g.computeBoundingSphere();
    return g;
  }
}
