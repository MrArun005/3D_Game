import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });


test('lines the open chat woke up fade again when it closes', async () => {
  const el = () => ({ style: {}, children: [], appendChild(c) { this.children.push(c); return c; }, removeChild(c) { this.children.splice(this.children.indexOf(c), 1); }, addEventListener() {}, focus() {}, blur() {}, get firstChild() { return this.children[0]; } });
  globalThis.document = { createElement: el, body: el() };
  let now = 0; mock.method(performance, 'now', () => now); mock.timers.enable({ apis: ['setTimeout'] });
  const tick = (ms) => { now += ms; mock.timers.tick(ms); };
  try {
    const { Chat } = await import('../src/ui/chat.js'), c = new Chat(), up = () => c.feed.children.map((r) => +r.style.opacity);
    c.post('SYSTEM', 'old'); tick(9000); assert.deepEqual(up(), [0]);
    c.open(); assert.deepEqual(up(), [1]); c.post('SYSTEM', 'new'); tick(1000); c.close(); assert.deepEqual(up(), [1, 1]);
    tick(2100); assert.deepEqual(up(), [0, 1], 'the old one first'); tick(5000); assert.deepEqual(up(), [0, 0]);
    c.open(); tick(20000); assert.deepEqual(up(), [1, 1], 'open: they stay');
  } finally { mock.timers.reset(); mock.restoreAll(); delete globalThis.document; }
});
