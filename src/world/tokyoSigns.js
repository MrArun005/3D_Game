import { paintPoster } from './bayPosters.js';
import * as THREE from 'three';
import { texture, uv, attribute, vec2, materialReference, float, floor, mod, time, uniform, step, mix } from 'three/tsl';
import { cv, toTex } from './textures.js';

/**
 * Little Tokyo's boards: what the kanban, fascias and screens SAY, in one
 * 2048^2 atlas painted at boot, and the one material that shows it.
 *
 * Matched to the Shibuya stills in the repo root (shibuya-day.jpg,
 * shibuya2.jpg): that street's signs are LIGHTBOXES -- white, yellow, red,
 * green and blue boards with heavy black or white lettering, lit from inside
 * -- plus a few big video screens. What Tokyo wore before was the city atlas's
 * 32 neon lines on near-black, every one 4:1 and stretched onto every shape:
 * a vertical kanban showed its lettering lying on its side, a 12 m fascia
 * three times too wide, a near-square wall board squashed flat.
 *
 * Three shapes, one region each:
 *   h  512x128, 24 tiles, rows 0-5    fascias, tenant boards, rooftop frames
 *   v  512x128, 24 tiles, rows 6-11   vertical kanban. Painted a quarter turn
 *                                     round, so the quad districtWorld rolls up
 *                                     the column stands the characters upright
 *                                     and reads them top to bottom
 *   s  512x256,  8 tiles, rows 12-15  video screens, 2:1, cycling their ads
 *
 * A board instance carries `aCell` = (u0, v0, du, dv), so one InstancedMesh
 * per chunk draws all three shapes (tokyoBoardMesh).
 */

const AW = 2048, AH = 2048;
const REGION = {
  h: { y: 0, w: 512, h: 128, n: 24 },
  v: { y: 768, w: 512, h: 128, n: 24 },
  s: { y: 1536, w: 512, h: 256, n: 8 },
};

function tileRect(kind, i) {
  const r = REGION[kind], perRow = AW / r.w, idx = ((i % r.n) + r.n) % r.n;
  return { x: (idx % perRow) * r.w, y: r.y + Math.floor(idx / perRow) * r.h, w: r.w, h: r.h };
}

/** (u0, v0, du, dv) for tile `i` of `kind` itself: a board that must be a given colour (the Shibuya set pieces) names its tile. */
export function tokyoTile(kind, i) {
  const k = REGION[kind] ? kind : 'h', t = tileRect(k, i);
  return [t.x / AW, 1 - (t.y + t.h) / AH, t.w / AW, t.h / AH];
}

/** (u0, v0, du, dv) for a board of `kind` ('h' | 'v' | 's') from a 0..1 hash. Canvas y runs down, v runs up. Pure; tested. */
export function tokyoCell(kind, h01) {
  const k = REGION[kind] ? kind : 'h';
  const t = tileRect(k, Math.floor(Math.max(0, Math.min(0.999999, h01)) * REGION[k].n));
  return [t.x / AW, 1 - (t.y + t.h) / AH, t.w / AW, t.h / AH];
}

const JP = '"Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", YuGothic, Meiryo, "Noto Sans JP", "Noto Sans CJK JP", sans-serif';
const EN = '"Helvetica Neue", Arial, sans-serif';

// [board, ink, accent]: the lightboxes in the stills, and two dark ones so a row of them is not all white
const BOX = [
  ['#f5f3ec', '#d7141f', '#1b1b1b'], ['#f5f3ec', '#141414', '#d7141f'], ['#ffd200', '#d7141f', '#141414'],
  ['#ffd200', '#141414', '#d7141f'], ['#d7141f', '#ffffff', '#ffd200'], ['#e5007e', '#ffffff', '#ffe14d'],
  ['#00964b', '#ffffff', '#ffd200'], ['#0a53b5', '#ffffff', '#ffd200'], ['#ff7300', '#ffffff', '#141414'],
  ['#00a0dc', '#ffffff', '#ffe14d'], ['#15171c', '#ffd200', '#e5007e'], ['#15171c', '#ffffff', '#00b0e8'],
];
/**
 * The atlas cell a board shows: the tile it names (`tile`), else the one the
 * 0..1 hash picks. `crop` (0..1] keeps the middle fraction of the tile's
 * width -- a screen that is not 2:1 (Shibuya's run 1.3-1.8:1, the research
 * pass) shows the centre of its ad instead of a squashed one. `slice: [i, n]`
 * then narrows it to strip i of n, left to right -- the strips of a curved
 * screen each show their part of one picture. Pure; tested. districtWorld and
 * the viewer both lay boards through it.
 */
export function boardCell(bd, h01) {
  const kind = bd.kind ?? (bd.vertical ? 'v' : 'h');
  const c = bd.tile != null ? tokyoTile(kind, bd.tile) : tokyoCell(kind, h01);
  if (bd.crop && bd.crop < 1) { c[0] += (c[2] * (1 - bd.crop)) / 2; c[2] *= bd.crop; }
  if (bd.slice) { const [i, n] = bd.slice; c[0] += (c[2] * i) / n; c[2] /= n; }
  return c;
}

/* The h tile a colour lands on: paintH gives tile i the board BOX[(i * 5) % 12], so
   tile 11 is the blue board, 6 the green, 8 the red. Tested against BOX, so a
   palette edit cannot quietly turn the blue-over-green roof pair red. */
export const H_TILE = { white: 0, magenta: 1, green: 6, red: 8, yellow: 10, blue: 11,
  books: 17,   // white board, black ink: 書店 BOOKS (the Taiseido-style fascia on the sign corner)
  mall: 13 };  // magenta board: ハチ (the drum's crown mark -- brand-free, not the real one's)
/** The board colour tile `i` of the h region is painted in (for the test). */
export const hTileBoard = (i) => BOX[(i * 5) % BOX.length][0];
/* And the v tiles (paintVUpright: BOX[(i * 7 + 3) % 12]): 7 is the red board
   with 薬 on it -- the drugstore's banner in every night photo -- and 10 white
   with black characters. */
export const V_TILE = { red: 7, white: 10 };
export const vTileBoard = (i) => BOX[(i * 7 + 3) % BOX.length][0];

// brand-free trades, the Japanese the street reads and a line of English under it
const H_SIGNS = [
  ['カラオケ', 'KARAOKE 24H'], ['焼肉', 'YAKINIKU'], ['ラーメン', 'RAMEN'], ['居酒屋', 'IZAKAYA'],
  ['寿司', 'SUSHI'], ['ドラッグ', 'DRUG STORE'], ['ゲームセンター', 'GAME CENTER'], ['漫画喫茶', 'MANGA CAFE'],
  ['歯科', 'DENTAL CLINIC'], ['質', 'PAWN SHOP'], ['牛丼', 'BEEF BOWL'], ['コンビニ', 'CONVENIENCE'],
  ['カフェ', 'CAFE'], ['ハチ', 'HACHI 88 SHIBUYA'], ['麻雀', 'MAHJONG'], ['ホテル', 'HOTEL'],
  ['古着', 'VINTAGE'], ['書店', 'BOOKS & MAGAZINES'], ['中華料理', 'CHINESE'], ['ボウリング', 'BOWLING'],
  ['家電', 'ELECTRONICS'], ['餃子', 'GYOZA'], ['占い', 'FORTUNE'], ['バー 夜', 'NIGHT BAR'],
];
const V_SIGNS = [
  'カラオケ', 'ラーメン', '居酒屋', '焼肉', '寿司', 'ホテル', '麻雀', '薬', '歯科', '質屋', '漫画', 'パチンコ',
  'ゲーム', 'マッサージ', 'うどん', 'そば', '焼鳥', '中華', '喫茶', 'バー', '古着', 'スナック', '整体', 'ネイル',
];

/** The biggest size (to `max`) at which `text` fits `w`, with the font set. */
function fit(g, text, weight, family, w, max) {
  g.font = `${weight} ${max}px ${family}`;
  const m = g.measureText(text).width;
  const s = m > w ? Math.floor(max * w / m) : max;
  g.font = `${weight} ${s}px ${family}`;
  return s;
}

/** Lit from inside: a touch brighter at the top, a touch darker at the foot, and a rim. */
function lightbox(g, x, y, w, h) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.12)');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(0,0,0,0.38)'; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
}

function paintH(g, t, i) {
  const [board, ink, accent] = BOX[(i * 5) % BOX.length];
  const [jp, en] = H_SIGNS[i % H_SIGNS.length];
  g.fillStyle = board; g.fillRect(t.x, t.y, t.w, t.h);
  lightbox(g, t.x, t.y, t.w, t.h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const layout = i % 3;
  if (layout === 0) {            // a square badge on the left with the floor, the name beside it
    const b = t.h - 28;
    g.fillStyle = accent; g.fillRect(t.x + 14, t.y + 14, b, b);
    g.fillStyle = board; fit(g, `${2 + (i % 7)}F`, 800, EN, b - 16, 46); g.fillText(`${2 + (i % 7)}F`, t.x + 14 + b / 2, t.y + t.h / 2 + 2);
    const cx = t.x + t.h + (t.w - t.h) / 2;
    g.fillStyle = ink; fit(g, jp, 900, JP, t.w - t.h - 36, 76); g.fillText(jp, cx, t.y + 54);
    g.globalAlpha = 0.8; fit(g, en, 700, EN, t.w - t.h - 60, 19); g.fillText(en, cx, t.y + 104); g.globalAlpha = 1;
  } else if (layout === 1) {     // the name, and the English on an accent stripe along the foot
    g.fillStyle = ink; fit(g, jp, 900, JP, t.w - 48, 74); g.fillText(jp, t.x + t.w / 2, t.y + 50);
    g.fillStyle = accent; g.fillRect(t.x + 12, t.y + t.h - 36, t.w - 24, 24);
    g.fillStyle = accent === '#141414' || accent === '#1b1b1b' ? '#ffffff' : board;
    fit(g, en, 800, EN, t.w - 80, 18); g.fillText(en, t.x + t.w / 2, t.y + t.h - 23);
  } else {                       // one big name, a price tag in the corner
    g.fillStyle = ink; fit(g, jp, 900, JP, t.w - 150, 90); g.fillText(jp, t.x + (t.w - 110) / 2 + 8, t.y + t.h / 2 + 2);
    g.fillStyle = accent; g.beginPath(); g.arc(t.x + t.w - 62, t.y + t.h / 2, 44, 0, Math.PI * 2); g.fill();
    g.fillStyle = accent === '#141414' || accent === '#1b1b1b' ? '#ffd200' : board;
    const price = `¥${[390, 480, 550, 690, 880, 980][i % 6]}`;
    fit(g, price, 800, EN, 76, 28); g.fillText(price, t.x + t.w - 62, t.y + t.h / 2 + 1);
  }
}

/** A vertical kanban, painted upright on its own 128x512 canvas: the characters stacked top to bottom. */
function paintVUpright(i) {
  const U = cv(128, 512), u = U.getContext('2d');
  const [board, ink, accent] = BOX[(i * 7 + 3) % BOX.length];
  u.fillStyle = board; u.fillRect(0, 0, 128, 512);
  lightbox(u, 0, 0, 128, 512);
  u.textAlign = 'center'; u.textBaseline = 'middle';
  let top = 16;
  if (i % 3 !== 2) {             // a cap in the accent colour: the floor it is on
    u.fillStyle = accent; u.fillRect(10, 10, 108, 58);
    u.fillStyle = accent === '#141414' || accent === '#1b1b1b' ? '#ffffff' : board;
    const tag = i % 2 ? `${2 + (i % 6)}F` : 'B1';
    fit(u, tag, 800, EN, 90, 38); u.fillText(tag, 64, 41);
    top = 76;
  }
  // vertical writing draws the long vowel mark as a vertical stroke
  const chars = [...V_SIGNS[i % V_SIGNS.length].replace(/ー/g, '｜')];
  // a short word sits as a centred stack, not spread down the whole board with a gap between its characters
  const avail = 512 - top - 18;
  const size = Math.floor(Math.min(chars.length <= 2 ? 108 : 98, avail / chars.length * 0.9));
  const pitch = Math.min(avail / chars.length, size * 1.18), y0 = top + (avail - pitch * chars.length) / 2;
  u.fillStyle = ink; u.font = `900 ${size}px ${JP}`;
  chars.forEach((ch, k) => u.fillText(ch, 64, y0 + pitch * (k + 0.5) + 2));
  return U;
}

function paintV(g, t, i) {
  /* The rolled quad (districtWorld: Euler z = +PI/2) puts the tile's RIGHT end
     at the top of the board and the tile's TOP edge down the board's left. So
     the upright art goes in turned a quarter clockwise: its top at the tile's
     right end, its left side along the tile's top. */
  g.setTransform(0, 1, -1, 0, t.x + t.w, t.y);
  g.drawImage(paintVUpright(i), 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

function paintS(g, t, i) {
  g.save(); g.beginPath(); g.rect(t.x, t.y, t.w, t.h); g.clip();
  g.save(); g.translate(t.x, t.y); paintPoster(g, i); g.restore();
  // LED rows: a faint dark line every 4 px, which is what a screen looks like from under it
  g.fillStyle = 'rgba(0,0,0,0.07)';
  for (let yy = t.y; yy < t.y + t.h; yy += 4) g.fillRect(t.x, yy, t.w, 1);
  g.restore();
}

export function texTokyoAtlas() {
  const c = cv(AW, AH), g = c.getContext('2d');
  g.fillStyle = '#15171c'; g.fillRect(0, 0, AW, AH);
  for (let i = 0; i < REGION.h.n; i++) paintH(g, tileRect('h', i), i);
  for (let i = 0; i < REGION.v.n; i++) paintV(g, tileRect('v', i), i);
  for (let i = 0; i < REGION.s.n; i++) paintS(g, tileRect('s', i), i);
  return toTex(c);
}

const uNight = uniform(0);
/** 0 by day, 1 at night (tokyo.js setTokyoNight forwards it). */
export function setTokyoSignNight(k) { uNight.value = Math.max(0, Math.min(1, k)); }

/* How brightly a board lights from inside, day -> night, as a multiple of its
   own colour. A white lightbox at night emits 0.8 -- at the bloom threshold,
   so it glows and does not blow out; the old neon tiles emitted 2.46 in their
   lettering. Screens are LED: they are bright by day too. The look knobs. */
const BOARD_DAY = 0.06, BOARD_NIGHT = 0.8, SCREEN_DAY = 0.85, SCREEN_NIGHT = 1.2;

let MAT = null;
export function tokyoSignMaterial() {
  if (MAT) return MAT;
  const m = new THREE.MeshStandardNodeMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.45, metalness: 0 });
  m.name = 'tokyo_sign';
  const c = attribute('aCell', 'vec4');
  const screen = step(float(0.1), c.w);   // only the screen tiles are 256 px tall
  /* A screen runs the eight ads in turn, eight seconds each. Its starting ad
     comes from its own cell (k, 0..7: the column, plus 4 on the bottom row) and
     its switching beat is offset by k, so a junction of them does not cut in
     step. Row 0 of the screens sits at v0 0.125, row 1 at 0. */
  /* A strip of a curved screen (boardCell's slice) carries its offset inside
     the tile in u0: the column is the whole part, the offset the rest, so every
     strip of one screen runs the same ad on the same beat. A whole screen's u0
     is a whole column and its offset is 0 -- exactly as before strips. */
  const kx = c.x.mul(4), col0 = floor(kx.add(0.001)), sub = kx.sub(col0).mul(0.25);
  const k = col0.add(float(1).sub(c.y.mul(8)).mul(4));
  const n = mod(k.add(floor(time.mul(0.125).add(k.mul(0.37)))), float(8));
  const row = floor(n.mul(0.25));
  const base = mix(c.xy, vec2(n.sub(row.mul(4)).mul(0.25).add(sub.mul(0.98)), float(1).sub(row).mul(0.125)), screen);
  /* 1% inset: the mip chain would otherwise bleed the neighbouring tile in
     along every edge. For a screen it is taken against the whole 512 x 256
     TILE, not the strip or crop (whose offset is scaled by the same 0.98), so
     the strips of a curved screen meet without a jump at every seam. */
  const s = texture(tokyoAtlas(), uv().mul(c.zw.mul(0.98)).add(base).add(mix(c.zw, vec2(0.25, 0.125), screen).mul(0.01)));
  m.colorNode = s.mul(materialReference('color', 'color', m));
  const lit = mix(mix(float(BOARD_DAY), float(BOARD_NIGHT), uNight), mix(float(SCREEN_DAY), float(SCREEN_NIGHT), uNight), screen);
  m.emissiveNode = s.rgb.mul(lit).mul(materialReference('emissiveIntensity', 'float', m));
  MAT = m;
  return m;
}
let ATLAS = null;
const tokyoAtlas = () => (ATLAS ??= texTokyoAtlas());

/** One InstancedMesh for a chunk's boards, [{ m: Matrix4, cell: [u0, v0, du, dv] }]: one draw for every Tokyo board in it. */
export function tokyoBoardMesh(boards) {
  const g = new THREE.PlaneGeometry(1, 1);
  g.userData.owned = true;   // the chunk's release sweep frees it
  const cells = new Float32Array(boards.length * 4);
  const mesh = new THREE.InstancedMesh(g, tokyoSignMaterial(), boards.length);
  boards.forEach((b, i) => { mesh.setMatrixAt(i, b.m); cells.set(b.cell, i * 4); });
  g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 4));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.receiveShadow = true;   // no casting: a board's shadow is a smear on the wall behind it
  return mesh;
}
