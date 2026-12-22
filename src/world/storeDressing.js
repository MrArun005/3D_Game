import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { part } from './robberyProps.js';

/**
 * What makes a room a shop (2026-12-22): the things on the walls, the ceiling
 * and in the corners, per kind. All of it goes into the one `prop` mesh of a
 * store, on the atlas in robberyProps.js; neon is a mesh of its own. Store
 * frame, metres. The inner faces: x +-7.23, back -5.41, front +5.45.
 */
const R = 7.215, BACK = -5.385;

/** The atlas cells this file uses, drawn by propAtlas(). */
export function drawDressing({ at, fill, text, g, r, speck }) {
  at('price', () => { fill('#f2f3f1'); for (let i = 0; i < 4; i++) { const x = i * 64; fill(i === 2 ? '#ffd83d' : '#ffffff', x + 3, 18, 58, 220); fill('#c9ccca', x + 1, 0, 2, 256); g.save(); g.translate(x + 32, 100); g.scale(1, 3.1); text(`${1 + Math.floor(r() * 6)}.${['99', '49', '20'][i % 3]}`, 0, 0, 27, i === 2 ? '#b3202a' : '#1b1e22', 54); g.restore(); fill('#555', x + 12, 186, 38, 26); } });
  at('exit', () => { fill('#0f8a4b'); fill('#fff', 8, 8, 240, 5); fill('#fff', 8, 243, 240, 5); g.save(); g.translate(128, 128); g.scale(1, 2); text('STAFF', 0, -20, 50, '#fff'); text('ONLY', 0, 26, 44, '#fff'); g.restore(); });
  at('clock', () => { fill('#1c1f24'); g.fillStyle = '#fbfaf5'; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.fill(); g.strokeStyle = '#1c1f24'; g.lineCap = 'round'; const hand = (a, l, w, c = '#1c1f24', b = 0) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(128 + Math.sin(a) * b, 128 - Math.cos(a) * b); g.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); }; for (let i = 0; i < 12; i++) hand((i * Math.PI) / 6, 106, i % 3 ? 4 : 9, '#1c1f24', 90); hand(4.87 * (Math.PI / 6), 56, 11); hand(52 * (Math.PI / 30), 84, 7); hand(1.2, 90, 3, '#c0392b'); });
  at('notice', () => { fill('#b98f5c'); speck(1200, '70,45,20', '240,215,170', 0.3); const sheet = (x, y, w, h, c, t) => { fill('rgba(0,0,0,.25)', x + 3, y + 4, w, h); fill(c, x, y, w, h); text(t, x + w / 2, y + 16, 14, '#222', w - 6); for (let k = 0; k < (h - 34) / 9; k++) fill('rgba(40,40,40,.55)', x + 8, y + 32 + k * 9, (w - 16) * (0.5 + r() * 0.5), 3); g.fillStyle = '#d23b2f'; g.beginPath(); g.arc(x + w / 2, y + 3, 5, 0, 7); g.fill(); }; sheet(14, 14, 100, 120, '#fff', 'ROTA'); sheet(132, 20, 106, 80, '#fff3a8', 'CCTV IN USE'); sheet(22, 150, 90, 92, '#cfe8ff', 'NO CREDIT'); sheet(130, 118, 108, 122, '#fff', 'WANTED'); });
  at('mags', () => { const T = ['BAY', 'AUTO', 'VOGA', 'SURF']; for (let i = 0; i < 4; i++) { const x = i * 64, h = [8, 205, 320, 175][i], q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, `hsl(${h} 70% 56%)`); q.addColorStop(1, `hsl(${h + 40} 60% 26%)`); fill(q, x, 0, 64, 256); g.fillStyle = `hsl(${25 + i * 6} 45% ${40 + i * 9}%)`; g.beginPath(); g.ellipse(x + 32, 130, 15, 33, 0, 0, 7); g.fill(); g.fillStyle = `hsl(${h + 180} 50% 30%)`; g.beginPath(); g.ellipse(x + 32, 236, 29, 74, 0, Math.PI, 0); g.fill(); g.save(); g.translate(x + 32, 36); g.scale(1, 1.9); text(T[i], 0, 0, 23, '#fff', 58); g.restore(); fill('#ffe066', x + 5, 202, 30, 9); fill('#fff', x + 5, 216, 44, 6); fill('rgba(0,0,0,.4)', x + 62, 0, 2, 256); } });
  at('atm', () => { fill('#1d4ea3'); text('CASH', 128, 32, 46, '#fff'); fill('#0b0e12', 34, 60, 188, 92); fill('#2b6fd6', 42, 68, 172, 76); text('INSERT CARD', 128, 96, 22, '#fff', 160); text('fee $2.50', 128, 124, 16, '#cfe0ff', 160); fill('#c8cccf', 40, 164, 104, 80); for (let i = 0; i < 12; i++) fill('#2a2e33', 47 + (i % 3) * 32, 170 + Math.floor(i / 3) * 18, 26, 13); fill('#0b0e12', 158, 172, 66, 12); fill('#3bdc6a', 158, 188, 66, 4); fill('#0b0e12', 158, 214, 66, 20); });
  at('coffee', () => { fill('#23272c'); fill('#6b3f22', 0, 0, 256, 76); text('FRESH COFFEE', 128, 40, 30, '#ffe9c9'); for (let i = 0; i < 4; i++) { const x = 34 + i * 62; g.fillStyle = ['#d0a06a', '#8a5a34', '#4d2f1b', '#e4c9a0'][i]; g.beginPath(); g.arc(x, 112, 22, 0, 7); g.fill(); g.strokeStyle = '#eee'; g.lineWidth = 3; g.stroke(); fill('#3bdc6a', x - 5, 142, 10, 5); } fill('#0b0d0f', 44, 160, 168, 84); fill('#9ba1a6', 84, 160, 12, 26); fill('#9ba1a6', 160, 160, 12, 26); });
  at('slush', () => { for (let i = 0; i < 2; i++) { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, i ? '#ff9ab0' : '#9ee4ff'); q.addColorStop(1, i ? '#d81e4a' : '#1487d8'); fill(q, i * 128, 0, 128, 256); } speck(1800, '255,255,255', '255,255,255', 0.5); });
  at('monitor', () => { fill('#0a0d0f'); for (let i = 0; i < 4; i++) { const x = 6 + (i % 2) * 124, y = 6 + Math.floor(i / 2) * 124, q = g.createLinearGradient(x, y, x, y + 118); q.addColorStop(0, '#59645f'); q.addColorStop(1, '#222a27'); fill(q, x, y, 120, 118); for (let k = 0; k < 4; k++) fill('rgba(190,205,196,.35)', x + 8 + k * 28, y + 40 + r() * 20, 18, 50); fill('#1a201e', x + 48, y + 44, 14, 46); text(`CAM ${i + 1}`, x + 28, y + 12, 13, '#d9efe2', 60); fill('#ff3a30', x + 106, y + 8, 7, 7); } });
  at('aisle0', () => { fill('#15803d'); fill('#ffd83d', 0, 0, 62, 256); g.save(); g.translate(0, 128); g.scale(1, 3.4); text('1', 31, 0, 48, '#15401f'); text('SNACKS', 158, -17, 34, '#fff', 180); text('noodles · sweets', 158, 17, 21, '#d6f5df', 180); g.restore(); });
  at('aisle1', () => { fill('#15803d'); fill('#ffd83d', 0, 0, 62, 256); g.save(); g.translate(0, 128); g.scale(1, 3.4); text('2', 31, 0, 48, '#15401f'); text('PANTRY', 158, -17, 34, '#fff', 180); text('tins · cereal · tea', 158, 17, 21, '#d6f5df', 180); g.restore(); });
  at('chalk', () => { fill('#22282a'); speck(1500, '255,255,255', '0,0,0', 0.06); g.strokeStyle = '#d9c08a'; g.lineWidth = 3; g.strokeRect(10, 10, 236, 236); const s = 'Georgia, serif'; text("Today's pick", 128, 42, 32, '#ffe9b8', 220, s, 700); [['Coffee', '1.50'], ['Hot dog', '2.99'], ['Bay red', '14.0'], ['Porter', '4.20'], ['Slush', '1.99']].forEach(([a, b], i) => { text(a, 76, 88 + i * 32, 23, '#f4f4ee', 110, s, 400); text(b, 206, 88 + i * 32, 23, '#9fe0b4', 60, s, 700); fill('rgba(255,255,255,.3)', 134, 94 + i * 32, 40, 2); }); });
  at('label', () => { fill('#efe4c6'); g.strokeStyle = '#7a2530'; g.lineWidth = 6; g.strokeRect(14, 14, 228, 228); text('HARBOUR', 128, 54, 36, '#7a2530', 200, 'Georgia, serif'); g.fillStyle = '#7a2530'; for (let y = 0; y < 5; y++) for (let x = 0; x < 5 - y; x++) { g.beginPath(); g.arc(92 + x * 18 + y * 9, 92 + y * 16, 9.5, 0, 7); g.fill(); } text('Grand Reserve', 128, 196, 26, '#3a2a1c', 200, 'Georgia, serif', 400); text('1974', 128, 224, 20, '#3a2a1c', 200, 'Georgia, serif'); });
  at('portrait', () => { const q = g.createLinearGradient(0, 0, 256, 256); q.addColorStop(0, '#3c2b39'); q.addColorStop(1, '#0f0d14'); fill(q); g.fillStyle = '#d7a888'; g.beginPath(); g.ellipse(120, 92, 36, 48, 0.1, 0, 7); g.fill(); g.fillRect(104, 128, 30, 44); g.beginPath(); g.ellipse(122, 256, 98, 92, 0, Math.PI, 0); g.fill(); g.fillStyle = '#1c1216'; g.beginPath(); g.ellipse(112, 62, 46, 38, -0.3, 0, 7); g.fill(); g.fillStyle = '#14202c'; g.beginPath(); g.ellipse(122, 262, 98, 58, 0, Math.PI, 0); g.fill(); for (let i = 0; i < 13; i++) { const a = Math.PI * (0.1 + (0.8 * i) / 12); g.fillStyle = i % 2 ? '#e5bd55' : '#dff3ff'; g.beginPath(); g.arc(120 + Math.cos(a) * 42, 156 + Math.sin(a) * 34, i === 6 ? 9 : 5, 0, 7); g.fill(); } text('KOBAYASHI', 128, 236, 24, '#e5bd55', 200, 'Georgia, serif', 400); });
  at('vent', () => { fill('#e9ebea'); for (let y = 22; y < 236; y += 18) { fill('#5c6264', 20, y, 216, 9); fill('#fff', 20, y + 9, 216, 3); } });
  at('mat', () => { fill('#2b2e30'); speck(5000, '255,255,255', '0,0,0', 0.16); g.strokeStyle = '#565b5e'; g.lineWidth = 5; g.strokeRect(14, 14, 228, 228); g.save(); g.translate(128, 128); g.scale(1, 1.5); text('WELCOME', 0, 0, 38, '#8d9396', 190); g.restore(); });
}

const DIR = { 'x+': Math.PI / 2, 'x-': -Math.PI / 2, 'z+': 0, 'z-': Math.PI };
const quad = (w, h, x, y, z, dir, cell) => part(new THREE.PlaneGeometry(w, h).rotateY(DIR[dir]).translate(x, y, z), 0xffffff, cell);
const up = (w, d, x, y, z, cell) => part(new THREE.PlaneGeometry(w, d).rotateX(y > 2 ? Math.PI / 2 : -Math.PI / 2).translate(x, y, z), 0xffffff, cell);
const box = (w, h, d, x, y, z, hex, cell) => part(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, cell);
const round = (w, h, d, x, y, z, hex, rad = 0.02, cell) => part(new RoundedBoxGeometry(w, h, d, 2, rad).translate(x, y, z), hex, cell);
const tube = (rt, rb, h, x, y, z, hex, n = 14, cell) => part(new THREE.CylinderGeometry(rt, rb, h, n).translate(x, y, z), hex, cell);
const lying = (rad, l, x, y, z, hex, n = 12, cell) => part(new THREE.CylinderGeometry(rad, rad, l, n).rotateZ(Math.PI / 2).translate(x, y, z), hex, cell);
/** A picture on the wall: frame, mount, print. */
const framed = (w, h, x, y, z, dir, cell, hex) => { const d = dir[0] === 'x', s = dir[1] === '+' ? 1 : -1; return [box(d ? 0.04 : w + 0.12, h + 0.12, d ? w + 0.12 : 0.04, x, y, z, hex), quad(w, h, x + (d ? s * 0.023 : 0), y, z + (d ? 0 : s * 0.023), dir, cell)]; };

/** Things that stand on the floor, for the collision list: { x, z, hw, hd, height }. */
export const STANDS = {
  market: [{ x: 6.9, z: -0.6, hw: 0.32, hd: 2.3, height: 1.4 }, { x: -6.85, z: 4.55, hw: 0.34, hd: 0.36, height: 1.6 }, { x: 4.4, z: 5.12, hw: 1.1, hd: 0.24, height: 1.4 }, { x: -2.3, z: 4.8, hw: 0.28, hd: 0.2, height: 0.7 }],
  liquor: [{ x: 7.0, z: -0.6, hw: 0.22, hd: 2.6, height: 2.2 }, { x: 6.2, z: 4.3, hw: 0.72, hd: 0.5, height: 1.0 }, { x: -6.5, z: 4.6, hw: 0.45, hd: 0.45, height: 0.95 }],
  jewel: [{ x: 6.5, z: 4.6, hw: 0.45, hd: 0.45, height: 0.95 }, { x: -6.7, z: 4.75, hw: 0.32, hd: 0.32, height: 1.7 }, { x: 0, z: -3.2, hw: 0.42, hd: 0.42, height: 1.3 }],
};

export function dressing(kind, trim, ceil, racks, r) {
  const L = [], D = 0x23272c, STEEL = 0xc8cccf, GOLD = 0xc9a14a, add = (...p) => L.push(...p);
  /* every shop: ceiling, back door, safety things */
  for (const x of [-4.6, 0, 4.6]) for (const z of [-3, 0.2, 3.4]) {
    const y = ceil - 0.06;
    add(box(1.62, 0.05, 0.05, x, y, z - 0.28, 0xf6f6f4), box(1.62, 0.05, 0.05, x, y, z + 0.28, 0xf6f6f4), box(0.05, 0.05, 0.6, x - 0.79, y, z, 0xf6f6f4), box(0.05, 0.05, 0.6, x + 0.79, y, z, 0xf6f6f4));
    for (let i = -3; i <= 3; i++) add(box(0.012, 0.035, 0.52, x + i * 0.2, y, z, 0xd9dcdc));
  }
  for (const [x, z] of [[-2.3, -1.4], [2.3, 1.8], [2.3, -4.2]]) add(up(0.6, 0.6, x, ceil - 0.035, z, 'vent'));
  for (const [x, z] of [[-2.3, 1.8], [2.3, -1.2], [6.2, 1.8], [-6.2, -2]]) add(tube(0.02, 0.05, 0.03, x, ceil - 0.045, z, 0xd8dadb), tube(0.012, 0.012, 0.06, x, ceil - 0.08, z, 0xb23a2e, 8));
  add(tube(0.07, 0.085, 0.045, 0, ceil - 0.055, 1.8, 0xf4f4f0), tube(0.09, 0.09, 0.04, 6.4, ceil - 0.05, 4.4, 0xf0f1f1), part(new THREE.SphereGeometry(0.075, 14, 8, 0, 7, Math.PI / 2, Math.PI / 2).translate(6.4, ceil - 0.07, 4.4), 0x0c0e12));
  const door = kind === 'jewel' ? 0x2a2019 : kind === 'liquor' ? 0x5a3a24 : 0x8b959c;
  add(box(1.12, 2.16, 0.05, -5, 1.08, BACK, 0xe8e6de), round(0.94, 2.04, 0.06, -5, 1.03, BACK + 0.02, door, 0.01), ...[0.55, 1.5].map((y) => round(0.66, y > 1 ? 0.72 : 0.6, 0.03, -5, y, BACK + 0.05, door, 0.012)), box(0.8, 0.18, 0.01, -5, 0.12, BACK + 0.054, STEEL, 'steel'), box(0.08, 0.16, 0.015, -4.64, 1.05, BACK + 0.055, STEEL, 'steel'), lying(0.012, 0.12, -4.68, 1.07, BACK + 0.1, STEEL, 8, 'steel'));
  add(box(0.44, 0.24, 0.05, -5, 2.36, BACK + 0.02, D), quad(0.42, 0.22, -5, 2.36, BACK + 0.047, 'z+', 'exit'));
  add(part(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 28).rotateX(Math.PI / 2).translate(-3.75, 2.55, BACK + 0.01), D), part(new THREE.CircleGeometry(0.175, 28).translate(-3.75, 2.55, BACK + 0.037), 0xffffff, 'clock'));
  add(tube(0.075, 0.075, 0.42, -3.75, 0.95, BACK + 0.09, 0xc9241c, 16), tube(0.03, 0.07, 0.06, -3.75, 1.19, BACK + 0.09, 0xc9241c, 16), box(0.05, 0.05, 0.1, -3.75, 1.24, BACK + 0.09, D), part(new THREE.TorusGeometry(0.1, 0.011, 6, 14, Math.PI).rotateZ(-Math.PI / 2).translate(-3.72, 1.12, BACK + 0.12), D), box(0.1, 0.13, 0.002, -3.75, 0.95, BACK + 0.166, 0xf4f1e8), box(0.2, 0.2, 0.01, -3.75, 1.55, BACK + 0.005, 0xc9241c));
  add(round(0.09, 0.13, 0.02, -4.25, 1.25, BACK + 0.005, 0xf6f5f0, 0.006), box(0.03, 0.05, 0.02, -4.25, 1.25, BACK + 0.015, 0xdedcd4));
  add(box(2.4, 0.014, 1.5, 0, 0.007, 4.55, 0x2b2e30), up(2.36, 1.46, 0, 0.0155, 4.55, 'mat'));
  add(round(0.05, 0.5, 0.66, -R + 0.06, 3.0 - 0.02, -2.6, D, 0.01), quad(0.62, 0.46, -R + 0.088, 2.98, -2.6, 'x+', 'monitor'));
  if (kind !== 'jewel') add(box(0.02, 0.84, 1.14, -R + 0.01, 1.65, -3.6, 0x6b4a2c), quad(1.08, 0.78, -R + 0.022, 1.65, -3.6, 'x+', 'notice'));
  add(round(2.5, 0.56, 0.04, 2, 2.74, BACK + 0.02, 0x14171c, 0.015), ...[-1.1, 1.1].flatMap((x) => [-0.2, 0.2].map((y) => tube(0.014, 0.014, 0.05, 2 + x, 2.74 + y, BACK + 0.03, STEEL, 8, 'steel'))));      // the board the neon hangs on
  // price strips on every shelf edge
  if (kind !== 'jewel') for (const x of racks) for (const y of [0.16, 0.5, 0.84, 1.18]) for (const s of [-1, 1]) for (let i = 0; i < 12; i++) add(quad(0.43, 0.036, x + s * 0.4135, y, -0.4 - 2.58 + 0.215 + i * 0.43, s > 0 ? 'x+' : 'x-', 'price'));
  if (kind !== 'jewel') for (const y of [0.14, 0.55, 0.96, 1.37, 1.72]) for (let i = 0; i < 22; i++) add(quad(0.44, 0.034, -2.72 + i * 0.449, y, -5.05 + 0.278, 'z+', 'price'));

  if (kind === 'market') {
    racks.forEach((x, i) => { add(box(1.24, 0.36, 0.03, x, 2.72, 1.9, 0x0e5a2b), quad(1.2, 0.32, x, 2.72, 1.917, 'z+', 'aisle' + i), quad(1.2, 0.32, x, 2.72, 1.883, 'z-', 'aisle' + i)); for (const s of [-0.5, 0.5]) add(tube(0.004, 0.004, 0.5, x + s, 3.14, 1.9, D, 5)); });
    // the hot drinks counter down the right wall
    add(box(0.6, 0.86, 4.6, 6.9, 0.45, -0.6, 0xe9ebe8), box(0.54, 0.1, 4.6, 6.93, 0.05, -0.6, D), round(0.68, 0.045, 4.7, 6.88, 0.9, -0.6, 0x3d4349, 0.01)); for (let i = 0; i < 6; i++) add(round(0.02, 0.66, 0.7, 6.595, 0.5, -2.5 + i * 0.76, trim, 0.008), box(0.02, 0.015, 0.2, 6.575, 0.78, -2.5 + i * 0.76, STEEL, 'steel'));
    const T = 0.923;
    add(round(0.44, 0.7, 0.6, 6.95, T + 0.35, -2.3, D), quad(0.56, 0.64, 6.727, T + 0.36, -2.3, 'x-', 'coffee'));
    for (const z of [-2.44, -2.16]) add(tube(0.042, 0.032, 0.1, 6.66, T + 0.06, z, 0xf7f4ee), tube(0.044, 0.044, 0.012, 6.66, T + 0.115, z, 0x3a2418));
    for (const [i, z] of [-1.8, -1.68, -1.56].entries()) add(tube(0.042, 0.034, 0.34 + i * 0.09, 7.0, T + 0.17 + i * 0.045, z, [0xf7f4ee, 0xb3672f, 0xf7f4ee][i]));
    add(round(0.42, 0.24, 0.56, 6.95, T + 0.13, -1.05, 0xd9dcde), quad(0.5, 0.19, 6.737, T + 0.13, -1.05, 'x-', 'white'), box(0.004, 0.15, 0.32, 6.735, T + 0.13, -1.12, 0x14181c), box(0.02, 0.16, 0.012, 6.72, T + 0.13, -0.93, STEEL, 'steel'));   // microwave
    for (const s of [0, 1]) { const z = -0.42 + s * 0.3; add(part(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 18).rotateX(0).translate(6.93, T + 0.4, z), s ? 0xe23a5e : 0x2b9be0, 'plastic'), tube(0.135, 0.135, 0.03, 6.93, T + 0.565, z, 0xf2f3f3, 18), box(0.05, 0.08, 0.03, 6.78, T + 0.24, z, 0xf2f3f3)); } add(round(0.36, 0.24, 0.6, 6.95, T + 0.12, -0.27, 0xe7e9ea));   // slush
    add(round(0.46, 0.09, 0.66, 6.92, T + 0.05, 0.62, 0xb9bec2, 0.015, 'steel')); for (let i = 0; i < 7; i++) add(part(new THREE.CylinderGeometry(0.014, 0.014, 0.6, 8).rotateX(Math.PI / 2).translate(6.74 + i * 0.058, T + 0.11, 0.62), STEEL, 'steel')); for (let i = 0; i < 6; i++) for (const s of [-0.14, 0.14]) add(part(new THREE.CapsuleGeometry(0.017, 0.15, 3, 8).rotateX(Math.PI / 2).translate(6.769 + i * 0.058, T + 0.135, 0.62 + s), [0xa8452c, 0xb85a36][i % 2]));
    for (const [i, c] of [0xd12a22, 0xf0c020, 0xf4f1e8].entries()) add(tube(0.03, 0.034, 0.15, 6.8, T + 0.08, 1.12 + i * 0.09, c), tube(0.005, 0.026, 0.05, 6.8, T + 0.18, 1.12 + i * 0.09, c));
    add(round(0.16, 0.14, 0.2, 7.0, T + 0.07, 1.5, D), box(0.1, 0.03, 0.14, 6.99, T + 0.145, 1.5, 0xffffff, 'white'));
    for (const z of [-2.1, -0.6, 0.9]) add(...framed(1.2, 0.78, R - 0.02, 2.22, z, 'x-', 'chalk', 0x3a2a1c));
    // cash machine, magazines, baskets, the wet floor sign
    add(round(0.62, 1.5, 0.62, -6.87, 0.75, 4.55, 0x2b5cb3), round(0.1, 0.12, 0.6, -6.55, 0.84, 4.55, D, 0.02), quad(0.56, 0.62, -6.557, 1.16, 4.55, 'x+', 'atm'));
    add(box(2.2, 0.06, 0.4, 4.4, 0.06, 5.12, D), box(2.2, 1.35, 0.03, 4.4, 0.7, 5.3, 0x5a6066)); for (let k = 0; k < 4; k++) { add(box(2.2, 0.05, 0.02, 4.4, 0.27 + k * 0.3, 4.93 + k * 0.09, STEEL, 'steel')); for (let i = 0; i < 3; i++) add(part(new THREE.PlaneGeometry(0.7, 0.27).rotateX(0.22).rotateY(Math.PI).translate(3.68 + i * 0.72, 0.4 + k * 0.3, 4.98 + k * 0.09), 0xffffff, 'mags')); }
    for (let i = 0; i < 6; i++) { const y = 0.05 + i * 0.07; add(box(0.5, 0.02, 0.32, -2.3, y, 4.8, 0xc22a24), ...[-1, 1].flatMap((s) => [box(0.52, 0.06, 0.012, -2.3, y + 0.03, 4.8 + s * 0.165, 0xd8322b), box(0.012, 0.06, 0.34, -2.3 + s * 0.26, y + 0.03, 4.8, 0xd8322b)])); } add(part(new THREE.TorusGeometry(0.16, 0.008, 5, 16, Math.PI).translate(-2.3, 0.47, 4.8), D));
    for (const s of [-1, 1]) add(part(new THREE.BoxGeometry(0.28, 0.6, 0.012).rotateX(s * 0.22).translate(-0.4, 0.3, -3.6 + s * -0.066), 0xf4c81e), part(new THREE.BoxGeometry(0.03, 0.2, 0.014).rotateX(s * 0.22).translate(-0.4, 0.36, -3.6 + s * -0.056), D));
  } else if (kind === 'liquor') {
    // the wine wall: a timber lattice, a bottle lying in every other hole
    const W = 0x5d3a22;
    add(box(0.03, 2.2, 5.2, R - 0.02, 1.1, -0.6, 0x3a2415), box(0.44, 0.06, 5.26, 7.0, 0.03, -0.6, W), box(0.46, 0.07, 5.3, 7.0, 2.2, -0.6, W)); for (let i = 0; i <= 26; i++) add(box(0.36, 2.14, 0.018, 7.02, 1.12, -3.2 + i * 0.2, i % 13 ? 0x6e472b : W)); for (let k = 0; k <= 10; k++) add(box(0.36, 0.018, 5.2, 7.02, 0.12 + k * 0.205, -0.6, 0x6e472b));
    for (let i = 0; i < 26; i++) for (let k = 0; k < 10; k++) if (r() < 0.74) { const z = -3.1 + i * 0.2, y = 0.168 + k * 0.205, c = [0x1c2e1c, 0x2a1512, 0x14201a, 0x3a2a10][Math.floor(r() * 4)], f = [0x7a1f2b, 0xc9a14a, 0x20242c, 0xd8d3c4][Math.floor(r() * 4)]; add(lying(0.038, 0.2, 7.02, y, z, c, 9), lying(0.016, 0.1, 6.87, y, z, f, 8), lying(0.02, 0.02, 6.82, y, z, f, 8)); }
    for (const z of [-2.6, -0.6, 1.4]) add(...framed(0.62, 0.62, R - 0.02, 2.72, z, 'x-', 'label', GOLD));
    const barrel = (x, z) => { for (const [a, b, y] of [[0.36, 0.3, 0.22], [0.3, 0.36, 0.66]]) add(tube(a, b, 0.44, x, y, z, 0x7d5230, 20, 'edge')); for (const [q, y] of [[0.315, 0.06], [0.352, 0.3], [0.352, 0.58], [0.315, 0.82]]) add(tube(q, q, 0.04, x, y, z, 0x33373b, 20, 'steel')); add(tube(0.27, 0.27, 0.02, x, 0.885, z, 0x9a6a40, 20)); };
    barrel(5.85, 4.3); barrel(6.6, 4.35); barrel(-6.5, 4.6);
    const flask = (x, z, c) => add(tube(0.04, 0.04, 0.2, x, 1.0, z, c, 12), tube(0.014, 0.04, 0.06, x, 1.13, z, c, 12), tube(0.015, 0.015, 0.07, x, 1.19, z, 0xc9a14a, 10), tube(0.0412, 0.0412, 0.09, x, 0.99, z, 0xefe4c6, 12));
    [[5.8, 4.2, 0x2a1512], [5.95, 4.35, 0x1c2e1c], [6.55, 4.25, 0x3a2a10], [6.7, 4.42, 0x2a1512], [-6.45, 4.5, 0x1c2e1c], [-6.6, 4.68, 0x3a2a10]].forEach((f) => flask(...f));
    for (const [x, z, n] of [[-3.4, 4.75, 2], [-0.9, -4.0, 0]]) for (let k = 0; k < n; k++) add(box(0.5, 0.3, 0.34, x, 0.15 + k * 0.31, z, 0xb08450, 'edge'), quad(0.26, 0.2, x, 0.15 + k * 0.31, z - 0.172, 'z-', 'label'));
    for (const y of [2.9, 3.2]) for (const x of [-6, -3.6, -1.2, 1.2, 3.6, 6]) if (y > 3) add(box(0.14, 0.18, 10.7, x, ceil - 0.12, 0, 0x4a2e1b));    // beams
    add(...framed(1.0, 0.9, -1.2 - 2.6, 1.95, BACK - 0.01, 'z+', 'chalk', W));
  } else {
    for (const z of [-4.9, -2.45, -0.15, 2.15, 4.55]) add(box(0.1, 3.2, 0.26, R - 0.04, 1.6, z, 0xefe6d6), box(0.14, 0.14, 0.34, R - 0.06, 3.2, z, GOLD), box(0.14, 0.2, 0.34, R - 0.06, 0.1, z, GOLD));
    add(...framed(1.3, 1.5, -1.0 - 5.0 + 1.0, 1.0 - 9, BACK, 'z+', 'portrait', GOLD));
    add(...framed(0.95, 1.2, -R + 0.03, 1.75, -3.4, 'x+', 'portrait', GOLD), ...framed(0.7, 0.9, -R + 0.03, 1.75, 3.9, 'x+', 'portrait', GOLD));
    add(box(8.6, 0.012, 1.5, 2.6, 0.006, 1.0, 0x6d1f2e), box(8.4, 0.013, 1.3, 2.6, 0.007, 1.0, GOLD), box(8.34, 0.0135, 1.24, 2.6, 0.0075, 1.0, 0x7a2436));     // the runner between the cases
    // a chandelier
    add(tube(0.01, 0.01, 0.5, 0, ceil - 0.27, -0.6, GOLD, 8, 'steel'), tube(0.05, 0.09, 0.08, 0, ceil - 0.04, -0.6, GOLD, 16, 'steel')); for (const [q, y] of [[0.5, 2.86], [0.32, 2.98]]) { add(part(new THREE.TorusGeometry(q, 0.014, 6, 32).rotateX(Math.PI / 2).translate(0, y, -0.6), GOLD, 'steel')); for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; add(part(new THREE.OctahedronGeometry(0.026).scale(0.7, 1.7, 0.7).translate(Math.cos(a) * q, y - 0.07, -0.6 + Math.sin(a) * q), 0xe8f6ff, 'white')); } }
    // a chair, a plant, the piece on the plinth
    add(round(0.7, 0.16, 0.66, 6.5, 0.42, 4.6, 0x7a2436, 0.05), round(0.7, 0.62, 0.14, 6.5, 0.72, 4.9, 0x7a2436, 0.05)); for (const s of [-1, 1]) { add(round(0.1, 0.26, 0.6, 6.5 + s * 0.36, 0.56, 4.62, 0x7a2436, 0.04)); for (const q of [-0.24, 0.26]) add(tube(0.022, 0.014, 0.34, 6.5 + s * 0.28, 0.17, 4.6 + q, GOLD, 10, 'steel')); }
    add(tube(0.24, 0.17, 0.48, -6.7, 0.24, 4.75, 0xf1ece1, 24), tube(0.22, 0.22, 0.02, -6.7, 0.475, 4.75, 0x3a2a1c, 20)); for (let i = 0; i < 26; i++) { const a = i * 2.4, t = 0.3 + ((i * 7) % 26) / 30; add(part(new THREE.ConeGeometry(0.055, 0.75, 4).scale(1, 1, 0.25).translate(0, 0.36, 0).rotateZ(-t * 0.8).rotateY(a).translate(-6.7, 0.5 + (i % 5) * 0.09, 4.75), [0x2f6b3a, 0x3c7d44, 0x275a33][i % 3])); }
    add(box(0.76, 0.1, 0.76, 0, 0.05, -3.2, GOLD), box(0.6, 0.9, 0.6, 0, 0.55, -3.2, 0xf1ece1), box(0.72, 0.05, 0.72, 0, 1.02, -3.2, GOLD), part(new THREE.SphereGeometry(0.11, 18, 12).scale(1, 1.25, 0.8).translate(0, 1.3, -3.2), 0x1c1a20), tube(0.05, 0.09, 0.16, 0, 1.12, -3.2, 0x1c1a20, 16), part(new THREE.TorusGeometry(0.1, 0.012, 8, 28).rotateX(1.1).translate(0, 1.27, -3.17), 0xe5bd55, 'steel'), part(new THREE.OctahedronGeometry(0.035).translate(0, 1.21, -3.08), 0xbfe6ff, 'white'));
  }
  return L.filter((g) => { g.computeBoundingBox(); return g.boundingBox.min.y > -0.05 || (g.dispose(), false); });
}

/* ---- neon: bent tube letters, and a line of light round the room */
const STROKES = { O: [[0.1, 0, 0, 0.12, 0, 0.88, 0.1, 1, 0.5, 1, 0.6, 0.88, 0.6, 0.12, 0.5, 0, 0.1, 0]], P: [[0, 0, 0, 1, 0.45, 1, 0.58, 0.88, 0.58, 0.6, 0.45, 0.48, 0, 0.48]], E: [[0.55, 0, 0, 0, 0, 1, 0.55, 1], [0, 0.52, 0.45, 0.52]], N: [[0, 0, 0, 1, 0.58, 0, 0.58, 1]], W: [[0, 1, 0.2, 0, 0.4, 0.75, 0.6, 0, 0.8, 1]], I: [[0.2, 0, 0.2, 1]], S: [[0.58, 0.88, 0.45, 1, 0.12, 1, 0, 0.86, 0, 0.64, 0.12, 0.52, 0.46, 0.48, 0.58, 0.36, 0.58, 0.13, 0.45, 0, 0.12, 0, 0, 0.12]], G: [[0.6, 0.84, 0.46, 1, 0.12, 1, 0, 0.86, 0, 0.14, 0.12, 0, 0.48, 0, 0.6, 0.14, 0.6, 0.46, 0.34, 0.46]], L: [[0, 1, 0, 0, 0.5, 0]], D: [[0, 0, 0, 1, 0.38, 1, 0.58, 0.8, 0.58, 0.2, 0.38, 0, 0, 0]], C: [[0.58, 0.86, 0.46, 1, 0.12, 1, 0, 0.86, 0, 0.14, 0.12, 0, 0.46, 0, 0.58, 0.14]] };
function neonWord(word, size, x, y, z, turn, paint, hex) {
  const wide = (ch) => (ch === ' ' ? 0.4 : Math.max(...STROKES[ch].flat().filter((_, k) => k % 2 === 0)) - Math.min(...STROKES[ch].flat().filter((_, k) => k % 2 === 0)));
  const w = [...word].reduce((a, ch) => a + wide(ch) + 0.24, -0.24), out = [];
  let run = -w / 2;
  [...word].forEach((ch) => { const off = run - (ch === 'I' ? 0.2 : 0); run += wide(ch) + 0.24; for (const s of STROKES[ch] ?? []) for (let k = 0; k + 3 < s.length; k += 2) {
    const a = new THREE.Vector2(s[k], s[k + 1]), b = new THREE.Vector2(s[k + 2], s[k + 3]), l = a.distanceTo(b) * size;
    out.push(paint(new THREE.CapsuleGeometry(0.0115, l, 2, 6).rotateZ(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2).translate(((a.x + b.x) / 2 + off) * size, ((a.y + b.y) / 2 - 0.5) * size, 0).rotateY(turn).translate(x, y, z), hex));
  } });
  return out;
}
export function neon(kind, trim, ceil, paint) {
  const bar = (w, d, x, z, hex) => paint(new THREE.BoxGeometry(w, 0.025, d).translate(x, ceil - 0.2, z), hex);
  const c = { market: 0x58ff9c, liquor: 0xffb055, jewel: 0xffe2a6 }[kind];
  const L = [bar(0.02, 10.6, -7.19, 0, c), bar(0.02, 10.6, 7.19, 0, c), bar(14.2, 0.02, 0, -5.38, c)];
  if (kind === 'market') L.push(...neonWord('ICE COLD', 0.3, 2, 2.74, -5.3, 0, paint, 0x35c4ff));
  else if (kind === 'liquor') L.push(...neonWord('WINES', 0.34, 2, 2.74, -5.3, 0, paint, 0xff5a78));
  else L.push(...neonWord('GOLD', 0.34, 2, 2.74, -5.3, 0, paint, 0xffd166));
  L.push(...neonWord('OPEN', 0.26, -3.0, 2.5, 5.38, Math.PI, paint, 0xff4f5e));       // seen from the street too, through the glass, backwards from in here
  return L;
}
