# Check of review/01-release at 859e674

**Verdict: does not pass yet.** I found no way to publish without the owner's approval, once the owner's settings are made. But Arun's rule is stricter: a missing, failed or skipped result must block, with no override. In five ways a release gets as far as the approval button, or past it, with such a result behind it. All five have small repairs.

Today nothing can go out at all: eight gates have no job yet, and that does block.

Checked on 24 December 2026 (IST), on this machine only. No workflow, deployment or site was started or changed. A stand-in for GitHub answered the real `release-check.mjs`: **224 tries, 217 as wanted, 7 open** (`repro/release-attacks.mjs`). `npm test` on the branch: 1,201 of 1,201 pass.

## What must be repaired

| | Hole | Shown by | Repair |
|---|---|---|---|
| **R1** | **The list of gates can be emptied in the same change.** Only "fourteen entries, all different" is checked. With `"approval": true` on every entry, or `"jobs": ["build"]` on every entry and no person, the check says "Nothing stands in the way", with no jobs and no people's record at all | tries "LIST EDITED"; `release-check.mjs`, the test on `gates.length !== 14` and the line `!g.approval` | Hold ids, jobs and `person` in `release-check.mjs` itself, allow `approval` for that one id only, and compare. The unit test caught the `build` version, but only because its own list of jobs then held "build" fourteen times; pin the list there too |
| **R2** | **Red can be made green by trying again.** The check looks at the one run it is given. A CI run that failed twice and passed on attempt 3 is accepted, and so is a green run beside a red one of the same commit. `RELEASE.md` says a red run is "looked into, not repeated until it is green"; nothing holds anybody to it. One Pages run in this repository is already an attempt 3 | tries "RE-RUN" and "SECOND RUN" | Read all CI runs of the commit. Block if any is not a success or has `run_attempt` above 1. After a machine fault: a new commit |
| **R3** | **The answer goes stale while the run waits.** The gates are read before the owner is asked. The deploy job asks only "did the owner approve?". If a tester withdraws a pass, or the settings are loosened, in between, it still goes out. "Re-run failed jobs" also starts the deploy job without the gates | tries "AFTER THE CHECK": the only thing asked for is `approvals` | Run `release-check.mjs before` again in the deploy job, just before the approval check |
| **R4** | **A skipped test counts as passed.** `test.skip` on 8 of 9 tests in one file: exit 0, the job is green. Today 0 of 1,201 are skipped, but one is written to skip itself when a file is missing (`humanMotion.test.js:252`) | run with `ci.mjs tests` | `ci.mjs`: fail when skipped or todo is not 0, and when fewer tests ran than a number kept in the file |
| **R5** | **The play check passes a city without its people, buildings and props.** I deleted `models/humans`, `models/buildings` and `models/props` from the finished build: `PLAY PASS`, 251 s. Missing files answer 404 and nobody looks | planted fault, software renderer | Fail on any answer of 400 or more, and on `catalogue: no asset named` |

## Smaller, same branch
- **R6. The workflow test reads words, not meaning.** These still pass all 12 tests: the `play-webgl` job doing only `echo ok`; `if: ${{ false }}` on the release check; `; echo done` after it; a second publishing workflow with `"pages": write` in quotes. The old `pages.yml` is caught. Repair: compare `ci.yml` and `release.yml` with a stored fingerprint, so a change to them is always seen.
- **R7. Actions are pinned to moving tags** (`@v4`, `@v3`), also in the job that may publish. GitHub's own advice is the full commit id. `playwright` has an exact version but no checksum.
- **R8. One day to approve.** `upload-pages-artifact@v3` keeps its files one day by default. If the owner answers later, the deploy fails. It fails safely, but set `retention-days` or write it down.
- **R9. A record signed by a blank passes** (`by` and `what` a single space). Anybody who may write to the repository can write it; show the owner who wrote it.
- **R10. Old instructions still publish.** `CLAUDE.md:1427` says to deploy with `vercel --prod --yes`, `TASKS.md:95` says `npx wrangler deploy`. Take both out.

R1 and R6 cannot be closed completely: whoever may change `main` can change the check. The ruleset, and the owner reading the change, are the real lock. The repairs make such a change visible and stop accidents.

## What held
| Attack | Result |
|---|---|
| Each of the 14 jobs missing, failed, skipped, cancelled, timed out, neutral, stale, pending, renamed or listed twice | blocked, all |
| Each person's entry missing or "fail"; record missing, broken, or for another commit | blocked |
| Settings, run, jobs or record unreadable (403, 500, not JSON, empty) | blocked |
| CI run of another commit, another branch, a fork, or another workflow file with the same name | blocked |
| Release from a branch, or from a tag called `main` | blocked |
| An older commit asked for from today's `main` | blocked |
| No reviewer, a second reviewer, administrators may skip, any branch allowed | blocked |
| Nobody, somebody else, or a rejection in the approvals | blocked |
| Push to `main` | runs CI only; that has read rights and no publishing step |
| Fork | a fork's own runs publish to the fork. Its pull requests start no CI here, so they cannot meet the required checks |
| Build with Cloudflare (`WORKERS_CI`, `CF_PAGES`) or Vercel variables, `main` included | refused before anything is built |
| Sound build | both play checks passed: WebGL in 283 s, WebGPU in 364 s |

**Rights:** CI has read only. The release check has read only. Only the deploy job may write to Pages, and it holds no other secret. That is as small as it can be.

## Cloudflare and Vercel
- The guard sits in `vite.config.js`. **A build with another config file goes round it**: tried with Cloudflare's variables for `main`, it built in 7 s. Such a command can only come from the dashboard or from a change in the repository.
- By Vercel's page, the variable `VERCEL` says that system variables are exposed to the project. If that setting is off, the guard sees nothing. `"deploymentEnabled": false` still stops pushes; a build started by hand would not be stopped.
- `PREVIEW_IS_PRIVATE=1` trusts the owner's word and takes `main` for the only production branch. If Cloudflare's production branch were set to another name, that branch would be published.
- Uploading a finished folder from somebody's own computer (`wrangler deploy`, `vercel deploy --prebuilt`) runs no guard at all.

**So the guard is a second lock. Disconnecting the repository in both dashboards is the first.**

## The day this is merged
**Before: the owner, in this order**
1. GitHub, Environments, `github-pages`: the owner as only reviewer, no bypass for administrators, branch `main` only. "Prevent self-review" must stay **off** if the owner also starts the releases, or the owner cannot approve them. Until this is done the old workflow publishes every push to `main`.
2. Cloudflare: `3d-game`, Settings, Builds, Disconnect. Vercel: `halstead-bay`, Settings, Git, disconnect.
3. **Not yet the ruleset for `main`.** Required checks stay "pending" on a commit marked `[skip ci]`, and the review branches end in one, so this merge would be stuck. Set it straight after the merge. Later branches need one last commit without `[skip ci]`, which also wakes Cloudflare unless it is disconnected.

**The merge itself**

| Site | If the owner did steps 1 and 2 | If not |
|---|---|---|
| GitHub Pages | nothing is published. The merged commit has no `pages.yml`, so only CI starts. The site keeps today's version, a23e3a4 | the same |
| Cloudflare | no build. Keeps a23e3a4, train model included | a build starts and the guard stops it: a red mark on the commit, the site unchanged. Read from the code and Cloudflare's page, **not seen on the real service** |
| Vercel | no build. Keeps a23e3a4, train model included | `deploymentEnabled: false` stops it. The guard is behind that |

**After**
1. If the merge message contains `[skip ci]`, no CI runs on `main`. Start it by hand: Actions, CI, Run workflow.
2. The first run on GitHub is the first proof that the play checks work on its machines. Nobody has seen that yet.
3. No release is possible until the eight missing gates exist. **An urgent repair of the live game cannot go out either.** That is what "no exceptions" means, and the owner should know it before the merge.
4. The 29 public branch copies stay until Version URLs are switched off (`HOSTING.md`).

## Only Arun can do
Everything in "Before", the ruleset, Version URLs, taking down what the two services serve now, and pressing "Approve and deploy".

## Not checked
The settings themselves: this session may not read them. The real GitHub, Cloudflare and Vercel with this branch. The two artifact steps between runs. Whether GitHub gives the check's token every answer it asks for; if not, it blocks.
