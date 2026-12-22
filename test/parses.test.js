import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { transformSync } from 'esbuild';

/* Nothing under test imports main.js, so a syntax error in it passed the whole
   suite and only broke the build (2026-12-22). Every source file must parse. */
test('every file under src parses', () => {
  const files = fs.readdirSync('src', { recursive: true }).map(String).filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 50);
  for (const f of files) assert.doesNotThrow(() => transformSync(fs.readFileSync(`src/${f}`, 'utf8'), { loader: 'js', logLevel: 'silent' }), `src/${f}`);
});
