/* The Kenney kit buildings load only the kits a district builds with
   (2026-09-23), and every file they ask for ships. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import fs from 'node:fs';
import { kitsInUse, loadKitBuildings } from '../src/world/kitBuildings.js';

test('kitsInUse: the kits with a share above zero', () => {
  assert.deepEqual(kitsInUse(), ['suburban', 'industrial']);
  assert.deepEqual(kitsInUse({ A: ['industrial', 0.1], B: ['suburban', 0] }), ['industrial'], 'a zero share loads nothing');
});

test('loadKitBuildings requests the two kits, and every file ships', async () => {
  const urls = [];
  const was = GLTFLoader.prototype.load;
  GLTFLoader.prototype.load = function (url, _l, _p, onError) { urls.push(url); onError(new Error('offline (test)')); };
  const warn = console.warn, info = console.info; console.warn = () => {}; console.info = () => {};
  try { await loadKitBuildings({}); } finally { GLTFLoader.prototype.load = was; console.warn = warn; console.info = info; }
  for (const u of urls) assert.ok(fs.existsSync('public' + u), u);
  assert.equal(urls.filter((u) => u.includes('/suburban/')).length, 21);
  assert.equal(urls.filter((u) => u.includes('/industrial/')).length, 20);
});
