# Returning players get the whole new game

Approved item 3. Findings 1-01, 14-08, 14-09, 14-10; proposals 1-P01, 14-P08. Not in here: the download plan S0 to S8.

## What was wrong
Two stores in the browser handed out files by name, and a name does not say which release a file is from.
- `halstead-bay-assets-v1` (filled by the page) never let go of the city plan, the asset list, the material list and the kit models.
- `hb-offline-v1` (the service worker's) noticed a new release only after it had answered the page, so the first visit got new code and old files.

## How it works now
- `tools/offline-list.mjs`, the last step of a build, writes into `index.html` the hash of every file the game can ask for.
- `src/core/base.js` puts that hash into every address (`models/x.glb?h=...`). The page and its files are one thing.
- `public/sw.js` keeps a file only after checking its content against the hash. An old copy that is still right is taken over, not fetched again.
- `src/core/release.js` waits, before the first file, until the new worker is in charge. If an old tab holds on to the old worker for more than 4 s, it takes the wrong copies out of the old store and goes on.
- If a release comes out in the middle of a load, the loading page loads again, twice at most. Never once the game is up, with one exception: a page that no worker checked compares the release right as the loading card goes.
- When the game is up, the worker keeps what a start without a network needs and removes the old stores. With a second tab open it leaves that to the next visit.
- The save is not touched by any of it: nothing here writes to localStorage. The check compares `hb.save` (the clock apart) and `hb.save.kept` before and after an update, and after a load that was started again in the middle.
- `src/core/assetCache.js` is gone. `offline.json` is now `release.json`: the old worker empties its store when it finds another version in `offline.json`. **Do not bring that name back** (the build check refuses it).

A new way for a file to leave the game must go through `url()` in `core/base.js`, as before.

## Checked
`node tools/returning-check.mjs <live build> <new build>`: real builds of a23e3a4 and of this branch, one after the other at one address, with their own `sw.js`, in Chromium with a software renderer. Every file the page gets is compared with the release it belongs to. All figures are **counted**; the server stands in for the three hosts and copies their caching rules. The new release differs from this branch in the plan and the asset list, so that old ones can be told from new.

| Visit | Files of another release | Came down (compressed) |
|---|---|---|
| Today's version, first visit after a release that changes the plan and asset list | the game runs on the OLD asset list | 23.67 MB |
| Now, first visit after a23e3a4 | 0 of 342 | 1.5 MB until it runs, 1.9 MB in all |
| Now, the same release again | 0 of 342 | under 0.01 MB |
| Now, a release that changes code only | 0 of 342 | 0.94 MB |

The first line is the check run with a23e3a4 on both sides; it fails there, as it should. The same check also covers: no network, back within ten minutes, a release in the middle of a load (returning and new player), full storage, no service workers, two tabs, an old tab that keeps the old worker in charge, and the SAVE OFFLINE button (which now also stores the page itself, so the tab can be closed at once). The hosts: `/nightfall-drive/` as GitHub Pages, `/` as Cloudflare and as Vercel (those two: not every case).

`test/returning.test.js` holds the worker's rules without a browser (8 tests).

## Good to know
- Within ten minutes of the last visit GitHub Pages lets the browser keep the page: a visit in that time can still be the old game, whole, and so can a second one. After the ten minutes it is the new game. Only with this release: the new worker always asks for the page.
- `index.html` grew from 5 to 18 KB compressed, on every visit in which it changed.
- Files that changed come down again in full; this release really changes more than the check's two, so a real first visit costs what those files weigh.

## Not checked
WebKit / Safari and Firefox (not on this machine), the real hosts, a real phone, frame rate (nothing in the frame loop changed).
