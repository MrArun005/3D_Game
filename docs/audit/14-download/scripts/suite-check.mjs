/** Runs the benchmark page of audit 13 as a person would (press the button, wait for the report) and counts beside it at the graphics calls.
 *  node suite-check.mjs <out.json> <webgl|webgpu> <WxH> <button id, e.g. go-quick> [page query, e.g. "secs=2&passes=1"] [address] [mute=1]
 *  Start docs/audit/13-hardware-suite/start.command first. The counting is the one of counters-check.mjs. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [out, gpu, size, button, ask = '', address = 'http://localhost:8813/', mute = 1] = process.argv.slice(2), here = path.dirname(fileURLToPath(import.meta.url)), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const src = fs.readFileSync(path.join(here, 'counters-check.mjs'), 'utf8'), a = src.indexOf('await cx.addInitScript(') + 23, b0 = src.indexOf('}, !!+mute);'), hook = src.slice(a, b0) + '}';
const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(gpu === 'webgpu' ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-webgpu-adapter=swiftshader'] : ['--use-gl=angle'])] });
const cx = await b.newContext({ viewport: { width: +size.split('x')[0], height: +size.split('x')[1] }, ignoreHTTPSErrors: true }), p = await cx.newPage(), errs = {}, outside = new Set(), missing = new Set(), rows = [];
p.on('pageerror', (e) => { const k = 'PAGE ' + e.message.slice(0, 200); errs[k] = (errs[k] ?? 0) + 1; }); p.on('console', (m) => { if (m.type() === 'error') { const k = m.text().slice(0, 200); errs[k] = (errs[k] ?? 0) + 1; } });
p.on('request', (q) => { if (/^https?:/.test(q.url()) && !q.url().startsWith(address)) outside.add(q.url().slice(0, 100)); }); p.on('response', (r) => { if (r.status() >= 400) missing.add(r.status() + ' ' + r.url().replace(address, '')); });
await cx.exposeBinding('__row', (_, r) => { rows.push(...r); });
await cx.addInitScript(`if (location.pathname.startsWith('/game')) { (${hook})(${!!+mute}); const C = window.__own; C.rows = []; let n = 0; const push = C.rows.push.bind(C.rows), buf = [];
  C.rows.push = (x) => { buf.push([Date.now(), x[0], x[1], Math.round(x[2]), Math.round(x[3]), Math.round((C.sum(C.bytes) - (C.canvas ?? 0)) / 1e5) / 10, Math.round(C.sum(C.rb) / 1e5) / 10, x[4]]); if (buf.length >= 5) window.__row(buf.splice(0)); }; }`);
await p.goto(address); await p.evaluate(() => localStorage.setItem('hb.cash', '1234')); await p.goto(address + (ask ? '?' + ask : '')); await wait(1000);
const home = await p.evaluate(() => document.querySelector('main').innerText); console.log(home); await p.screenshot({ path: out.replace('.json', '-home.png') });
if (gpu === 'webgl') await p.evaluate(() => { document.getElementById('flags').value = 'webgl'; });
const t0 = Date.now(); await p.evaluate((id) => document.getElementById(id).click(), button); let last = '';
for (;;) { await wait(1000); const s = await p.evaluate(() => ({ s: document.getElementById('status').textContent, done: !!window.__result, warn: document.getElementById('warn').textContent })).catch(() => ({})); if (s.s && s.s !== last) { last = s.s; console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', last); } if (s.warn) console.log('WARN', s.warn); if (s.done || s.warn) break; if (Date.now() - t0 > 1500e3) { console.log('too long'); break; } }
await wait(1500); const r = await p.evaluate(() => ({ result: window.__result, text: document.getElementById('result').innerText, said: document.getElementById('said').textContent, keys: Object.keys(localStorage), cash: localStorage.getItem('hb.cash') })); await p.screenshot({ path: out.replace('.json', '.png'), fullPage: true });
fs.writeFileSync(out, JSON.stringify({ gpu, size, ask, button, home, text: r.text, said: r.said, keys: r.keys, cash: r.cash, errs, outside: [...outside], missing: [...missing], rows, result: r.result }));
console.log(r.text); console.log({ said: r.said, keys: r.keys, cash: r.cash, errs, outside: [...outside], missing: [...missing] });
const med = (l) => { const x = [...l].sort((a, c) => a - c); return x[Math.floor(x.length / 2)]; };
const all = rows.filter((x) => x[1] || x[2]); console.log('frames', all.length, 'draws and triangles equal in', all.filter((x) => x[1] === x[2] && Math.abs(x[3] - x[4]) < 2).length);
let from = 0; for (const s of (r.result?.segments ?? []).filter((x) => x.ok)) { const at = Date.parse(s.at), dur = s.f.reduce((x, y) => x + y, 0) / 10, w = rows.filter((x) => x[0] > at - dur - 200 && x[0] < at + 50), e = rows.filter((x) => x[0] >= at)[0] ?? rows.at(-1); if (!w.length) continue;
  console.log(`${s.option ?? ''} ${s.scene} ${s.pass} | draws suite ${s.draws} (most ${s.drawsMost}) mine ${med(w.map((x) => x[1]))} (${Math.max(...w.map((x) => x[1]))}) | tris ${s.tris} mine ${med(w.map((x) => x[3]))} | MB ${s.memory?.texturesMB} + ${s.memory?.pictureMB} mine ${e[5]} + ${e[6]}`); }
await Promise.race([b.close(), wait(5000)]); process.exit(0);
