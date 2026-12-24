// Contact sheets of the people, headless, software GL.
//   node tools/humans/preview.mjs <out dir> [regex of sheets] [--png <work dir>]
// Needs playwright (PLAYWRIGHT=/path/to/playwright/index.mjs) and vite. SWIFTSHADER=1 where Mesa is missing or crashes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url)), out = process.argv[2], only = new RegExp(process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : '.');
const pi = process.argv.indexOf('--png'), png = pi > 0 ? process.argv[pi + 1] : null, PORT = +(process.env.PORT ?? 5341);
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
mkdirSync(out, { recursive: true });
const srv = await createServer({ root, cacheDir: out + '/.vite', logLevel: 'error', resolve: { dedupe: ['three'] }, optimizeDeps: { include: ['three', 'three/tsl'] }, server: { port: PORT, strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
await srv.listen();
const b = await chromium.launch({ channel: 'chromium', headless: true, args: process.env.SWIFTSHADER ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'], env: { ...process.env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' } });
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 600)));
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(' ', m.type(), m.text().slice(0, 600)); });
  await p.route(/humans-preview\.html/, r => r.fulfill({ contentType: 'text/html', body: '<body><script type=module src="/tools/humans/preview.js"></script>' }));
  await p.goto(`http://localhost:${PORT}/humans-preview.html${png ? '?png=' + png : process.env.QUERY ?? ''}`); await p.waitForFunction('window.ready', null, { timeout: 90000 });
  if (process.env.EVAL) console.log(await p.evaluate(process.env.EVAL));
  const names = await p.evaluate('names'), N = names.length, D = Math.PI / 180;
  const shots = {};
  // lips and jaw (world/humanMouth.js): shut, ah, ee, oh, oo, half; and one line of Mika's, hands and all, from start to end (game/speech.js)
  const { CAST } = await import('../../src/world/looks.js'), MOUTHS = [[0, 0], [1, 0], [.35, -1], [.75, .7], [.35, 1], [.4, 0]];
  for (const w of ['mika', 'teddy', 'oda', 'pip', 'vale', 'strake', ...names]) {
    const v = names.indexOf(CAST[w]?.body ?? w); if (!only.test('mouth-' + w)) continue; const eye = await p.evaluate((v) => at[v].eye[1], v);
    shots[`mouth-${w}`] = { w: 1920, h: 340, who: MOUTHS.map((mouth, i) => ({ ...(CAST[w] ? { wear: w } : { v }), z: (2.5 - i) * .17, yaw: -22 * D, clip: 'idle', t: .3, mouth })), cam: [6, eye - .06, 0], at: [0, eye - .06, 0], fov: 1.72, r: 1, lod: 0 };
  }
  for (const [n, y] of [['front', -25], ['side', 60]]) shots[`talk-${n}`] = { w: 1920, h: 700, who: ['say_open', 'say_both', 'say_beat', 'say_low', 'say_weigh', 'say_out', 'say_self', 'say_both'].map((habit, i) => ({ v: names.indexOf('emma'), wear: 'mika', z: (3.5 - i) * .95, yaw: y * D, clip: 'real_idle', t: .3 + i * .4, habit, u: i === 7 ? .35 : .62, curl: .35, mouth: MOUTHS[i % 6] })), cam: [18, 1.4, 0], at: [0, .98, 0], fov: 8, r: 5, lod: 0 };
  const line = (yaw, clip, t, from, to) => names.slice(from, to).map((_, i) => ({ v: from + i, z: (i - (to - from - 1) / 2) * 1.05, yaw: yaw * D, clip, t }));
  const half = Math.ceil(N / 2);
  for (const [k, yaw] of [['front', 0], ['side', 90], ['back', 180]]) for (const [n, a, z] of [['a', 0, half], ['b', half, N]])
    shots[`people-${k}-${n}`] = { w: 1920, h: 760, who: line(yaw, 'idle', .3, a, z), cam: [18, 1.5, 0], at: [0, .93, 0], fov: 7.6, r: 4, lod: 0 };
  names.forEach((n, v) => {
    const hh = p.evaluate(v => fleet.variants[v].offsets.slice(0, 6).reduce((s, o) => s + o[1], 0) + .09, v);
    shots[`face-${n}`] = async () => { const y = await hh; return { w: 640, h: 720, who: [{ v, clip: 'idle' }], cam: [1.9, y + .02, -.75], at: [.0, y - .02, 0], fov: 11, r: 1, lod: 0 }; };
  });
  for (const e of ['squat', 'overhead', 'stride', 'wrists', 'sit', 'tpose', 'walk', 'run'])
    shots[`pose-${e}`] = { w: 1920, h: 900, who: names.map((_, i) => ({ v: i, x: i < half ? 0 : -2.6, z: ((i % half) - (half - 1) / 2) * 1.45 + (i < half ? 0 : .7), yaw: (e === 'tpose' ? 0 : -45) * D, clip: e, t: .13 * i })), cam: [16, 4.2, 0], at: [-1.2, e === 'overhead' ? 1.05 : e === 'squat' ? .5 : .8, .2], fov: 11.5, r: 6, lod: 0 };
  for (let i = 0; i < N; i += 4) shots[`bust-${i / 4}`] = { w: 1920, h: 800, who: [0, 1, 2, 3].map(k => ({ v: i + k, z: (k - 1.5) * .95, yaw: -30 * D, clip: 'idle' })), cam: [9, 1.75, 0], at: [0, 1.3, 0], fov: 9.6, r: 3, lod: 0 };
  // both shoulders from in front, behind and above, walking and at rest: where shirts and skin come apart
  names.forEach((n, v) => { for (const l of [0, 1, 2]) shots[`shoulders-${n}-${l}`] = { w: 1680, h: 460, who: [[-70, 'idle'], [70, 'idle'], [130, 'walk'], [-130, 'walk'], [20, 'run'], [200, 'sit']].map(([y, clip], i) => ({ v, z: (i - 2.5) * .72, yaw: y * D, clip, t: .1 * i })), cam: [9, 2.6, 0], at: [0, 1.32, 0], fov: 7.2, r: 3, lod: l }; });
  // swimming (game/swim.js): one stroke in eight from the side, from ahead and from above, and treading water
  { const W = (yaw, step, f) => Array.from({ length: 8 }, (_, k) => ({ v: names.indexOf('marcus'), clip: 'idle', y: 1, yaw: yaw * D, ...step(k), swim: f(k) }));
    const crawl = (k) => ({ u: k / 8, t: k }), grid = (k) => ({ x: ((k % 4) - 1.5) * 2.4, z: k < 4 ? 0 : -1.6, y: k < 4 ? 1 : 2.1 });
    shots['swim-side'] = { w: 1920, h: 900, who: W(0, grid, crawl), cam: [0, 2, 22], at: [0, 1.9, 0], fov: 9.6, r: 6 };
    shots['swim-top'] = { w: 1920, h: 700, who: W(90, (k) => ({ x: (k - 3.5) * 1.3 }), crawl), cam: [0, 22, 4], at: [0, 1.4, 0], fov: 10.5, r: 7 };
    shots['swim-front'] = { w: 1920, h: 500, who: W(0, (k) => ({ z: (3.5 - k) * 1.5 }), crawl), cam: [22, 3.6, 0], at: [0, 1.4, 0], fov: 8.2, r: 7, water: 1.46 };
    shots['swim-tread'] = { w: 1920, h: 700, who: W(-35, (k) => ({ z: (3.5 - k) * 1.25 }), (k) => ({ go: k < 6 ? 0 : (k - 5) / 3, u: .2, t: k * .2 })), cam: [20, 1.6, 0], at: [0, 1.0, 0], fov: 9, r: 6 }; }
  // small natural movements (game/habits.js) in the middle, one body each, seen from the front quarter
  if (only.test('habits')) {
    const { HABIT_NAMES } = await import('../../src/game/habits.js');
    for (let i = 0; i < HABIT_NAMES.length; i += 8) shots[`habits-${i / 8}`] = { w: 1920, h: 600, who: HABIT_NAMES.slice(i, i + 8).map((habit, k) => ({ v: (i + k) % N, z: (k - 3.5) * 1.0, yaw: (/back|bum/.test(habit) ? 145 : -28) * D, clip: 'real_idle', t: .8, habit, u: .5 })), cam: [18, 1.6, 0], at: [0, .93, 0], fov: 9.4, r: 6, lod: 0 };
    // and three of them from start to finish
    for (const [name, v] of [['scratch_crotch', 0], ['stretch', 1], ['sneeze', 4]]) shots[`habits-strip-${name}`] = { w: 1920, h: 600, who: Array.from({ length: 8 }, (_, k) => ({ v, z: (3.5 - k) * 1.0, yaw: -28 * D, clip: 'real_idle', t: .8 + k * .3, habit: name, u: .04 + k * .131 })), cam: [18, 1.6, 0], at: [0, .93, 0], fov: 9.4, r: 6, lod: 0 };
  }
  // holiday clothes (beachLook): every body, two seeds, from the front quarter and from behind
  { const { beachLook } = await import('../../src/world/looks.js'); for (const [k, yaw] of [['front', -25], ['back', 160]]) for (const s of [0, 1]) shots[`beach-${k}-${s}`] = { w: 1920, h: 640, who: names.map((n, i) => ({ v: i, over: beachLook(n, i * 7 + s * 31 + 11), z: (5.5 - i) * .78, yaw: yaw * D, clip: i % 3 ? 'idle' : 'walk', t: .3 + i * .2 })), cam: [18, 1.6, 0], at: [0, .92, 0], fov: 6.4, r: 6, lod: 0 }; }
  // the cast of the story (src/world/looks.js), and passers-by out of the first seeds
  const CASTED = ['mika', 'teddy', 'oda', 'pip', 'vale', 'strake'];
  for (const [k, yaw] of [['front', -20], ['back', 160]]) shots[`cast-${k}`] = { w: 1920, h: 800, who: CASTED.map((wear, i) => ({ wear, z: (2.5 - i) * 1.0, yaw: yaw * D, clip: 'idle', t: .3 })), cam: [18, 1.5, 0], at: [0, .93, 0], fov: 7.2, r: 4, lod: 0 };
  // every hair on every head and every top on every body, from the distance a scene looks from: heads-<body>, tops-<body>; the cast: heads-cast
  const STYLES = ['short', 'parted', 'slick', 'spiky', 'crew', 'afro', 'ponytail', 'bob', 'bob2', 'long', 'bun'], HOLED = ['yuki', 'priya', 'ruth'];
  const row = (list, S, rowH, eye, yaws) => { const n = list.length, H = 2 * Math.round(950 * rowH / (n * S)); return { w: 1900, h: H * yaws.length, r: 6, lod: 0, eye, cam: [16, 6, 0], at: [0, 6, 0], fov: 2 * Math.atan(rowH / 2 / 16) / D, rows: yaws.map((y) => list.map((wear, i) => ({ wear, y: 6, z: (n / 2 - .5 - i) * S, yaw: y * D, clip: 'idle', t: .3 }))) }; };
  const heads = (list) => row(list, .36, .42, 0, [-20, 40, 100, 180, -100]);
  for (const body of names) {
    const hairs = STYLES.filter((h) => !HOLED.includes(body) || ['bob', 'bob2', 'long', 'bun'].includes(h));
    shots[`heads-${body}`] = heads(hairs.map((h, i) => ({ body, hair: [h, ['#1b1512', '#4a2f1c', '#b98d4f', '#c4c0b8'][i % 4]], top: ['plain', '#7d8791'] })));
  }
  shots['heads-cast'] = heads(CASTED.slice());
  shots['heads-top'] = { ...heads(CASTED.slice()), cam: [12, 14, 0], at: [0, 6.05, 0] };
  const TOPKINDS = ['plain', 'stripes', 'check', 'print', 'jacket', 'hoodie', 'suit', 'combat', 'dress', 'shirt', 'raglan', 'cardigan'];
  for (const body of names) shots[`tops-${body}`] = row(TOPKINDS.map((k, i) => ({ body, top: [k, ['#ece8e0', '#d9a63a', '#2f3a52', '#2f7f79'][i % 4]], trim: '#c0392b', shirt: '#f0efe9', long: true, gear: k === 'hoodie' ? 'hood' : undefined })), .56, .62, -.2, [-25, 60, 155]);
  // people at work: the cap, the helmet, the vests (officerHuman.js, railPeople.js)
  const WORK = [
    { body: 'marcus', top: ['shirt', '#26375c'], bottom: ['cargo', '#1a2030'], shoes: ['boots', '#14161a'], trim: '#14161a', hat: 'policeCap', gear: 'policeKit', long: true },
    { body: 'emma', top: ['shirt', '#26375c'], bottom: ['cargo', '#1a2030'], shoes: ['boots', '#14161a'], trim: '#14161a', hat: 'policeCap', gear: 'policeKit', long: true, hair: ['ponytail', '#4a2f1c'] },
    { body: 'andre', top: ['shirt', '#20242b'], bottom: ['cargo', '#20242b'], shoes: ['boots', '#14161a'], trim: '#14161a', hat: 'helmet', gear: 'swatKit', long: true },
    { body: 'leo', top: ['shirt', '#2b4a7a'], bottom: ['plain', '#1c2230'], shoes: ['leather', '#16181d'], trim: '#c9a227', hat: 'policeCap', long: true },
    { body: 'raj', top: ['plain', '#3a4650'], bottom: ['plain', '#2a3138'], shoes: ['boots', '#1c1a18'], gear: 'hivis', long: true }];
  for (const [k, yaw] of [['front', -20], ['back', 160]]) shots[`work-${k}`] = { w: 1920, h: 800, who: WORK.map((wear, i) => ({ wear, z: (2 - i) * 1.05, yaw: yaw * D, clip: 'idle', t: .3 })), cam: [12, 1.6, 0], at: [0, .95, 0], fov: 9.6, r: 4, lod: 0 };
  // you, as the wardrobe leaves you: whole, face, hands, shoes
  const YOU = { body: 'leo', skin: '#ac6746', hair: ['short', '#241b1a'], top: ['jacket', '#116367'], bottom: ['plain', '#1a2435'], shoes: ['trainers', '#f1e8dc'], trim: '#f5a740', shirt: '#e4e0d6', long: true };
  const you = (yaws, o) => ({ w: 1600, h: 900, r: 2, lod: 0, who: yaws.map((y, i) => ({ wear: YOU, z: (i - (yaws.length - 1) / 2) * (o.gap ?? 1), yaw: y * D, clip: o.clip ?? 'idle', t: .3 + i * .22 })), ...o });
  shots['you-whole'] = you([-20, 70, 180, -110], { cam: [9, 1.5, 0], at: [0, .92, 0], fov: 13 });
  shots['you-walk'] = you([-20, 70, 180, -110], { cam: [9, 1.5, 0], at: [0, .92, 0], fov: 13, clip: 'walk' });
  shots['you-face'] = you([-15, 80, -150], { cam: [4, 1.68, 0], at: [0, 1.63, 0], fov: 6.4, gap: .3 });
  shots['you-hands'] = you([-30, 90], { cam: [4, 1.1, 0], at: [0, .85, 0], fov: 7.5, gap: .5 });
  shots['you-feet'] = you([-30, 60, 180], { cam: [4, .8, 0], at: [0, .1, 0], fov: 6.5, gap: .38 });
  shots['cast-bust'] = { w: 1920, h: 760, who: CASTED.map((wear, i) => ({ wear, z: (2.5 - i) * .62, yaw: -22 * D, clip: 'idle', t: .3 })), cam: [9, 1.7, 0], at: [0, 1.4, 0], fov: 7.6, r: 3, lod: 0 };
  for (const l of [0, 1, 2]) for (const n of [0, 1]) shots[`seeds-${l}-${n}`] = { w: 1920, h: 1000, who: Array.from({ length: 24 }, (_, i) => ({ v: i + n * 5, seed: 1 + i + n * 24, x: i < 12 ? 0 : -2.2, z: ((i % 12) - 5.5) * .82 + (i < 12 ? 0 : .4), yaw: (n ? 160 : -20) * D, clip: 'idle', t: .2 * i })), cam: [16, 4.4, 0], at: [-.9, .85, .1], fov: 9.4, r: 6, lod: l };
  const sheets = Object.entries(shots).filter(([k, v]) => v && only.test(k));
  const X = +(process.env.SCALE ?? 1), scale = (o) => ({ ...o, w: o.w * X, h: o.h * X });      // SCALE=2: 3840 wide
  const save = async (k, o) => { const r = await p.evaluate(o => shot(o), scale(typeof o === 'function' ? await o() : o)); writeFileSync(`${out}/${k}.png`, Buffer.from(r.url.split(',')[1], 'base64')); console.log(k, JSON.stringify(r.stats), r.ms.toFixed(2) + ' ms flush'); };
  for (const [k, o] of sheets) await save(k, o);
  if (only.test('lods')) for (const l of [0, 1, 2]) await save(`lod${l}`, { w: 1920, h: 1000, who: names.map((_, v) => ({ v, x: v < half ? 0 : -1.5, z: ((v % half) - (half - 1) / 2) * 1 + (v < half ? 0 : .5), yaw: -25 * D, clip: 'idle' })), cam: [16, 4.5, 0], at: [-.6, .95, .2], fov: 9.2, r: 5, lod: l });
  if (only.test('crowd')) await save('crowd', { w: 1920, h: 960, who: Array.from({ length: 90 }, (_, i) => ({ v: i * 7, seed: i + 1, x: -((i * 37) % 60) + 6, z: (((i * 53) % 90) / 90 - .5) * 16, yaw: ((i * 97) % 360) * D, clip: i % 5 ? 'walk' : 'idle', t: i * .21 })), cam: [13, 2.1, 0], at: [-10, 1, 0], fov: 42, r: 26 });
} finally { await b.close(); await srv.close(); }
