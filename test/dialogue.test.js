import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Dialogue, lineSeconds, GAP } from '../src/game/dialogue.js';

const make = () => { const log = [], d = new Dialogue({ show: (l) => log.push(l ? l.text : '-'), voice: (l) => log.push(`voice ${l.text}`), hush: () => log.push('hush') }); return { d, log, run: (s) => { for (let i = 0; i < Math.round(s * 20); i++) d.update(0.05); } }; };
const L = (...t) => t.map((x) => ['mika', x]);

test('a line stays as long as it takes to read, within limits', () => {
  assert.equal(lineSeconds('No.'), 1.8); assert.ok(lineSeconds('x'.repeat(84)) > lineSeconds('x'.repeat(40))); assert.equal(lineSeconds('x'.repeat(400)), 7);
});
test('one voice at a time, in order, with a pause between', () => {
  const g = make(); g.d.say(L('one', 'two')); g.run(GAP + 0.1); assert.equal(g.d.line.text, 'one'); g.run(1.85); assert.equal(g.d.line, null); g.run(GAP + 0.1); assert.equal(g.d.line.text, 'two'); g.run(3);
  assert.equal(g.d.busy, false); assert.deepEqual(g.log, ['one', 'voice one', '-', 'two', 'voice two', '-']);
});
test('drive lines are spread out', () => { const g = make(); g.d.say(L('one', 'two'), { first: 5, gap: 3 }); g.run(4.9); assert.equal(g.d.line, null); g.run(0.2); assert.equal(g.d.line.text, 'one'); g.run(1.9 + 2.8); assert.equal(g.d.line, null); g.run(0.4); assert.equal(g.d.line.text, 'two'); });
test('interrupt cuts in; drop leaves the line being said; stop leaves nothing', () => {
  const g = make(); g.d.say(L('a', 'b'), { tag: 'drive' }); g.d.say(L('c'), { tag: 'call' }); g.run(0.5); g.d.drop('drive'); assert.equal(g.d.line.text, 'a'); g.run(2.3); assert.equal(g.d.line.text, 'c');
  g.d.interrupt(L('now')); assert.ok(g.log.includes('hush')); g.run(0.5); assert.equal(g.d.line.text, 'now'); g.d.say(L('later')); g.d.stop(); g.run(5); assert.equal(g.d.line, null); assert.equal(g.log.at(-1), '-'); assert.ok(!g.log.includes('later'));
});
test('the pause menu: silent, and the line is there again afterwards', () => {
  const g = make(); g.d.say(L('hello')); g.run(1); g.d.hold(true); assert.deepEqual(g.log.slice(-2), ['hush', '-']); const n = g.log.length; g.run(30); assert.equal(g.log.length, n); g.d.hold(false); assert.deepEqual(g.log.slice(-2), ['hello', 'voice hello']); g.run(2); assert.equal(g.d.line, null);
});
test('main holds it with the menu, and the voice keeps the mute and ?novoice rules', () => {
  const read = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), main = read('main.js'), ch = read('game/chatter.js');
  assert.match(main, /onOpen\(\)[\s\S]{0,200}talk\?\.hold\(true\)/); assert.match(main, /onClose\(\)[\s\S]{0,200}talk\?\.hold\(false\)/); assert.match(ch, /story\(line[^\n]*this\.#speak\(/); assert.match(ch, /_novoice \|\| this\.audio\?\.muted/);
});
