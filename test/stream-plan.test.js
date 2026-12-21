import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BlockRetirement, leadCell, streamPlan, retainAxis } from '../src/world/streamPlan.js';

test('a stopped driver builds the core only, with no duplicate cells', () => {
  for (const radius of [1, 2]) {
    const cells = streamPlan(5, 6, 5, 6, radius);
    assert.equal(cells.length, (2 * radius + 1) ** 2);
    assert.equal(new Set(cells.map(c => c.k)).size, cells.length);
    assert.equal(cells[0].k, '5,6');
  }
});

test('load a single leading strip before crossing, including reverse travel', () => {
  assert.equal(leadCell(220, 20, 256), 1);
  assert.equal(leadCell(220, 5, 256), 0);
  assert.equal(leadCell(25, -20, 256), -1);
  assert.equal(leadCell(-1, 0.1, 256), -1);
  assert.equal(leadCell(150, 250, 256), 1);
  const cells = streamPlan(0, 0, 1, 0, 1);
  assert.deepEqual(cells.slice(9).map(c => c.k), ['2,0', '2,-1', '2,1']);
  assert.equal(streamPlan(0, 0, 1, 1, 1).length, 14);
});

test('keep the previous street through a U-turn, then release it', () => {
  assert.ok(retainAxis(-1, 265, 1, 1, 256));
  assert.ok(!retainAxis(-1, 300, 1, 1, 256));
  assert.ok(retainAxis(-1, 300, 0, 1, 256));
  assert.ok(!retainAxis(-1, 3000, 11, 1, 256));
});

test('retire blocks across ticks without releasing buffers held by a live bundle', () => {
  const jobs = new BlockRetirement(), calls = [];
  const bundle = id => ({isBundleGroup:true, userData:{}, set needsUpdate(v) { if (v) calls.push(id); }});
  const old = bundle('old'), hidden = bundle('hidden');
  hidden.visible = false;
  jobs.enqueue([bundle('street'), old, hidden], [{dispose:()=>calls.push('free')}]);
  old.userData.dead = true;
  jobs.tick();
  assert.deepEqual(calls, ['hidden']);
  jobs.enqueue([], [{dispose:()=>calls.push('next')}]);
  jobs.tick();
  assert.deepEqual(calls, ['hidden','street']);
  jobs.tick(100);
  jobs.tick(100);
  assert.deepEqual(calls, ['hidden','street','free','next']);
});
