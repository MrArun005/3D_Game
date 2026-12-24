import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { previewBlocked } from '../tools/preview-guard.mjs';

test('no hosting service publishes by itself, main included', () => {
  assert.equal(previewBlocked({}), null, 'our own machines and GitHub build anything');
  assert.match(previewBlocked({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }), /Cloudflare.*owner/);
  assert.match(previewBlocked({ VERCEL: '1', VERCEL_GIT_COMMIT_REF: 'main' }), /Vercel.*owner/);
  assert.match(previewBlocked({ CF_PAGES: '1', CF_PAGES_BRANCH: 'main' }), /Cloudflare/);
  assert.match(previewBlocked({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'review/x' }), /Cloudflare/);
  assert.match(previewBlocked({ VERCEL: '1', VERCEL_GIT_COMMIT_REF: 'main-2' }), /Vercel/);
  assert.match(previewBlocked({ WORKERS_CI: '1' }), /unknown/, 'an unnamed branch is refused');
});
test('a private preview opens branches only', () => {
  const P = { PREVIEW_IS_PRIVATE: '1' };
  assert.equal(previewBlocked({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'x', ...P }), null);
  for (const e of [{ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }, { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main ' }, { WORKERS_CI: '1' }, { VERCEL: '1', VERCEL_GIT_COMMIT_REF: 'main' }, { VERCEL: '1', VERCEL_GIT_COMMIT_REF: 'x', VERCEL_ENV: 'production' }]) assert.ok(previewBlocked({ ...e, ...P }), JSON.stringify(e));
});
test('the build asks the guard, and Vercel is told not to start', () => {
  assert.match(readFileSync('vite.config.js', 'utf8'), /previewBlocked\(\)/);
  assert.equal(JSON.parse(readFileSync('vercel.json', 'utf8')).git.deploymentEnabled, false);
});
