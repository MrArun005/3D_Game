/** Why a hosting service may not build this, or null. Cloudflare (Workers Builds, Pages) and Vercel publish whatever they build, main
 *  included, without tests and without asking the owner; a release goes through .github/workflows/release.yml only (docs/RELEASE.md).
 *  A branch other than main may be built once that service's previews ask for a login: set PREVIEW_IS_PRIVATE=1 in its own build
 *  settings. That never opens main. Variables: each service's documentation. */
export function previewBlocked(env = process.env) {
  const host = env.WORKERS_CI || env.CF_PAGES ? 'Cloudflare' : env.VERCEL ? 'Vercel' : null;
  if (!host) return null;
  const branch = (env.WORKERS_CI ? env.WORKERS_CI_BRANCH : env.CF_PAGES ? env.CF_PAGES_BRANCH : env.VERCEL_GIT_COMMIT_REF)?.trim() || '(unknown)';
  const production = branch === 'main' || branch === '(unknown)' || env.VERCEL_ENV === 'production';
  if (env.PREVIEW_IS_PRIVATE === '1' && !production) return null;
  return `${host} may not publish the branch ${branch}: ${production ? 'a release needs the owner (docs/RELEASE.md)' : 'previews must be private (tools/preview-guard.mjs)'}.`;
}
