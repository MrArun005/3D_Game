# Hosting: what each service publishes today

Read only; nothing was changed. Looked at on 24 December 2026, about 01:00 to 01:30 IST. "Seen" = answered to me or shown by GitHub. The settings pages of Cloudflare, Vercel and GitHub need the owner's login, so what is only visible there is marked **not seen**. Limits are quoted from the services' own pages, read the same night.

## In short
- All three publish commit a23e3a4 from `main`, each by itself, on every push to `main`. Only GitHub Pages runs the tests first.
- They are **two different games**: Pages has the hosted edition; Vercel and Cloudflare have the same plain edition as each other.
- 29 branch copies are public on Cloudflare, all with the train model marked "do not ship". Vercel's previews ask for a login.
- Every link the project gives to players goes to Pages. Neither of the others has a job written down anywhere.

## Side by side
| | GitHub Pages | Cloudflare Workers | Vercel |
|---|---|---|---|
| Address | mrarun005.github.io/nightfall-drive | 3d-game.arunmarun005.workers.dev | halstead-bay.vercel.app |
| Purpose found | the public address: README, QR code, share card, issue form, canonical link in `index.html` | test base in `docs/FPS-MATRIX.md:13` and `docs/PLAYTEST-2026-09-05.md:5` | named only in `CLAUDE.md` (deploy note of 3 Sept) |
| Settings in the repository | `.github/workflows/pages.yml` | `wrangler.jsonc`, `public/_headers` | `vercel.json` |
| Started by | the workflow, push to `main` | Cloudflare's GitHub app, every branch | Vercel's GitHub app, every branch |
| Build | `npm ci`, `npm test`, three folders deleted, `VITE_HOSTED=1 vite build --base=./`, city bake, offline list | a build that fits plain `npm run build`; the command is in the dashboard, **not seen** | `npm run build` |
| Tests before release | yes | no | no |
| Edition | hosted | plain | plain, same bundle (`index-EkMVp2PA.js`) |
| Default map | whole bay | compact city | compact city |
| Landmarks (lift bridge and others) | off (`main.js:1835`) | on | on |
| `train_ride.glb` ("do not ship") | 404 | **200** | **200** |
| Offline list | 613 files, 74.8 MB | 614 files, 81.0 MB | 614 files, 81.0 MB |
| Browser cache for models and textures | 10 minutes | 1 hour, then checked in the background | **1 year, never checked** |
| Browser cache for the page | 10 minutes | none (checked each time) | none (checked each time) |
| Compression | gzip, models too | brotli for text and wasm; models as stored | brotli, models too |
| A file that is not there | 404 | **200 with the page** | 404, but kept for a year under `/models` and `/textures` |
| Branch previews | none | public, 29 today | login needed (302) |
| Releases on record | 28 since 12 Dec | not in GitHub's deployment list | 257 "Production", the oldest from 5 Sept |

The last row counts GitHub's newest 500 deployment records.

## What the differences do
1. **One link, two games.** Somebody sent to Vercel or Cloudflare gets another map and other landmarks than the README describes. Results from testers cannot be compared unless they name the address.
2. **Saves do not move.** Progress is in the browser's own storage, which belongs to one address. Closing a site strands the saves of whoever played there; how many people that is, nobody here can see.
3. **Vercel can hold old models for a year.** `/models` and `/textures` have no version in their names, yet `vercel.json` marks them as never changing. After a release a browser may join new code to old models. The game's own file cache is emptied on a new version, but it asks the browser, which may answer from its year-long copy (read in the code and headers, not reproduced here; slice 14's 14-09 reproduced a related fault).
4. **Cloudflare hides missing files.** A missing texture comes back as the web page with 200, so a check that only looks for 404 passes on a broken release.
5. **An approval step on Pages alone does not stop a release.** The other two publish the same push (8-10, 7-01).

## What only one of them does
| | Only here |
|---|---|
| Pages | tests first; leaves out the three "do not ship" folders; the pre-made city (`tools/bake-city.mjs`) that the first load uses; the address every link and QR code points to |
| Cloudflare | per-file cache rules that fit the game; static requests free and unlimited, by its own page |
| Vercel | branch previews behind a login, which is what the owner now asks for |

## Limits
| | Published limit | Where the game stands |
|---|---|---|
| Pages | site 1 GB; 100 GB a month (soft); a deploy may take 10 minutes; not for running a business or shop | site 240 MB (counted); at about 50 MB a first visit, 100 GB is about 2,000 first visits (estimate); the last deploy job took 23 s |
| Cloudflare, free plan | 25 MiB a file; 20,000 files a version; 3,000 build minutes a month; one build at a time | largest file under 20 MB; 777 files; about 1 minute a build |
| Vercel, Hobby | 100 deployments a day; 100 GB transfer included a month; one deployment at a time | the daily limit **was reached** on 23 December: "retry in 24 hours". A needed release can be refused the same way |

Which plan each account has: **not seen**.

## Public branch copies on Cloudflare now
Address: the branch name with `-` for `/`, then `-3d-game.arunmarun005.workers.dev`. All answered 200 without a login, with the train model:
- `audit/`: 1-engine, 2-little-tokyo, 3-world, 4-people, 5-city-and-story, 6-movement-and-vehicles, 7-tests, 8-tools-docs-licences, 9-runtime, 10-visual-evidence, 11-benchmarks-and-techniques, 12-fog, 13-hardware-suite, 14-download, base
- `feat/`: better-cars, better-people, better-shops, bicycle, find-the-story, fist-fights, natural-actions, phone, real-tokyo, ultra-4k
- claude/street-kit-rebuild, fix/find-the-features, rename-nightfall-drive, shots/main-baseline

`review/batch-1`, which carries the guard, answers 404. The guard stops new copies; it does not remove these. Each release also has its own version address, which I cannot list from here.

## Options for the owner
No removal is advised until the first two questions are answered. Both answers are in the dashboards: how many people visit each site, and is anything outside this repository pointing at it.

| Option | For | Against |
|---|---|---|
| **A. Keep all three, one edition, one gate** | nothing is lost; matches "retain for now" | three places to check at each release |
| **B. Pages public; the other two behind a login for review** | private previews, one public game | Cloudflare Access and Vercel protection have to be set by the owner; saves on those two addresses are cut off from players |
| **C. Pages public; one other as a spare** | a second address if Pages is down or over its limit | the spare must be built from the same script or it drifts again |

**Advised now, on any option, and none of it removes a platform:**
1. Owner, Cloudflare: Settings, Domains & Routes, Version URLs: disable, or put Access in front. That closes the 29 copies in one step (by Cloudflare's own page; not tried).
2. Owner, Cloudflare and Vercel: stop automatic release of `main`, so all three wait for the same yes.
3. Us, on a review branch: one build script for all three, so tests, edition and left-out files agree. Vercel's cache rule for models and textures becomes the Cloudflare one.
4. Us: Cloudflare answers 404 for missing files under `/models`, `/textures` and `/assets`.

**The guard's `vercel.json` line is right.** `"**": false` beside `"main": true` still releases `main`: Vercel's page says a deployment happens when at least one matching rule is true.

## Repeat
`curl -I` on the addresses above for `/`, `/models/metro/train_ride.glb`, `/models/manifest.json` and a made-up name; `offline.json` for the file lists; `gh api repos/<owner>/<repo>/deployments?per_page=100&page=N` for the records.
