/** Plays branch fix/find-the-features the way a reader of its hints would: menu, button, the keys the line names. node play-fix.mjs <dist> <picture dir> [ms a frame] */
import { serve, launch, open } from './lib.mjs'; import fs from 'node:fs';
const [dist, dir, step = '16.667'] = process.argv.slice(2), s = await serve(fs.realpathSync(dist)), b = await launch(), t0 = Date.now(), out = [], say = (...a) => { const l = a.join(' '); out.push(l); console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', l); }; fs.mkdirSync(dir, { recursive: true });
const { page, times, problems } = await open(b, `${s.url}?debug&webgl&quality=low&nofirst&noscenes&nodrs&res=1`, { w: 960, h: 540, mute: true }); say('booted', JSON.stringify(times));
await page.evaluate(() => { window.start(); window.__hold(); }); const run = (n) => page.evaluate(([ms, n]) => window.__step(ms, n), [+step, n]), line = () => page.evaluate(() => (window.hud._prompt ?? []).map(([k, w]) => k + ' ' + w).join(' | '));
const shot = async (n) => { await page.evaluate(() => { window.__gpu.mute = false; }); await run(1); await page.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg', quality: 60, timeout: 120000 }); await page.evaluate(() => { window.__gpu.mute = true; }); };
const where = () => page.evaluate(() => { const o = window.onFoot, k = o.bike?.bike; return { foot: o.active, x: +o.x.toFixed(1), y: +o.y.toFixed(1), z: +o.z.toFixed(1), swim: !!o.swimming, first: o.first, bike: o.bike?.phase ?? null, v: k && +k.v.toFixed(1), flip: k && +k.flip.toFixed(2), air: !!k?.air, crashed: k?.crashed?.why ?? null, wanted: window.traffic.wanted, menu: !document.getElementById('menu')?.hidden && !!document.getElementById('menu')?.offsetParent }; });
await run(60); say('hint line in the car:', await line());
const tryIt = async (id) => { await page.keyboard.press('Escape'); await page.waitForTimeout(100); say('menu buttons:', await page.evaluate(() => [...document.querySelectorAll('[data-try]')].map((b) => b.textContent).join(' / '))); await page.evaluate((id) => document.querySelector(`[data-try=${id}]`).click(), id); await run(4); };
await page.keyboard.press('Escape'); await page.waitForTimeout(150); await shot('menu'); await page.keyboard.press('Escape'); await run(5);
const KEYS = { geton: [['KeyF'], 'press'], ride: [['ShiftLeft', 'KeyW'], 'hold'], flip: [['KeyS'], 'hold'] };
for (const go of [1, 2]) {
  await tryIt('stunts'); say(`attempt ${go}:`, JSON.stringify(await where())); let held = [], was = '', end = null; const seen = [];
  for (let f = 0; f < 1100 && !end; f += 3) {
    await run(3); const l = await line(); if (l !== was) { was = l; seen.push(l); say(`  attempt ${go} f${f}:`, l || '(nothing)', JSON.stringify(await where())); if (seen.length === 1) await shot(`backflip-${go}-start`);
      const k = /GET ON THE/.test(l) ? KEYS.geton : /STRAIGHT AT/.test(l) ? KEYS.ride : /NOW/.test(l) ? KEYS.flip : null; if (k) { for (const h of held) await page.keyboard.up(h); held = []; if (k[1] === 'press') await page.keyboard.press(k[0][0]); else for (const h of k[0]) { await page.keyboard.down(h); held.push(h); } if (k === KEYS.flip) { await run(24); await shot(`backflip-${go}-air`); } }
      if (/ESC\s+(DO IT|TRY)/.test(l)) end = l; }
  }
  for (const h of held) await page.keyboard.up(h); say(`attempt ${go} ends:`, end ?? 'NEVER', JSON.stringify(await where())); await run(60);
}
await tryIt('swim'); let was = '', held = []; for (let f = 0; f < 1500; f += 6) { await run(6); const l = await line(); if (l !== was) { was = l; say('  swim f' + f + ':', l || '(nothing)', JSON.stringify(await where())); for (const h of held) await page.keyboard.up(h); held = /SWIM TO THE BANK|SWIM \|/.test(l) || /^W/.test(l) ? ['KeyW'] : /FASTER/.test(l) ? ['KeyW', 'ShiftLeft'] : []; for (const h of held) await page.keyboard.down(h); if (/FASTER/.test(l)) { await shot('swim-third'); await page.keyboard.press('KeyV'); await run(20); await shot('swim-first'); say('  first person:', JSON.stringify(await where())); await page.keyboard.press('KeyV'); } } } for (const h of held) await page.keyboard.up(h);
say('swim ends', JSON.stringify(await where())); await tryIt('car'); say('back to the car', JSON.stringify(await where()), JSON.stringify(await page.evaluate(() => ({ car: [window.car.x.toFixed(1), window.car.z.toFixed(1)] })))); await shot('back-at-car');
await page.evaluate(() => window.__wanted(2)); await tryIt('swim'); say('with two stars', JSON.stringify(await where()));
say('problems', JSON.stringify([...problems.keys()].filter((k) => !/\[lag\]|ReadPixels/.test(k)).slice(0, 8))); fs.writeFileSync(`${dir}/log.txt`, out.join('\n') + '\n'); await b.close(); s.close(); process.exit(0);
