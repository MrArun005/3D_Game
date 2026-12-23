# How the game is published

Nothing goes out by itself. A push to `main` runs the checks and stops there. Publishing is a separate step that asks the owner.
**Today no release is possible**, on purpose: nine of the fourteen gates need a check that is not built yet (list below), and
the settings here are not made. There is no override.

## What only the owner can set (once)

1. GitHub, this repository: Settings, Environments, `github-pages`. Tick "Required reviewers" and add yourself, nobody else.
   Untick "Allow administrators to bypass configured protection rules". Under "Deployment branches and tags" choose "Selected
   branches and tags" and add `main` only. Save. Do this first: it also holds the old workflow, which stays active until this branch is merged.
2. Cloudflare: Workers & Pages, `3d-game`, Settings, Builds: disconnect the repository.
3. Vercel: project `halstead-bay`, Settings, Git: disconnect the repository.
4. GitHub: Settings, Rules, Rulesets, new branch ruleset for `main`: active, nobody on the bypass list, require a pull request,
   require the checks `tests-0`, `tests-1`, `tests-2`, `build` and `play-webgl`, block force pushes and deletion.

Menu names may differ a little. Until 2 and 3 are done the repository refuses on its own: `vercel.json` tells Vercel not to start, and
the build stops at both services (`tools/preview-guard.mjs`). What is already online there stays online until it is removed there.
Until 1 is done `tools/release-check.mjs` refuses every release.

## Releasing

1. Actions, CI: the run for the commit on `main` is green. Its number is the last part of its address.
2. People have tried this commit. What they found is in `<commit>.json` on the branch `release-records`:
   `{ "commit": "<full id>", "gates": { "phones": { "result": "pass", "by": "name", "date": "2026-12-24", "what": "iPhone 15, Safari, 20 minutes" } } }`,
   one entry for each gate with `"person": true` in `.github/release-gates.json`.
3. Actions, Release, Run workflow on `main`, with the full commit id and the CI number. It lists every reason against, or waits for you.
4. The owner opens the run, "Review deployments", "Approve and deploy". The files published are the ones CI built and tested.

## Checking a branch

- Your own machine: `npm ci`, `npm install --no-save playwright@1.63.0`, `npx playwright install chromium`, then `node tools/ci.mjs`.
  Same script as CI; publishes nothing. `node tools/ci.mjs play` alone tests what is in `dist`.
- GitHub: every push runs CI, unless the newest commit says `[skip ci]`. That note stops GitHub's checks as well as Cloudflare's build.
  Then start it by hand: Actions, CI, Run workflow, choose the branch. GitHub offers that only once `ci.yml` is on `main`; until
  then the local command is the way.
- Do not start "Deploy to GitHub Pages" by hand on any branch: that is the old workflow, and it publishes.

## Not built yet, so blocking

Performance, pictures, WebGPU in the played game, other browsers, critical defects, missions, saves, memory, licences. Each has its job
name in `.github/release-gates.json`; adding a job of that name to `ci.yml` is what opens it.

## Limits

- Somebody using the owner's GitHub account is the owner to GitHub, and can approve or change all this.
- Whoever may write to the repository can change these files or write a record. The ruleset (4) and reading the list before approving are what guard against it.
- GitHub's software graphics are not a real card: the play check says nothing about frame rate or real drivers.
