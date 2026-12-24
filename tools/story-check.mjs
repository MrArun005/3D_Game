// Every job of the story, step by step, in the built game: node tools/story-check.mjs <dist> [--jobs=first_train,crew_1] [--shots=folder] [--port=4420] [--at=22]
// The script moves you from place to place, puts the money in the bag and the officers on the ground, and calls the police off. Everything else is
// the game's: does the job start, is the marker where you can stand, does the step end, who is there, do they speak, is the end heard, what is next.
// It does not say that a job is fun, or that somebody can drive it in time. Software renderer: nothing about speed.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const [DIST] = process.argv.slice(2), opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const PORT = opt('port', '4420'), SHOTS = opt('shots', ''), HOUR = opt('at', ''); if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const srv = spawn('python3', ['-m', 'http.server', PORT, '-d', DIST], { stdio: 'ignore' }), wait = (ms) => new Promise((r) => setTimeout(r, ms)); await wait(700);
const b = await chromium.launch({ channel: 'chromium', env: { ...process.env, EGL_PLATFORM: 'surfaceless', GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1' }, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl-egl'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }), t0 = Date.now(), say = (...a) => console.log(`${Math.round((Date.now() - t0) / 1000)}s`.padStart(5), ...a); let bad = 0;
const ok = (c, what) => { if (!c) bad++; say(c ? '  ok ' : '  BAD', what); };
p.on('pageerror', (e) => ok(false, 'page error: ' + e.message.slice(0, 200)));
await p.addInitScript(() => { window.drawn = 1; let r, N = 0; window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 4); window.cancelAnimationFrame = clearTimeout; Object.defineProperty(window, 'renderer', { configurable: true, get: () => r, set(v) { r = v; const d = v.render; v.render = function (...a) { if (++N % window.drawn) return; return d.apply(this, a); }; } }); });
await p.goto(`http://127.0.0.1:${PORT}/?quality=low&webgl&debug&nofirst0${HOUR && '&time=' + HOUR}`, { waitUntil: 'commit' });
await p.waitForFunction(() => window._world?.chunks?.size >= 9 && window._nextUp && !document.querySelector('#boot'), null, { polling: 300, timeout: 90000 }); await wait(2500); await p.keyboard.press('KeyW');
const E = (f, a) => p.evaluate(f, a); await E(() => { window.drawn = 300; window.S = window._nextUp.story; S.place.off = true; window.heard = []; window.ends = []; for (const k of ['fail', 'abandon']) { const f = S[k]; S[k] = function (...a) { if (S.active) ends.push(`${k} at step ${S.stepIdx}, ${__traffic().wanted} stars, held ${(S.held ?? 0).toFixed(0)} s: ${new Error().stack.split('\n').slice(2, 5).map((l) => l.trim().slice(0, 90)).join(' < ')}`); return f.apply(this, a); }; } const T = S.talk, show = T.show; T.show = (l) => { if (l) heard.push([l.who, l.text, !!_cast.on]); show(l); }; }); await wait(1500);
const shot = async (n) => { if (!SHOTS) return; await E(() => { window.drawn = 1; }); await wait(900); await p.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 80, timeout: 30000 }).catch(() => say('  no picture')); await E(() => { window.drawn = 300; }); };
const until = async (f, max, a) => { for (const end = Date.now() + max * 1000; Date.now() < end;) { const v = await E(f, a); if (v) return v; await wait(150); } return null; };
const all = await E(() => S.all.map((m) => m.id)), jobs = opt('jobs', all.join(',')).split(',');
/* stand: on the ground there, in the open; away: a little off, so that arriving is arriving */
const stand = (t, foot, off = 0) => E(([t, foot, off]) => {
  const d = _world.district; let x = t.x + off, z = t.z;
  if (foot) { if (!onFoot.active) onFoot.exit({ x, z, yaw: 0 }); onFoot.x = x; onFoot.z = z; onFoot.y = onFoot.groundY = d.elevationAt?.(x, z) ?? 0; onFoot.camSnap = true; } else { if (onFoot.active) onFoot.enter(); __warp(x, z, 0); const c = __car(); c.vx = c.vz = 0; }
}, [t, foot, off]);
for (const id of jobs) {
  say(id); const chain = await E((id) => { S.talk.stop(); S.abandon(); S.done.clear(); __wanted(0); const by = (i) => S.all.find((m) => m.id === i); let m = by(id); const seen = []; while (m?.after) { const a = [].concat(m.after)[0]; seen.push(a); m = by(a); } seen.forEach((i) => S.done.add(i)); return seen; }, id);
  await until(() => !_cast.on, 5); heard: await E(() => { heard.length = 0; });
  const began = await E((id) => { const you = onFoot.active ? onFoot : __car(); return S.startMission(id, you) && { title: S.active.title, n: S.active.steps.length, guided: !!S.active.guided, end: (S.active.end ?? []).length, call: (S.active.call ?? []).length }; }, id);
  ok(began, `starts (after ${chain.length} others) ${began?.title ?? ''}`); if (!began) continue;
  if (began.guided) { await E(() => S.abandon()); say('  the first job has a check of its own'); continue; }
  ok(await until(() => heard.length, 6) || !began.call, 'somebody says why'); ok(await E(() => !!document.querySelector('#chapter.show')), 'its name is shown'); await E(() => S.talk.stop());
  for (let i = 0; i < began.n; i++) {
    const s = await E(() => { const s = S.active?.steps[S.stepIdx]; return s && { i: S.stepIdx, text: s.text, t: s.target, r: s.radius || 24, foot: !!(s.onFoot || s.enter || s.rob || s.ride), meet: s.meet, rob: s.rob, take: s.take, enter: s.enter, ride: s.ride, cold: s.needZeroHeat, down: s.needDowned, hold: s.hold, race: S.active.type === 'race' }; });
    if (!s && i === began.n - 1 && await E((id) => S.done.has(id), id)) { say(`  step ${i}: done as soon as it was asked`); break; }      // 'lose them, here' with nobody after you
    if (!s || s.i !== i) { ok(false, `step ${i}: the job is over or elsewhere: ${JSON.stringify(s)} ${await E(() => `${ends.at(-1)} | ${document.querySelector('#flash')?.textContent ?? ''}`)}`); break; }
    const place = await E(({ t, foot }) => { const d = _world.district; return { inside: !d.wall || d.wall.contains(t.x, t.z), wet: !!d.inWater?.(t.x, t.z), marker: !!window._mission?.active }; }, s);
    if (!s.ride && !place.inside) ok(false, `step ${i}: outside the city ${JSON.stringify(s.t)}`); if (place.wet) ok(false, `step ${i}: in the water`);
    if (s.cold || (!s.hold && !s.down)) await E(() => __wanted(0));
    let who = null, scene = null;
    /* from down the street, as a player comes: that is where whoever waits there is put on the pavement */
    if (s.meet) { await stand(s.t, s.foot, s.t.x > 2300 ? -55 : 55); who = await until((w) => { const a = _cast.actors.get(w); return a && { x: a.p.x, z: a.p.z }; }, 8, s.meet); ok(who, `step ${i}: ${s.meet} is there`); }
    if (who) await stand({ x: who.x + (s.t.x - who.x) * 0.5, z: who.z + (s.t.z - who.z) * 0.5 }, s.foot); else await stand(s.t, s.foot, s.race ? 0 : Math.min(9, s.r * 0.6)); await wait(400);
    if (s.enter) { await E((s) => { S.robbery.inside = true; S.robbery.store ??= {}; }, s); await wait(200); await E((s) => { const r = S.robbery, st = r.store; Object.defineProperty(r, 'inside', { configurable: true, get: () => true, set() {} }); Object.defineProperty(r, 'store', { configurable: true, get: () => ({ block: s.enter }), set() {} }); }, s); }
    if (s.rob) await E((s) => S.onTake(s.rob, s.take), s);
    if (s.ride) await E((s) => { S.active.steps[S.stepIdx].ride = null; }, s);
    if (s.down) { const cops = await until(() => { const l = __police().filter((c) => c.deployed); return l.length; }, 45); ok(cops, `step ${i}: officers come (${cops})`); await shot(`${id}-${i}-fight`); await E((s) => { for (let k = 0; k < s.down; k++) S.onOfficerDown(s.t.x, s.t.z); __wanted(0); }, s); }
    /* Nobody stands still for a minute at three stars: where the ring allows it, round the block, as a player would */
    let lap = 0; const kept = s.hold ? setInterval(() => { const go = s.r > 100 && ++lap % 5 === 0 ? [[0, 0], [90, 40], [20, 110], [-70, 60]][(lap / 5) % 4] : null; E(([t, go]) => { __traffic().holdFire = 1; if (go) { const n = _world.district.graph.nodes; let b = null, d = 1e9; for (const q of Object.values(n)) { const x = q.x, z = q.y, e = Math.hypot(x - t.x - go[0], z - t.z - go[1]); if (e < d) { d = e; b = [x, z]; } } if (b) { __warp(b[0], b[1], 0); __car().vx = 9; } } }, [s.t, go]).catch(() => {}); }, 300) : 0;
    const went = await until((i) => !S.active || S.stepIdx > i, (s.hold ?? 0) + 25, i); clearInterval(kept);
    if (s.enter) await E(() => { delete S.robbery.inside; delete S.robbery.store; S.robbery.inside = false; });
    ok(went, `step ${i}: ${s.text}${went ? '' : ' DOES NOT END ' + JSON.stringify(await E(() => ({ w: __traffic().wanted, on: _cast.on, line: S.talk.line?.text, foot: onFoot.active, held: S.held })))}`); if (!went) break;
    if (s.meet) { scene = await until(() => _cast.on, 7); const ends = i === began.n - 1; if (ends || scene) ok(scene, `step ${i}: a scene with ${s.meet}`); else say(`       step ${i}: ${s.meet} speaks without a scene`); if (scene) { await wait(1200); await shot(`${id}-${i}-${s.meet}`); } }
    if (i < began.n - 1) await E(() => S.talk.stop());
  }
  const over = await E((id) => !S.active && S.done.has(id), id); ok(over, 'finished'); if (over && began.end) ok(await until(() => heard.length > 0 || _nextUp.story.talk.line, 8), 'the end is told');
  await E(() => { S.talk.stop(); }); const next = await until(() => _nextUp.shown && _nextUp.def?.id, 9); say(`       next: ${next}`);
}
say(bad ? `${bad} BAD` : 'all ok'); await b.close(); srv.kill(); process.exit(bad ? 1 : 0);
