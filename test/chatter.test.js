import test from 'node:test';
import assert from 'node:assert/strict';
import { ChatterEngine, dispatchLines, spoken } from '../src/game/chatter.js';

test('the radio does not say a suspect on foot, or in a stopped car, is driving', () => {
  for (let l = 1; l <= 5; l++) for (const how of ['foot', 'still']) for (const line of dispatchLines(l, how)) {
    assert.doesNotMatch(line, /velocity|refusing to stop|speeding|weaving|blowing through|driving|evading/i);
    if (how === 'foot') assert.doesNotMatch(line, /vehicle/i);
  }
  const said = [], c = new ChatterEngine(null, { post: (_, l) => said.push(l) });
  c.updateWanted(2, 'foot'); assert.ok(dispatchLines(2, 'foot').includes(said[0]));
  c.updateWanted(0, 'foot'); assert.match(said[1], /stand down|normal patrol|resume/i);
});
test('a place is said in title case', () => { assert.equal(spoken('LITTLE TOKYO'), 'Little Tokyo'); assert.equal(spoken('HALSTEAD SANDS'), 'Halstead Sands'); });
