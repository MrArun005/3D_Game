import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mulberry32 } from '../core/rng.js';
import { toTex } from './textures.js';
import { drawDressing } from './storeDressing.js';

/**
 * The things hands touch in a robbery (2026-12-22): banded notes, the holdall,
 * the till, and what stands on a counter. One 1024 x 2048 canvas atlas and one
 * material for all of it, the dressing of the shops (storeDressing.js) included; no downloads. Origins: the counter top, the middle
 * of the piece. -X is the clerk's side.
 */
const CELL = { white: 0, note: 1, edge: 2, canvas: 3, keys: 4, screen: 5, zip: 6, receipt: 7, card: 8, plastic: 9, band: 10, patch: 11, coins: 12, sale: 13, steel: 14, web: 15,
  price: 16, exit: 17, clock: 18, notice: 19, mags: 20, atm: 21, coffee: 22, slush: 23, monitor: 24, aisle0: 25, aisle1: 26, chalk: 27, label: 28, portrait: 29, vent: 30, mat: 31 };

export function propAtlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048;
  const g = c.getContext('2d'), r = mulberry32(41), F = 'Helvetica, Arial, sans-serif';
  const at = (name, draw) => { const i = CELL[name]; g.save(); g.translate((i % 4) * 256, Math.floor(i / 4) * 256); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); draw(); g.restore(); };
  const fill = (s, x = 0, y = 0, w = 256, h = 256) => { g.fillStyle = s; g.fillRect(x, y, w, h); };
  const text = (s, x, y, size, col, w = 240, font = F, weight = 800) => { g.fillStyle = col; g.font = `${weight} ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y, w); };
  const speck = (n, a, b, k) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${r() < 0.5 ? a : b},${r() * k})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); } };
  at('white', () => fill('#fff'));
  at('note', () => {                                         // the bay's own hundred
    fill('#cfdcc2'); g.strokeStyle = '#3f6b4a'; g.lineWidth = 9; g.strokeRect(10, 10, 236, 236); g.lineWidth = 2; g.strokeRect(22, 22, 212, 212);
    g.strokeStyle = 'rgba(63,107,74,.35)'; g.lineWidth = 1; for (let k = 0; k < 26; k++) { g.beginPath(); for (let x = 24; x <= 232; x += 6) g.lineTo(x, 128 + Math.sin(x * 0.05 + k * 0.5) * (92 - k * 2)); g.stroke(); }
    g.fillStyle = '#e6ecd9'; g.beginPath(); g.ellipse(128, 128, 46, 72, 0, 0, 7); g.fill(); g.strokeStyle = '#3f6b4a'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#5b8262'; g.beginPath(); g.ellipse(128, 108, 17, 27, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(128, 178, 34, 34, 0, Math.PI, 0); g.fill();
    for (const [x, y] of [[50, 48], [206, 48], [50, 208], [206, 208]]) text('100', x, y, 32, '#2f5a3c', 50);
    text('HALSTEAD BAY', 128, 32, 13, '#2f5a3c', 110); g.fillStyle = '#3b7a55'; g.beginPath(); g.arc(200, 128, 17, 0, 7); g.fill();
  });
  at('edge', () => { fill('#c3cfb6'); for (let y = 0; y < 256; y += 5) { fill(`rgba(${r() < 0.5 ? '70,104,78' : '246,250,238'},${0.25 + r() * 0.5})`, 0, y, 256, 1 + r() * 2.5); } });
  at('canvas', () => {
    fill('#fff'); for (let i = 0; i < 256; i += 4) { fill(`rgba(0,0,0,${0.05 + r() * 0.07})`, i, 0, 1.6, 256); fill(`rgba(0,0,0,${0.05 + r() * 0.07})`, 0, i, 256, 1.6); }
    speck(900, '0,0,0', '255,255,255', 0.25);
    g.setLineDash([7, 5]); g.strokeStyle = 'rgba(225,214,170,.8)'; g.lineWidth = 1.6; for (const x of [64, 72, 184, 192]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); } g.setLineDash([]);
  });
  at('keys', () => {
    fill('#1a1d21'); const L = ['7', '8', '9', 'VOID', '4', '5', '6', 'CLR', '1', '2', '3', '%', '0', '00', '.', '='];
    L.forEach((t, i) => { const x = 10 + (i % 4) * 60, y = 10 + Math.floor(i / 4) * 60, col = t === 'VOID' ? '#b5342c' : t === 'CLR' ? '#c98a1b' : t === '=' ? '#2f8f4e' : '#e8e6df'; g.fillStyle = '#07080a'; g.fillRect(x + 2, y + 4, 54, 54); g.fillStyle = col; g.fillRect(x, y, 54, 50); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x, y, 54, 5); text(t, x + 27, y + 27, t.length > 2 ? 17 : 26, col === '#e8e6df' ? '#22262b' : '#fff', 46); });
  });
  at('screen', () => {
    fill('#0d1b2c'); fill('#1c3a5c', 0, 0, 256, 38); text('BAY-POS', 62, 20, 20, '#dff0ff', 110); text('16:52', 212, 20, 18, '#9cc3e6', 60);
    ['Milk 1L   1.99', 'Ramen x2  3.40', 'Soda      1.20', 'Oat bar   0.99'].forEach((t, i) => { g.textAlign = 'left'; g.font = '600 17px ui-monospace, Menlo, monospace'; g.fillStyle = '#cfe3f5'; g.fillText(t, 12, 62 + i * 24, 150); });
    fill('#2f8f4e', 172, 52, 74, 48); text('PAY', 209, 77, 22, '#fff'); fill('#a83a30', 172, 108, 74, 34); text('VOID', 209, 126, 17, '#fff');
    fill('#10263d', 0, 168, 256, 88); text('TOTAL', 48, 212, 20, '#9cc3e6', 80); text('$7.58', 176, 212, 46, '#7cf0a4', 150);
  });
  at('zip', () => { fill('#23271f'); for (let y = 0; y < 256; y += 16) { fill('#e2c779', 96, y, 40, 8); fill('#c9a94f', 120, y + 8, 40, 8); fill('rgba(255,255,255,.5)', 98, y + 1, 36, 2); } g.setLineDash([6, 5]); g.strokeStyle = '#8f8a68'; g.lineWidth = 2; for (const x of [40, 216]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); } g.setLineDash([]); });
  at('receipt', () => { fill('#f7f5ee'); text('BAY MART', 128, 26, 24, '#333'); for (let y = 54; y < 214; y += 18) { fill('#777', 22, y, 60 + r() * 70, 6); fill('#777', 196, y, 38, 6); } text('THANK YOU', 128, 234, 20, '#444'); });
  at('card', () => { fill('#24282e'); fill('#9fd8e8', 30, 20, 196, 62); text('$7.58', 128, 52, 34, '#14323a'); for (let i = 0; i < 12; i++) { fill(['#d9dbdd', '#d9dbdd', '#d9dbdd'][i % 3], 34 + (i % 3) * 66, 96 + Math.floor(i / 3) * 34, 54, 24); text('123456789*0#'[i], 61 + (i % 3) * 66, 109 + Math.floor(i / 3) * 34, 18, '#1c1f23'); } fill('#c0392b', 34, 234, 54, 14); fill('#d4a21c', 100, 234, 54, 14); fill('#2f8f4e', 166, 234, 54, 14); });
  at('plastic', () => { fill('#f2f2f2'); speck(2600, '0,0,0', '255,255,255', 0.12); });
  at('band', () => { fill('#efe6c8'); fill('#b3873a', 0, 0, 256, 22); fill('#b3873a', 0, 234, 256, 22); text('$10,000', 128, 100, 56, '#8a5f1c'); text('HALSTEAD BANK', 128, 168, 26, '#8a5f1c'); });
  at('patch', () => { fill('#171b17'); g.strokeStyle = '#d6b45a'; g.lineWidth = 8; g.strokeRect(14, 14, 228, 228); text('BAY', 128, 104, 82, '#d6b45a'); text('ATHLETIC', 128, 176, 38, '#d6b45a', 200); });
  at('coins', () => { fill('#4a4034'); for (let i = 0; i < 210; i++) { const x = r() * 256, y = r() * 256, gold = r() < 0.4; g.fillStyle = '#2a241c'; g.beginPath(); g.arc(x + 2, y + 3, 14, 0, 7); g.fill(); g.fillStyle = gold ? '#cf9a3e' : '#c4c8cb'; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); g.strokeStyle = gold ? '#8f6420' : '#878c90'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 10, 0, 7); g.stroke(); } });
  at('sale', () => { fill('#c8332b'); text('TIPS', 128, 96, 84, '#fff'); text('thank you!', 128, 176, 40, '#ffe5a8', 220, 'Georgia, serif', 700); });
  at('steel', () => { fill('#dfe2e4'); for (let y = 0; y < 256; y += 1) fill(`rgba(${r() < 0.5 ? '40,46,52' : '255,255,255'},${r() * 0.14})`, 0, y, 256, 1); });
  at('web', () => { fill('#fff'); for (let y = -256; y < 256; y += 10) { g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y); g.lineTo(128, y + 60); g.lineTo(256, y); g.stroke(); } });
  drawDressing({ at, fill, text, g, r, speck });
  return toTex(c);
}

/* ---- geometry helpers: a colour and an atlas cell per part, or per face of a box */
const col = new THREE.Color();
export function part(g, hex, cell = 'plastic', faces = null) {
  if (g.index) g = g.toNonIndexed();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  const n = g.attributes.position.count, c = new Float32Array(n * 3), uv = g.attributes.uv, nor = g.attributes.normal;
  col.set(hex);
  for (let i = 0; i < n; i++) {
    const t = Math.floor(i / 3) * 3, ax = [0, 1, 2].map((q) => Math.abs(nor.getX(t + q))), ay = [0, 1, 2].map((q) => Math.abs(nor.getY(t + q)));
    const face = ay[0] + ay[1] + ay[2] > 2.1 ? (nor.getY(t) > 0 ? 'top' : 'bottom') : ax[0] + ax[1] + ax[2] > 2.1 ? (nor.getX(t) > 0 ? 'front' : 'back') : 'side';
    const id = CELL[faces?.[face] ?? cell], u = Math.min(1, Math.max(0, uv.getX(i))), v = Math.min(1, Math.max(0, uv.getY(i)));
    uv.setXY(i, ((id % 4) + 0.015 + u * 0.97) / 4, 1 - (Math.floor(id / 4) + 0.985 - v * 0.97) / 8);
    c.set(faces && faces[face] ? [1, 1, 1] : [col.r, col.g, col.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
export const join = (list) => { const g = mergeGeometries(list, false); for (const p of list) p.dispose(); return g; };
const box = (w, h, d, x, y, z, hex, cell, faces) => part(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, cell, faces);
const round = (w, h, d, x, y, z, hex, rad = 0.012, cell = 'plastic') => part(new RoundedBoxGeometry(w, h, d, 2, rad).translate(x, y, z), hex, cell);

/** One banded brick of notes, long side along X. */
function wad(x, y, z, turn = 0) {
  const put = (g) => g.rotateY(turn).translate(x, y, z);
  return [part(put(new THREE.BoxGeometry(0.152, 0.024, 0.066)), 0xffffff, 'edge', { top: 'note', bottom: 'note', front: 'edge', back: 'edge', side: 'edge' }),
    part(put(new THREE.BoxGeometry(0.034, 0.0265, 0.068)), 0xffffff, 'band')];
}

/** The till: the case and the terminal on it (still), and the drawer (moves). */
export function till(x, y, z) {
  const T = (g) => g.translate(x, y, z), D = 0x1c1f24, G = 0x2b3037;
  return [
    box(0.42, 0.014, 0.44, 0, 0.008, 0, D), round(0.43, 0.026, 0.45, 0, 0.113, 0, G), box(0.41, 0.09, 0.018, 0, 0.058, -0.212, D), box(0.41, 0.09, 0.018, 0, 0.058, 0.212, D), box(0.02, 0.09, 0.42, 0, 0.056, 0, 0x0c0e10),
    // keys, sloped to the clerk
    part(new RoundedBoxGeometry(0.17, 0.035, 0.23, 2, 0.01).rotateZ(0.16).translate(-0.095, 0.15, -0.045), G), part(new THREE.PlaneGeometry(0.2, 0.145).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).rotateZ(0.16).translate(-0.098, 0.1695, -0.045), 0xffffff, 'keys'),
    // the screen on its stalk, and the little display that faces the customer
    part(new THREE.CylinderGeometry(0.016, 0.03, 0.09, 12).translate(0.075, 0.165, -0.045), D),
    part(new RoundedBoxGeometry(0.022, 0.175, 0.255, 2, 0.009).rotateZ(-0.28).translate(0.07, 0.28, -0.045), D), part(new THREE.PlaneGeometry(0.232, 0.15).rotateY(-Math.PI / 2).rotateZ(-0.28).translate(0.0575, 0.2838, -0.045), 0xffffff, 'screen'),
    round(0.03, 0.055, 0.15, 0.125, 0.165, -0.045, D, 0.008), part(new THREE.PlaneGeometry(0.125, 0.034).rotateY(Math.PI / 2).translate(0.1415, 0.166, -0.045), 0x0a2a18), ...[0, 1, 2, 3].map((i) => box(0.002, 0.018, 0.012, 0.142, 0.166, -0.085 + i * 0.024, 0x6dffa0, 'white')),
    // the receipt printer
    round(0.15, 0.085, 0.11, -0.06, 0.168, 0.145, D), box(0.05, 0.006, 0.085, -0.06, 0.211, 0.145, 0x07080a), part(new THREE.PlaneGeometry(0.075, 0.12, 1, 6).translate(0, 0.06, 0).rotateY(-Math.PI / 2).rotateZ(-0.35).translate(-0.06, 0.208, 0.145), 0xffffff, 'receipt'), box(0.012, 0.01, 0.02, -0.12, 0.2125, 0.115, 0x3bdc6a, 'white'),
  ].map(T);
}
function drawer() {
  const list = [box(0.37, 0.01, 0.392, 0, 0.022, 0, 0x32373d)];
  for (const s of [-1, 1]) {
    list.push(box(0.016, 0.078, 0.402, s * 0.192, 0.058, 0, 0xc8cccf, 'steel'), box(0.37, 0.05, 0.01, 0, 0.045, s * 0.192, 0x32373d), box(0.014, 0.012, 0.13, s * 0.205, 0.066, 0, 0x15171a), part(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 12).rotateZ(Math.PI / 2).translate(s * 0.2, 0.066, 0.15), 0xd9b75c, 'steel'));
  }
  for (const z of [-0.096, 0, 0.096]) list.push(box(0.36, 0.042, 0.007, 0, 0.045, z, 0x454b52));
  list.push(box(0.007, 0.042, 0.38, 0.045, 0.045, 0, 0x454b52));
  for (const [i, z] of [-0.144, -0.048, 0.048, 0.144].entries()) list.push(...wad(-0.055, 0.04 + (i % 2) * 0.008, z), part(new THREE.PlaneGeometry(0.115, 0.085).rotateX(-Math.PI / 2).translate(0.11, 0.045, z), 0xffffff, 'coins'));
  for (const z of [-0.144, 0.048]) list.push(...wad(-0.056, 0.066, z, 0.05));
  return list;
}

/** The holdall, `half` its half length: a capsule cut at the waist. */
function holdall(half) {
  const R = 0.125, OLIVE = 0x5d7050, DARK = 0x20261d, GOLD = 0xd8b75e, H = 0.106;
  const cut = (top) => {
    const g = new THREE.CapsuleGeometry(R, half * 2 - R * 2, 8, 24).rotateX(Math.PI / 2).toNonIndexed(), p = g.attributes.position, keep = [];
    for (let i = 0; i < p.count; i += 3) if ((p.getY(i) + p.getY(i + 1) + p.getY(i + 2) > 0) === top) keep.push(i, i + 1, i + 2);
    const o = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) { const d = new Float32Array(keep.length * a.itemSize); keep.forEach((v, n) => { for (let c = 0; c < a.itemSize; c++) d[n * a.itemSize + c] = a.array[v * a.itemSize + c]; }); o.setAttribute(k, new THREE.BufferAttribute(d, a.itemSize)); }
    const q = o.attributes.position, uv = o.attributes.uv;
    for (let i = 0; i < q.count; i++) {                          // boxier than a sausage, and the weave runs true along it
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i); uv.setXY(i, z / (half * 2) + 0.5, 0.5 + Math.atan2(x, Math.abs(y) + 0.02) / Math.PI);
      const l = Math.hypot(x, y) || 1, k = 1 + 0.13 * Math.sin(2 * Math.atan2(Math.abs(y), Math.abs(x))) * (l / R); q.setXYZ(i, x * k, y * k * 0.85 + H, z);
    }
    o.computeVertexNormals();
    return part(o, OLIVE, 'canvas');
  };
  const hoop = (z, top) => part(new THREE.TorusGeometry(R * 1.05, 0.008, 5, 20, Math.PI).rotateZ(top ? 0 : Math.PI).scale(1, 0.87, 1.6).translate(0, H, z), DARK, 'web');
  const handle = (s) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.11, 0.05, -0.085], [0.128, 0.12, -0.08], [0.15, 0.185, -0.05], [0.155, 0.205, 0], [0.15, 0.185, 0.05], [0.128, 0.12, 0.08], [0.11, 0.05, 0.085]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z))), 18, 0.0085, 6), DARK, 'web');
  const ring = (s, z) => part(new THREE.TorusGeometry(0.014, 0.003, 6, 12).rotateY(Math.PI / 2).translate(s * 0.133, 0.115, z), GOLD, 'steel');
  const lip = (s) => part(new THREE.PlaneGeometry(0.026, half * 1.66).rotateX(-Math.PI / 2).rotateZ(-s * 0.5).translate(s * 0.123, H + 0.006, 0), 0xffffff, 'zip');
  const base = [cut(false), hoop(-0.11, false), hoop(0.11, false), handle(1), handle(-1), lip(1), lip(-1),
    part(new RoundedBoxGeometry(0.02, 0.075, 0.13, 2, 0.008).translate(0.128, 0.06, 0), OLIVE, 'canvas'), part(new THREE.PlaneGeometry(0.07, 0.05).rotateY(Math.PI / 2).translate(0.139, 0.062, 0), 0xffffff, 'patch')];
  for (const s of [-1, 1]) for (const z of [-0.08, 0.08]) base.push(ring(s, z));
  for (const x of [-0.06, 0.06]) for (const z of [-0.13, 0.13]) base.push(part(new THREE.CylinderGeometry(0.01, 0.012, 0.012, 10).translate(x, 0.006, z), DARK));
  const lid = [cut(true), hoop(-0.11, true), hoop(0.11, true), part(new THREE.PlaneGeometry(0.036, half * 1.62).rotateX(-Math.PI / 2).translate(0, H + R * 0.85 + 0.004, 0), 0xffffff, 'zip')];
  return { base, lid };
}

/** Everything that moves in a robbery. `half`: the bag's half length. */
export function robberyProps(half) {
  const bag = holdall(half), again = holdall(half), GOLD = 0xe3c46b;
  const pull = [box(0.02, 0.012, 0.03, 0, 0, 0, GOLD, 'steel'), part(new THREE.TorusGeometry(0.011, 0.0028, 6, 12).rotateX(Math.PI / 2).translate(0, 0.004, 0.026), GOLD, 'steel'), box(0.012, 0.005, 0.04, 0, 0.002, 0.055, 0x7a2a22, 'web')];
  const heap = [[0, 0.075, -0.15, 0.3], [0.01, 0.07, -0.05, 1.3], [-0.01, 0.072, 0.05, 0.2], [0, 0.075, 0.15, 1.4], [0.015, 0.098, -0.1, 0.9], [-0.015, 0.1, 0.02, 0.4], [0.01, 0.098, 0.11, 1.9], [0, 0.121, -0.03, 1.1]];
  // the strap that slings it across the chest when it is on your back
  const sling = part(new THREE.TorusGeometry(1, 0.045, 5, 36).scale(0.21, 0.235, 0.55).rotateY(Math.PI / 2).rotateX(Math.PI / 2).translate(0, -0.1, 0), 0x20261d, 'web');
  return {
    drawer: join(drawer()), base: join(bag.base), lid: join(bag.lid).translate(0, 0, half), pull: join(pull),
    fill: join(heap.flatMap((h) => wad(...h))), notes: join([...wad(0, 0, 0), ...wad(0.006, 0.0255, 0.004, 0.09), ...wad(-0.004, 0.051, -0.003, -0.07)]),
    shut: join([...again.base, ...again.lid, sling]),
  };
}

/** What stands on and behind the counter. (cx, y) is the counter's middle and top; `wall` the x of the wall behind it. */
export function counterDressing(cx, y, z, wall, ceil) {
  const D = 0x1c1f24, L = [];
  // card reader on its stand
  L.push(part(new RoundedBoxGeometry(0.16, 0.03, 0.09, 2, 0.01).rotateZ(-0.35).translate(cx + 0.24, y + 0.065, z + 0.36), D), part(new THREE.PlaneGeometry(0.08, 0.145).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).rotateZ(-0.35).translate(cx + 0.2458, y + 0.0812, z + 0.36), 0xffffff, 'card'), part(new THREE.CylinderGeometry(0.02, 0.045, 0.05, 14).translate(cx + 0.22, y + 0.025, z + 0.36), D));
  // barcode scanner in its cradle
  L.push(part(new THREE.CylinderGeometry(0.03, 0.05, 0.02, 14).translate(cx - 0.1, y + 0.01, z + 0.78), D), part(new RoundedBoxGeometry(0.035, 0.12, 0.035, 2, 0.01).rotateZ(0.2).translate(cx - 0.09, y + 0.075, z + 0.78), 0x30353c), part(new RoundedBoxGeometry(0.1, 0.045, 0.06, 2, 0.014).rotateZ(-0.15).translate(cx - 0.07, y + 0.145, z + 0.78), 0x30353c), box(0.004, 0.02, 0.04, cx - 0.018, y + 0.137, z + 0.78, 0xff3a30, 'white'));
  // tips: a jar, coins in it, a hand-written card
  L.push(part(new THREE.CylinderGeometry(0.052, 0.048, 0.07, 18).translate(cx + 0.2, y + 0.037, z + 0.62), 0xffffff, 'coins'), part(new THREE.TorusGeometry(0.054, 0.004, 6, 20).rotateX(Math.PI / 2).translate(cx + 0.2, y + 0.15, z + 0.62), 0xc9d3d6, 'steel'), part(new THREE.PlaneGeometry(0.075, 0.055).rotateY(Math.PI / 2).translate(cx + 0.256, y + 0.09, z + 0.62), 0xffffff, 'sale'));
  for (let i = 0; i < 3; i++) L.push(part(new THREE.PlaneGeometry(0.066, 0.1).rotateZ(i * 0.7 - 0.7).rotateY(i * 1.1).translate(cx + 0.2, y + 0.115, z + 0.62), 0xffffff, 'note'));
  // the change mat, a pen on a chain, a rolled till roll
  L.push(round(0.2, 0.008, 0.26, cx + 0.26, y + 0.005, z, 0x24352c, 0.003), part(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 16).rotateX(Math.PI / 2).translate(cx - 0.22, y + 0.031, z + 0.72), 0xf4f2ea));
  // behind: a floor safe with its dial and handle, the panic button, the alarm box, a camera
  L.push(round(0.5, 0.72, 0.56, wall + 0.27, 0.37, z - 1.15, 0x3c444d, 0.02, 'steel'), round(0.03, 0.62, 0.46, wall + 0.53, 0.37, z - 1.15, 0x4b555f, 0.01, 'steel'), part(new THREE.CylinderGeometry(0.055, 0.06, 0.03, 24).rotateZ(Math.PI / 2).translate(wall + 0.56, 0.46, z - 1.2), 0xd2d6d9, 'steel'), part(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 16).rotateZ(Math.PI / 2).translate(wall + 0.57, 0.46, z - 1.2), D));
  for (let i = 0; i < 3; i++) L.push(part(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 8).rotateX((i * Math.PI) / 3).translate(wall + 0.585, 0.28, z - 1.2), 0xd9b75c, 'steel'));
  L.push(box(0.03, 0.05, 0.05, cx - 0.375, y - 0.12, z - 0.15, 0xe8e4da), part(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 16).rotateZ(Math.PI / 2).translate(cx - 0.396, y - 0.12, z - 0.15), 0xd8261c, 'white'));
  L.push(round(0.05, 0.24, 0.32, wall + 0.03, 2.95, z + 1.5, 0xd23b2f, 0.014), part(new THREE.SphereGeometry(0.035, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).translate(wall + 0.055, 2.98, z + 1.5), 0xfff1c9, 'white'));
  L.push(part(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8).translate(wall + 0.5, ceil - 0.08, z + 2.6), 0xe9ebec), part(new RoundedBoxGeometry(0.26, 0.09, 0.1, 2, 0.02).rotateZ(-0.4).translate(wall + 0.56, ceil - 0.2, z + 2.6), 0xe9ebec), part(new THREE.CylinderGeometry(0.036, 0.04, 0.03, 18).rotateZ(Math.PI / 2 - 0.4).translate(wall + 0.685, ceil - 0.253, z + 2.6), 0x0b0d10), box(0.006, 0.01, 0.01, wall + 0.66, ceil - 0.19, z + 2.645, 0xff2a20, 'white'));
  return L;
}
