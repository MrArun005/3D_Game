# Check of review/01-release

## Eighth round, at e68a9a9 (24 December 2026, IST)

**Verdict: PASS**, for this commit only, with one small mend advised. What the page says about each tool is right today.

**What is new.** The two lists written by hand are gone. The check works out from the files which tools a release and the tests use. A tool is quiet only if nothing leads to it.
A changed tool that the tests use, or one it does not know, now stands under the first line as "CHECKS CHANGED".

| Point | Result |
|---|---|
| Sorting today | 12 tools belong to a release, 22 to the tests, 171 are quiet. `repro/quiet-tools.mjs` finds none that a test runs among the quiet |
| 23 ways to connect a new tool (`repro/connect-tools.mjs`) | 17 are noticed, by the page or by a red test |
| Tries against the release check | 292 of 292, my 224 untouched |
| Tests | 1,271 pass (406 + 557 + 308), none skipped. The build passes |
| Play checks | not repeated: no game file changed since 762e681, where both passed |

**Only the difference 2343028..e68a9a9: is it stricter everywhere?** Yes, but for four small things. None carries weight in my earlier PASS.
- The same 23 ways at both commits: 10 noticed before, 17 now. One of the 10 is lost, see "Less strict 4". The mend below is needed in both; it did not come in with this change.
- All 2,633 files sorted by both: none that was loud became quiet. Eight tools that were quiet are loud now, and so is any tool it does not know.
- Less strict 1: a release tool that is **deleted** is now named under "CHECKS CHANGED", no longer under "RULES CHANGED". Still loud.
- Less strict 2: a new `.md` file in `tools/browser/` is quiet now. No check reads one.
- Less strict 3: a tool newly used by a test no longer turns a test red until somebody enters it in a list. The page names it as "CHECKS CHANGED" instead, then and at every later change. Before, later changes were quiet.
- Less strict 4: a tool started by a shell script. Before, a test turned red because of the unknown script. Now the script itself is loud ("CHECKS CHANGED"), but the tool it starts is called unused, and no test turns red. Before, the tool itself was called unused too.

**The mend: a comment in front of an import hides it**
`codeOf()` drops every line that begins with `/*` or `*`, also when code follows on the same line. So this plain import is not seen, and the page then says "nothing here uses" that tool:

    /* the lights */ import '../tools/quiet.mjs';

This is ordinary writing here: 105 lines of the files it reads begin with a comment and may hold code after it. None of them hides a tool today.
Drop a line only when nothing follows the comment. I measured the simplest safe form, dropping nothing when it looks for names: 11 more tools become loud, no more.

**The other ways not noticed.** A program started with its ending kept apart (`'tools/quiet.' + e`), a folder that is read and each file started, and a shell script that starts the tool (`.sh` files are not read).
Reading `.sh` files too closes the last. The rest are far-fetched.

**Why this is still a PASS.** Whoever connects a tool that way must change a test, which the page counts, or a file of the release, which it names in the first line.
Such a person could spoil the test itself just as well. No check on the page can replace reading the change.

---

## Seventh round, at 2343028 (24 December 2026, IST)

**Verdict: PASS**, for this commit only. It replaces the earlier verdicts. The open point of the sixth round is mended.

| Point | Result |
|---|---|
| Tools that the tests run | 18 are named on their own line: "Tools that the tests measure with: ... The tests are only as good as these." With my hidden fault the page now names `tools/inspect-world.mjs` |
| `tools/avatar/avatar.mjs`, `shapes.mjs` | part of the game itself, now a loud rule |
| Is the list kept right? | Yes. A new tool brought in by a test, by a test helper or by another measuring tool fails a test. `repro/quiet-tools.mjs` finds none left out |
| My seven ways to connect a tool to a release | five are noticed: `postinstall`, `index.html`, `postcss.config.js`, `new URL` without a dot, through `src/` |
| Tries against the release check | 291 of 291, my 224 untouched |
| Tests | 1,271 pass (406 + 557 + 308), none skipped. The build passes |
| Play checks | not repeated: since 762e681, where both passed, only the release check, its test, the test count and `RELEASE.md` changed |

**Two ways still not noticed.** A name put together from pieces, which `RELEASE.md` says. And `createRequire(import.meta.url)('./x.mjs')`, which session 7 counted as caught: only the plain form `require('./x.mjs')` is.
Both need a change in a file that is a rule, so the owner is warned when it happens. Later changes of that tool would be quiet. I accept this. Read the difference whenever the first line warns.

What the PASS rests on is unchanged, see the fifth round: the owner's settings, the ruleset for `main`, a first run on GitHub that somebody watches, and eight gates that do not exist yet.

---

## Sixth round, at 762e681 (24 December 2026, IST)

**Verdict: FAILS, on one point.** The approval page says "Tools and notes that no release uses" about 19 tools that do decide a release: the tests run them. Everything else holds.
The PASS below was for eeb9485 only.

**The fault, shown**
- `node repro/quiet-tools.mjs <checkout>` lists the 19, among them `tools/inspect-world.mjs`, `tools/sim/city.mjs`, `tools/sim/police.mjs` and `tools/robot.mjs`.
- I put the traffic lights back into the road (`districtWorld.js`). `inspect.test.js` failed, as it should: 1,267 lights in a road.
- Then I changed one line in `tools/inspect-world.mjs`, so that it reports them somewhere else. Both test files I ran, `inspect.test.js` and `releaseCheck.test.js`, pass, 30 of 30. The other tests I did not run with this fault.
- The page for that change reads: "The release rules are the same", "Tests: 1,270, as many as before", "Tools and notes that no release uses: tools/inspect-world.mjs". The owner is told not to look at the one file that hides the fault. (`repro/hidden-fault.patch`)

**What mends it**
1. Follow the imports of `test/*.test.js` as well. Give those tools their own line, for example "Tools that the tests run changed: ... They decide whether a test passes." It need not be a warning: test files are only counted too. It must not say the opposite.
2. Hold that group with a test, as `USED` is held.

**A smaller gap, worth closing at the same time**
The test "every tool that a release runs counts as a rule" follows only plain imports in `vite.config.js` and the workflows. I connected a new tool in seven other ways, and it noticed none:
an npm `postinstall`, a script in `index.html`, a new `postcss.config.js`, `new URL('x.mjs', ...)` without a dot, a name put together, `require`, and an import from `src/` that the bake step runs.
Six of the seven change a file that is a rule, so the owner is warned **that once**. Every later change of the tool itself is quiet. The seventh, through `src/`, is never loud.
Starting the test from `package.json`, `index.html` and every config file too, and following `src/`, closes four. The other three need a rule: a tool a release runs is imported by its plain name.

**Notes (`*.md`)**
No check reads one. Quiet is right for them. `docs/RELEASE.md` and `tools/browser/` stay loud. `CLAUDE.md` and `.agents/` steer the helpers that write code, not a release; they are named on the page.

**What holds**

| Point | Result |
|---|---|
| Fewer tests, a public file or test file gone, unreadable lists | a WARNING each, in session 7's attack script |
| Tries against the release check | 289 of 289, my 224 untouched |
| Tests | 1,270 pass (406 + 557 + 307), none skipped |
| Sound build | both play checks pass: WebGL 273 s, WebGPU 504 s, software renderer |

---

## Fifth round, at eeb9485 (24 December 2026, IST)

**Verdict: PASS.** The excuse list is gone, and both improvements are made. This verdict is for this commit only and replaces the earlier ones.

| Point | Result |
|---|---|
| `KNOWN_ABSENT` | Gone. I planted one name of a model that does not exist: the build fails and names it. The landmark entry is out; the public edition never used it |
| A file changed at the same size in `public/` and `dist` together | Now seen: the list holds a checksum for each file |
| First line of the approval page | Now names every changed file outside `src/`, `public/` and `docs/`, and counts changed tests. All eleven kinds I tried are said |
| Test without a body | Still easy to fool, and now called a help, not a check. That is right |
| Tries against the release check | 282 of 282, my 224 untouched |
| Tests | 1,245 pass (398 + 556 + 291), none skipped |
| Sound build | both play checks pass: WebGL 283 s, WebGPU 490 s, software renderer |

**What the PASS rests on, unchanged**
- The owner's settings (`DASHBOARDS.md`) and the ruleset for `main`. Whoever may write can otherwise change the check.
- Nothing of this has run on GitHub yet. Watch the first run: the packing step, the play checks, and whether the check may read the settings.
- No release is possible until the eight missing gates exist.
- A test that ends the program early can hide the tests after it, if somebody then copies the lower number into `COUNT`. Read any change of that number.

---

## Fourth round, at 84e9811 (24 December 2026, IST)

**Verdict: one thing fails, the list of excused faults (`KNOWN_ABSENT`).** Everything else I was asked to look at holds. The merge of batch 1 broke none of the repairs that held before. This version replaces 813a3ed.

### Fails: `KNOWN_ABSENT` is a way round the gate
The build finds a model that the code names and that exists nowhere, prints "KNOWN FAULT" and stays green. It excuses exactly one path, and the line stands in a file the approval page watches. But it is a place where a found fault is turned into a pass, and the next one needs one more line. Arun's rule is "no exceptions".
- The public edition never asks for this model: it builds no landmarks at all (`main.js:1850`, `HOSTED`). So no player of the public game meets it. It is missing in the full development edition only.
- **Repair:** mend or remove the entry in `landmarks.js:128`, then delete `KNOWN_ABSENT` and the line that prints it. Any absent file then fails.

### Asked, and the answers
| Question | Answer |
|---|---|
| R4: tests judged by the runner's own events | **Holds.** Skipped, put off, `only`, empty groups at any depth, a file without tests: all 10 forms fail |
| Is the text search for a test without a body easy to fool? | **Yes.** It finds `test('a')`, but not a name from a variable, `undefined` as the body, a comment after the name, or `() => {}`. It also takes `/x/.test('abc')` for one. No tool can tell whether a test proves anything, so treat it as a help against forgetting. The exact number of tests is what makes a new test visible |
| R5: my build with 320 files taken out | **Fails at once** |
| R5: a file lost from `public/` and `dist` together | **Seen**, by `public-files.txt` |
| R5: changed, but the same size | In `dist` only: seen. **In `public/` and `dist` together: not seen.** All bytes of the people's model set to zero, and the build check finds nothing. The play check does catch that one (second round), but not a file the drive never uses. Put a checksum beside the size in the list |
| Date of a signature | **Holds.** From one day before the commit to one day after today; anything else is refused |
| First line of the approval page | **Holds for the files it knows.** It says "the same" when any of these is added or changed: `.npmrc`, `.env`, `.env.production`, `postcss.config.js` (all can change the build, none exists today), `index.html`, a new helper in `tools/`, and every test but two. Add the first four and all of `tools/*.mjs`. For tests, one more line: "n test files changed" |
| Gaps in the run numbers | **Shown**, one or several. A deleted newest run leaves none; known and written down |
| Did batch 1 break anything? | No. 282 of 282 tries (my 224 untouched), 1,242 tests (398 + 553 + 291), none skipped. Sound build: WebGL 277 s, WebGPU 456 s |

The checksum and the longer list of watched files are improvements, not conditions. Script: `repro/release-round4.mjs`.

---

## Third round, at 813a3ed (24 December 2026, IST)

**Verdict: PASS.** R4 and R5 are closed, and the eight others still hold. I know of no way to publish without the owner's approval. No gate that is missing, failed, skipped, pending or unreadable gets through, as long as the check itself is not changed.

This is about the code. It rests on the owner's settings (`DASHBOARDS.md`), and nothing of it has run on GitHub yet. No release is possible until the eight missing gates exist.

| What I tried | Result |
|---|---|
| All tries against the release check. Session 7 changed the stand-in once more (the day of the commit) and added two; my 224 are untouched | 273 of 273 |
| Groups of tests switched off: `describe.skip`, `skip: true`, `describe.todo`, a group inside a group, a reason and odd signs in the name; a test without a body | all fail |
| The build with 320 files taken out, which passed last time | fails at once and names files |
| 16 other faults in the build (`repro/build-attacks.mjs`): phone controls, helper scripts, a detail model, the garage, a changed byte in a model or script, an extra file, the "do not ship" train put back | 15 caught. One changed byte in the texture decoder, at the same length, is not; harmless |
| Two folders deleted from `public/` itself. The build then agrees with it and passes | four unit tests go red |
| Sound build | WebGL 267 s, WebGPU 408 s, both pass |
| Tests | 1,217 pass (398 + 552 + 267), none skipped |

**What remains, all known**
- Whoever may write to the repository can change the check, or delete a red run. The ruleset for `main` and the owner reading the change are the lock.
- The number of tests is now exact. Two branches that both add tests will clash there when merged, and the right number must be put in by hand. That is the price, not a fault.
- To see on the first real run: the packing step, the play checks on GitHub's machines, and whether the check's token may read the settings. If it may not, releases are blocked, not let through.

---

## Second round, at de4b542 (24 December 2026, IST)

**Verdict: nearly. Eight of the ten repairs hold. Two (R4 and R5) still let a skipped or missing thing through.** Both are small. I again found no way to publish without the owner's approval.

Session 7's copy of my script changes only the stand-in, not my 224 tries or what I expect of them: I compared the two line by line. It gives **271 of 271** here too. All three parts of `npm test` pass (398 + 552 + 266 = 1,216, none skipped). The sound build passes: WebGL in 280 s, WebGPU in 366 s. New attacks: `repro/release-round2.mjs`.

### Still open: repair before the merge
| | Hole | Shown by | Repair |
|---|---|---|---|
| **R4** | **A whole group of tests switched off with `describe.skip` is not counted.** Eight failing tests in such a group: the job is green and says "skipped 0". Node reports the group, not its tests. The floor sees it only while it is exactly equal to the number of tests, so it stops helping once tests are added and it is not raised | `ci.mjs tests 2 3`, exit 0 | Make the number exact (`===`), and fail on any `# SKIP` or `# TODO` in the report itself |
| **R5** | **320 of the build's 778 files can be gone, and it passes.** I took out everything the short drive does not ask for and the lists do not name: 178 of 240 MB, with the phone controls (`assets/kit-*.js`), the garage's cars, facades and 164 level-of-detail models. `PLAY PASS`, 275 s. `missing()` says it covers everything in `manifest.json`, but reads only `url`, not `lods` (192 files). `RELEASE.md` admits part of this under "Limits"; the phone controls and `lods` are not mentioned | planted fault, software renderer | At the end of `ci.mjs build`: every file in `public/`, except those taken out on purpose, must be in `dist` with the same size; so must every script the built code names. Add `lods` to `missing()` |

### The lead's five questions
| Question | Answer |
|---|---|
| The list and its held copy changed together | **The release check lets it through**: every gate pointed at `build`, nobody signing, no record, one green job, and it finds nothing against it. The unit test holds a third copy and goes red (3 of 15 fail), but in that bent list the `tests` job no longer counts. What would stop it is the ruleset for `main`, which requires `tests-0` to `tests-2`, and the owner reading the change. A fourth copy would not help |
| A red run deleted | **Not noticed**: GitHub then no longer lists it. Anybody who may write can delete a run. It leaves a gap in the run numbers, so the check could show the owner any missing number since the last release. Written down as a limit in `RELEASE.md`. From the code, not tried |
| Two release runs at once | One waits for the other (`concurrency: release`), and each needs its own approval. A third one replaces the one in the queue. From GitHub's rules, not tried |
| A result that turns bad between the second reading and publishing | Still goes out. The gap is the few seconds between two steps of one job, and cannot be closed from inside. Harmless in practice: put the older version back if it ever happens |
| A missing file that neither list names: can the build's own file list close it? | **No.** `offline.json` is written from the finished `dist`, so a lost file is lost from the list too. `public/` can: today 739 of its 745 files are in `dist` at the same size, and the six others are exactly the ones taken out on purpose. That comparison costs nothing and closes R5 for all of them. The 39 files the build makes itself need the check of script names |

A pinned id that is not what its comment says: checked, all five are right (R7).

### Smaller, may follow
- **A test without a body passes** (`test('an idea')`), and counts towards the floor.
- **A signature may be older than the commit.** `2020-01-01` passes, and so does one letter as name and words. Require a day not before the commit's.
- **Without the fingerprint, `workflowProblems()` misses eleven of eleven new tricks**, such as a shell that does nothing, `NODE_OPTIONS`, a right to publish, or a release started by a push. The fingerprint sees all eleven, so nothing gets through today. But the comment that the rest "still holds when somebody renews it without looking" promises too much. Correct the comment, or compare the parsed file.
- **The guard for Cloudflare still does not see a build with another config file.** Known; disconnecting is the lock.

### Now closed
| | How I tried it |
|---|---|
| R1 gate list | emptied, bent, reordered, one person or job less: blocked |
| R2 repeated runs | attempt 2 or 3, a red or unfinished run beside a green one, on any branch: blocked. GitHub's real list of runs has the form the check expects (asked read-only) |
| R3 stale answer | record withdrawn, settings loosened, job turned red, run started again after approval: blocked |
| R4, single tests | skipped, put off, stopped or missing: fails |
| R5, what the drive asks for | people's files filled with zeros, buildings replaced by a web page, level-of-detail files gone: fails and names the file |
| R6 workflows | any change blocks, by the fingerprint |
| R7 versions | all five ids are the ones GitHub gives for the versions written beside them; the browser driver's two checksums match npm's |
| R8, R9, R10 | 30 days; blanks refused and the writer shown; the old deploy commands are gone |

### Not checked
The new packing step (`tar` and `upload-artifact`) on GitHub. I read it against the official action: same command, same file name. And everything under "Not checked" below.

---

## First round, at 859e674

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
