// Cross-checks of 1-01, 1-02, 1-06, 1-07 in node with the game's own modules.
import '../../../../tools/inspect-world.mjs';
const S = '../../../../src/';
// 1-01: publish A, load, publish B, load
{ const store = new Map(); globalThis.caches = { open: async () => ({ match: async (u) => store.get(u)?.clone(), put: async (u, r) => void store.set(u, r) }), delete: async () => store.clear() };
  let build = 'A'; const was = globalThis.fetch; globalThis.fetch = async () => new Response(JSON.stringify({ build }));
  const { fetchCached } = await import(S + 'core/assetCache.js'); const seen = [(await fetchCached('/x.json')).build]; await 0; build = 'B'; for (let i = 0; i < 3; i++) seen.push((await fetchCached('/x.json')).build);
  console.log('1-01 loads after publishing A then B:', seen.join(' ')); globalThis.fetch = was; delete globalThis.caches; }
// 1-06
{ const { aimAssist } = await import(S + 'game/shooting.js'); const d = { x: 1, y: 0, z: 0 }, dz = d.z, r = aimAssist(d, 0, 1, 0, [{ x: 20, y: 1, z: 1, r: 0.4 }], 0.08, 0.55);
  console.log('1-06 z of: the copy that is fired', dz, '| the vector after', d.z.toFixed(3), '| the return value', r.z.toFixed(3)); }
// 1-07
{ const m = await import(S + 'vehicle/collision.js'), { Damage } = await import(S + 'game/damage.js'); console.log('1-07 exports', Object.keys(m).join());
  const car = { x: 0, z: 0, y: 0.62, yaw: 0, vx: 10, vz: 0, yawRate: 0, impact: 0, hitTag: null, hitForce: 0, hitAt: null }; m.resolveObstacles(car, [{ x: 3.0, z: 0, offsets: [0], r: 1, yaw: 0, tag: 'parked' }]);
  const dmg = Object.assign(Object.create(Damage.prototype), { value: 0, t: 0 }); const one = () => { const b = dmg.value; return () => dmg.value - b; };
  let g = one(); if (car.hitTag) dmg.hit(car.hitForce, null); const a = g(); g = one(); if (car.hitAt && car.impact > 2.4) dmg.hit(car.impact, null); console.log('1-07 one contact: tag', car.hitTag, 'force', car.hitForce.toFixed(2), 'impact', car.impact.toFixed(2), '| charged', a.toFixed(3), 'then', g().toFixed(3)); }
// 1-02: who else throws when the localStorage getter throws
{ Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  for (const [f, make] of [['core/screenPixels.js', (x) => new x.ScreenPixels()], ['game/settings.js', (x) => new x.Settings()], ['game/coach.js', (x) => new x.Coach()]]) { try { make(await import(S + f)); console.log('1-02', f, 'ok'); } catch (e) { console.log('1-02', f, 'throws:', e.message); } } }
// 1-09: what frameGate does when there is no WebGPU device (the WebGL backend)
{ const { frameGate } = await import(S + 'core/frameGate.js'); let said = 0; const g = frameGate(undefined, () => said++, () => {}); g.submitted(); console.log('1-09 on WebGL: frame blocked', g.blocked(1e9), '| notices', said); }
process.exit(0);
