# 7-tests: tests, CI and the release gates

Audited: main a23e3a4. 173 files, all read whole: 168 test files, the workflow, package.json, three issue forms.
Findings: 24 (9 P0, 5 P1, 10 P2). Machine: 4 cores, node 22, no GPU, so no frame rate here is a player's.
Labels: draws, triangles, textures, bytes, tests and lines are `counted`; boot, picture and memory figures come from a
`software renderer`; nothing is from a `real GPU`; guesses say `estimate`. Proposals: `proposals.json`; the gates one by one,
the workflow draft and the owner's clicks: `GATES.md`. To repeat the
experiments: `repro/` (faults planted, coverage, picture and memory probes).

## How it works

`npm test` runs every `test/*.test.js` in node, with no browser. Many tests build the real city or real traffic
in node (`tools/sim`, `tools/inspect-world`). The one workflow, on every push to `main`, runs the tests, makes the
hosted build and publishes it to GitHub Pages. The run list shows 27 runs, 26 published.

| Suite, two full runs | Tests | Passed | Time, run 1 / run 2 |
| --- | --- | --- | --- |
| Part 0 | 440 | 440 / 440 | 97 / 99 s |
| Part 1 | 326 | 326 / 326 | 64 / 66 s |
| Part 2 | 407 | 407 / 407 | 175 / 174 s |
| All, side by side | 1,173 | all, both times | about 3 minutes |

None failed, was skipped or changed between the runs. Two runs cannot rule out a rare failure (7-20).

## What the tests prove

- **Good:** the game's parts. Driving, police, water edges, railway, people, story script, shops and buildings are
  tested by behaviour. Of 7 faults planted in rules of play (brakes, arrest, running, robbery, water, lights,
  stars), all 7 were caught; water only by `waterEdge`, not by `district`, `swim` or `spans`.
- **Not proved:** that the game works. No test runs `main.js` (4,310 lines), which joins the parts. With
  `frameBody` throwing at once, or nothing ever drawn, the tests stay green (7-02).
- **Text only:** 10 files (13 tests) read `main.js` as text; 23 files read some source text. Two harmless edits
  turned them red (7-09).
- **Cannot fail, or not for the reason in the title:** 7-15, 7-17, 7-18, 7-19.
- **Limits:** several were raised to fit, each with a written reason: Tokyo building
  1,600 to 2,200 to 2,400 triangles, Regent Street 520k to 580k and 62k to 70k, locked front wheels 15% to 30%.
- **Coverage:** 246 of 280 source files are loaded; 74.0% of lines overall, counting the 34 others as zero.
  Largest never loaded: main, phone, water, port, metro, billboards, multiplayer, sky (7-14).

## Release gates (directive section 12)

| Gate | State | What is there, what is missing |
| --- | --- | --- |
| Automated tests pass | partial | Runs before publishing; not on branches; skips the joining code |
| Production build succeeds | exists | Built in 10 s here; CI stops if it fails |
| Performance regression | absent | 7-04 |
| Visual regression | absent | 7-05; shown to be possible |
| WebGPU and WebGL fallback | partial | Two tools exist, not in CI, and both pass a game whose frame loop does nothing (7-03) |
| Supported browsers | absent | No list, no runs (7-13) |
| Mobile on real devices | absent | No record (7-13) |
| No critical defects | absent | No list a release could check (7-13) |
| No broken missions | partial | Script yes, game no (7-08) |
| No corrupted saves | partial | Money, cars, story yes; guns, tuning, houses no (7-07) |
| No progressive memory leaks | absent | 7-06 |
| Asset licences | absent | A hand-written `rm` line (7-12) |
| Human gameplay testing | absent | No record (7-13) |
| Owner's approval | absent | Every push to main publishes, in three places (7-01) |

## Designs for what is missing

**1. Holding a release (first, S).** Two workflows.
- `ci.yml`: every push and pull request, read rights only. Jobs: tests in three parts; hosted build kept as an
  artifact; browser jobs on that artifact; one last job `gates` that is red if any other failed, was skipped or
  was cancelled (`if: always()` and a check of each result).
- `release.yml`: started by hand with a commit. It checks that `gates` is green for that commit and that the
  people's results are there, then deploys the same artifact, not a new build. The deploy job names the environment.
- Settings only the owner can make: Settings, Environments, `github-pages`: required reviewer = the owner; turn
  off "Allow administrators to bypass"; allow only `main`. Settings, Branches: protect `main`, require `gates`
  and a pull request, no bypass. GitHub offers required reviewers free of charge on public repositories, and
  this one is public; if it is made private, that needs a paid plan.
- Before that: Cloudflare and Vercel publish by themselves, past any GitHub approval. Switch both off (`GATES.md`, step 0).
- One gap: a session that works with the owner's own GitHub account counts as the owner. "Prevent self-review"
  closes it only if someone else starts the release. So sessions should never be given approval rights.

**2. Performance scenes (M).** `tools/gate-perf.mjs`, hosted build, WebGL in software, seeded, virtual clock.
- Ten scenes: spawn by day and night, scramble at 22:00, Regent Street, viaduct with both trains, train ride, the
  Sands, Fort Halstead, five-star chase, rain at night; on Low and Balanced.
- Red over 1,400 draws, 4.0M triangles, 512 MB of textures or 25 MB of download, or 3% over the stored baseline.
  Draws must include bundled ones (`photo.line()`).
- Counts were identical in two runs here. Frame times are not usable from CI: `?bench` on a named reference
  machine writes p50, p95, p99 and 1% low to a file that `release.yml` reads.

**3. Visual regression (M).** `tools/gate-visual.mjs`, on the same runs.
- 12 presets of `game/photo.js` at 640x360 on Low, WebGL, one pinned Chromium and one container image.
- Kept stable by: seeded `Math.random` from page start, the virtual clock of `record-virtual.mjs`, fixed hour, no
  rain, streaming finished, 16 steps, title card and HUD hidden, traffic and crowd off (scenes with people apart).
- Limit: 0.5% of pixels off by more than 24 levels, and no cell of the 12x8 grid over 5%. Measured between two
  runs: 0.17%. The limit is an `estimate`: set it from ten runs, and prove it by planting faults.
- On red: old, new and difference pictures as an artifact. Only the owner accepts a new reference.
- About 1.5 to 3 minutes a picture: split over jobs, three on each push, all before a release.

**4. Saves (M).** `test/saves/<release>.json`: whole `localStorage` from each past release, plus broken, empty and
full storage. One test loads each through the real constructors and compares money, jobs, cars, look, tuning,
guns, story, houses, settings. All 28 or so keys in one table with a version; a key in `src` but not in it is red.

**5. Missions (L).** `tools/gate-missions.mjs` in the browser: for each job warp to 30 m before a target, do the
rest with real keys, wait for the step to change, then check pay, `hb.story` and the next offer; also arrest,
death and reload half way. Three jobs on each push, all of them before a release.

**6. Long session (M).** `tools/gate-memory.mjs`: 20 laps over six places, by car, foot and train. At the end of
each lap wait for the ring, collect garbage, read heap, geometries, textures, programs, listeners. Red if the last ten
laps rise more than 0.5% a lap. Before a release, 60 minutes of real play on the reference machine as well.

**7. Results from people (S).** `docs/release/<version>.json`: gate, commit, person, date, device, result.
A missing entry, one that is not "pass", or one for another commit blocks the release.

## The five that matter most

1. 7-01: a push to `main` is public in minutes at GitHub Pages, Cloudflare and Vercel; no approval step at any.
2. 7-02: the suite stays green with the game broken.
3. 7-03, 7-04, 7-05: CI never opens the game, and its two browser tools pass a dead game. Driving on WebGL, counts and pictures can be checked without a GPU; WebGPU (frames and picture) too, when it runs alone.
4. 7-07: four of seven planted save losses went unnoticed, in code that Phase 0 will move.
5. 7-09: thirteen tests must be replaced before `main.js` can be split.

## Where the notes or the directive are wrong

- CLAUDE.md says 536 tests; there are 1,173. BUDGETS.md says 7 MB initial download; at least 46 MB came before
  the game was ready here (Low, hosted build, uncompressed local server), over the directive's 25 MB.
- BUDGETS.md says `tools/ingest.mjs` enforces the budgets; its check fails for 396 assets and nobody runs it (7-11).
- `smoke-boot.mjs` says about 5 minutes without a GPU; it took 94 s.
- The directive speaks of existing gates; of its 14, one exists, four are partial and nine are absent.

## Not checked, and why

- Environment, Pages and Actions settings: GitHub refused the read (403). A reviewer may already be set.
- Any frame rate, real GPU, Safari, Firefox, phone, sound or pad: not available here.
- Memory: 4 round trips only. Geometries rose 312 to 346 at the same place; not enough to call it a leak.
- WebGPU: about 58 frames at the spawn on Low, software adapter; no other scene or preset.
- That the picture test catches a real fault: only its stability was tried.
- Coverage counts lines that ran, not lines that were checked.
