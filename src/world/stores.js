import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { attribute, positionLocal, smoothstep, mix, float, texture, uv } from 'three/tsl';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/rng.js';
import { artMaterial } from './artBuildings.js';
import { toTex } from './textures.js';
import { KERB_H } from './metrics.js';

/**
 * Stores you can walk into (2026-12-22): five small shops on free frontage in
 * Little Tokyo, a door open to the pavement, a counter with a till, shelves,
 * fridges. game/robbery.js runs what happens inside.
 *
 * Local frame: +Z out of the door to the street, +X along the front, origin on
 * the floor in the middle. The till faces +X; the clerk stands behind it.
 *
 * Cost: 8 draws and about 25k triangles for a store in view, geometry shared
 * by stores of one kind; the stock is drawn inside STOCK_R only and the whole
 * building inside SHELL_R. No downloads: the packaging is one canvas atlas.
 */
export const HW = 7.4, HD = 5.6, CEIL = 3.4, TOP = 4.7, DOOR = 1.3;
const SHELL_R = 420, STOCK_R = 75;
export const TILL = { x: -4.55, z: 0.9 }, CLERK = { x: -5.75, z: 0.9, yaw: 0 };
export const SHOPPERS = [{ x: 3.1, z: 1.4, yaw: 0 }, { x: 5.55, z: -2.2, yaw: Math.PI }];

/** Where they stand: a block's own frame, and which way the door looks (0 -y, 1 +y, 2 -x, 3 +x). */
export const STORES = [
  { block: 311, x: 9, y: -32.5, side: 0, kind: 'market', name: 'BAY MART' },
  { block: 312, x: -25, y: -32.5, side: 0, kind: 'jewel', name: 'KOBAYASHI GOLD' },
  { block: 307, x: 47.5, y: 18, side: 3, kind: 'liquor', name: 'HARBOUR LIQUOR' },
  { block: 297, x: -47.5, y: 0, side: 2, kind: 'market', name: 'NIGHT OWL 24' },
  { block: 292, x: -47.5, y: 0, side: 2, kind: 'liquor', name: 'KINGSWAY WINES' },
];
const TURN = [Math.PI, 0, Math.PI / 2, -Math.PI / 2];

const WALLS = [
  { x: 0, z: -HD, hw: HW, hd: 0.15 }, { x: -HW, z: 0, hw: 0.15, hd: HD }, { x: HW, z: 0, hw: 0.15, hd: HD },
  ...[-1, 1].map((s) => ({ x: (s * (HW + DOOR)) / 2, z: HD, hw: (HW - DOOR) / 2, hd: 0.15 })),
];
const RACKS = [2.0, 4.4];                                   // gondolas, by x
/** Furniture you cannot walk through, per kind: { x, z, hw, hd, height }. */
export function furniture(kind) {
  const f = [{ x: TILL.x, z: 0.6, hw: 0.4, hd: 2.2, height: 1.02 }, { x: 2.0, z: -HD + 0.55, hw: 5.0, hd: 0.45, height: 2.2 }];
  if (kind === 'jewel') for (const c of CASES) f.push({ x: c.x, z: c.z, hw: 0.95, hd: 0.4, height: 1.0 });
  else for (const x of RACKS) f.push({ x, z: -0.4, hw: 0.45, hd: 2.6, height: 1.5 });
  return f;
}
/** The jeweller's glass cases: each one can be smashed for what is in it. */
export const CASES = [{ x: 2.3, z: 2.4 }, { x: 5.2, z: 2.4 }, { x: 2.3, z: -0.4 }, { x: 5.2, z: -0.4 }];

export const LOOK = {
  market: { brick: 0xe8e4da, trim: 0x15803d, sign: '#15803d', ink: '#ffffff', floor: 0xe6e8e4, wall: 0xf0eee4 },
  liquor: { brick: 0x9d5a45, trim: 0x5b1a24, sign: '#5b1a24', ink: '#f4d58d', floor: 0xb08a62, wall: 0xe6d6b8 },
  jewel: { brick: 0xd8d2c6, trim: 0x14181f, sign: '#14181f', ink: '#e5bd55', floor: 0xd9d0c2, wall: 0xe9e1d4 },
};

/* ------------------------------------------------------------------ geometry */
function paint(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function box(w, h, d, x, y, z, hex = 0xffffff) {            // UVs in metres, as showroom.js
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)) > 0.5, ay = Math.abs(n.getY(i)) > 0.5;
    uv.setXY(i, uv.getX(i) * (ax ? d : w), uv.getY(i) * (ay ? d : h));
  }
  return paint(g, hex).translate(x, y, z);
}

/* The packaging: 16 x 8 cells. Rows 0-4 packets, 5-6 bottles and cans, 7 posters and screens. */
const COLS = 16, ROWS = 8;
function cell(g, c, r) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (c + 0.03 + uv.getX(i) * 0.94) / COLS, 1 - (r + 0.97 - uv.getY(i) * 0.94) / ROWS);
  return g;
}
let ATLAS = null;
function atlas() {
  if (ATLAS) return ATLAS;
  const C = 128, c = document.createElement('canvas'); c.width = COLS * C; c.height = ROWS * C;
  const g = c.getContext('2d'), r = mulberry32(77);
  const HUES = [4, 18, 34, 48, 96, 140, 175, 200, 215, 232, 265, 300, 335], WORDS = ['KAI', 'MOCHI', 'ZAP', 'NORI', 'LUNA', 'CRISP', 'OAT', 'POP', 'SODA', 'MISO', 'BITE', 'YUZU', 'CHOC', 'RAMEN', 'TEA', 'FIZZ'];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const X = x * C, Y = y * C, h = HUES[Math.floor(r() * HUES.length)], L = 34 + r() * 26, f = (s, a, b, w, t) => { g.fillStyle = s; g.fillRect(X + a, Y + b, w, t); };
    if (y < 5) {
      f(`hsl(${h} 72% ${L}%)`, 0, 0, C, C); f(`hsl(${(h + 40) % 360} 80% 62%)`, 0, C * (0.6 + r() * 0.2), C, 14 + r() * 26);
      g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(X + C / 2, Y + C * 0.36, C * 0.4, C * 0.2, -0.12, 0, 7); g.fill();
      g.fillStyle = `hsl(${h} 80% 26%)`; g.font = `900 30px Helvetica, Arial, sans-serif`; g.fillText(WORDS[Math.floor(r() * WORDS.length)], X + C / 2, Y + C * 0.37, C * 0.72);
    } else if (y < 7) {
      f(y === 5 ? `hsl(${[95, 30, 18, 200][x % 4]} 55% ${16 + r() * 14}%)` : `hsl(${h} 75% ${L}%)`, 0, 0, C, C);
      f(r() < 0.5 ? '#f3ead2' : '#fafafa', 0, C * 0.5, C, C * 0.34); f(`hsl(${h} 70% 38%)`, 0, C * 0.6, C, 8);
      g.fillStyle = '#2a2320'; g.font = '800 24px Georgia, serif'; g.fillText(WORDS[Math.floor(r() * WORDS.length)], X + C / 2, Y + C * 0.72, C * 0.8);
    } else {
      const grad = g.createLinearGradient(X, Y, X, Y + C); grad.addColorStop(0, `hsl(${h} 80% 48%)`); grad.addColorStop(1, `hsl(${(h + 30) % 360} 80% 24%)`); g.fillStyle = grad; g.fillRect(X, Y, C, C);
      g.fillStyle = '#fff'; g.font = '900 34px Helvetica, Arial, sans-serif'; g.fillText(['SALE', '2 FOR 1', 'OPEN 24H', 'LOTTO', 'NEW!', 'ICE COLD'][x % 6], X + C / 2, Y + 44, C - 12);
      g.font = '800 40px Helvetica, Arial, sans-serif'; g.fillStyle = '#ffe066'; g.fillText(`$${1 + Math.floor(r() * 8)}.99`, X + C / 2, Y + 92, C - 12);
    }
  }
  return (ATLAS = toTex(c));
}
/* A room lit by its own ceiling, with no lamp in the scene: the surface gives
   back part of its colour, more the nearer it is to the tubes. */
function roomMaterial(map, roughness) {
  const m = new MeshStandardNodeMaterial({ vertexColors: true, roughness, envMapIntensity: 0.7, map });
  const base = attribute('color', 'vec3'), lit = mix(float(0.17), float(0.36), smoothstep(0, CEIL, positionLocal.y));
  m.emissiveNode = (map ? base.mul(texture(map, uv().mul(map.repeat.x)).rgb) : base).mul(lit);
  return m;
}
function canvasTex(size, draw, repeat = 0) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = toTex(c); if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(repeat); } return t;
}
const tiles = () => canvasTex(512, (g, S) => {                    // 4 x 4 tiles, half a metre each
  const r = mulberry32(9), n = S / 4;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 228 + r() * 22; g.fillStyle = `rgb(${v},${v},${v - 3})`; g.fillRect(x * n, y * n, n, n);
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,86,80' : '255,255,255'},${r() * 0.16})`; g.fillRect(x * n + r() * n, y * n + r() * n, 1 + r() * 3, 1 + r() * 2); }
  }
  g.strokeStyle = 'rgba(96,92,86,.75)'; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * n, 0); g.lineTo(i * n, S); g.moveTo(0, i * n); g.lineTo(S, i * n); g.stroke(); }
}, 0.5);
const soft = () => canvasTex(64, (g, S) => {                      // the shadow a cabinet stands in
  const im = g.createImageData(S, S), e = (t) => { const k = Math.min(1, Math.min(t, S - 1 - t) / 16); return k * k * (3 - 2 * k); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) im.data[(y * S + x) * 4 + 3] = 165 * e(x) * e(y);
  g.putImageData(im, 0, 0);
});
function signTex({ kind, name }) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
  const g = c.getContext('2d'), k = LOOK[kind];
  g.fillStyle = k.sign; g.fillRect(0, 0, 1024, 128); g.fillStyle = k.ink; g.fillRect(0, 8, 1024, 5); g.fillRect(0, 115, 1024, 5);
  g.font = '900 86px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 512, 68, 960);
  return toTex(c);
}

function build(kind) {
  const P = { brick: [], concrete: [], metal: [], floor: [], room: [], shade: [], light: [], glass: [], stock: [], gold: [] }, L = LOOK[kind], r = mulberry32(kind.length * 131);
  const STEEL = 0x2c3137, WOOD = kind === 'liquor' ? 0x6b4428 : kind === 'jewel' ? 0x2a2019 : 0xb9b4a8;
  // the shell
  P.floor.push(box(HW * 2, 0.2, HD * 2, 0, -0.1, 0, L.floor));
  P.concrete.push(box(DOOR * 2 + 0.6, 0.2, 1.2, 0, -0.1, HD + 0.6, 0x8f9396));
  P.brick.push(box(HW * 2 + 0.3, TOP, 0.3, 0, TOP / 2, -HD, L.brick));
  for (const s of [-1, 1]) {
    P.brick.push(box(0.3, TOP, HD * 2, s * HW, TOP / 2, 0, L.brick), box(HW - DOOR, 0.55, 0.3, (s * (HW + DOOR)) / 2, 0.275, HD, L.brick), box(0.55, 3.1, 0.34, s * (HW - 0.12), 1.55, HD, L.brick));
    P.metal.push(box(0.1, 3.1, 0.2, s * DOOR, 1.55, HD, STEEL), box(0.07, 2.55, 0.12, s * 4.2, 1.83, HD, STEEL));
    P.glass.push(box(HW - DOOR - 0.3, 2.5, 0.03, (s * (HW + DOOR)) / 2 - s * 0.1, 1.83, HD));
    // the door leaves stand open against the glass
    P.metal.push(box(0.05, 2.3, 0.05, s * (DOOR + 0.06), 1.15, HD + 1.1, STEEL), box(0.05, 0.06, 1.0, s * (DOOR + 0.06), 2.28, HD + 0.6, STEEL), box(0.05, 0.12, 1.0, s * (DOOR + 0.06), 0.06, HD + 0.6, STEEL), box(0.04, 0.5, 0.05, s * (DOOR + 0.02), 1.1, HD + 0.98, 0xc9ccce));
    P.glass.push(box(0.02, 2.2, 1.0, s * (DOOR + 0.06), 1.15, HD + 0.6));
  }
  P.brick.push(box(HW * 2 + 0.3, TOP - 3.1, 0.3, 0, (TOP + 3.1) / 2, HD, L.brick));
  /* The lining: plaster, a dado in the shop's colour, a ceiling. It carries its
     own light (roomMaterial), as a lit shop does at any hour. */
  const wall = L.wall, dado = (w, d, x, z) => P.room.push(box(w, 0.95, d, x, 0.475, z, L.trim), box(w * 1.0 + (w < 0.1 ? 0.02 : 0), 0.05, d + (d < 0.1 ? 0.02 : 0), x, 0.97, z, 0xf2efe6));
  P.room.push(box(HW * 2 - 0.3, CEIL, 0.03, 0, CEIL / 2, -HD + 0.17, wall), box(0.03, CEIL, HD * 2 - 0.3, -HW + 0.17, CEIL / 2, 0, wall), box(0.03, CEIL, HD * 2 - 0.3, HW - 0.17, CEIL / 2, 0, wall), box(HW * 2, 0.06, HD * 2, 0, CEIL, 0, 0xf4f4f0));
  dado(0.05, HD * 2 - 0.3, -HW + 0.18, 0); dado(0.05, HD * 2 - 0.3, HW - 0.18, 0); dado(HW * 2 - 0.3, 0.05, 0, -HD + 0.18);
  for (let i = -5; i <= 5; i++) P.room.push(box(0.02, 0.012, HD * 2, i * 1.2, CEIL - 0.034, 0, 0xc4c6c4));
  for (let i = -4; i <= 4; i++) P.room.push(box(HW * 2, 0.012, 0.02, 0, CEIL - 0.034, i * 1.2, 0xc4c6c4));
  const shade = (w, d, x, z) => P.shade.push(paint(new THREE.PlaneGeometry(w + 0.9, d + 0.9).rotateX(-Math.PI / 2).translate(x, 0.006, z), 0xffffff));
  for (const f of furniture(kind)) shade(f.hw * 2, f.hd * 2, f.x, f.z);
  P.concrete.push(box(HW * 2, 0.15, HD * 2, 0, TOP - 0.35, 0, 0x8d9093));
  for (const s of [-1, 1]) P.concrete.push(box(HW * 2 + 0.5, 0.1, 0.45, 0, TOP + 0.05, s * HD, 0xe2e0d8), box(0.45, 0.1, HD * 2, s * HW, TOP + 0.05, 0, 0xe2e0d8));
  P.metal.push(box(HW * 2 + 0.2, 0.08, 1.3, 0, 3.12, HD + 0.75, L.trim), box(HW * 2 + 0.2, 0.22, 0.05, 0, 3.05, HD + 1.4, L.trim), box(1.8, 0.9, 1.3, 3.5, TOP + 0.3, -2, 0x9aa0a4));
  for (const x of [-4.6, 0, 4.6]) for (const z of [-3, 0.2, 3.4]) P.light.push(box(1.5, 0.04, 0.5, x, CEIL - 0.03, z));

  // the counter, the till and what is behind them
  const cx = TILL.x;
  P.room.push(box(0.72, 0.92, 4.4, cx, 0.46, 0.6, WOOD), box(0.84, 0.05, 4.5, cx, 0.96, 0.6, kind === 'jewel' ? 0x3a3f49 : 0x596068), box(0.75, 0.12, 4.42, cx, 0.06, 0.6, 0x22252a));
  for (let z = -1.5; z < 2.8; z += 0.72) P.room.push(box(0.02, 0.6, 0.62, cx + 0.365, 0.5, z, kind === 'jewel' ? 0x5b4a34 : L.trim));
  P.light.push(box(0.03, 0.05, 4.6, -HW + 0.24, 2.72, 0.6));
  const T = TILL.z + 0.72, y0 = 0.985;
  P.metal.push(box(0.42, 0.11, 0.42, cx - 0.05, y0 + 0.055, T, 0x1b1e22), box(0.02, 0.05, 0.36, cx - 0.27, y0 + 0.055, T, 0xb9bec3), box(0.05, 0.16, 0.05, cx, y0 + 0.17, T, 0x1b1e22),
    paint(new THREE.BoxGeometry(0.03, 0.24, 0.34).rotateZ(-0.25).translate(cx + 0.02, y0 + 0.33, T), 0x1b1e22), box(0.13, 0.05, 0.08, cx + 0.22, y0 + 0.03, T + 0.35, 0x26292e));
  P.stock.push(cell(paint(new THREE.PlaneGeometry(0.3, 0.2).rotateY(-Math.PI / 2).rotateZ(-0.25).translate(cx - 0.001, y0 + 0.335, T), 0xffffff), 3, 7));
  const slab = (w, d, x, y, z) => P.room.push(box(w, 0.03, d, x, y, z, kind === 'liquor' ? 0x70492c : 0xd9dcde));
  const packet = (x, y, z, w, h, d, row = Math.floor(r() * 5)) => P.stock.push(cell(paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), 0xffffff), Math.floor(r() * COLS), row));
  const bottle = (x, y, z, h = 0.3, rad = 0.038) => {
    const c = Math.floor(r() * COLS), row = kind === 'liquor' ? 5 : 6;
    P.stock.push(cell(paint(new THREE.CylinderGeometry(rad, rad, h * 0.66, 7, 1, true).translate(x, y + h * 0.33, z), 0xffffff), c, row),
      cell(paint(new THREE.CylinderGeometry(rad * 0.36, rad, h * 0.34, 7, 1, true).translate(x, y + h * 0.83, z), 0xffffff), c, 5));
  };
  for (const y of [1.15, 1.55, 1.95, 2.35]) {
    slab(0.3, 4.6, -HW + 0.31, y, 0.6);
    for (let z = -1.55; z < 2.8; z += kind === 'liquor' ? 0.11 : kind === 'jewel' ? 0.34 : 0.13) if (kind === 'jewel') {      // busts and boxes, not snacks
      P.room.push(box(0.14, 0.2, 0.16, -HW + 0.3, y + 0.115, z, 0x2a2430)); P.gold.push(paint(new THREE.TorusGeometry(0.055, 0.008, 5, 14).rotateY(Math.PI / 2).translate(-HW + 0.38, y + 0.13, z), r() < 0.7 ? 0xe0b040 : 0xd6dade));
    } else (kind === 'liquor' ? bottle(-HW + 0.3, y + 0.015, z, 0.28 + r() * 0.05) : packet(-HW + 0.3, y + 0.015, z, 0.1, 0.12 + r() * 0.14, 0.1));
  }
  for (let i = 0; i < 3; i++) packet(cx + 0.2, y0, -1.1 + i * 0.2, 0.16, 0.14, 0.16);

  if (kind === 'jewel') {
    for (const c of CASES) {
      P.room.push(box(1.8, 0.62, 0.7, c.x, 0.31, c.z, WOOD), box(1.84, 0.03, 0.74, c.x, 0.64, c.z, 0xb08d3e)); P.room.push(box(1.74, 0.02, 0.64, c.x, 0.66, c.z, 0x7a2436)); P.light.push(box(1.7, 0.015, 0.02, c.x, 0.945, c.z - 0.33));
      P.glass.push(box(1.8, 0.3, 0.7, c.x, 0.81, c.z));
      for (let i = 0; i < 9; i++) for (const s of [-0.16, 0.14]) {
        const x = c.x - 0.76 + i * 0.19, ring = r() < 0.55;
        P.gold.push(paint((ring ? new THREE.TorusGeometry(0.035, 0.008, 5, 12) : new THREE.OctahedronGeometry(0.026)).translate(x, 0.72, c.z + s), ring ? 0xe0b040 : [0xbfe6ff, 0xff5a6e, 0x58e0a0][Math.floor(r() * 3)]));
      }
    }
    for (let i = 0; i < 4; i++) { const z = -3.6 + i * 2.3; P.room.push(box(0.05, 1.3, 1.5, HW - 0.21, 2.0, z, 0xb08d3e), box(0.06, 1.16, 1.36, HW - 0.22, 2.0, z, [0x23324a, 0x4a1f2b, 0x1f3b34, 0x3b2f1c][i])); P.gold.push(paint(new THREE.TorusGeometry(0.32, 0.03, 8, 28).rotateY(Math.PI / 2).translate(HW - 0.27, 1.95, z), 0xe0b040), paint(new THREE.OctahedronGeometry(0.13).translate(HW - 0.29, 2.33, z), 0xbfe6ff)); }
  } else for (const x of RACKS) {
    P.room.push(box(0.05, 1.5, 5.2, x, 0.75, -0.4, 0xe6e8ea), box(0.86, 0.14, 5.2, x, 0.07, -0.4, STEEL));
    for (const z of [-3.0, 2.2]) P.room.push(box(0.86, 1.5, 0.04, x, 0.75, z, L.trim));
    for (const y of [0.16, 0.5, 0.84, 1.18]) for (const s of [-1, 1]) {
      slab(0.38, 5.16, x + s * 0.22, y, -0.4);
      let z = -2.9;
      while (z < 2.0) { const row = Math.floor(r() * 5), c = Math.floor(r() * COLS), w = 0.13 + r() * 0.1, h = 0.16 + r() * 0.12, n = 2 + Math.floor(r() * 3);   // facings: the same packet side by side
        for (let k = 0; k < n && z < 2.05; k++, z += w + 0.012) if (r() > 0.05) P.stock.push(cell(paint(new THREE.BoxGeometry(0.24, h, w).translate(x + s * 0.27, y + 0.015 + h / 2, z + w / 2), 0xffffff), c, row));
      }
    }
  }
  // the wall of fridges (the jeweller has a lit cabinet there)
  const fz = -HD + 0.55;
  P.metal.push(box(10, 0.12, 0.8, 2, 0.06, fz, STEEL), box(10, 0.2, 0.8, 2, 2.2, fz, L.trim), box(10, 0.02, 0.8, 2, 2.31, fz, STEEL)); P.room.push(box(10, 2.1, 0.05, 2, 1.1, fz - 0.33, 0xf2f7fa));
  P.light.push(box(9.8, 0.03, 0.06, 2, 2.08, fz + 0.25));
  for (let i = 0; i <= 8; i++) P.metal.push(box(0.06, 2.0, i % 8 ? 0.06 : 0.78, -3 + i * 1.25, 1.1, i % 8 ? fz + 0.36 : fz, STEEL));
  for (let i = 0; i < 8; i++) P.metal.push(box(0.03, 0.5, 0.04, -3 + i * 1.25 + (i % 2 ? 0.14 : 1.1), 1.15, fz + 0.41, 0xc9ccce));
  P.glass.push(box(10, 2.0, 0.02, 2, 1.1, fz + 0.36));
  for (const y of [0.14, 0.55, 0.96, 1.37, 1.72]) {
    slab(9.8, 0.55, 2, y, fz);
    for (let x = -2.85; x < 6.85; x += kind === 'jewel' ? 0.42 : 0.115) {
      if (kind === 'jewel') P.gold.push(paint(new THREE.TorusGeometry(0.09, 0.012, 6, 16).translate(x, y + 0.13, fz + 0.12), r() < 0.7 ? 0xe0b040 : 0xd6dade));
      else bottle(x, y + 0.015, fz + 0.18, y > 1.6 ? 0.24 : 0.3, 0.042);
    }
  }
  if (kind !== 'jewel') for (let i = 0; i < 4; i++) P.stock.push(cell(paint(new THREE.PlaneGeometry(0.75, 0.75).translate((i < 2 ? -1 : 1) * (2.3 + (i % 2) * 3.6), 1.0, HD + 0.03), 0xffffff), i * 3 + 1, 7));   // posters in the window
  const out = {};
  for (const [k, list] of Object.entries(P)) if (list.length) { out[k] = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false); for (const g of list) g.dispose(); }
  return out;
}

/* ------------------------------------------------------------------ the buildings */
export class Stores {
  constructor(scene, district, world) {
    this.list = []; this.geos = {}; this.gone = false;
    this.own = {
      light: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e2, emissiveIntensity: 1.25 }),
      glass: new THREE.MeshStandardMaterial({ color: 0xa9c0c6, roughness: 0.05, transparent: true, opacity: 0.14, depthWrite: false, envMapIntensity: 1.5 }),
      stock: new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true, roughness: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: atlas(), emissiveIntensity: 0.22 }),
      metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45 }),
      gold: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.85, envMapIntensity: 1.8 }),
      floor: roomMaterial(tiles(), 0.28), room: roomMaterial(null, 0.7),
      shade: new THREE.MeshBasicMaterial({ map: soft(), transparent: true, depthWrite: false }),
      bag: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    };
    this.bagGeo = mergeGeometries([paint(new THREE.CapsuleGeometry(0.13, 0.26, 4, 10).rotateX(Math.PI / 2).scale(1, 0.8, 1).translate(0, 0.1, 0), 0x2d3a2e), paint(new THREE.TorusGeometry(0.1, 0.012, 5, 12, Math.PI).rotateY(Math.PI / 2).translate(0, 0.19, 0), 0x15181a),
      ...[-0.07, 0.02, 0.09].map((z, i) => paint(new THREE.BoxGeometry(0.07, 0.03, 0.15).rotateY(i).translate(0, 0.2, z), 0x6f9a68))].map((g) => (g.index ? g.toNonIndexed() : g)), false);
    const solids = (world.extraSolids ??= []);
    for (const spec of STORES) {
      const b = district.blocks.find((q) => q.id === spec.block);
      if (!b) continue;
      const cb = Math.cos(b.angle), sb = Math.sin(b.angle), angle = b.angle + TURN[spec.side];
      const s = { ...spec, x: b.x + spec.x * cb - spec.y * sb, z: b.y + spec.x * sb + spec.y * cb, angle, ca: Math.cos(angle), sa: Math.sin(angle), y: KERB_H + 0.012, solids: [] };
      s.yaw = (local) => local - angle;                                 // a facing in the store, as a world yaw
      const solid = (o, height) => { const [wx, wz] = toWorld(s, o.x, o.z), q = { x: wx, z: wz, hw: o.hw, hd: o.hd, angle, height, district: b.district, landmark: true, store: true }; solids.push(q); s.solids.push(q); };
      for (const w of WALLS) solid(w, TOP);
      for (const f of furniture(spec.kind)) solid(f, f.height);
      s.whole = { x: s.x, z: s.z, hw: HW, hd: HD, angle, height: TOP };      // for the crowd: nobody wanders through the shop
      this.list.push(s); this.#raise(scene, s);
      (world.heroLightsByChunk ??= new Map()).set('store' + spec.block, [toWorld(s, -2, 1), toWorld(s, 0, HD + 1.5)].map(([wx, wz], i) => ({ x: wx, y: KERB_H + (i ? 2.9 : CEIL - 0.3), z: wz, colour: 0xfff0d8 })));
    }
    const before = district.landmarkKeepOut;
    district.landmarkKeepOut = (x, z, pad = 1.5) => this.list.some((s) => { const [lx, lz] = toLocal(s, x, z); return Math.abs(lx) < HW + pad && lz > -HD - pad && lz < HD + 5 + pad; }) || (before?.(x, z, pad) ?? false);
  }

  #raise(scene, s) {
    const g = (s.group = new THREE.Group()), geo = (this.geos[s.kind] ??= build(s.kind));
    g.name = 'store_' + s.name; g.position.set(s.x, s.y, s.z); g.rotation.y = -s.angle; g.visible = false; s.stock = [];
    for (const [k, q] of Object.entries(geo)) {
      const m = new THREE.Mesh(q, this.own[k] ?? artMaterial(k));
      m.name = `store_${k}`; m.castShadow = k === 'brick' || k === 'concrete'; m.receiveShadow = k !== 'glass' && k !== 'light' && k !== 'shade';
      if (k === 'stock' || k === 'gold') s.stock.push(m);
      g.add(m);
    }
    const map = signTex(s);
    s.signMat = new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.5, roughness: 0.6 });
    s.sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.12).translate(0, 3.95, HD + 0.17), s.signMat); g.add(s.sign);
    s.bag = new THREE.Mesh(this.bagGeo, this.own.bag); s.bag.position.set(TILL.x + 0.12, 0.985, TILL.z - 0.45); s.bag.visible = false; g.add(s.bag);
    scene.add(g);
  }

  /** The store this point is inside of (or within `pad` of), or null. */
  at(x, z, pad = 0) {
    for (const s of this.list) { const [lx, lz] = toLocal(s, x, z); if (Math.abs(lx) < HW + pad && Math.abs(lz) < HD + pad) return s; }
    return null;
  }
  nearest(x, z) { let best = null, bd = Infinity; for (const s of this.list) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } } return best && { store: best, d: bd }; }

  update(x, z) {
    for (const s of this.list) {
      const d = Math.hypot(s.x - x, s.z - z);
      s.group.visible = d < SHELL_R;
      if (s.group.visible) for (const m of s.stock) m.visible = d < STOCK_R;
    }
  }

  dispose() {
    for (const s of this.list) { s.group.removeFromParent(); s.sign.geometry.dispose(); s.signMat.map.dispose(); s.signMat.dispose(); }
    for (const k of Object.values(this.geos)) for (const g of Object.values(k)) g.dispose();
    for (const m of Object.values(this.own)) { if (m.map !== ATLAS) m.map?.dispose(); m.dispose(); }
    this.bagGeo.dispose(); ATLAS?.dispose(); ATLAS = null;
  }
}
export const toWorld = (s, lx, lz) => [s.x + lx * s.ca - lz * s.sa, s.z + lx * s.sa + lz * s.ca];
export const toLocal = (s, x, z) => { const dx = x - s.x, dz = z - s.z; return [dx * s.ca + dz * s.sa, -dx * s.sa + dz * s.ca]; };
