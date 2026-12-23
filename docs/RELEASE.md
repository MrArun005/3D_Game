# How the game is published

Nothing goes out by itself. A push to `main` runs the checks and stops there. Publishing is a separate step that asks the owner.
**Today no release is possible**, on purpose: eight of the fourteen gates need a check that is not built yet (list below), and
the settings here are not made. There is no override.

## What only the owner can set (once)

1. GitHub, this repository: Settings, Environments, `github-pages`. Tick "Required reviewers" and add yourself, nobody else.
   Untick "Allow administrators to bypass configured protection rules". Under "Deployment branches and tags" choose "Selected
   branches and tags" and add `main` only. Save. Do this first: it also holds the old workflow, which stays active until this branch is merged.
2. Cloudflare: Workers & Pages, `3d-game`, Settings, Builds: disconnect the repository.
3. Vercel: project `halstead-bay`, Settings, Git: disconnect the repository.
4. GitHub: Settings, Rules, Rulesets, new branch ruleset for `main`: active, nobody on the bypass list, require a pull request,
   require the checks `tests-0`, `tests-1`, `tests-2`, `build`, `play-webgl` and `play-webgpu`, block force pushes and deletion.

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

## The eight gates that have no complete check yet

They block, and that is not a fault: a gate opens when a job of its name in `ci.yml` succeeds (and, where marked, a person has signed).
Numbers such as 7-04 are findings, 7-P03 proposals and T6 tasks of the audit (`docs/audit/` on the audit branches).

| Gate | Job to add | What it needs | Found in, designed in | Task |
| --- | --- | --- | --- | --- |
| Performance | `performance`, a person | counts of ten scenes in CI; frame times from a person on real devices | 7-04, 7-P03 | T3 and T4 prepare it; the job: nobody yet |
| Pictures | `pictures` | approved reference pictures, a comparison, a frozen clock | 7-05, 7-P04 | nobody yet |
| Supported browsers | `browsers`, a person | the owner's list of browsers; the play check in Firefox and WebKit; a person on real Safari | 7-13, 7-P13, 7-P11 | nobody yet |
| Critical defects | `defects`, a person | labels P0 to P2 on GitHub, a question for open P0 issues | 7-13, 7-P14 | nobody yet |
| Missions | `missions` | each job played through in the built game by script | 7-08, 7-P07 | nobody yet |
| Saves | `saves` | a versioned save; saves of past releases loaded and compared | 7-07, 1-05, 7-P06 | T6 brings the version; the job: nobody yet |
| Memory | `memory` | twenty laps, the counters must level off | 7-06, 7-P05 | T2 mends the known leak; the job: nobody yet |
| Asset licences | `licences`, a person | every built file has a row in a ledger that says it may ship | 7-12, 7-P10 | T11 prepares it; the job: nobody yet |

"Controls on real phones" and "Played by a person" need no job, only a person's entry.

## Cloudflare and Vercel

The two sites are kept for now, but **no approved commit can reach them: that path does not exist yet**. Once this branch is on `main`
they stay on the last version they published, while GitHub Pages moves on. Disconnecting the repository (steps 2 and 3) does not take
them offline either. What they serve now includes `models/metro/train_ride.glb`, which THIRD_PARTY.md marks "do not ship".

If the owner wants them in step later: one more job each in `release.yml`, after the same check and the same approval, that uploads the
same tested files with that service's own tool. It needs an access key from the owner, stored in the environment `github-pages` so
that it cannot be read before the approval. Note that this build lacks `_headers`, which Cloudflare uses.

## How the play checks were proved

Measured on 2026-12-24 (IST), 4 cores, software renderer, faults planted in copies of the game. Not run on GitHub yet.

| Build | WebGL | WebGPU, alone |
| --- | --- | --- |
| Sound | passed, 220 and 231 s | passed, 328 and 337 s |
| Frame loop returns at once | failed: frames, draws, picture, car, traffic | failed: frames, picture |
| Nothing drawn | failed: draws, picture | failed: picture |
| Black picture | failed: picture | failed: picture |
| Error in every frame | failed: never starts | not tried |
| Traffic never updated | failed: traffic | not covered |
| Throttle dead | failed: car | not covered |

## Limits

- Somebody using the owner's GitHub account is the owner to GitHub, and can approve or change all this.
- Whoever may write to the repository can change these files or write a record. The ruleset (4) and reading the list before approving are what guard against it.
- GitHub's software graphics are not a real card: the play checks say nothing about frame rate or real drivers. They do not notice a
  camera or a display that stands still.
- `play-webgpu` checks that the game starts on WebGPU, advances frames and draws a picture without a GPU error. It does **not** drive: that
  is tested on WebGL only. When it shared a machine with other browsers it failed a sound build, so it has a job of its own. It is
  tried once; a red run is looked into, not repeated until it is green.
