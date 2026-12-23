// Every picture and film of this folder, made again from a build of the game.
//   VITE_HOSTED=1 npx vite build --base=./      (the public edition; the workflow first removes public/models/{avatar,lib,metro})
//   node docs/audit/10-visual-evidence/remake.mjs --dist dist [--only '^tokyo-'] [--out other/folder] [--list] [--every 10 (a quick draft: every tenth frame of a film)] [--count (numbers only)]
// Compare two builds: remake into another folder, then   node compare.mjs <this folder> <other folder>
// No GPU needed. One browser uses about one and a half cores: run two or three at once with different --only.
// Env: PLAYWRIGHT, FFMPEG, GPU=1 (WebGPU on the software adapter), PORT.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve, boot, film } from './harness.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const all = JSON.parse(fs.readFileSync(here + '/shots.json', 'utf8')), only = new RegExp(arg('only', '.')), out = path.resolve(arg('out', here)), dist = path.resolve(arg('dist', 'dist'));
const list = all.shots.filter((s) => only.test(s.id)); if (process.argv.includes('--list')) { for (const s of list) console.log(s.id, s.kind, s.title); process.exit(); }

/** One shot on a booted game. Returns what was counted. */
export async function shoot(g, s, { out, defaults, stills = [1920, 1080], films = [960, 540], every = 1, count = false }) {
  const { page, step } = g, js = (code) => page.evaluate(`(async()=>{${[].concat(code).join('\n')}})()`), d = { ...defaults, ...s };
  await page.evaluate((o) => S.reset(o), { hour: d.hour, rain: d.rain, hud: d.hud, seed: d.seed });
  const size = count ? [640, 360] : s.size ?? (s.kind === 'film' ? films : stills), now = page.viewportSize(); if (now.width !== size[0] || now.height !== size[1]) await page.setViewportSize({ width: size[0], height: size[1] });
  if (s.view) await page.evaluate((v) => V.photo(v.pos, v.look, v.fov), s.view);
  if (s.setup) await js(s.setup);
  /* Let the streets, the doors and the people come up to it: not drawn, so it is quick. */
  const n = s.settle ?? defaults.settle; for (let i = 0; i < n; i += 10) { await step(Math.min(10, n - i), 33, true); await page.waitForTimeout(20); }
  if (s.then) { await js(s.then); for (let i = s.warm ?? 8; i > 0; i -= 10) await step(Math.min(10, i), 33, true); }
  /* Wait, undrawn, for something the game does in its own time: a train coming in. */
  if (s.until) for (let i = 0; i < 4500 && !(await page.evaluate(s.until)); i += 5) await step(5, 33, true);
  if (s.view) await page.evaluate((v) => V.photo(v.pos, v.look, v.fov), s.view);
  await page.evaluate((h) => S.hour(h), d.hour);
  const beats = (s.beats ?? []).map((b) => ({ ...b })), at = async (t) => { while (beats.length && beats[0].t <= t + 1e-6) { const b = beats.shift(); if (b.down) await page.evaluate((k) => V.key(k, true), b.down); if (b.up) await page.evaluate((k) => V.key(k, false), b.up); if (b.js) await js(b.js); } };
  let file;
  if (count) { await at(0); await page.evaluate(() => { V.mute = true; }); await step(6); }
  else if (s.kind === 'film') { file = `films/${s.id}.mp4`; fs.mkdirSync(out + '/films', { recursive: true }); await at(0); await step(2); await film(g, `${out}/${file}`, s.seconds, { crf: s.crf ?? 27, before: at, every }); }
  else {
    file = `stills/${s.id}.jpg`; fs.mkdirSync(out + '/stills', { recursive: true });
    for (let t = 0; beats.length; t += 1 / 30) { await at(t); await step(1, 1000 / 30, true); }
    await step(s.draw ?? defaults.draw ?? 4); await page.screenshot({ path: `${out}/${file}`, type: 'jpeg', quality: 85, timeout: 600000 });
  }
  const line = await page.evaluate(() => ({ draws: V.last.draws, mtris: +(V.last.tris / 1e6).toFixed(2) }));
  if (s.after) await js(s.after);
  await page.evaluate(() => S.free());
  return { file, ...line, errors: await page.evaluate(() => V.errors.splice(0)) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const web = await serve(dist, +(process.env.PORT ?? 4500 + process.pid % 400));
  const byQuery = Map.groupBy(list, (s) => s.query ?? all.defaults.query), failed = [];
  for (const [query, shots] of byQuery) {
    const g = await boot({ url: web.url, query: process.env.GPU ? query.replace('&webgl', '') : query, gpu: !!process.env.GPU });
    await g.page.addScriptTag({ path: here + '/scenes.page.js' });
    /* The first key of a session only closes the title: spend it here, not in a scene. */
    await g.page.evaluate(() => V.key('KeyT', true)); await g.step(2, 33, true); await g.page.evaluate(() => V.key('KeyT', false)); await g.step(20, 33, true);
    for (const s of shots) { const t = Date.now(); try { const r = await shoot(g, s, { out, defaults: all.defaults, every: +arg('every', 1), count: process.argv.includes('--count') }); g.say(s.id, r.draws, 'draws', r.mtris + 'M', ((Date.now() - t) / 1000).toFixed(0) + ' s', r.errors.slice(0, 2).join(' | ')); fs.mkdirSync(out + '/counts', { recursive: true }); fs.writeFileSync(`${out}/counts/${s.id}.json`, JSON.stringify({ id: s.id, draws: r.draws, mtris: r.mtris, errors: r.errors })); } catch (e) { failed.push(s.id); g.say('FAILED', s.id, e.message.slice(0, 300)); } }
    if (g.errors.length) fs.writeFileSync(`${out}/errors-${process.pid}.txt`, g.errors.join('\n') + '\n');
    await g.close();
  }
  web.close(); console.log(`${list.length - failed.length} of ${list.length} made`, failed.join(' ')); process.exit(failed.length ? 1 : 0);
}
