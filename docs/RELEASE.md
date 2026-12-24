# How the game is published

Nothing goes out by itself. A push to `main` runs the checks and stops there. Publishing is a separate step that asks the owner.
**Today no release is possible**, on purpose: eight of the fourteen gates need a check that is not built yet (list below), and
the settings here are not made. There is no override.

## What only the owner can set (once)

1. GitHub, this repository: Settings, Environments, `github-pages`. Tick "Required reviewers" and add yourself, nobody else.
   Leave "Prevent self-review" off if you also start the releases, or you cannot approve them.
   Untick "Allow administrators to bypass configured protection rules". Under "Deployment branches and tags" choose "Selected
   branches and tags" and add `main` only. Save. Do this first: it also holds the old workflow, which stays active until this branch is merged.
2. Cloudflare: Workers & Pages, `3d-game`, Settings, Builds: disconnect the repository.
3. Vercel: project `halstead-bay`, Settings, Git: disconnect the repository.
4. **Straight after this branch is merged, not before** (see "The day this is merged"). GitHub: Settings, Rules, Rulesets, new branch ruleset for `main`: active, nobody on the bypass list, require a pull request,
   require the checks `tests-0`, `tests-1`, `tests-2`, `build`, `play-webgl` and `play-webgpu`, block force pushes and deletion.

Menu names may differ a little. Until 2 and 3 are done the repository refuses on its own: `vercel.json` tells Vercel not to start, and
the build stops at both services (`tools/preview-guard.mjs`). What is already online there stays online until it is removed there.
Until 1 is done `tools/release-check.mjs` refuses every release.

## The day this is merged

In this order (found by session 8, `docs/audit/8-tools-docs-licences/check-01-release.md` on its audit branch):

1. Before, the owner: step 1 above. Until then the old workflow publishes every push to `main`.
2. Before, the owner: steps 2 and 3, both services disconnected. Otherwise Cloudflare starts a build. The guard stops it, but nobody has seen that on the real service.
3. The merge. Nothing is published: GitHub Pages, Cloudflare and Vercel keep the version they have.
4. After, the owner: step 4, the ruleset. Earlier it would hold this very merge: its required checks stay "pending" on a commit marked `[skip ci]`.
   Later branches need a last commit without that note.
5. After: if the merge message says `[skip ci]`, start CI by hand (Actions, CI, Run workflow, `main`). That is the first proof that the play checks work on GitHub's machines.

From then on nothing goes out until the eight missing gates exist, **an urgent repair of the live game included**. The owner should know that before the merge.

## Releasing

1. Actions, CI: the first run for the commit is green, on `main`. Its number is the last part of its address. **The first answer counts**: if any CI run
   of this commit, on any branch, was red, cancelled or repeated ("Re-run jobs"), this commit is not published, even if a later run is green.
2. People have tried this commit. What they found is in `<commit>.json` on the branch `release-records`:
   `{ "commit": "<full id>", "gates": { "phones": { "result": "pass", "by": "name", "date": "2026-12-24", "what": "iPhone 15, Safari, 20 minutes" } } }`,
   one entry for each gate with `"person": true` in `.github/release-gates.json`. Name, day and words must be real; a blank is no signature, nor is a day before the commit.
3. Actions, Release, Run workflow on `main`, with the full commit id and the CI number. It lists every reason against, or waits for you.
   The page of the run then shows, for you to read **before you approve**: in its first line whether the **rules** changed since the last release, and which: what a release runs,
   and everything else outside `src/`, `public/`, `docs/` and `test/`. This warning should be rare. Then, quietly, what ordinary work changed: the number of tests, the public
   files, test files, and tools and notes that nothing here uses. Right under the first line stands **CHECKS CHANGED** when a tool that decides whether tests
   pass was changed: a fault can hide in one of those while every test passes, so ask what changed. That becomes a warning when there are fewer tests, or a public file or a test file is gone; whether a CI run was deleted; who signed for what; and which account wrote the record. A warning there does not block, you decide.
4. The owner opens the run, "Review deployments", "Approve and deploy". The files published are the ones CI built and tested.
   After your approval, right before publishing, everything is read once more. If a tester has taken a pass back or a setting was loosened meanwhile, nothing goes out.

A release run cannot be repeated ("Re-run failed jobs" is refused): start a new one and approve that. CI's files are kept for 30 days, and so is a waiting release.

### When a check fails without a fault in the game

A machine broke down, or a check is flaky. There is no button for it, because that button would be an override:

1. Look at why it failed and write it down.
2. Mend the check if it is the check. Then make a **new commit** that says what happened. It gets its own first run, its own people's record and its own approval.
3. A second red for the same reason means the check or the game is broken: mend it, do not try again.

## Checking a branch

- Your own machine: `npm ci`, `npm ci --ignore-scripts --prefix tools/browser`, `node tools/browser/node_modules/playwright/cli.js install chromium`, then `node tools/ci.mjs`.
  Same script as CI; publishes nothing. `node tools/ci.mjs play` alone tests what is in `dist`.
- GitHub: every push runs CI, unless the newest commit says `[skip ci]`. That note stops GitHub's checks as well as Cloudflare's build.
  Then start it by hand: Actions, CI, Run workflow, choose the branch. GitHub offers that only once `ci.yml` is on `main`; until
  then the local command is the way.
- Do not start "Deploy to GitHub Pages" by hand on any branch: that is the old workflow, and it publishes.

## Changing the checks themselves

- The fourteen gates stand in `.github/release-gates.json` **and** in `tools/release-check.mjs` (`GATES`), with their jobs, who signs, and the owner's name (`OWNER`).
  If the two differ, nothing goes out. A new gate job is added in both, and written out once more in `test/releaseCheck.test.js`.
- `ci.yml` and `release.yml` are fingerprinted (`PRINTS`), and their jobs and commands are listed there too. After an agreed change: `sha256sum .github/workflows/*.yml`,
  put the new values and the new commands in. Actions are held to full commit ids, never to a tag.
- Skipped and postponed tests fail the job, whole groups included. A test that is only a name is mostly noticed too, but that is a help, not a check. The number of tests must be exactly what `tools/test-count.json` says (three parts, and all):
  **every branch that adds or removes tests puts the new numbers there**, the failure names them. A lower number only for a test removed on purpose.
- Which tools a release runs and which the tests measure with is worked out anew from the files of the very commit (`toolsOf` in `tools/release-check.mjs`): a tool is
  quiet only when nothing leads to it and nothing that counts names it. A test forbids what could not be followed: npm scripts that run by themselves,
  new settings files, a second script in `index.html`, the game taking more from `tools/`, `require`, and script names put together from pieces.
- `public/` must be exactly what `tools/public-files.txt` lists (checksum, size, name), and the build exactly `public/` without the six files of `LEFT_OUT` (`tools/build-check.mjs`, with the reasons),
  plus what Vite and the two bake steps make. A missing, changed or extra file fails the build job and both play jobs. So does a file the code names and nobody has (build job): there is no list of excuses. After changing `public/`:
  `node tools/build-check.mjs --list`, and read the difference before you commit it.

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

Measured on 2026-12-24 (IST), 4 cores, software renderer, faults planted in copies of the game. Not run on GitHub yet. The first table was
measured before the check for missing files was added.

| Build | WebGL | WebGPU, alone |
| --- | --- | --- |
| Sound | passed, 220 and 231 s | passed, 328 and 337 s |
| Frame loop returns at once | failed: frames, draws, picture, car, traffic | failed: frames, picture |
| Nothing drawn | failed: draws, picture | failed: picture |
| Black picture | failed: picture | failed: picture |
| Error in every frame | failed: never starts | not tried |
| Traffic never updated | failed: traffic | not covered |
| Throttle dead | failed: car | not covered |

Missing files, tried on WebGL (the same rule holds for both). Before this check existed, a build without people, buildings or props passed:

| Taken out of the build, or spoilt | Result |
| --- | --- |
| `models/humans`; `models/vendor` | failed: 404, the file is named |
| `models/buildings`; `models/props`; `models/vegetation` | failed before the browser started: listed in `manifest.json`, not there |
| every prop cut off after 200 bytes | failed: the game says which could not be read |
| 60 props missing from `manifest.json` | failed: "no asset named ..." |

## Limits

- **The lock is the ruleset for `main`, together with your reading of the first line on the release page.** Somebody who may write to the repository can change a rule and
  the copy held against it in one go, and no check inside the same files can stop that. The page only tells you that it happened.
- A deleted CI run leaves a hole in the run numbers. The page shows it, for the newest 100 runs, but not which commit it was for, so it does not block.
- Somebody using the owner's GitHub account is the owner to GitHub, and can approve or change all this.
- Whoever may write to the repository can change these files, the held copies included, write a record, or delete a red run. The copies make a change visible, not impossible. The ruleset (4) and reading the list before approving are what guard against it.
- Two ways to start a tool stay unseen by CHECKS CHANGED: a test that spawns it by a name whose ending is kept apart (`'tools/x.' + e`), and one that reads a folder and spawns what it finds.
- GitHub's software graphics are not a real card: the play checks say nothing about frame rate or real drivers. They do not notice a
  camera or a display that stands still.
- `play-webgpu` checks that the game starts on WebGPU, advances frames and draws a picture without a GPU error. It does **not** drive: that
  is tested on WebGL only. When it shared a machine with other browsers it failed a sound build, so it has a job of its own. It is
  tried once; a red run is looked into, not repeated until it is green.
