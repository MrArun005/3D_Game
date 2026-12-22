/**
 * node tools/audio-audit.mjs [names...]: measure the game's sounds (see
 * audio-audit.html.js). Needs esbuild (vite brings it) and a Chromium through
 * Playwright: PLAYWRIGHT=<path to its index.mjs> when it is not installed here.
 * The bed of the city, which always runs, is under every line: `boot_nothing`.
 */
import { build } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const js = await build({ entryPoints: [join(here, 'audio-audit.html.js')], bundle: true, write: false, format: 'iife' });
const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--disable-gpu'] }), p = await b.newPage();
p.on('pageerror', (e) => console.error('page:', e.message)); await p.addScriptTag({ content: js.outputFiles[0].text });
const only = process.argv.slice(2), out = await p.evaluate((o) => window.audit(o.length ? o : null), only); await b.close();
const pad = (s, n) => String(s).padStart(n); console.log('sound'.padEnd(20), '  peak   loud   tail  until  click @s     dc');
for (const [n, m] of Object.entries(out)) console.log(n.padEnd(20), m.error ? m.error : `${pad(m.peak, 6)} ${pad(m.loud, 6)} ${pad(m.tail, 6)} ${pad(m.secs, 6)} ${pad(m.click, 6)} ${pad(m.clickAt, 5)} ${pad(m.dc, 8)}`);
