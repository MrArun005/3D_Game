# The fourteen release gates, one by one

A design. No workflow or setting has been changed. Rule for all of them: only `success` for this exact commit counts;
missing, failed, skipped, cancelled, pending or unreadable blocks. There is no override input.

Minutes: `measured` = run here on 4 cores without a GPU, software renderer, install time not included; `estimate` = not run.
"Today" = the tool exists and passed here, so it could block a release as soon as the workflow calls it.

| # | Gate | Check | CI minutes | Can block without a GPU | Proposal |
| --- | --- | --- | --- | --- | --- |
| 1 | Automated tests | `npm test` in three parallel jobs | 1.6, 1.1 and 2.9 (measured) | Today | 7-P01, 7-P12 |
| 2 | Production build | hosted build, bake, offline list; kept as artifact | 0.2 for Vite (measured), the rest a few seconds | Today | 7-P01 |
| 3 | Performance | ten scenes: draws, triangles, textures, download | about 3 a scene (measured, two at once) | To build: counts yes. Frame rate: never from CI, needs the owner's machine | 7-P03 |
| 4 | Pictures | 12 presets against approved references | 1.5 to 3 each (measured) | To build; stability shown, power to catch faults not yet | 7-P04 |
| 5 | WebGPU and WebGL | play gate: frames, draws, picture, car, traffic (`repro/play-gate.mjs`) | WebGL 4.5, WebGPU 5.3 to 7 (measured) | WebGL yes, proved on planted faults. WebGPU: frames and picture yes, 3 of 3 alone and two faults caught, but not driving; it failed beside other browsers. `smoke-boot.mjs` and `webgpu-check.mjs` alone must not count: both pass a dead game | 7-P02 |
| 6 | Supported browsers | boot in Playwright's Firefox and WebKit; plus a person on real Safari | 5 each (estimate, not tried) | To build, partly; real Safari needs a person | 7-P11, 7-P13 |
| 7 | Phones in hand | signed entry in the release record | 0; a person's time | The record blocks; the test needs a phone | 7-P11 |
| 8 | No critical defects | no open issue labelled `P0`; signed entry for visual and play defects | under 0.5 (estimate) | To build | 7-P14 |
| 9 | Missions | node story tests (in 1), then each job in the browser | 5 a job (estimate) | Script today, game to build | 7-P07 |
| 10 | Saves | saves of past releases loaded | under 0.5 (estimate) | To build, node only | 7-P06 |
| 11 | Memory | 20 laps, slope of the counters | 60 at night (estimate) | To build; also 60 minutes of play by a person | 7-P05 |
| 12 | Licences | every built file has a row that may ship | under 0.5 (estimate) | To build; what is acceptable is the owner's decision | 7-P10 |
| 13 | Human play | signed entry in the release record | 0; a person's time | The record blocks | 7-P11 |
| 14 | Owner's approval | required reviewer on `github-pages`, and no automatic builds at Cloudflare or Vercel | waits for the owner | As soon as settings 0 and 1 below are made; one without the other is not enough | 7-P01 |

Until a gate is built its job must exist and fail with "not built yet", so that a missing gate blocks and cannot be
forgotten. By the directive, that means no release until all fourteen are there. Whether an urgent repair may go out before
that is for the owner to decide, in writing, by changing the directive; the workflow gets no switch for it.

## Workflow draft

`ci.yml`, for every branch. It has no right to publish.

```yaml
name: CI
on:
  push:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  tests:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    strategy:
      fail-fast: false
      matrix: { part: [0, 1, 2] }
    steps:
      - uses: actions/checkout@v4      # pin by commit when this is made real
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: node --test $(ls test/*.test.js | awk "NR%3==${{ matrix.part }}")
  build:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: rm -rf public/models/avatar public/models/lib public/models/metro
      - run: VITE_HOSTED=1 npx vite build --base=./ && node tools/bake-city.mjs && node tools/offline-list.mjs
      - run: rm -f dist/_headers && touch dist/.nojekyll
      - uses: actions/upload-artifact@v4
        with: { name: site, path: dist, include-hidden-files: true, if-no-files-found: error }
  # browser, performance, pictures, saves, missions, licences, memory: one job each, on the artifact "site"
  gates:
    if: always()
    needs: [tests, build]              # and every job above
    runs-on: ubuntu-latest
    steps:
      - env: { RESULTS: "${{ toJSON(needs) }}" }
        run: node -e 'const n=JSON.parse(process.env.RESULTS);const b=Object.entries(n).filter(([,v])=>v.result!=="success");console.log(b);process.exit(b.length||!Object.keys(n).length?1:0)'
```

`release.yml`, only by hand. It takes the place of `pages.yml`, which must be deleted in the same change.

```yaml
name: Release
on:
  workflow_dispatch:
    inputs:
      ci_run: { description: "Number of the green CI run to publish", required: true }
permissions:
  contents: read
  actions: read
concurrency: { group: release, cancel-in-progress: false }
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      # red unless that run is CI, on main, for this commit, concluded success; and the people's record is complete for it
      - run: node tools/release-check.mjs
        env: { GH_TOKEN: "${{ github.token }}", CI_RUN: "${{ inputs.ci_run }}" }
      - uses: actions/download-artifact@v4
        with: { name: site, path: dist, run-id: "${{ inputs.ci_run }}", github-token: "${{ github.token }}" }
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
  deploy:
    needs: verify
    runs-on: ubuntu-latest
    permissions: { pages: write, id-token: write }
    environment: { name: github-pages }    # the owner's approval happens here
    steps:
      - uses: actions/deploy-pages@v4
```

`tools/release-check.mjs` does not exist yet. The people's record cannot sit in the commit it speaks about, so it is a file
on a separate branch `release-records`, named after the commit. Neither workflow has been run on GitHub.

## What the owner must click

0. **Close the two other doors first.** Cloudflare and Vercel publish `main` by themselves, without tests and without
   passing through GitHub's approval; Vercel makes previews of other branches too, and the audit lead reports the same of Cloudflare.
   - Cloudflare: Workers & Pages, `3d-game`, Settings, Builds: disconnect the repository (or switch off production and
     non-production branch builds).
   - Vercel: project `halstead-bay`, Settings, Git: disconnect the repository.
   - Or for both at once: GitHub, Settings, Applications, Installed GitHub Apps: take this repository away from
     "Cloudflare Workers and Pages" and "Vercel".
   Menu names are from memory and may differ a little. What is already published stays up until it is removed there.
1. Settings, Environments, `github-pages`: tick "Required reviewers" and add yourself; untick "Allow administrators to
   bypass configured protection rules"; "Deployment branches and tags": selected branches, `main` only. Save.
2. Settings, Rules, Rulesets, New branch ruleset for `main`: active, empty bypass list, require a pull request, require the
   status check `gates` (it is offered after CI has run once), block force pushes, restrict deletions.
3. Settings, Actions, General, Workflow permissions: "Read repository contents".
4. To publish: Actions, Release, "Run workflow", give the CI run's number; when it waits, open it, "Review deployments",
   tick `github-pages`, "Approve and deploy".

Steps 0 and 1 can be done now. Step 1 alone holds only the GitHub Pages copy: `main` would still go out at Cloudflare and Vercel.
Two limits. Required reviewers are free on public repositories (GitHub's documentation); if this one is made private it
needs a paid plan. And whoever acts with the owner's GitHub account can approve or undo these settings: a rule cannot tell a session
that uses that account from the owner. "Prevent self-review" helps only if somebody else starts the release.
