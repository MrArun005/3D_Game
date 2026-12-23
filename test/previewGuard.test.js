import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { previewBlocked } from '../tools/preview-guard.mjs';

test('no hosting service builds a branch other than main', () => {
  assert.equal(previewBlocked({}), null, 'our own machines and GitHub build anything');
  assert.equal(previewBlocked({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }), null);
  assert.equal(previewBlocked({ VERCEL: '1', VERCEL_GIT_COMMIT_REF: 'main' }), null);
  assert.match(previewBlocked({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'review/x' }), /Cloudflare/);
  assert.match(previewBlocked({ VERCEL: '1', VERCEL_GIT_COMMIT_REF: 'main-2' }), /Vercel/);
  assert.match(previewBlocked({ WORKERS_CI: '1' }), /unknown/, 'an unnamed branch is refused');
  assert.equal(previewBlocked({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'x', PREVIEW_IS_PRIVATE: '1' }), null);
});
test('the build asks the guard, and Vercel is told not to start', () => {
  assert.match(readFileSync('vite.config.js', 'utf8'), /previewBlocked\(\)/);
  assert.deepEqual(JSON.parse(readFileSync('vercel.json', 'utf8')).git.deploymentEnabled, { main: true, '**': false });
});
