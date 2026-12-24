/** A finished run -> a page a person can read. Text goes in as text, never as HTML. */
import { SCENES } from './scenes.js';
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v); e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
const n = (x, d = 1, unit = '') => (Number.isFinite(x) ? x.toFixed(d) + unit : '–'), pct = (x) => (Number.isFinite(x) ? `${x > 0 ? '+' : ''}${(x * 100).toFixed(0)}%` : '–'), title = (s) => SCENES[s]?.title ?? s;
function table(headings, rows, notes) {
  const t = el('table', {}, el('thead', {}, el('tr', {}, ...headings.map((h) => el('th', {}, h)))), el('tbody', {}, ...rows.map((r) => el('tr', {}, ...r.map((c, i) => el(i ? 'td' : 'th', {}, c instanceof Node ? c : String(c ?? '–')))))));
  return el('div', { className: 'scroll' }, t, notes ? el('p', { className: 'note' }, notes) : null);
}
/** Which game was measured, in words; a copy without git may not know its commit. */
export const gameName = (b) => (!b ? 'unknown' : `commit ${b.commit?.slice(0, 7) ?? 'unknown'}${b.prototype ? ' · the haze test build' : b.samePinnedGame ? ' · same game files as a23e3a4' : b.game ? ` · game files ${b.game.slice(0, 7)}` : ''}`);
/** Frame times as a strip: left to right is time, up is slower. The two lines are 60 and 30 pictures a second. */
function strip(f) {
  const W = 220, H = 36, top = 50, c = el('canvas', { width: W * 2, height: H * 2, className: 'strip' }), g = c.getContext('2d'); g.scale(2, 2);
  g.fillStyle = '#8885'; for (const l of [16.7, 33.3]) g.fillRect(0, H - l / top * H, W, 0.7);
  const per = Math.max(1, Math.ceil(f.length / W)); for (let x = 0; x * per < f.length; x++) { const v = Math.max(...f.slice(x * per, x * per + per)) / 10, h = Math.min(H, v / top * H); g.fillStyle = v > 33.4 ? '#d9534f' : v > 25 ? '#e0a030' : '#4a9d6b'; g.fillRect(x * W / Math.min(W, Math.ceil(f.length / per)), H - h, Math.max(0.6, W / Math.min(W, Math.ceil(f.length / per)) - 0.3), h); }
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'every frame time of the scene, one after the other'); return c;
}
export function headline(run) {
  if (run.software) return 'This is a test of the benchmark, not a result: the picture was drawn by software, not by a graphics chip.';
  const S = Object.entries(run.scenes ?? run.variants?.A?.scenes ?? {}).filter(([, s]) => s.good), hz = run.device.refresh?.hz ?? 60, goal = Math.min(60, hz);
  if (!S.length) return 'No scene could be measured.';
  const fine = S.filter(([, s]) => s.p95 <= 1500 / goal), worst = S.reduce((a, b) => (b[1].mean > a[1].mean ? b : a));
  return `${fine.length} of ${S.length} scenes keep ${goal} pictures a second nearly all the time. The slowest is "${title(worst[0])}": ${n(worst[1].fps, 0)} a second on average, ${n(worst[1].low1, 0)} in its slowest moments.`;
}
export const silent = (run) => {
  const d = run.device, a = run.about ?? {}, g = d.gives ?? {}, o = [];
  if (!a.timestamps) o.push('The time the graphics chip needs is not told by this browser. "Queue" is the time from handing a frame over until the chip reported it done: it includes waiting, so it is an upper limit, not the chip\'s own time' + (a.backend === 'WebGL2' ? ', and with WebGL even that is missing.' : '.'));
  if (!g.longTasks) o.push('Long tasks are not reported. "Script over 50 ms" counts the frames in which the game\'s own script took that long; pauses the browser makes itself are only visible as long frames.');
  if (!g.heap) o.push('How much memory the page uses is not told. The texture and buffer sizes are what the game asked for, not what the machine really holds; a chip like Apple\'s may keep less.');
  if (d.clockMs >= 0.9) o.push('The clock only counts whole milliseconds here, so a single frame reads up to 1 ms too short or long. Averages are not affected.');
  if (!g.battery) o.push('Battery and charger state are not told. Neither is temperature, by any browser: heat is only seen as the same work taking longer.');
  o.push('Low Power Mode is never told directly. It is recognised by a screen that refreshes 30 times a second.');
  return o;
};
const sceneTable = (scenes, segments) => table(['Scene', 'Pictures a second', 'Slowest 1%', 'Average ms', 'p95 ms', 'p99 ms', 'Worst ms', 'Over 16.7', 'Over 33.4', 'Missed refreshes', 'Script ms', 'Graphics chip ms', 'Queue ms', 'Long tasks', 'Script over 50 ms', 'Draw calls', 'Triangles', 'Run to run', 'Every frame (last visit)'],
  Object.entries(scenes).map(([k, s]) => { if (!s.good) return [title(k), 'not measured']; const last = segments.filter((x) => x.scene === k && x.f).at(-1);
    return [title(k), n(s.fps), n(s.low1), n(s.mean), n(s.p95), n(s.p99), n(s.worst, 0), `${s.over16} of ${s.n}`, s.over33, s.late ?? '–', n(s.cpu), n(s.gpu), n(s.queue), s.long ?? 'not told', s.script50, s.draws, n(s.tris / 1e6, 2, ' M'), s.noise.mean == null ? 'one visit' : `±${(s.noise.mean * 50).toFixed(1)}%`, last ? strip(last.f) : '–']; }));

/** One line an option, one column a scene: how much longer the frame takes than with the base. Then every scene in full. */
function seriesParts(run, part, P) {
  const R = run.series.rows, scenes = Object.keys(run.scenes), base = run.options[0], rest = run.options.slice(1), get = (o, s, m) => R.find((r) => r.option === o.id && r.scene === s && r.metric === m);
  const how = ['gpu', 'queue', 'mean'].find((m) => R.some((r) => r.metric === m)), say = { gpu: 'time of the graphics chip', queue: 'time until the graphics chip was done, waiting included', mean: 'time of a whole frame' }[how], sign = (x) => (x > 0 ? '+' : '') + n(x);
  const cell = (r) => (r ? el('span', { className: r.verdict, title: `${n(r.base)} -> ${n(r.next)} ms, allowed ±${pct(r.allow).replace('+', '')}` }, `${sign(r.more)}${{ same: ' ~', unsure: ' ?' }[r.verdict] ?? ''}`) : '–');
  const full = (r) => (r ? el('span', { className: r.verdict }, `${n(r.next)} (${sign(r.more)})`) : '–'), d = Object.entries(run.series.drift).filter(([, x]) => Number.isFinite(x[how] ?? x.mean));
  const shown = scenes.filter((s) => R.some((r) => r.scene === s && r.metric === how));
  return [
    part(`What each option costs, in ms more than "${base.title}"`, table(['Option', ...shown.map(title)], rest.map((o) => (o.why ? [o.title, el('span', { className: 'warn' }, `not measured: ${o.why}`), ...shown.slice(1).map(() => '–')] : [o.title, ...shown.map((s) => cell(get(o, s, how)))])), `Measured: ${say}. "~" = no clear difference: smaller than the two visits lay apart, or than "${base.title}" strayed by itself. "?" = seen only once, so nobody can say. One picture at 60 a second has 16.7 ms.`),
      P('A chip with time to spare slows itself down to save power. When no option misses a refresh, they all fit, and small differences in chip time say little.', 'note'),
      d.length ? P(`Getting warm: "${base.title}" itself changed from its first start to its last by ${d.map(([s, x]) => `${title(s)} ${pct(x[how] ?? x.mean)}`).join(' · ')}. Every option is held against it as it was at that moment.`, 'note') : null),
    ...scenes.map((s) => part(title(s), table(['Option', 'Average frame ms', 'p95 ms', 'Slowest 1%, a second', 'Graphics chip ms', 'of it compute', 'Queue ms', 'Script ms', 'Draw calls'], [
      [base.title, ...['mean', 'p95', 'low1', 'gpu', 'compute', 'queue', 'cpu'].map((k) => n(run.scenes[s][k])), run.scenes[s].draws ?? '–'],
      ...rest.filter((o) => !o.why).map((o) => [o.title, ...['mean', 'p95', 'low1', 'gpu'].map((k) => full(get(o, s, k))), n(o.scenes[s]?.compute), ...['queue', 'cpu'].map((k) => full(get(o, s, k))), o.scenes[s]?.draws ?? '–'])]))),
  ];
}
export function show(root, run) {
  const d = run.device, a = run.about ?? {}, part = (t, ...k) => el('section', {}, el('h2', {}, t), ...k), P = (t, c = '') => el('p', { className: c }, t), out = [];
  out.push(el('h1', {}, 'Nightfall Drive, measured'), P(headline(run), run.software ? 'warn big' : 'big'));
  if (run.software) out.push(P('SOFTWARE RENDERER: these numbers say nothing about how the game runs for a player.', 'warn'));
  if (run.lowPower) out.push(P('The screen refreshed only 30 times a second: Low Power Mode or an energy saver was probably on. Measure again without it.', 'warn'));
  if (run.status !== 'done') out.push(P(`Not complete (${run.status}): ${run.finished} of ${run.steps} steps.`, 'warn'));
  const refs = run.after?.refresh; if (refs && d.refresh && Math.abs(refs.hz - d.refresh.hz) > 2) out.push(P(`The screen's own refresh rate changed during the run: ${d.refresh.hz} at the start, ${refs.hz} at the end.`, 'warn'));
  if (run.build?.prototype) out.push(P('This is the game of the audit (a23e3a4) with the haze prototype of audit 12 in it, not the game as players have it.')); else if (run.build && run.build.samePinnedGame === false) out.push(P('The game that was measured is not the version of the audit (a23e3a4).', 'warn'));
  if (run.options) out.push(...seriesParts(run, part, P));
  if (run.variants) {
    for (const v of ['A', 'B']) { const x = run.variants[v]; out.push(part(`Setting ${v}: ${x.flags || 'as it comes'}${x.mp ? `, ${x.mp} million pixels` : ''}`, P(`${x.about?.backend ?? '?'} · ${x.about?.quality ?? '?'} · ${x.about?.drawn?.join(' x ') ?? '?'} pixels`), sceneTable(x.scenes, run.segments.filter((s) => s.variant === v)))); }
    const say = { mean: 'Average ms', p95: 'p95 ms', p99: 'p99 ms', low1: 'Slowest 1%, pictures a second', cpu: 'Script ms', gpu: 'Graphics chip ms', draws: 'Draw calls', tris: 'Triangles' };
    out.push(part('B against A', table(['Scene', 'What', 'A', 'B', 'Change', 'Counts as'], run.ab.rows.map((r) => [title(r.scene), say[r.metric], r.metric === 'tris' ? n(r.base / 1e6, 2, ' M') : n(r.base), r.metric === 'tris' ? n(r.next / 1e6, 2, ' M') : n(r.next), pct(r.change), el('span', { className: r.verdict }, r.verdict === 'same' ? 'no clear difference' : r.verdict)]), 'A difference only counts when it is larger than the difference between two visits with the same setting.')));
    out.push(P('When both keep up with the screen, the pictures a second are the same: look at script and graphics chip time.', 'note'));
  } else if (Object.keys(run.scenes ?? {}).length) out.push(part(run.options ? `${run.options[0].title}: all figures` : 'The scenes', sceneTable(run.scenes, run.segments.filter((s) => s.part === 'scenes' && (!run.options || s.option === run.options[0].id)))));
  const extra = run.segments.filter((s) => s.ok && (s.part === 'pixels' || s.part === 'played'));
  if (extra.length) out.push(part('Drawn size', table(['What', 'Scene', 'Drawn', 'Pictures a second', 'p95 ms', 'Script ms', 'Graphics chip ms', 'Queue ms'], extra.map((s) => [s.part === 'played' ? 'As a player has it (the game may shrink the picture)' : `${s.mp} million pixels`, title(s.scene), s.sizes.join(' then '), n(s.frames.fps), n(s.frames.p95), n(s.cpu?.p50), n(s.gpu?.pass?.p50), n(s.gpu?.queue?.p50)]))));
  if (run.soak) for (const [k, s] of Object.entries(run.soak)) out.push(part(`Heat: ${title(k)}, the same work every minute`, P(s.heat ? `${s.heat.verdict[0].toUpperCase()}${s.heat.verdict.slice(1)}: frame ${pct(s.heat.frame)}, script ${pct(s.heat.cpu)}, graphics chip ${pct(s.heat.gpu)}, fixed sum ${pct(s.heat.probe)} (last fifth against first fifth).` : 'Too short to say.'), table(['Minute', 'Pictures a second', 'Slowest 1%', 'Average ms', 'p95 ms', 'Script ms', 'Graphics chip ms', 'Fixed sum ms'], s.rows.map((r) => [r.minute, n(r.fps), n(r.low1), n(r.mean), n(r.p95), n(r.cpu), n(r.gpu), n(r.probe)]))));
  else if (run.laterPass && Object.keys(run.laterPass).length) out.push(part('Heat', P(`Average frame, last pass against first: ${Object.entries(run.laterPass).map(([k, v]) => `${title(k)} ${pct(v)}`).join(' · ')}. A machine that throttles needs longer than this to show it: run the ten-minute test in "Full".`)));
  const mb = (x) => n(x / 1e6, 1, ' MB'), mem = run.segments.filter((s) => s.memory).map((s) => s.memory), most = (k) => Math.max(0, ...mem.map((m) => m[k] || 0)), builds = run.segments.map((s) => s.worstBuildMs).filter(Number.isFinite);
  out.push(part('Loading and memory', table(['Start', 'Setting', 'Until playable', 'Files', 'Sent (packed)', 'Unpacked'], run.boots.map((b, i) => [i + 1, b.variant ?? b.option ?? '–', n(b.load.readyMs / 1000, 1, ' s'), b.load.files, mb(b.load.encoded), mb(b.load.decoded)]), 'From this computer or its Wi-Fi, not from the internet: the seconds are for preparing the game; the megabytes are what a player downloads.'),
    P(`At most ${n(most('texturesMB'), 0)} MB of textures (${most('textures')}), ${n(most('pictureMB'), 0)} MB for smooth edges (copies of the picture with several samples a pixel), ${n(most('buffersMB'), 0)} MB of shapes, ${most('programs')} shader programs, as asked for;${builds.length ? ` building streets while driving took at most ${n(Math.max(...builds), 1)} ms of one frame;` : ''} script memory ${most('heapMB') ? n(most('heapMB'), 0) + ' MB' : 'not told'}.`)));
  out.push(part('This machine', table(['', ''], [['Browser', `${d.browser} on ${d.os}${d.osVersion ? ' ' + d.osVersion : ''}`], ['Graphics', `${a.backend ?? '?'} · ${a.gpu ?? 'name not told'}`], ['Chip timing', a.timestamps ? 'yes' : 'not available'], ['Quality', `${a.quality} (${a.qualitySource})${run.flags?.flags ? ` · flags: ${run.flags.flags}` : ''}`], ['Drawn', `${a.drawn?.join(' x ')} pixels${a.pinned ? ', held at that size' : ''} in a window of ${a.view?.join(' x ')} · device pixel ratio ${a.dpr}`], ['Screen', `${d.refresh?.hz ?? '?'} a second at the start, ${refs?.hz ?? '?'} at the end`], ['Clock', `${d.clockMs} ms steps`], ['Secure address', d.secure ? 'yes' : 'NO: the browser hides WebGPU'], ['Power', d.battery ? (d.battery.charging ? 'charging' : 'on battery') : 'not told'], ['Game', gameName(run.build)], ['Started', new Date(run.startedAt).toLocaleString()]])));
  const bad = run.segments.filter((s) => !s.ok), off = run.segments.filter((s) => s.focus === false).length, rough = run.segments.filter((s) => s.ok && !s.steady).length;
  if (run.events.length || bad.length || off || rough) out.push(part('What went wrong on the way', el('ul', {}, ...run.events.map((e) => el('li', {}, `${new Date(e.at).toLocaleTimeString()}: ${{ crashed: 'the browser closed the page', closed: 'the page was closed or reloaded', covered: 'the page was out of sight; the scene was measured again', trouble: 'trouble' }[e.what] ?? e.what}${e.scene ? ` (${title(e.scene)}${e.doing === 'loading' ? ', while loading' : ''})` : ''}${e.text ? `: ${e.text}` : ''}`)), ...bad.map((s) => el('li', {}, `Not measured: ${s.option ? `${s.option}, ` : ''}${title(s.scene)}: ${s.why}`)), off ? el('li', {}, `${off} scenes ran while this window was not in front.`) : null, rough ? el('li', {}, `${rough} scenes had not settled when they were measured.`) : null)));
  const errs = run.boots.flatMap((b) => b.errors ?? []); if (errs.length) out.push(part('Messages from the game', el('ul', {}, ...errs.slice(0, 12).map((e) => el('li', {}, `${e.n} x ${e.text}`)))));
  out.push(part('What this browser does not tell', el('ul', {}, ...silent(run).map((s) => el('li', {}, s)))));
  root.replaceChildren(...out);
}
