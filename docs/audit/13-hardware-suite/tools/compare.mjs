/** Two saved results, side by side. Fails when the second is slower than the first by more than the noise.
 *  node docs/audit/13-hardware-suite/tools/compare.mjs before.json after.json [--force] [--scale=1] [--all]
 *  Exit 0: no regression. 1: a regression. 2: these two cannot be compared (another machine, browser, preset, size ...).
 *  One A/B result alone also works: compare.mjs ab.json compares its B with its A. */
import { gameName } from '../suite/report.js';
import { readFileSync } from 'node:fs';
import { compare } from '../suite/stats.js';

const files = process.argv.slice(2).filter((a) => !a.startsWith('--')), has = (n) => process.argv.includes(`--${n}`), scale = +(process.argv.find((a) => a.startsWith('--scale='))?.slice(8) ?? 1);
const stop = (s, code = 2) => { console.error(s); process.exit(code); };
if (files.length < 1 || files.length > 2 || !(scale > 0)) stop('Give two result files: compare.mjs before.json after.json');
const load = (f) => { let r; try { r = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { stop(`${f}: ${e.message}`); } if (r?.kind !== 'nightfall-bench') stop(`${f} is not a result of this benchmark.`); return r; };
const runs = files.map(load);
if (runs.length === 1 && runs[0].series) {                 // a list of options: each against the first one, nothing to pass or fail
  const { rows, base } = runs[0].series; if (runs[0].software) console.log('SOFTWARE RENDERER: not a result.'); console.log(`Against "${base}"; * = a clear difference, ? = seen only once.`);
  for (const o of runs[0].options.slice(1)) { console.log(`\n${o.id}: ${o.title}${o.why ? `: NOT MEASURED, ${o.why}` : ''}`); for (const s of new Set(rows.map((r) => r.scene))) { const l = rows.filter((r) => r.option === o.id && r.scene === s && ['mean', 'p95', 'gpu', 'queue', 'cpu'].includes(r.metric)); if (l.length) console.log(`  ${s.padEnd(16)}${l.map((r) => `${r.metric} ${r.next.toFixed(1)} (${r.more > 0 ? '+' : ''}${r.more.toFixed(1)})${{ same: '', unsure: '?' }[r.verdict] ?? '*'}`).join('   ')}`); } }
  process.exit(rows.length ? 0 : 2);
} let [a, b] = runs, ab = false;
if (!b) { if (!a.variants) stop('One file is only enough when it is an A/B result.'); ab = true; const side = (v) => ({ ...a, about: a.variants[v].about ?? {}, scenes: a.variants[v].scenes }); [a, b] = [side('A'), side('B')]; }
else if (runs.some((r) => r.variants)) stop('An A/B result is compared with itself: give only that one file.');

const r = compare(a, b, { ab, scale }), n = (x) => (x >= 10000 ? `${(x / 1e6).toFixed(2)}M` : x.toFixed(x >= 100 ? 0 : 2)), pct = (x) => `${x > 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;
for (const d of r.differ) console.log(`${ab ? 'Differs' : 'NOT THE SAME'}: ${d.say}: ${d.base ?? '?'} | ${d.next ?? '?'}`);
if (a.build?.src && b.build?.src && a.build.src !== b.build.src) console.log(`Game source: ${gameName(a.build)} | ${gameName(b.build)}`);
for (const x of runs) { if (x.software) console.log('SOFTWARE RENDERER: not a result.'); if (x.status !== 'done') console.log(`Not complete: ${x.status}`); if (x.lowPower) console.log('Measured at 30 refreshes a second (Low Power Mode?).'); }
const wide = [18, 7, 10, 10, 9, 10], line = (c) => console.log(c.map((x, i) => (i ? String(x).padStart(wide[i]) : String(x).padEnd(wide[i]))).join(' '));
line(['scene', 'what', 'before', 'after', 'change', 'allowed']);
for (const x of r.rows) if (has('all') || x.verdict !== 'same') { line([x.scene, x.metric, n(x.base), n(x.next), pct(x.change), `±${(x.allow * 100).toFixed(1)}%`]); console.log(`${' '.repeat(20)}${x.verdict === 'worse' ? 'WORSE' : x.verdict}${x.noiseKnown ? '' : ' (one visit only: the noise is not known)'}`); }
for (const m of r.missing) console.log(`${m.scene}: not measured ${m.base ? 'any more' : m.next ? 'before' : 'in either'}`);
console.log(`\n${r.rows.length} comparisons, ${r.worse} worse, ${r.better} better.`);
if (!r.rows.length) stop('Nothing to compare.');
if (!r.comparable && !has('force')) stop('These two may not be compared: see the differences above. (--force compares them all the same.)');
console.log(r.worse ? 'REGRESSION' : 'No regression.'); process.exit(r.worse ? 1 : 0);
