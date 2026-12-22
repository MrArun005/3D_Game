import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
/* grade.js imports the whole post stack; keepTargets is plain code, so it is read out of it. */
const src = readFileSync(new URL('../src/core/grade.js', import.meta.url), 'utf8'), i = src.indexOf('export function keepTargets'), keepTargets = new Function(`${src.slice(i, src.indexOf('\n}\n', i) + 2).replace('export ', '')} return keepTargets;`)();

test('a shader built later sees the targets it was listed with, and the live frame gets its own back', async () => {
  const mrt = { a: 1 }, pass = { renderTarget: 'scene', getMRT: () => mrt }, seen = [];
  const r = { _renderTarget: null, _mrt: null, _nodes: { getForRender() { seen.push([r._renderTarget, r._mrt]); return 'state'; }, getForRenderAsync() { return Promise.resolve('later'); } } };
  keepTargets(r, pass); keepTargets(r, pass);
  assert.equal(await r._nodes.getForRenderAsync({ context: { mrt } }), 'state');
  assert.deepEqual(seen, [['scene', mrt]]); assert.deepEqual([r._renderTarget, r._mrt], [null, null]);
  assert.equal(await r._nodes.getForRenderAsync({ context: { mrt: null } }), 'later');
  r._nodes.getForRender = () => { throw new Error('x'); };
  assert.throws(() => r._nodes.getForRenderAsync({ context: { mrt } })); assert.equal(r._mrt, null);
});
