/** Why a hosting service may not build this branch, or null. A build of any branch but main ends on a public address
 *  (Cloudflare Workers Builds, Vercel), and the owner allows previews only behind a login (2026-12-24). Once a service's
 *  previews ask for one, set PREVIEW_IS_PRIVATE=1 in that service's own build settings. Variables: each service's documentation. */
export function previewBlocked(env = process.env) {
  const host = env.WORKERS_CI ? 'Cloudflare' : env.VERCEL ? 'Vercel' : null;
  if (!host || env.PREVIEW_IS_PRIVATE === '1') return null;
  const branch = (host === 'Cloudflare' ? env.WORKERS_CI_BRANCH : env.VERCEL_GIT_COMMIT_REF) || '(unknown)';
  return branch === 'main' ? null : `${host} may not publish the branch ${branch}: previews must be private (tools/preview-guard.mjs).`;
}
