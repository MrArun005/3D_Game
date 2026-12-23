// node docs/audit/2-little-tokyo/measure/pick.mjs : the plots handed to pickTokyoType, and how many pass the size tests for the mansion and the department store (tokyoTypes.js:1781, 1789).
import { registerHooks } from 'node:module'; globalThis.PICKS = [];
registerHooks({ load(u, c, n) { const r = n(u, c); if (u.endsWith('/src/world/tokyoTypes.js')) { let s = String(r.source); const a = 'export function pickTokyoType('; if (!s.includes(a)) throw Error('moved'); s = s.replace(a, 'export function pickTokyoType(...q) { const t = realPick(...q); globalThis.PICKS.push([t, q]); return t; }\nfunction realPick('); r.source = s; } return r; } });
const I = await import('../../../../tools/inspect-world.mjs'); await I.bootWorld({});
const P = globalThis.PICKS.map(([t, [, hw, hd, h, ctx]]) => ({ t, F: 2 * hd, D: 2 * hw, h, near: ctx?.near, hero: ctx?.hero })), R = P.filter((p) => !p.hero);
console.log('rolled plots', R.length, 'without a distance to the crossing', R.filter((p) => p.near == null).length, '| past 160 m', R.filter((p) => p.near >= 160).length);
console.log('mansion: front 11 m or more', R.filter((p) => p.F >= 11).length, 'planned height 40-70 m', R.filter((p) => p.h >= 40 && p.h < 70).length, 'both', R.filter((p) => p.F >= 11 && p.h >= 40 && p.h < 70).length, 'both past 160 m', R.filter((p) => p.F >= 11 && p.h >= 40 && p.h < 70 && p.near >= 160).length);
console.log('department store: front 22 m or more', R.filter((p) => p.F >= 22).length, 'and 16 m deep', R.filter((p) => p.F >= 22 && p.D >= 16).length, '| widest front', Math.max(...R.map((p) => p.F)).toFixed(1));
console.log('planned heights', [0, 10, 20, 30, 40, 50, 60, 70, 80].map((a) => a + ':' + R.filter((p) => p.h >= a && p.h < a + 10).length).join(' '), '80+', R.filter((p) => p.h >= 90).length);
process.exit(0);
