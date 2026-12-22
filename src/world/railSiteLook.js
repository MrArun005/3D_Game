import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { attribute, positionGeometry, normalGeometry, normalView, modelViewMatrix, texture, uv, vec2, vec3, vec4, float, abs, clamp, cos, dot, floor, fract, fwidth, max, min, mix, mod, normalize, pow, select, sin, smoothstep, step, cameraPosition, modelWorldMatrixInverse, uniform } from 'three/tsl';
import { mulberry32 } from '../core/rng.js';
import { makeSheet, grain, SHADE, LINE_STOPS, JP, EN, fill, rr, text, lin, led } from './railLook.js';

/**
 * What the stations, the viaduct and the track are made of. A vertex says
 * which stuff it is (fx.w, SITE below) and the shader lays that stuff out in
 * metres: glazed brick, pavers, mosaic, ballast, cast concrete with its form
 * lines and rain streaks. Signs, posters and screens come off one 2048 sheet.
 */
export const SITE = { plain: 0, conc: 1, metal: 2, brick: 3, slab: 4, ballast: 5, wood: 6, tact: 7, grass: 8, mosaic: 9, tile: 10, clock: 11 };
const G = SHADE.commuter, B = SHADE.metro;
const N = LINE_STOPS.metro.map(([jp, en]) => ({ jp, en }));                        // 0 Kingsway North, 1 Little Tokyo, 2 Halstead Sands
const spread = (g, w, h, hue, k = 0) => { g.fillStyle = lin(g, 0, 0, w * 0.4, h, `hsl(${hue} 78% 58%)`, `hsl(${(hue + 48) % 360} 74% ${26 + k}%)`); g.fillRect(0, 0, w, h); };
/** Name boards. Harbour Line: white, a green band. Bay Metro: blue, a white disc. */
const nameRail = (i, left, right) => (g, w, h) => {
  fill(g, '#f8f9f7', 0, 0, w, h); fill(g, G.main, 0, h * 0.66, w, h * 0.13); fill(g, G.two, w * 0.45, h * 0.66, w * 0.1, h * 0.13);
  text(g, N[i].jp, w / 2, h * 0.27, `700 ${h * 0.3}px ${JP}`, '#14181a', w * 0.72); text(g, N[i].en, w / 2, h * 0.54, `700 ${h * 0.13}px ${EN}`, '#14181a', w * 0.6);
  g.lineWidth = 5; g.strokeStyle = G.main; rr(g, w * 0.03, h * 0.1, h * 0.34, h * 0.38, 8); g.stroke(); text(g, 'HL', w * 0.03 + h * 0.17, h * 0.2, `800 ${h * 0.12}px ${EN}`, '#14181a'); text(g, i === 1 ? '01' : '02', w * 0.03 + h * 0.17, h * 0.36, `800 ${h * 0.16}px ${EN}`, '#14181a');
  if (left) text(g, `◀ ${left}`, w * 0.03, h * 0.9, `600 ${h * 0.1}px ${EN}`, '#14181a', w * 0.44, 'left'); if (right) text(g, `${right} ▶`, w * 0.97, h * 0.9, `600 ${h * 0.1}px ${EN}`, '#14181a', w * 0.44, 'right');
};
const nameMetro = (i, left, right) => (g, w, h) => {
  fill(g, B.main, 0, 0, w, h); fill(g, B.two, 0, h * 0.8, w, h * 0.05); g.beginPath(); g.arc(h * 0.42, h * 0.4, h * 0.3, 0, 7); g.fillStyle = '#fff'; g.fill(); text(g, `M${i + 1}`, h * 0.42, h * 0.42, `900 ${h * 0.27}px ${EN}`, B.main, h * 0.5);
  text(g, N[i].en, h * 0.86, h * 0.27, `800 ${h * 0.25}px ${EN}`, '#fff', w - h, 'left'); text(g, N[i].jp, h * 0.86, h * 0.57, `700 ${h * 0.2}px ${JP}`, '#dbe8ff', w - h, 'left');
  if (left) text(g, `◀ ${left}`, w * 0.03, h * 0.92, `600 ${h * 0.09}px ${EN}`, '#fff', w * 0.45, 'left'); if (right) text(g, `${right} ▶`, w * 0.97, h * 0.92, `600 ${h * 0.09}px ${EN}`, '#fff', w * 0.45, 'right');
};
const depart = (title, c, rows) => (g, w, h) => {
  fill(g, '#090b0d', 0, 0, w, h); fill(g, c, 0, 0, w, h * 0.2); text(g, title, w * 0.03, h * 0.105, `700 ${h * 0.12}px ${JP}`, '#fff', w * 0.7, 'left'); text(g, '発車案内 Departures', w * 0.97, h * 0.105, `700 ${h * 0.1}px ${JP}`, '#fff', w * 0.4, 'right');
  rows.forEach(([a, b, d], i) => { const y = h * (0.33 + i * 0.2); if (i % 2) fill(g, '#12161a', 0, y - h * 0.1, w, h * 0.2); text(g, a, w * 0.03, y, `700 ${h * 0.12}px ${JP}`, '#6fe08a', w * 0.15, 'left'); text(g, b, w * 0.2, y, `700 ${h * 0.125}px ${JP}`, '#ffb84a', w * 0.56, 'left'); text(g, d, w * 0.97, y, `700 ${h * 0.12}px ${JP}`, '#fff', w * 0.2, 'right'); });
  g.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
};
/** Hung direction signs: a tag, an arrow, two languages. */
const guide = (bg, ink, tag, tagBg, arrow, jp, en) => (g, w, h) => {
  fill(g, bg, 0, 0, w, h); const p = h * 0.14; rr(g, p, p, h * 0.72, h * 0.72, h * 0.1, tagBg); text(g, tag, p + h * 0.36, h * 0.52, `900 ${h * 0.42}px ${EN}`, bg === '#ffd21f' ? '#ffd21f' : '#fff', h * 0.64);
  text(g, arrow, h * 1.28, h * 0.5, `900 ${h * 0.56}px ${EN}`, ink); text(g, jp, h * 1.75, h * 0.34, `800 ${h * 0.36}px ${JP}`, ink, w - h * 1.95, 'left'); text(g, en, h * 1.75, h * 0.73, `700 ${h * 0.23}px ${EN}`, ink, w - h * 1.95, 'left');
};
const poster = (hue, big, small, kind) => (g, w, h, r) => {
  spread(g, w, h, hue);
  if (kind === 0) for (let i = 0; i < 26; i++) { const x = w * (0.2 + r() * 0.65), y = h * (0.1 + r() * 0.42), q = 10 + r() * 26; g.strokeStyle = `hsl(${r() * 360} 95% 72%)`; g.lineWidth = 2; for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283; g.beginPath(); g.moveTo(x + Math.cos(a) * q * 0.3, y + Math.sin(a) * q * 0.3); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.stroke(); } }
  if (kind === 1) { g.fillStyle = '#ffe7a6'; g.beginPath(); g.arc(w * 0.7, h * 0.24, w * 0.15, 0, 7); g.fill(); for (let i = 0; i < 6; i++) { g.fillStyle = `hsla(${190 + i * 5},75%,${66 - i * 8}%,.95)`; g.beginPath(); g.moveTo(0, h * (0.36 + i * 0.05)); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (0.36 + i * 0.05) + Math.sin(x / (18 + i * 5) + i * 2) * h * 0.014); g.lineTo(w, h * 0.72); g.lineTo(0, h * 0.72); g.fill(); } }
  if (kind === 2) { g.fillStyle = '#eef3f6'; g.beginPath(); g.moveTo(0, h * 0.62); g.lineTo(w * 0.36, h * 0.2); g.lineTo(w * 0.52, h * 0.36); g.lineTo(w * 0.66, h * 0.26); g.lineTo(w, h * 0.62); g.fill(); g.fillStyle = '#6f8fa8'; g.beginPath(); g.moveTo(w * 0.36, h * 0.2); g.lineTo(w * 0.5, h * 0.62); g.lineTo(w * 0.24, h * 0.62); g.lineTo(w * 0.33, h * 0.36); g.fill(); }
  if (kind === 3) { g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(w / 2, h * 0.42, w * 0.34, h * 0.1, 0, 0, 7); g.fill(); g.fillStyle = '#7d1c15'; g.beginPath(); g.ellipse(w / 2, h * 0.41, w * 0.29, h * 0.075, 0, 0, 7); g.fill(); g.strokeStyle = '#f2cf74'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(w * (0.34 + i * 0.04), h * 0.41, w * 0.05, h * 0.03, i, 0, 5); g.stroke(); } g.fillStyle = '#fdf3dd'; g.beginPath(); g.arc(w * 0.62, h * 0.4, w * 0.055, 0, 7); g.fill(); g.fillStyle = '#ffb21a'; g.beginPath(); g.arc(w * 0.62, h * 0.4, w * 0.03, 0, 7); g.fill(); }
  fill(g, 'rgba(0,0,0,.32)', 0, h * 0.7, w, h * 0.3); text(g, big, w / 2, h * 0.79, `900 ${h * 0.115}px ${JP}`, '#fff', w * 0.9); text(g, small, w / 2, h * 0.91, `700 ${h * 0.052}px ${EN}`, '#fff', w * 0.9);
};
const shopSign = (t, sub, bg, ink) => (g, w, h) => { g.fillStyle = lin(g, 0, 0, 0, h, bg, bg, '#000'); g.fillRect(0, 0, w, h); fill(g, ink, 0, h * 0.07, w, 3); fill(g, ink, 0, h * 0.9, w, 3); text(g, t, w * 0.5, h * 0.42, `900 ${h * 0.5}px ${JP}`, ink, w * 0.92); text(g, sub, w * 0.5, h * 0.78, `700 ${h * 0.17}px ${EN}`, ink, w * 0.92); };
const tall = (t, bg, ink) => (g, w, h) => { fill(g, bg, 0, 0, w, h); g.strokeStyle = ink; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); const n = [...t], s = Math.min(w * 0.74, (h - 20) / n.length); n.forEach((c, i) => text(g, c, w / 2, h / 2 + (i - (n.length - 1) / 2) * s, `900 ${s * 0.92}px ${JP}`, ink)); };
const menu = (items) => (g, w, h) => { fill(g, '#f5e8c8', 0, 0, w, h); items.forEach(([t, p], i) => { const y = h * (i + 0.5) / items.length; text(g, t, w * 0.06, y, `800 ${h * 0.62 / items.length}px ${JP}`, '#7d1c15', w * 0.6, 'left'); text(g, p, w * 0.94, y, `800 ${h * 0.55 / items.length}px ${EN}`, '#2a2018', w * 0.3, 'right'); fill(g, 'rgba(90,60,30,.35)', w * 0.05, h * (i + 1) / items.length - 1, w * 0.9, 1); }); };
const wave = (g, w, h, r, sky, sea) => {
  g.fillStyle = lin(g, 0, 0, 0, h, ...sky); g.fillRect(0, 0, w, h);
  for (let k = 0; k < 7; k++) { g.fillStyle = sea[k % sea.length]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.46 + k * 0.075) + Math.sin(x / (46 + k * 11) + k * 1.9) * h * 0.06); g.lineTo(w, h); g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.stroke(); }
};
const CELLS = {
  white: [16, 16, (g, w, h) => fill(g, '#fff', 0, 0, w, h)],
  railLT: [560, 190, nameRail(1, '', 'Halstead Sands')], railHS: [560, 190, nameRail(2, 'Little Tokyo', '')],
  metKN: [560, 160, nameMetro(0, '', 'Little Tokyo')], metLT: [560, 160, nameMetro(1, 'Kingsway North', 'Halstead Sands')], metHS: [560, 160, nameMetro(2, 'Little Tokyo', '')],
  depLT: [420, 170, depart('湾岸線', G.main, [['普通', '海岸 Halstead Sands', '1'], ['快速', '通過 Passing', '2'], ['普通', '海岸 Halstead Sands', '1'], ['普通', '海岸 Halstead Sands', '1']])],
  depHS: [420, 170, depart('海岸駅', G.main, [['普通', 'リトル東京 Little Tokyo', '1'], ['回送', 'Out of service', '2'], ['地下鉄', 'リトル東京 Little Tokyo', '3'], ['地下鉄', '北 Kingsway North', '3']])],
  depM: [420, 170, depart('ベイメトロ', B.main, [['次発', '海岸 Halstead Sands', '1'], ['続行', '北 Kingsway North', '1'], ['次発', '海岸 Halstead Sands', '1'], ['続行', '北 Kingsway North', '1']])],
  exit: [420, 74, guide('#ffd21f', '#121212', '出', '#121212', '↑', '出口  EXIT', 'Street level')], exitH: [420, 74, guide('#ffd21f', '#121212', '出', '#121212', '→', '海岸  THE SANDS', 'Beach · promenade · pier')],
  toRail: [420, 74, guide('#12201e', '#fff', 'HL', G.main, '→', '湾岸線 のりば 1', 'Harbour Line · for Little Tokyo')], toMet: [420, 74, guide('#0e1733', '#fff', 'M', B.main, '→', '地下鉄 のりば 3', 'Bay Metro · for Little Tokyo')], pf: [420, 74, guide('#12201e', '#fff', '1', G.main, '↓', '海岸 方面', 'for Halstead Sands')], pfM: [420, 74, guide('#0e1733', '#fff', 'M', B.main, '↓', 'ベイメトロ のりば', 'All trains')],
  wcs: [150, 74, (g, w, h) => { fill(g, '#0f3f8f', 0, 0, w, h); for (const [x, sk] of [[38, 0], [76, 1], [114, 2]]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 18, 7, 0, 7); g.fill(); if (sk === 1) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x + 13, 52); g.lineTo(x - 13, 52); g.fill(); } else fill(g, '#fff', x - 8, 27, 16, 25); fill(g, '#fff', x - 6, 50, 5, 16); fill(g, '#fff', x + 1, 50, 5, 16); } }],
  map: [900, 230, (g, w, h) => {
    fill(g, '#fbfcfc', 0, 0, w, h); text(g, '路線図  RAILWAY MAP', 24, 26, `800 25px ${JP}`, '#15191c', 400, 'left'); const X = (i) => 130 + i * 320, line = (c, y, a, b) => { g.strokeStyle = c; g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(a), y); g.lineTo(X(b), y); g.stroke(); };
    line(B.main, 92, 0, 2); line(G.main, 134, 1, 2); N.forEach((s, i) => { rr(g, X(i) - 13, i ? 78 : 80, 26, i ? 70 : 26, 13, '#fff'); g.lineWidth = 5; g.strokeStyle = '#15191c'; g.stroke(); text(g, s.jp, X(i), 178, `800 22px ${JP}`, '#15191c', 260); text(g, s.en, X(i), 204, `700 17px ${EN}`, '#3a4348', 260); });
    rr(g, 600, 12, 130, 28, 6, G.main); text(g, 'Harbour Line', 665, 27, `800 17px ${EN}`, '#fff'); rr(g, 744, 12, 130, 28, 6, B.main); text(g, 'Bay Metro', 809, 27, `800 17px ${EN}`, '#fff'); }],
  time: [260, 340, (g, w, h) => { fill(g, '#fbfcfc', 0, 0, w, h); fill(g, G.main, 0, 0, w, 42); text(g, '時刻表 TIMETABLE', w / 2, 22, `800 20px ${JP}`, '#fff', w * 0.9); for (let i = 0; i < 18; i++) { const y = 56 + i * 15.4; fill(g, i % 2 ? '#eef2f1' : '#fff', 0, y - 7, w, 15); text(g, `${5 + i}`, 22, y, `800 13px ${EN}`, G.dark); for (let k = 0; k < 9; k++) text(g, `${(3 + ((i * 7 + k * 6.6) % 57)) | 0}`.padStart(2, '0'), 54 + k * 23, y, `600 11px ${EN}`, k % 3 === 1 ? '#c22' : '#333'); } }],
  p0: [230, 324, poster(338, '花火大会', 'HALSTEAD BAY · AUG 12', 0)], p1: [230, 324, poster(196, '夏の海へ', 'HALSTEAD SANDS · BY TRAIN', 1)], p2: [230, 324, poster(212, '山と湯。', 'WEEKEND RAIL PASS', 2)], p3: [230, 324, poster(18, '拉麺祭', 'NOODLE WEEK · LITTLE TOKYO', 3)], p4: [230, 324, poster(268, '夜の音楽祭', 'BAY SOUND · FRI 20:00', 0)], p5: [230, 324, poster(160, '新緑ハイク', 'WALK THE KESAR PASS', 2)],
  murLT: [660, 162, (g, w, h, r) => { wave(g, w, h, r, ['#f6c9a0', '#ef8e6a', '#7e4a7a'], ['#1d3a6e', '#28558f', '#3a78b0', '#5fa3cc']); g.fillStyle = '#e23b2e'; g.beginPath(); g.arc(w * 0.3, h * 0.3, h * 0.2, 0, 7); g.fill(); g.fillStyle = '#e9eff4'; g.beginPath(); g.moveTo(w * 0.52, h * 0.52); g.lineTo(w * 0.68, h * 0.14); g.lineTo(w * 0.74, h * 0.14); g.lineTo(w * 0.92, h * 0.52); g.fill(); for (let i = 0; i < 60; i++) { g.fillStyle = '#ffd3dc'; g.beginPath(); g.ellipse(r() * w, r() * h * 0.6, 6, 3.4, r() * 6, 0, 7); g.fill(); } }],
  murKN: [660, 162, (g, w, h, r) => { g.fillStyle = lin(g, 0, 0, w, 0, '#14323c', '#1d5560', '#d9a441'); g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const x = r() * w, q = 30 + r() * 120; g.fillStyle = `hsla(${[186, 42, 20, 200][i % 4]} 60% ${30 + r() * 40}% / .75)`; if (i % 3) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + q / 2, h - q * 1.7); g.lineTo(x + q, h); g.fill(); } else { g.beginPath(); g.arc(x, h * r(), q * 0.3, 0, 7); g.fill(); } } }],
  murHS: [660, 162, (g, w, h, r) => { wave(g, w, h, r, ['#8fd3ee', '#dff3f5', '#fbe9c4'], ['#1aa0a8', '#23b6b4', '#4fd0c4', '#9be5d5', '#f2dfae']); for (let i = 0; i < 9; i++) { const x = w * (0.05 + i * 0.11), y = h * (0.18 + r() * 0.16); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(x - 12, y, 12, 3.5, 6); g.arc(x + 12, y, 12, 3.4, 5.9); g.stroke(); } }],
  sRamen: [500, 92, shopSign('らーめん 高架下', 'NOODLES UNDER THE LINE', '#a5161a', '#ffe9b8')], sIza: [500, 92, shopSign('居酒屋 終電', 'LAST TRAIN BAR', '#1c130d', '#ffb347')], sCafe: [500, 92, shopSign('喫茶 アンダーパス', 'COFFEE UNDERPASS', '#16392b', '#f2e6cf')], sBook: [500, 92, shopSign('古本 レコード', 'USED BOOKS & RECORDS', '#20304c', '#ffd98a')], sKiosk: [500, 92, shopSign('海の売店', 'SANDS KIOSK · ICE · DRINKS', '#0f7f86', '#fff')], sTick: [500, 92, shopSign('きっぷうりば', 'TICKETS', '#0b3b39', '#fff')], sStaff: [500, 92, shopSign('駅務室', 'STATION OFFICE', '#1d3557', '#fff')],
  vRamen: [72, 260, tall('拉麺', '#ffdf4d', '#b3161b')], vBar: [72, 260, tall('酒場', '#b3161b', '#fff')], vCafe: [72, 260, tall('珈琲', '#16392b', '#f2e6cf')], vBook: [72, 260, tall('古本', '#20304c', '#ffd98a')], lamp: [72, 104, (g, w, h) => { g.fillStyle = lin(g, 0, 0, w, 0, '#c5281b', '#ff6a3c', '#c5281b'); g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 9) fill(g, 'rgba(60,0,0,.35)', 0, y, w, 1.5); text(g, '酒', w / 2, h / 2, `900 52px ${JP}`, '#fff6e0'); }],
  mRamen: [300, 150, menu([['醤油らーめん', '$9'], ['味噌らーめん', '$10'], ['餃子 六個', '$5'], ['替玉', '$2']])], mIza: [300, 150, menu([['生ビール', '$6'], ['焼鳥 五本', '$8'], ['日本酒', '$7'], ['枝豆', '$4']])], mCafe: [300, 150, menu([['珈琲 Coffee', '$3'], ['ラテ Latte', '$4'], ['抹茶 Matcha', '$5'], ['たまごサンド', '$5']])],
  noren: [420, 76, (g, w, h) => { for (let i = 0; i < 5; i++) { fill(g, '#1d3f78', i * w / 5, 0, w / 5, h); fill(g, '#0e2347', i * w / 5, 0, 5, h); text(g, 'らーめん!'[i], (i + 0.5) * w / 5, h * 0.5, `900 50px ${JP}`, '#fff'); } }], norenR: [420, 76, (g, w, h) => { for (let i = 0; i < 4; i++) { fill(g, '#7d1c15', i * w / 4, 0, w / 4, h); fill(g, '#4d0e0a', i * w / 4, 0, 5, h); text(g, '居酒屋や'[i], (i + 0.5) * w / 4, h * 0.5, `900 50px ${JP}`, '#ffe9c8'); } }],
  spines: [512, 90, (g, w, h, r) => { fill(g, '#17120d', 0, 0, w, h); for (let x = 0; x < w;) { const q = 5 + r() * 12, t = h * (0.7 + r() * 0.28); fill(g, `hsl(${r() * 360} ${30 + r() * 45}% ${28 + r() * 45}%)`, x, h - t, q - 1, t); fill(g, 'rgba(255,255,255,.6)', x + 1, h - t * 0.8, q - 3, 3); x += q; } }],
  vend: [230, 86, (g, w, h) => { fill(g, '#e9eef0', 0, 0, w, h); for (let i = 0; i < 9; i++) { fill(g, '#c22', 10 + i * 24, 8, 18, 7); text(g, '$2', 19 + i * 24, 23, `800 10px ${EN}`, '#222'); } fill(g, '#101416', 12, 34, 90, 42); text(g, 'つめた〜い', 57, 54, `900 17px ${JP}`, '#7fd8ff'); fill(g, '#2a2f33', 150, 36, 64, 12); fill(g, '#c9a227', 150, 56, 20, 20); fill(g, '#22282c', 182, 56, 32, 20); }],
  tick: [230, 170, (g, w, h) => { fill(g, '#dfe4e6', 0, 0, w, h); fill(g, G.main, 0, 0, w, 18); fill(g, '#0b1016', 14, 30, 140, 84); fill(g, '#123a5c', 20, 36, 128, 72); text(g, 'きっぷ TICKETS', 84, 50, `800 14px ${JP}`, '#fff', 120); for (let i = 0; i < 6; i++) { rr(g, 26 + (i % 3) * 40, 62 + (i / 3 | 0) * 22, 34, 17, 3, ['#2aa198', '#d98e2b', '#cb4b16'][i % 3]); text(g, `$${1 + i}`, 43 + (i % 3) * 40, 71 + (i / 3 | 0) * 22, `800 11px ${EN}`, '#fff'); } fill(g, '#2a2f33', 172, 32, 44, 9); fill(g, '#2a2f33', 172, 54, 44, 26); fill(g, '#f0c011', 172, 92, 44, 20); fill(g, '#2a2f33', 24, 128, 120, 26); }],
  gate: [120, 120, (g, w, h) => { fill(g, '#0b1016', 0, 0, w, h); g.beginPath(); g.arc(60, 52, 36, 0, 7); g.fillStyle = '#1c9be0'; g.fill(); text(g, 'IC', 60, 54, `900 34px ${EN}`, '#fff'); text(g, 'タッチ', 60, 103, `800 20px ${JP}`, '#8fd4ff'); }], go: [90, 90, (g, w, h) => { fill(g, '#04140a', 0, 0, w, h); text(g, '↑', 45, 48, `900 78px ${EN}`, '#3cff8a'); }], stopx: [90, 90, (g, w, h) => { fill(g, '#1a0505', 0, 0, w, h); text(g, '×', 45, 48, `900 92px ${EN}`, '#ff4030'); }],
  clock: [190, 190, (g, w, h) => { fill(g, '#fdfdfb', 0, 0, w, h); g.translate(95, 95); for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * Math.PI / 30); fill(g, '#111', i % 5 ? -1 : -3, -88, i % 5 ? 2 : 6, i % 5 ? 8 : 18); g.restore(); } g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fillStyle = '#111'; g.fill(); }],
  hazard: [128, 64, (g, w, h) => { fill(g, '#f7c40c', 0, 0, w, h); for (let x = -64; x < w; x += 64) { g.fillStyle = '#17191b'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 96, 0); g.lineTo(x + 64, 0); g.fill(); } }],
  low: [600, 44, (g, w, h) => { fill(g, '#f7c40c', 0, 0, w, h); for (let x = -40; x < w; x += 44) { g.fillStyle = '#15171a'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 22, h); g.lineTo(x + 44, 0); g.lineTo(x + 22, 0); g.fill(); } fill(g, '#f7c40c', w * 0.26, 0, w * 0.48, h); text(g, '桁下 6.3m  LOW BRIDGE', w / 2, h * 0.53, `900 28px ${JP}`, '#15171a', w * 0.46); }],
  grille: [128, 64, (g, w, h) => { fill(g, '#8d9498', 0, 0, w, h); for (let x = 4; x < w; x += 8) fill(g, '#30363a', x, 5, 4, h - 10); }],
  shut: [256, 200, (g, w, h) => { for (let y = 0; y < h; y += 10) { g.fillStyle = lin(g, 0, y, 0, y + 10, '#b3b9bb', '#8b9295', '#5d6467'); g.fillRect(0, y, w, 10); } g.save(); g.translate(w / 2, h * 0.6); g.rotate(-0.1); g.font = `900 58px ${EN}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 13; g.strokeStyle = '#20104a'; g.strokeText('BAYSIDE', 0, 0, 230); g.fillStyle = '#ff5fa2'; g.fillText('BAYSIDE', 0, 0, 230); g.restore(); }],
  via: [900, 92, (g, w, h) => { fill(g, '#f6f8f6', 0, 0, w, h); fill(g, G.main, 0, h * 0.86, w, h * 0.14); rr(g, 12, 10, 82, 62, 10, G.main); text(g, 'HB', 53, 43, `900 italic 44px ${EN}`, '#fff'); text(g, 'リトル東京駅', 112, 42, `900 54px ${JP}`, '#12161a', 340, 'left'); text(g, 'LITTLE TOKYO STATION', 886, 42, `800 36px ${EN}`, '#12161a', 420, 'right'); }],
  sands: [900, 92, (g, w, h) => { fill(g, '#0f7f86', 0, 0, w, h); text(g, 'ハルステッド海岸', 20, 48, `900 56px ${JP}`, '#fff', 420, 'left'); text(g, 'HALSTEAD SANDS', 882, 49, `900 50px ${EN}`, '#fff', 430, 'right'); }],
  metA: [560, 80, guide(B.main, '#fff', 'M', '#0d2a7a', '↓', '地下鉄 リトル東京駅', 'Metro · Little Tokyo Station')], metB: [560, 80, guide(B.main, '#fff', 'M', '#0d2a7a', '↓', '地下鉄 キングスウェイ北駅', 'Metro · Kingsway North Station')], m: [180, 180, (g, w, h) => { fill(g, B.main, 0, 0, w, h); g.beginPath(); g.arc(90, 90, 74, 0, 7); g.fillStyle = '#fff'; g.fill(); text(g, 'M', 90, 96, `900 104px ${EN}`, B.main); }],
};
export const SIGNS = makeSheet(CELLS);

/* Round stones, tiling at a metre: normal in r, g, shade in b, height in a. */
let STONES = null;
function stones() {
  if (STONES) return STONES;
  const S = 256, n = 15, r = mulberry32(88), P = Array.from({ length: n * n }, () => [r(), r(), r(), r()]), d = new Uint8Array(S * S * 4), H = new Float32Array(S * S), I = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = (x / S) * n, Y = (y / S) * n; let a = 9, b = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = Math.floor(X) + i, cy = Math.floor(Y) + j, q = P[((cy + n) % n) * n + ((cx + n) % n)], dx = cx + q[0] - X, dy = cy + q[1] - Y, e = Math.max(Math.abs(dx * 0.9 + dy * 0.45 * q[3]), Math.abs(dy)) * 0.5 + Math.hypot(dx, dy) * 0.5; if (e < a) { b = a; a = e; id = q[2]; } else if (e < b) b = e; }
    H[y * S + x] = Math.min(1, (b - a) * 2.2); I[y * S + x] = id;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x, gx = H[y * S + ((x + 1) % S)] - H[y * S + ((x + S - 1) % S)], gy = H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x]; d[k * 4] = 128 - gx * 260 < 0 ? 0 : Math.min(255, 128 - gx * 260); d[k * 4 + 1] = Math.max(0, Math.min(255, 128 - gy * 260)); d[k * 4 + 2] = I[k] * 255; d[k * 4 + 3] = H[k] * 255; }
  STONES = new THREE.DataTexture(d, S, S); STONES.wrapS = STONES.wrapT = THREE.RepeatWrapping; STONES.magFilter = THREE.LinearFilter; STONES.minFilter = THREE.LinearMipmapLinearFilter; STONES.generateMipmaps = true; STONES.anisotropy = 4; STONES.needsUpdate = true; return STONES;
}
export function dropSite() { SIGNS.drop(); STONES?.dispose(); STONES = null; }

const is = (k, n) => step(abs(k.sub(n)), 0.5);
/** The hands of every station clock: how far round the hour and the minute hand are, clockwise from twelve, in radians. The dial is a picture; the shader lays the hands on it. */
export const HANDS = uniform(new THREE.Vector2());
export function setClocks(hour) { const h = ((hour % 24) + 24) % 24; HANDS.value.set(((h % 12) / 12) * Math.PI * 2, (h % 1) * Math.PI * 2); }
const DIAL = SIGNS.cell('clock');
/** 1 on a hand of half width w from `back` behind the middle to `tip`, the dial being 1 in radius. */
const hand = (at, a, w, back, tip, px) => { const s = sin(a), c = cos(a), along = at.x.mul(s).add(at.y.mul(c)), off = abs(at.x.mul(c).sub(at.y.mul(s))); return smoothstep(px.negate(), px, float(w).sub(off)).mul(smoothstep(px.negate(), px, along.add(back))).mul(smoothstep(px.negate(), px, float(tip).sub(along))); };
/**
 * where: 'day' lit by the sky; 'hall' underground, lit by tubes along x at each
 * [z] of `tubes`, height `top`; 'tunnel' only by what a vertex glows with.
 */
export function siteMaterial(where = 'day', { tubes = [2, 6], top = 3.8 } = {}) {
  const m = new MeshStandardNodeMaterial({ envMapIntensity: 0.9 }), fx = attribute('fx', 'vec4'), k = fx.w, P = positionGeometry, Nn = normalGeometry;
  const flat = step(0.7, abs(Nn.y)), sideX = step(0.7, abs(Nn.x)).mul(flat.oneMinus()), q = mix(mix(P.xy, P.zy, sideX), P.xz, flat).toVar();
  const tu = mix(vec3(1, 0, 0), vec3(0, 0, 1), sideX), tv = mix(vec3(0, 1, 0), vec3(0, 0, 1), flat);
  const blot = texture(grain(), q.mul(0.19)).g, fine = texture(grain(), q.mul(1.7)), drip = texture(grain(), vec2(q.x.mul(0.55), q.y.mul(0.045))).b;
  const conc = is(k, SITE.conc), brick = is(k, SITE.brick), slab = is(k, SITE.slab), mos = is(k, SITE.mosaic), tile = is(k, SITE.tile), bal = is(k, SITE.ballast), wood = is(k, SITE.wood), tact = is(k, SITE.tact), grass = is(k, SITE.grass), laid = clamp(brick.add(slab).add(mos).add(tile), 0, 1);
  /* anything laid in courses */
  const sz = vec2(0.2, 0.1).mul(brick).add(vec2(0.6, 0.6).mul(slab)).add(vec2(0.05, 0.05).mul(mos)).add(vec2(0.3, 0.6).mul(tile)).add(laid.oneMinus());
  const row = floor(q.y.div(sz.y)), g = vec2(q.x.div(sz.x).add(mod(row, 2).mul(0.5).mul(brick)), q.y.div(sz.y)), f = fract(g), id = fract(sin(dot(floor(g), vec2(12.99, 78.23))).mul(43758.5)), edge = min(min(f.x, f.x.oneMinus()).mul(sz.x), min(f.y, f.y.oneMinus()).mul(sz.y));
  const wide = max(fwidth(q.x), fwidth(q.y)), near = smoothstep(sz.x.mul(0.6), sz.x.mul(0.12), wide), joint = smoothstep(float(0.0022).add(wide.mul(0.6)), float(0.005).add(wide.mul(0.9)), edge).oneMinus().mul(laid).mul(near);
  /* stones */
  const s1 = texture(stones(), q.mul(1.05)), s2 = texture(stones(), q.yx.mul(0.61).add(0.37)), st = mix(s1, s2, step(0.5, texture(grain(), q.mul(0.07)).g)), dots = vec2(fract(q.x.div(0.06)).sub(0.5), fract(q.y.div(0.06)).sub(0.5)), dome = smoothstep(0.34, 0.2, dots.length()).mul(smoothstep(0.03, 0.01, wide));
  let col = attribute('color', 'vec3').mul(texture(SIGNS.map(), uv()).rgb);
  col = col.mul(laid.mul(id.sub(0.5)).mul(mos.mul(0.5).add(0.16)).add(1)); col = mix(col, vec3(0.36, 0.35, 0.33).mul(attribute('color', 'vec3').mul(0.6).add(0.3)), joint.mul(0.75));
  col = col.mul(slab.mul(fine.r.sub(0.5)).mul(0.22).add(1));
  /* cast concrete: lifts, tie holes, rain from the edges down */
  const lift = smoothstep(0.012, 0.004, abs(fract(q.y.div(1.2)).sub(0.5)).mul(1.2)).mul(flat.oneMinus()).mul(smoothstep(0.03, 0.008, wide)), rain = smoothstep(0.5, 0.86, drip).mul(flat.oneMinus());
  col = col.mul(conc.mul(blot.sub(0.5).mul(0.42).add(fine.g.sub(0.5).mul(0.16)).sub(lift.mul(0.22)).sub(rain.mul(0.3))).add(1));
  col = mix(col, col.mul(st.b.mul(0.75).add(0.5)).mul(st.a.mul(0.85).add(0.2)), bal); col = col.mul(bal.add(grass).mul(blot.sub(0.5)).mul(0.5).add(1));
  col = mix(col, mix(vec3(0.05, 0.075, 0.022), vec3(0.17, 0.17, 0.06), clamp(blot.mul(1.5).sub(0.4).add(fine.r.sub(0.5).mul(0.5)), 0, 1)), grass);
  col = col.mul(wood.mul(texture(grain(), vec2(q.x.mul(0.35), q.y.mul(7))).r.sub(0.5)).mul(0.5).add(1)); col = col.mul(tact.mul(dome.mul(0.5).sub(0.14)).add(1));
  col = col.mul(is(k, SITE.metal).mul(blot.sub(0.5).mul(0.2).sub(smoothstep(0.6, 0.9, drip).mul(0.16))).add(1));
  const dial = uv().sub(vec2(DIAL[0], DIAL[1])).div(vec2(DIAL[2] - DIAL[0], DIAL[3] - DIAL[1])).mul(2).sub(1), px = max(fwidth(dial.x), fwidth(dial.y)).mul(0.7).add(1e-4);
  col = mix(col, vec3(0.006), max(hand(dial, HANDS.x, 0.055, 0.12, 0.54, px), hand(dial, HANDS.y, 0.037, 0.16, 0.8, px)).mul(is(k, SITE.clock)));
  const wear = clamp(blot.sub(0.45).mul(2), 0, 1);
  m.roughnessNode = clamp(fx.y.add(laid.mul(joint.mul(0.5).add(wear.mul(0.12)))).add(conc.mul(fine.r.sub(0.5)).mul(0.15)), 0.05, 1); m.metalnessNode = where === 'day' ? fx.z : float(0);
  /* relief */
  const bx = f.x.sub(0.5).sign().mul(step(min(f.x, f.x.oneMinus()).mul(sz.x), 0.009)), by = f.y.sub(0.5).sign().mul(step(min(f.y, f.y.oneMinus()).mul(sz.y), 0.009));
  const bump = vec2(bx, by).mul(laid.mul(near).mul(0.32)).add(st.rg.sub(0.5).mul(bal).mul(1.9)).add(dots.mul(tact).mul(smoothstep(0.38, 0.3, dots.length())).mul(smoothstep(0.03, 0.01, wide)).mul(2.6)).add(vec2(fine.r.sub(0.5), fine.g.sub(0.5)).mul(conc.mul(0.22).add(grass.mul(0.8)).add(wood.mul(0.1))));
  const push = tu.mul(bump.x).add(tv.mul(bump.y));
  m.normalNode = normalize(normalView.add(modelViewMatrix.mul(vec4(push, 0)).xyz));
  if (where === 'day') { m.colorNode = col; m.emissiveNode = col.mul(fx.x); }
  else {
    m.colorNode = vec3(0); let light = fx.x;
    if (where === 'hall') {
      /* tubes along x: the light of a long lamp falls with distance, not its square */
      const nn = normalize(Nn.add(push.mul(0.8))); let sum = float(0.3).add(nn.y.mul(0.05));
      for (const z of tubes) { const d = vec3(0, float(top).sub(P.y), float(z).sub(P.z)), l = max(d.length(), 0.35); sum = sum.add(clamp(dot(nn, d.div(l)), 0, 1).div(l.add(0.6)).mul(1.15)); }
      const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz, v = normalize(P.sub(eye)), hit = P.z.add(v.z.mul(float(top).sub(P.y).div(max(v.y.negate(), 0.05)))); let shine = float(0);
      for (const z of tubes) shine = shine.add(smoothstep(0.42, 0.05, abs(hit.sub(z))));
      shine = shine.mul(step(0.9, Nn.y)).mul(slab).mul(pow(clamp(v.y.negate(), 0, 1).oneMinus(), 3).mul(0.5).add(0.05)).mul(joint.oneMinus()).mul(blot.mul(0.7).add(0.5));
      light = light.add(sum.mul(step(0.95, fx.x).oneMinus())); m.emissiveNode = col.mul(light).add(vec3(shine));
    } else m.emissiveNode = col.mul(light);
  }
  m.name = `rail_site_${where}`; return m;
}
export function glassMaterial() { const m = new THREE.MeshStandardMaterial({ color: 0x9dbcc0, roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.4 }); m.name = 'rail_glass'; return m; }
export { led };
