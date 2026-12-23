/** What a run does, as a flat list of steps. Each `boot` number is one fresh start of the game. Pure: the same mode gives the same list. */
import { SCENES, QUICK, AB, orderOf } from './scenes.js';
/** A list of options (options.json beside the game, made by docs/audit/12-fog) -> clean, or null when there is none. The first option is the base. */
export function optionsOf(j) {
  if (j?.kind !== 'nightfall-options' || !Array.isArray(j.options)) return null;
  const options = j.options.filter((o) => /^[a-z0-9-]{1,30}$/i.test(o?.id ?? '')).slice(0, 30).map((o) => ({ id: o.id, title: String(o.title ?? o.id).slice(0, 80), flags: flagsOf(o.flags).flags }));
  if (options.length < 2 || new Set(options.map((o) => o.id)).size !== options.length) return null;
  const known = (l) => (Array.isArray(l) ? l : []).filter((n) => Object.hasOwn(SCENES, n));
  return { options, short: options.filter((o, i) => !i || j.short?.includes(o.id)).map((o) => o.id), scenes: [...new Set([...known(j.scenes), 'harbour', 'mountain'])] };
}
/** The order of the starts: every option forwards, then backwards, with the base at both ends, in the middle and after every seventh, so that
 *  each option can be held against the base as it was at that moment, on a machine that is getting warm. */
export function seriesOrder(ids, every = 7) {
  const [base, ...rest] = ids, there = [base]; rest.forEach((id, i) => { there.push(id); if ((i + 1) % every === 0 || i === rest.length - 1) there.push(base); });
  return [...there, ...[...there].reverse().slice(1)];
}
/** What is really on in the game, held against what was asked for. null = as asked. `on`: { air: name or null, fog: is there fog in the materials, can: has this build the switch }. */
export function wrongOption(flags, on) {
  const q = new URLSearchParams(flags), air = q.get('air') ?? 'none', inside = q.get('airstage') === 'material' && air !== 'none';
  if (q.has('air') && !on.can) return 'this build of the game has no switch for the haze options';
  const want = inside ? null : air === 'none' ? null : air, fog = inside || q.has('haze');
  if ((on.air ?? null) !== want) return `asked for ${want ?? 'none'}, but ${on.air ?? 'none'} is on`;
  return fog === !!on.fog ? null : fog ? 'the haze in the materials is not on' : 'there is haze in the materials that nobody asked for';
}
const SERIES = { secs: 6, gpu: 2 };
export const seriesMinutes = (steps) => Math.round((new Set(steps.map((s) => s.boot)).size * 20 + steps.reduce((t, s) => t + s.secs + s.gpu + 4, 0)) / 60);
export const MODES = {
  quick: { title: 'Quick', minutes: 4, say: '8 scenes, twice, in two orders' },
  full: { title: 'Full', minutes: 30, say: '8 scenes three times from three fresh starts, a test of the drawn size, ten minutes of heat' },
  soak60: { title: 'One hour of heat', minutes: 65, say: 'the same minute, 60 times' },
  ab: { title: 'Compare two settings', minutes: 8, say: '4 scenes with A, B, B, A' },
};
const soak = (boot, minutes) => Array.from({ length: minutes }, (_, m) => ['tokyo-night', 'drive-chunks'].map((scene) => ({ boot, part: 'soak', scene, pass: m, secs: 26, gpu: scene === 'drive-chunks' ? 0 : 1, quiet: true }))).flat();
export function plan(mode, { ids = [], scenes = [], only = null, secs = null, minutes = null, passes = null, mps = [0.95, 1.5, 2.6, 4.6] } = {}) {
  const names = (l) => (only ? l.filter((n) => only.includes(n)) : l), steps = [];
  const round = (boot, list, pass, s, o = {}) => { for (const scene of orderOf(names(list), o.option ? 0 : pass)) steps.push({ boot, part: 'scenes', scene, pass, secs: Math.max(s, SCENES[scene].min ?? 0), gpu: 1.5, ...o }); };
  if (mode === 'quick') for (let p = 0; p < (passes ?? 2); p++) round(0, QUICK, p, 6);
  if (mode === 'ab') ['A', 'B', 'B', 'A'].slice(0, passes ?? 4).forEach((variant, i) => round(i, AB, i, 12, { variant }));
  if (mode === 'full') {
    for (let p = 0; p < (passes ?? 3); p++) round(p, QUICK, p, 20, { gpu: 2.5 });
    for (const scene of names(['tokyo-night', 'drive-chunks'])) steps.push({ boot: 3, part: 'played', scene, pass: 0, secs: 20, gpu: 0, free: true });
    for (const mp of mps) steps.push({ boot: 4, part: 'pixels', scene: 'tokyo-night', pass: 0, secs: 6, gpu: 1.5, mp });
    steps.push(...soak(5, minutes ?? 10));
  }
  /* The scenes always in the same order here: each is seen equally long after the start with every option. */
  if (mode.startsWith('series')) seriesOrder(ids).forEach((option, i) => round(i, scenes, i, SERIES.secs, { option, gpu: SERIES.gpu }));
  if (mode === 'soak60') steps.push(...soak(0, minutes ?? 60));
  return secs ? steps.map((s) => ({ ...s, secs, gpu: Math.min(s.gpu, secs) })) : steps;
}
export const PARAMS = 'debug&clockspeed=0&nofirst&noscenes';           // ?debug opens the hooks; the clock stands still; no story starts by itself
/** Settings typed by hand -> clean flags. `px=1.5` is ours: megapixels drawn, on any machine. */
export function flagsOf(text) {
  const q = new URLSearchParams(String(text ?? '').trim().replace(/^[?&]+/, '').replace(/[\s,&]+/g, '&')), out = []; let mp = null;
  for (const [k, v] of q) { if (!/^[a-z0-9_-]{1,24}$/i.test(k) || !/^[\w.,-]{0,40}$/.test(v)) continue; if (k === 'px') { mp = +v >= 0.01 && +v < 16 ? +v : null; continue; } if (!['debug', 'clockspeed', 'time', 'nofirst', 'noscenes', 'bench', 'spawn'].includes(k)) out.push(v ? `${k}=${v}` : k); }
  return { flags: out.join('&'), mp };
}
