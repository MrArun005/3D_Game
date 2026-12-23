import { Probe, sleep } from './probe.js';
import { SCENES, stage } from './scenes.js';
import { MODES, plan, PARAMS, flagsOf, optionsOf, seriesMinutes, wrongOption } from './plan.js';
import * as S from './stats.js';
import { show } from './report.js';

const VERSION = 1, $ = (id) => document.getElementById(id), ask = new URLSearchParams(location.search), GAME = document.documentElement.dataset.game || './game/';
const K = { run: 'nf13.run', now: 'nf13.now', saved: 'nf13.saved', seg: (i) => `nf13.s.${i}` };
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const drop = (test) => { for (const k of Object.keys(localStorage)) if (test(k)) localStorage.removeItem(k); };
const phone = matchMedia('(hover: none) and (pointer: coarse)').matches;
let run = read(K.run), P = null, stopping = false, hiddenAt = 0, choice = null;
const idsOf = (mode) => (mode === 'series-short' ? choice.short : choice.options.map((o) => o.id)), planOf = (mode, test = {}) => plan(mode, { ...test, ...(mode.startsWith('series') ? { ids: idsOf(mode), scenes: choice.scenes } : {}) });

/* ---- the machine ------------------------------------------------------ */
function whoAmI() {
  const u = navigator.userAgent, v = (re) => u.match(re)?.[1];
  const crios = v(/CriOS\/([\d.]+)/), browser = crios ? `Chrome for iOS ${crios}` : v(/Edg\/([\d.]+)/) ? `Edge ${v(/Edg\/([\d.]+)/)}` : v(/Chrome\/([\d.]+)/) ? `Chrome ${v(/Chrome\/([\d.]+)/)}` : v(/Firefox\/([\d.]+)/) ? `Firefox ${v(/Firefox\/([\d.]+)/)}` : v(/Version\/([\d.]+).*Safari/) ? `Safari ${v(/Version\/([\d.]+)/)}` : 'unknown';
  const os = /iPhone/.test(u) ? `iOS ${v(/iPhone OS ([\d_]+)/)?.replaceAll('_', '.')}` : /iPad/.test(u) ? 'iPadOS' : /Mac OS X/.test(u) ? 'macOS' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : 'Linux';
  return { browser, os, userAgent: u, cores: navigator.hardwareConcurrency ?? null, ramGB: navigator.deviceMemory ?? null, short: `${os.split(' ')[0]}-${browser.split(' ')[0]}`.toLowerCase(), touch: phone };
}
const ticks = (ms) => new Promise((ok) => { const t = [], end = performance.now() + ms; const f = (n) => { t.push(n); performance.now() < end ? requestAnimationFrame(f) : ok(t); }; requestAnimationFrame(f); });
/** The same sum every time: when it takes longer, the processor itself has been slowed down (heat, a battery saver). */
function yardstick() { let best = Infinity; for (let k = 0; k < 4; k++) { const a = performance.now(); let x = 1.1; for (let i = 0; i < 3e6; i++) x = x * 1.0000001 + 0.0000001; const d = performance.now() - a; if (x > 0) best = Math.min(best, d); } return S.round(best); }
async function device() {
  const d = whoAmI(); await ticks(200); d.refresh = S.refreshOf(await ticks(1500)); d.clockMs = S.clockStep(); d.probe = yardstick();
  d.dpr = devicePixelRatio; d.screen = [screen.width, screen.height]; d.secure = isSecureContext; d.isolated = !!window.crossOriginIsolated; d.webgpu = !!navigator.gpu; d.automated = !!navigator.webdriver;
  try { const b = await navigator.getBattery(); d.battery = { charging: b.charging, level: b.level }; } catch { d.battery = null; }
  try { d.osVersion = (await navigator.userAgentData.getHighEntropyValues(['platformVersion', 'architecture'])).platformVersion; } catch { /* not told */ }
  d.gives = { longTasks: !!window.PerformanceObserver?.supportedEntryTypes?.includes('longtask'), heap: !!performance.memory, pageMemory: !!performance.measureUserAgentSpecificMemory && !!window.crossOriginIsolated, battery: !!d.battery };
  return d;
}
const viewNow = () => (phone ? [innerWidth, innerHeight] : [Math.min(1440, innerWidth), Math.min(810, innerHeight - 44)]);

/* ---- a run and its memory --------------------------------------------- */
const saveRun = () => keep(K.run, run);
const event = (what, more = {}) => { run.events.push({ at: new Date().toISOString(), what, ...more }); saveRun(); };
function saveSeg(i, seg) {
  if (keep(K.seg(i), seg)) return;
  const { f, c, ...small } = seg; small.framesDropped = 'the browser had no room left for every frame time'; keep(K.seg(i), small);
}
const segs = () => run.steps.map((_, i) => read(K.seg(i)));
const tries = (i) => run.tries[i] ?? 0;
/** The player's own settings go to one side while we measure, and come back afterwards. */
function putAside() { if (!read(K.saved)) { const o = {}; for (const k of Object.keys(localStorage)) if (k.startsWith('hb.')) o[k] = localStorage.getItem(k); if (!keep(K.saved, o)) throw new Error('This browser does not let the page store anything (a private window?). Open it in an ordinary window.'); } drop((k) => k.startsWith('hb.')); }
function putBack() { const o = read(K.saved); if (!o) return; drop((k) => k.startsWith('hb.')); for (const [k, v] of Object.entries(o)) try { localStorage.setItem(k, v); } catch { /* full */ } localStorage.removeItem(K.saved); }

async function begin(mode) {
  const test = {}; for (const [k, f] of [['secs', Number], ['minutes', Number], ['passes', Number], ['only', (s) => s.split(',')], ['mps', (s) => s.split(',').map(Number)]]) if (ask.get(k)) test[k] = f(ask.get(k));
  const A = flagsOf($('a').value), B = flagsOf($('b').value), base = flagsOf(ask.get('flags') ?? $('flags').value);
  const many = mode.startsWith('series'); if (many && !choice) { $('warn').textContent = 'This build of the game has no list of options.'; return; }
  if (mode === 'ab' && A.flags === B.flags && A.mp === B.mp) { $('warn').textContent = 'A and B are the same: change one of them.'; return; }
  $('home').hidden = true; $('bar').hidden = false;
  while (upright()) { status('Turn the phone on its side, and keep it so.'); await sleep(300); }          // before the window is measured: every scene keeps that size
  status('Looking at this machine …'); await sleep(300);
  try {
    drop((k) => k.startsWith('nf13.') && k !== K.saved); putAside();
    const d = await device(), view = ask.get('view')?.split('x').map(Number) ?? viewNow();
    let build = null; try { build = await (await fetch(GAME + 'bench-build.json', { cache: 'no-store' })).json(); } catch { /* another copy of the game */ }
    run = { kind: 'nightfall-bench', version: VERSION, startedAt: new Date().toISOString(), mode, status: 'running', software: d.automated || !!ask.get('test'), test: Object.keys(test).length || ask.get('test') ? { ...test } : null, build, device: d, view, flags: mode === 'ab' ? { A, B } : base, options: many ? choice.options.filter((o) => idsOf(mode).includes(o.id)) : undefined, steps: planOf(mode, test), tries: {}, boots: [], events: [], seenAt: Date.now() };
    if (d.refresh && d.refresh.hz <= 31 && !d.automated) { run.lowPower = true; if (!confirm('This screen is only refreshing 30 times a second. That is what Low Power Mode (iPhone) or an energy saver (Mac) does, and it hides what the game can do.\n\nBest: press Cancel, switch Low Power Mode off in Settings > Battery, and start again.\n\nOK = measure anyway (the result will say so).')) { putBack(); run = null; $('home').hidden = false; $('bar').hidden = true; return; } }
    if (!saveRun()) throw new Error('This browser has no room to keep the result.');
    go();
  } catch (e) { putBack(); $('home').hidden = false; $('bar').hidden = true; $('warn').textContent = e.message; }
}

/* ---- the work --------------------------------------------------------- */
const status = (s) => { $('status').textContent = s; };
const again = () => { keep(K.now, { planned: true }); location.reload(); };
const upright = () => phone && !ask.get('test') && innerHeight > innerWidth;
let wake = null; const stayAwake = async () => { try { wake = await navigator.wakeLock.request('screen'); } catch { wake = null; } };

/** The settings of one step: A or B, or one line of the list on top of what was typed for the whole run. */
const flagsFor = (st) => (st.variant ? run.flags[st.variant] : st.option ? { ...run.flags, flags: [run.flags.flags, run.options.find((o) => o.id === st.option).flags].filter(Boolean).join('&') } : run.flags);
/** One option that will not start must not end the run: its whole start is written off, and the next one goes on. */
const skipBoot = (boot, why) => run.steps.forEach((s, k) => { if (s.boot === boot && !read(K.seg(k))) saveSeg(k, { ...head(k), ok: false, why }); });
class Refused extends Error {}
function check(st) {
  if (!st.option) return; const bad = wrongOption(flagsFor(st).flags, P.haze()); if (bad) throw new Refused(bad);
  const first = run.boots.find((b) => b.option === run.options[0].id)?.about, now = run.boots.at(-1).about;
  for (const k of ['backend', 'quality', 'drawn', 'view']) if (first && String(first[k]) !== String(now[k])) throw new Refused(`${k} was ${now[k]}, but ${first[k]} for the option it is compared with`);
}

function next() { for (let i = 0; i < run.steps.length; i++) if (!read(K.seg(i))) return i; return -1; }
async function go() {
  document.body.classList.add('running'); $('bar').hidden = false; addEventListener('pagehide', leaving); addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = performance.now(); else stayAwake(); });
  await stayAwake();
  let i = next(); if (i < 0) return finish('done');
  while (upright() || document.hidden) { status('Turn the phone on its side, and keep it so.'); await sleep(400); }
  const box = $('stage'), f = document.createElement('iframe'); f.width = run.view[0]; f.height = run.view[1]; f.allow = 'autoplay'; box.replaceChildren(f);
  P = new Probe(f);
  const boot = run.steps[i].boot, st = run.steps[i], V = flagsFor(st);
  try {
    keep(K.now, { step: i, doing: 'loading', at: Date.now() });
    drop((k) => k.startsWith('hb.'));
    const load = await P.boot(`${GAME}?${PARAMS}${V.flags ? '&' + V.flags : ''}`, { limit: run.test ? 420000 : 180000, say: (s) => status(`${progress(i)} · loading: ${s}`) });
    const about = P.about(); if (/swiftshader|llvmpipe|software|basic render/i.test(about.gpu ?? '') || about.softwareGpu) run.software = true;
    const free = st.free, pin = free ? null : P.pin(st.mp ?? V.mp);
    about.drawn = pin ? [pin.w, pin.h] : [P.win.renderer.domElement.width, P.win.renderer.domElement.height]; about.pinned = !free;
    run.boots.push({ boot, variant: st.variant ?? null, option: st.option, at: new Date().toISOString(), load, about }); saveRun();
    P.win.renderer.backend.device?.lost?.then((x) => { if (!stopping) { P.dead = `the graphics device was lost: ${x.reason ?? ''} ${x.message ?? ''}`; } });
    P.win.renderer.domElement.addEventListener('webglcontextlost', () => { P.dead = 'the graphics context was lost'; });
    P.begin();
    try { let a = 0.8; Object.defineProperty(P.win.weather, 'amount', { get: () => (P.win.weather.enabled ? a : 0), set() {}, configurable: true }); } catch { /* the rain breathes */ }
    await sleep(run.test ? 300 : 1500);
    for (const from = performance.now(), n0 = P.count || 0; st.option && !P.dead && wrongOption(V.flags, P.haze()) && ((P.count || 0) - n0 < 40 && performance.now() - from < (run.test ? 300000 : 30000));) await sleep(100);      // it comes in at the 8th picture: counted in pictures, a slow machine needs longer for them
    about.haze = P.haze(); check(st); saveRun();
    for (; i >= 0 && run.steps[i].boot === boot; i = next()) {
      if (stopping) return;
      const seg = await visit(i); if (stopping) return; check(st);
      if (seg === 'again') { run.tries[i] = tries(i) + 1; saveRun(); if (tries(i) >= 4) saveSeg(i, { ...head(i), ok: false, why: 'disturbed four times' }); while (document.hidden) await sleep(300); return again(); }           // out of sight the game opens its pause menu: start it afresh
      saveSeg(i, seg);
    }
    const b = run.boots.at(-1); b.errors = P.errors; b.memory = P.memory(); b.pageMemoryMB = await wholePage(); run.seenAt = Date.now(); saveRun();
  } catch (e) {
    if (stopping) return;
    run.tries[i] = tries(i) + 1; event('trouble', { step: i, scene: run.steps[i]?.scene, text: String(e.message ?? e).slice(0, 400), errors: P.errors.slice(-3) });
    const why = String(e.message ?? e).slice(0, 300);
    if (st.option && tries(i) >= 2 && (e instanceof Refused || read(K.now)?.doing === 'loading')) skipBoot(boot, why); else if (tries(i) >= 2) saveSeg(i, { ...head(i), ok: false, why });
    if (run.events.filter((x) => x.what !== 'closed').length > (run.options ? 40 : 12)) return finish('gave up: too much trouble');
  }
  if (next() < 0) finish('done'); else again();
}
async function wholePage() { if (!performance.measureUserAgentSpecificMemory || !window.crossOriginIsolated || run.test) return null; try { return await Promise.race([performance.measureUserAgentSpecificMemory().then((m) => S.round(m.bytes / 1e6, 1)), sleep(6000).then(() => null)]); } catch { return null; } }
const head = (i) => { const { boot, part, scene, pass, variant, option, mp, free } = run.steps[i]; return { boot, part, scene, pass, variant, option, mp, free }; };
const progress = (i) => `${i + 1} of ${run.steps.length}`;

async function visit(i) {
  const st = run.steps[i], V = flagsFor(st), test = !!run.test;
  keep(K.now, { step: i, doing: st.scene, at: Date.now() }); run.seenAt = Date.now(); saveRun();
  status(`${progress(i)} · ${SCENES[st.scene].title}${st.variant ? ` · setting ${st.variant}` : st.option ? ` · ${run.options.find((o) => o.id === st.option).title}` : ''}${st.mp ? ` · ${st.mp} million pixels` : ''}`);
  while (document.hidden || upright()) await sleep(300);
  hiddenAt = 0; const before = P.count || 0, w = P.win, probe = yardstick();
  if (!st.free) P.pin(st.mp ?? V.mp);
  const s = stage(P, st.scene), t0 = performance.now();
  await sleep(test ? 50 : 300);
  /* Warm-up, thrown away: until the streets are built, the pictures are loaded, and two half seconds running look alike. */
  const limit = test ? 60000 : 12000; let steady = false, was = null;
  while (performance.now() - t0 < limit && !P.dead) {
    if (!SCENES[st.scene].drive) s.start(1000);
    P.reset(); P.rec = true; await sleep(test ? 1000 : 500); P.rec = false;
    const m = S.mean(S.gaps(P.t)); const calm = m && was && Math.abs(m / was - 1) < 0.1; was = m;
    if (P.ready() && (calm || test) && performance.now() - t0 > (test ? 0 : 1500) && P.count - before > 6) { steady = true; break; }
  }
  const settle = performance.now() - t0; if (P.dead) throw new Error(P.dead);
  P.calm(); P.reset(); P.metres = 0; const built = w.stats.chunkTotals?.length, ms = st.secs * 1000, drive = SCENES[st.scene].drive;
  s.start(ms); P.rec = true; await sleep(ms); for (let k = 0; k < 120 && P.t.length < 4 && !P.dead && !hiddenAt; k++) await sleep(500); P.rec = false; await sleep(60);
  if (P.dead) throw new Error(P.dead);
  if (hiddenAt || document.hidden) { event('covered', { step: i, scene: st.scene }); return 'again'; }
  if (w.document !== P.hooked) throw new Error('the game loaded itself again in the middle of a scene');
  const seg = { ...head(i), ok: true, steady, settleMs: Math.round(settle), at: new Date().toISOString() };
  const f = S.gaps(P.t); seg.frames = S.frames(f, run.device.refresh?.ms); if (!seg.frames) throw new Error('no pictures were drawn');
  seg.cpu = S.spreadOf(P.cpu); seg.submit = S.spreadOf(P.sub); seg.script50 = P.cpu.filter((x) => x > 50).length;
  seg.draws = S.median(P.draws); seg.tris = S.median(P.tris); seg.drawsMost = Math.max(...P.draws); seg.trisMost = Math.max(...P.tris);
  seg.sizes = [...P.sizes]; seg.long = P.seesLong ? { n: P.long.length, ms: S.round(P.long.reduce((a, b) => a + b, 0), 0), worst: S.round(Math.max(0, ...P.long), 0) } : null;
  if (drive) { seg.metres = Math.round(P.metres); seg.worstBuildMs = S.round(w.stats.worstStepMs); }
  seg.f = f.map((x) => Math.round(x * 10)); seg.c = P.cpu.map((x) => Math.round(x * 10)); seg.probe = probe;
  if (st.gpu && !drive) { s.start(st.gpu * 1000); const g = await P.gpu(st.gpu * 1000, test ? 45000 : 0); seg.gpu = { how: g.how, pass: S.spreadOf(g.pass), compute: S.spreadOf(g.compute), queue: S.spreadOf(g.queue) }; }
  seg.memory = st.quiet && st.pass % 5 ? undefined : P.memory(); s.stop();
  if (hiddenAt || document.hidden) { event('covered', { step: i, scene: st.scene }); return 'again'; }
  if (!document.hasFocus() && !test) seg.focus = false;
  return seg;
}
function leaving() { const n = read(K.now); if (n && !n.planned) keep(K.now, { ...n, left: true }); }

/* ---- the end ---------------------------------------------------------- */
export function gather() {
  const all = segs(), out = structuredClone(run), done = all.map((s, i) => (s ? s : null)).filter(Boolean);
  out.segments = done; delete out.tries; out.steps = run.steps.length; out.finished = done.length;
  out.about = run.boots[0]?.about ?? {};
  const table = (list) => Object.fromEntries([...new Set(list.map((s) => s.scene))].map((n) => [n, S.combine(list.filter((s) => s.scene === n))]));
  const main = done.filter((s) => s.part === 'scenes');
  if (run.mode === 'ab') {
    out.variants = {}; for (const v of ['A', 'B']) out.variants[v] = { ...run.flags[v], about: run.boots.find((b) => b.variant === v)?.about ?? null, scenes: table(main.filter((s) => s.variant === v)) };
    const side = (v) => ({ kind: run.kind, version: VERSION, software: run.software, device: run.device, about: out.variants[v].about ?? {}, scenes: out.variants[v].scenes }); out.ab = S.compare(side('A'), side('B'), { ab: true });
  } else if (run.options) {
    const ids = run.options.map((o) => o.id); out.series = S.series(ids, main);
    out.options = run.options.map((o) => { const mine = main.filter((s) => s.option === o.id); return { ...o, haze: run.boots.find((b) => b.option === o.id)?.about?.haze ?? null, why: mine.length && !mine.some((s) => s.ok) ? mine[0].why : null, scenes: table(mine) }; });
    out.scenes = out.options[0].scenes;
  } else out.scenes = table(main);
  const row = (s) => ({ minute: s.pass + 1, mean: s.frames?.mean, p95: s.frames?.p95, fps: s.frames?.fps, low1: s.frames?.low1, cpu: s.cpu?.p50, gpu: s.gpu?.pass?.p50, probe: s.probe });
  const hot = done.filter((s) => s.part === 'soak' && s.ok); if (hot.length) { out.soak = {}; for (const n of new Set(hot.map((s) => s.scene))) { const r = hot.filter((s) => s.scene === n).map(row); out.soak[n] = { rows: r, heat: S.heat(r) }; } }
  if (run.mode === 'quick' || run.mode === 'full') { const last = Math.max(0, ...main.map((s) => s.pass)), h = {}; for (const n of new Set(main.map((s) => s.scene))) { const a = main.find((s) => s.ok && s.scene === n && s.pass === 0), b = main.find((s) => s.ok && s.scene === n && s.pass === last); if (a && b && last) h[n] = S.round(b.frames.mean / a.frames.mean - 1, 3); } out.laterPass = h; }
  return out;
}
async function finish(why) {
  stopping = true; P?.frame?.remove(); P = null; try { wake?.release(); } catch { /* gone */ }
  if (run.status === 'running') {
    status('Last look at this machine …'); await sleep(run.test ? 100 : 1500);
    run.after = { refresh: S.refreshOf(await ticks(1500)), probe: yardstick() }; try { const b = await navigator.getBattery(); run.after.battery = { charging: b.charging, level: b.level }; } catch { /* not told */ }
    run.status = why; run.endedAt = new Date().toISOString(); saveRun(); localStorage.removeItem(K.now); putBack();
  }
  document.body.classList.remove('running'); $('bar').hidden = true; $('home').hidden = true;
  const out = gather(), text = JSON.stringify(out); window.__result = out; show($('result'), out); $('result').hidden = false; $('hand').hidden = false;
  const name = `nightfall-${out.startedAt.slice(0, 16).replace(/[T:]/g, '-')}-${out.device.short}-${out.mode}.json`, file = () => new File([text], name, { type: 'application/json' });
  $('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(file()); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  const small = JSON.stringify({ ...out, segments: out.segments.map(({ f, c, ...s }) => s), short: true });
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(small); $('said').textContent = 'Copied. Paste it into a message.'; } catch { const t = $('text'); t.hidden = false; t.value = small; t.focus(); t.select(); $('said').textContent = 'Select everything in the box below and copy it.'; } };
  $('share').hidden = !navigator.canShare?.({ files: [file()] }); $('share').onclick = () => navigator.share({ files: [file()], title: name }).catch(() => {});
  if (!run.sent) try { const r = await fetch('./save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: text }), j = r.ok ? await r.json() : null; if (j?.ok) { run.sent = j.name; saveRun(); } } catch { /* not served by our own little server */ }
  $('said').textContent = run.sent ? `Also saved on the Mac, in docs/audit/13-hardware-suite/results/${run.sent}` : '';
}

/* ---- opening the page ------------------------------------------------- */
function home() {
  if (choice) {                                            // a build with a list of options is there to compare them: that comes first
    const all = idsOf('series-all').length, say = (mode) => `about ${seriesMinutes(planOf(mode))} minutes: ${idsOf(mode).length} options in ${choice.scenes.length} scenes, each option twice`;
    for (const [mode, title] of [['series-short', 'Compare the haze options'], ['series-all', `All ${all} options`]]) if (mode === 'series-all' ? choice.short.length !== all : choice.short.length > 1) { const b = document.createElement('button'); b.className = 'mode'; b.id = `go-${mode}`; b.append(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: say(mode) })); b.onclick = () => begin(mode); (mode === 'series-short' ? $('first') : $('more')).append(b); }
  }
  for (const [k, m] of Object.entries(MODES)) { const b = document.createElement('button'); b.className = 'mode'; b.id = `go-${k}`; b.innerHTML = `<b></b><span></span>`; b.children[0].textContent = m.title; b.children[1].textContent = `about ${m.minutes} minutes: ${m.say}`; b.onclick = () => begin(k); (k === 'quick' && !choice ? $('first') : k === 'ab' ? $('abgo') : $('more')).append(b); }
  for (const c of document.querySelectorAll('[data-put]')) c.onclick = () => { const t = $(c.dataset.into); t.value = c.dataset.put; };
  const hints = []; if (!isSecureContext) hints.push('This address is not secure (http), so the browser hides WebGPU and the game falls back to WebGL. Use the https address from HOW-TO.md.');
  if (phone) hints.push('Low Power Mode off, brightness at half, Auto-Lock on Never, phone on its side.'); else hints.push('Plugged in, this window in front and large, other tabs and programs closed. Do not touch anything while it runs.');
  $('hints').textContent = hints.join(' ');
  $('home').hidden = false; $('last').hidden = !run; $('last').onclick = () => finish(run.status);
}
$('stop').onclick = () => { if (!run) return location.reload(); if (confirm('Stop here and show what has been measured so far?')) { event('stopped by hand'); finish('stopped early'); } };
$('back').onclick = () => location.assign(location.pathname);
(async () => {
  if (run?.status !== 'running') { if (read(K.saved)) putBack(); try { const r = await fetch(GAME + 'options.json', { cache: 'no-store' }); choice = r.ok ? optionsOf(await r.json()) : null; } catch { /* the usual game has none */ } home(); if (ask.get('auto') && !run) begin(ask.get('auto')); return; }
  const n = read(K.now) ?? {};
  if (!n.planned) {                                       // we did not reload ourselves: the page was killed, or somebody closed it
    const what = n.left ? 'closed' : 'crashed', i = n.step ?? next();
    run.tries[i] = tries(i) + 1; event(what, { step: i, scene: run.steps[i]?.scene, doing: n.doing });
    if (what === 'crashed' && tries(i) >= 2) {
      if (n.doing === 'loading' && run.options) skipBoot(run.steps[i].boot, 'the browser closed the page twice while loading');
      else if (n.doing === 'loading') { return finish('the game could not be loaded: the browser closed the page twice while loading'); }
      else saveSeg(i, { ...head(i), ok: false, why: 'the browser closed the page twice in this scene' });
    }
    if (Date.now() - run.seenAt > 10 * 60000 && !confirm('A measurement was broken off here. Go on with it?\n\nCancel shows what was measured.')) return finish('stopped early');
    status(what === 'crashed' ? 'The browser closed the page. Going on from the same place …' : 'Going on from the same place …'); $('bar').hidden = false; await sleep(run.test ? 100 : 2500);
  }
  go();
})();
