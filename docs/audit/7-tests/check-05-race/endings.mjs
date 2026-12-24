// The built public game: endings, restarts, on foot, helicopter, reload. node endings.mjs <checkout of review/05-race> <built dist> [letters, all]
// Uses the first part of that branch's own tools/race-check.mjs (boot, own clock, car held to the track); the scenes are ours. Software renderer, Low.
import { readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path'; import { pathToFileURL } from 'node:url';
const co = resolve(process.argv[2]), src = readFileSync(co + '/tools/race-check.mjs', 'utf8'), cut = src.indexOf("if (ONLY.includes('1'))"), pre = src.slice(0, cut > 0 ? cut : src.indexOf("console.log('1. ")).replace('process.argv[2]', 'process.argv[3]').replace(/SHOTS = process.argv\[3\][^,]+,/, 'SHOTS = null,').replace('process.argv[3], {', 'null, {').replace("'../src/", `'${pathToFileURL(co)}/src/`);
const scenes = String(async function scenes() {
  const S = { 'hb.story': JSON.stringify(CREW), 'hb.first': '{"off":true}' };
  const key = (p, code) => p.evaluate((c) => { window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, bubbles: true })); step(2); window.dispatchEvent(new KeyboardEvent('keyup', { code: c, key: c, bubbles: true })); }, code);
  const where = (p) => p.evaluate(() => ({ race: raceCircuit.state, away: +(raceCircuit.away ?? 0).toFixed(1), rivals: raceCircuit.rivals.length, made: raceCircuit.pool?.length ?? null, onFoot: onFoot.active, me: onFoot.active ? [Math.round(onFoot.x), Math.round(onFoot.z)] : null, car: [Math.round(__car().x), Math.round(__car().z)], veh: _activeVehicle?.type ?? null, hud: say().hud, ring: say().ring }));
  const tell = async (p, what) => console.log('  ' + what.padEnd(44), JSON.stringify(await where(p)));
  const one = async (name, f) => { if (process.argv[4] && !process.argv[4].includes(name[0])) return; console.log(name); let p; try { p = await boot(S); await f(p); } catch (e) { console.log('  HARNESS', e.message.slice(0, 200)); } await p?.context().close(); };
  await one('A. Money: flag, then killed at once; flag, then arrested at once; then two more races straight on', async (p) => {
    for (const [how, f] of [['killed', () => __hurt(1)], ['arrested', () => __traffic().onBust()]]) { const was = await cash(p); await race(p, 45, 400); const at = await cash(p); await p.evaluate(f); await run(p, 20); console.log(`  ${how} at the flag: purse ${at - was}, 20 s later ${await cash(p) - at}`); await tell(p, how); }
    for (let k = 0; k < 2; k++) { const was = await cash(p), r = await race(p, 45, 400); console.log('  next race', JSON.stringify(r), 'paid', await cash(p) - was); }
    await run(p, 12); await tell(p, '12 s after the last flag'); });
  await one('B. Started on foot', async (p) => {
    await p.evaluate(() => __warp(2354, 1408, 0)); await run(p, 3); await key(p, 'KeyF'); await run(p, 4); await tell(p, 'out of the car');
    await p.evaluate(() => _startCircuitRace()); for (let i = 1; i <= 16; i++) { await run(p, 1); if (i < 14 || i === 16) await tell(p, `START beside the car, ${i} s`); } });
  await one('G. Killed, woken up on foot beside the car, START pressed again', async (p) => {
    await race(p, 45, 10); await p.evaluate(() => __hurt(1)); await run(p, 20); await tell(p, 'at the hospital'); const was = await cash(p), r = await race(p, 45, 400); console.log('  a race then', JSON.stringify(r), 'paid', await cash(p) - was); await tell(p, 'after it'); });
  await one('I. Started on foot beside the car, called off, G pressed at the track', async (p) => {
    await p.evaluate(() => __warp(2354, 1408, 0)); await run(p, 3); await key(p, 'KeyF'); await run(p, 4); const said = () => p.evaluate(() => { const h = __hud(), f = h.flash.bind(h); window.said = []; h.flash = (t, ...a) => { said.push(t); return f(t, ...a); }; }); await said();
    await p.evaluate(() => _startCircuitRace()); await run(p, 16); await tell(p, 'START, 16 s'); console.log('  said:', JSON.stringify(await p.evaluate(() => window.said))); await key(p, 'KeyG'); await run(p, 12); await tell(p, 'G, 12 s'); });
  await one('H. Arrested at the flag, in the car', async (p) => {
    const was = await cash(p); await race(p, 45, 400); const at = await cash(p); await p.evaluate(() => __traffic().onBust()); await run(p, 20); console.log(`  purse ${at - was}, 20 s later ${await cash(p) - at}`); await tell(p, 'arrested'); });
  await one('C. Started on foot, 40 m from the car', async (p) => {
    await p.evaluate(() => __warp(2354, 1408, 0)); await run(p, 3); await key(p, 'KeyF'); await run(p, 4); await p.evaluate(() => { onFoot.x += 40; }); await run(p, 1);
    await p.evaluate(() => _startCircuitRace()); await run(p, 1); await tell(p, 'START, 1 s'); await run(p, 14); await tell(p, '15 s'); });
  await one('D. Out of the car in lap 1, then walking on the raceway; then away on foot', async (p) => {
    await race(p, 30, 20); await p.evaluate(() => { const c = __car(); c.vx = c.vz = c.speed = c.fwdSpeed = 0; }); await run(p, 1); await key(p, 'KeyF'); await run(p, 5); await tell(p, 'out, 5 s'); await run(p, 240); await tell(p, 'standing about, 4 more minutes');
    await p.evaluate(() => { onFoot.x = 2354; onFoot.z = 1420; }); await run(p, 3); await tell(p, 'in the city on foot, 3 s'); await run(p, 12); await tell(p, '15 s'); });
  await one('E. Helicopter: left by air in lap 1; race started from the air', async (p) => {
    await race(p, 30, 15); await p.evaluate(() => { const c = __car(); c.vx = c.vz = c.speed = c.fwdSpeed = 0; }); await run(p, 1); await key(p, 'KeyF'); await run(p, 4);
    await p.evaluate(() => { const h = _dispatch.requestHelicopter({ x: onFoot.x + 4, y: onFoot.y, z: onFoot.z }) ?? _dispatch.dispatchedVehicles.at(-1); if (h && 'x' in h) { h.x = onFoot.x + 3; h.z = onFoot.z; } }); await run(p, 12); await key(p, 'KeyF'); await run(p, 2); await tell(p, 'in the helicopter?');
    await p.evaluate(() => { const v = _activeVehicle; if (v?.type === 'helicopter') { v.x = 2354; v.z = 1408; v.y = 80; } }); await run(p, 3); await tell(p, 'over the city, 3 s'); await run(p, 12); await tell(p, '15 s');
    await p.evaluate(() => _startCircuitRace()); await run(p, 1); await tell(p, 'START from the air, 1 s'); await run(p, 14); await tell(p, '15 s'); });
  await one('F. Reloaded in lap 1', async (p) => {
    const was = await cash(p); await race(p, 45, 25); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window._world?.chunks?.size >= 9 && window._nextUp && window.raceCircuit && !document.querySelector('#boot'), null, { timeout: 900000 });
    await p.keyboard.press('KeyW'); await p.waitForTimeout(1500); await p.evaluate(() => { takeClock(); window.blind = true; }); await run(p, 8); await tell(p, 'after the reload'); console.log('  cash', await cash(p) - was); const r = await race(p, 45, 400); console.log('  a race then', JSON.stringify(r), 'paid', await cash(p) - was); });
  await one('J. A whole race started on foot; then, in lap 1 of new ones: left by car, arrested, killed', async (p) => {
    await p.evaluate(() => { const h = __hud(), f = h.flash.bind(h); window.said = []; h.flash = (q, ...a) => { said.push(q); return f(q, ...a); }; __warp(2354, 1408, 0); }); await run(p, 3); await key(p, 'KeyF'); await run(p, 4); await tell(p, 'on foot in the city'); const was = await cash(p);
    /* race() presses START itself, once, and we are on foot */ console.log('  a race', JSON.stringify(await race(p, 45, 400)), 'paid', await cash(p) - was, 'said', JSON.stringify(await p.evaluate(() => said.splice(0)))); await run(p, 12);
    for (const [how, f] of [['left by car', () => __warp(2354, 1408, 0)], ['arrested', () => { __wanted(2); __traffic().onBust(); }], ['killed', () => __hurt(1)]]) { const had = await cash(p); await race(p, 40, 25); await tell(p, how + ': before'); await p.evaluate(() => said.splice(0)); await p.evaluate(f); await run(p, 20); await tell(p, how + ', 20 s after'); console.log('   money', await cash(p) - had, 'said', JSON.stringify(await p.evaluate(() => said.splice(0)))); }
  });
});
const f = `${process.env.TMPDIR || '/tmp'}/endings-${process.pid}.mjs`; writeFileSync(f, pre + '\nawait (' + scenes + ')();\nawait b.close(); srv.close(); console.log("page errors", bad); process.exit(0);'); await import(pathToFileURL(f).href);
