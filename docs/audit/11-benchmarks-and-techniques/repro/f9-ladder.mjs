/* 13-02: does the picture change size while F9 records? The game's own ladder, fed steady frames, as main.js:3249 feeds it. Node, no browser. */
import { ScreenPixels } from '../../../../src/core/screenPixels.js';
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
for (const lite of [true, false]) for (const ms of [15, 25, 40, 60]) { const p = new ScreenPixels({ lite, key: 'x', store: store() }), mp = () => { p.scale(1440, 860, 2); return (p.shown / 1e6).toFixed(2); }, log = [`0 s ${mp()} MP`]; for (let t = 0; t < 33000; t += ms) if (p.frame(ms, t)) log.push(`${(t / 1000).toFixed(1)} s ${mp()} MP`); console.log(`${lite ? 'integrated' : 'discrete'} GPU, steady ${ms} ms frames: ${log.join(', ')}`); }
/* And where pixels are the cost: 6 ms fixed and 9 ms a megapixel (made-up figures, only to show the path). */
{ const p = new ScreenPixels({ lite: true, key: 'y', store: store() }), log = []; p.scale(1440, 860, 2); log.push(`0 s ${(p.shown / 1e6).toFixed(2)} MP`); for (let t = 0; t < 33000;) { const ms = 6 + p.shown / 1e6 * 9; t += ms; if (p.frame(ms, t)) { p.scale(1440, 860, 2); log.push(`${(t / 1000).toFixed(1)} s ${(p.shown / 1e6).toFixed(2)} MP`); } } console.log(`integrated GPU, 6 ms + 9 ms a megapixel: ${log.join(', ')}`); }
/* 12-01: can a player stand where its two pictures were taken? */
import fs from 'node:fs'; import * as PA from '../../../../src/world/playArea.js';
const area = PA.makePlayArea(PA.COMPACT_POLY); for (const [n, x, z] of [['harbour', 3300, 2985], ['mountain', 2262, -103], ['noon street', 2358, 1562]]) console.log(n, 'inside the default play area:', area.contains(x, z));
