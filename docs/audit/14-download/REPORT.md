# 14: more quality than fits in the first download

Commit a23e3a4, built as `pages.yml` builds it. Measured 23 December 2026. Nothing in the game's source was changed.

**How to read the numbers.** *Measured* = from a real Chromium against a stand-in for GitHub Pages on this machine (HTTP/2, gzip only, the live site's headers, a line with a fixed speed and delay). There is no GPU here: WebGL draws were switched off, so loading, parsing, building and uploading are real and drawing is free. Seconds are this machine's and only good for comparing. *Estimate* = worked out. No frame rate was taken. MB are millions of bytes, on the wire as Pages sends them.

## The five things that matter most

1. **The first download is 38 MB, not 25, and almost nothing comes later.** 32 MB are in when the loading card goes. Ten minutes and 13.5 km through the whole bay add 4.8 MB. Every new surface is paid for by everybody at the start. That is what blocks quality, not the number 25.
2. **About 19 MB of it buys nothing.** 9.0 MB is Regent Street in baked form, which the game can still build itself in 0.32 s (node). 9.8 MB is 34 textures fetched as PNG beside the same ones as KTX2, on every desktop. Five of those KTX2 sets are visibly worse than their PNGs and must be encoded again first (`PLAN.md`).
3. **Small first, sharp later works.** The prototype had 6.0 MB in when the card went instead of 32 MB. On 4G the card went after 19-20 s instead of 29-30 s, and the car moved after 22-24 s instead of 32-33 s. It then swapped 87 textures under the running game without a page error. The comment that says three.js cannot do this is wrong.
4. **After the download, GPU memory is the wall.** The game holds 490 MB of textures at the spawn on Balanced and 706 MB on High. The budget is 512 MB, and BUDGETS.md says about 80 are used. 290 MB of the 490 is painted on canvases by the game itself and never compressed. A better download alone would run into this at once.
5. **Returning players never get a new city (P1, the same fault as 1-01).** A second cache with a fixed name keeps the old asset list, district file and street models, and nothing empties it. Three visits after a pretend deploy still ran the old list. Every plan below needs this fixed first, and so does the next release.

## What is

First visit, empty cache, one row a run (`raw/`, `scripts/waited.mjs`). 4G = 9 Mbit and 170 ms, with the phone settings; the rest is Balanced.

| Line | Card gone, today | Prototype | Car moves, today | Prototype | MB in at the card |
|---|---|---|---|---|---|
| no limit | 16.9 s | 16.6 s | 25.1 s | 24.8 s | 32.1 -> 6.0 |
| 100 Mbit | 18.0 s | 16.5 s | 25.6 s | 25.8 s | 32.1 -> 6.0 |
| 20 Mbit (2 runs) | 25.7, 26.5 s | 18.5, 17.4 s | 32.7, 36.2 s | 29.4, 25.8 s | 32.1 -> 6.0 |
| 4G phone (2 runs) | 29.8, 29.4 s | 20.3, 19.1 s | 32.9, 32.3 s | 24.1, 22.5 s | 20-22 -> 5.9 |

Some 17 s of each row is this machine's processor. On 100 Mbit and up **no download plan makes the start faster**; that is work for the engine slice (14-16). The prototype also moves people, mountains and far buildings behind the card, so part of its gain is order, not size.

| What came in ten minutes | MB | Before the car moves | Needed? |
|---|---|---|---|
| Library textures, KTX2 | 9.82 | 9.82 | yes, but 20 of 29 materials are worn at the spawn, 24 over 13 places |
| Library textures, PNG twins | 9.83 | 6.66 | no |
| Regent Street cells | 8.97 | 8.97 | no: 9 of 24 used at the spawn, and the game can build all |
| People and their movement | 5.19 | 5.19 | yes, not before the first frame |
| Trees 2.45, mountains 1.30, far buildings 0.90 | 4.65 | 4.65 | yes, the last two not before the first frame |
| Street kit 0.95, garage cars 1.51, code 1.49, rest 0.37 | 4.32 | 2.7 | yes |

- **What waited for what** (4G): the card waits for the trees; the trees shared the line with Regent Street and the textures, so that step took 10.7 s and takes 2.8 s in the prototype.
- **Asked for twice:** the PNG twins; one colour map 41 times (up to 39 of them over the network); 109 files kept in both caches (3.4 MB).
- **Second visit:** 1.49 MB, mostly code again (14-10); the car moves after 23-31 s, so it is all processor.
- **Meshopt** is used for props, facade parts and people. Kenney buildings, trees, garage cars and Tokyo buildings go without.

- **By preset** (at the spawn, empty cache): Low, Balanced and Medium 38.0 MB with 24 PNG twins (6.66 MB); High 39.4 MB with 30 (8.03 MB); phone 31.2 MB with none. After driving, Balanced has 34 (9.83 MB).
- **Slice 8 counts 50.1 MB.** Its test server sends `.glb` and `.bin` as they are; Pages gzips them (`raw/live-headers.txt`). My High files added up its way make 50.4 MB; the rest is a few props. Its 30 twins and 8.03 MB are High's, exactly. Slice 11's 23 files, 6.24 MB, come from a code comment, by slice 8's report. Slice 3's 32 files, 8.6 MB, are added up from reading the code.

**On the card** (textures made less textures freed, window 1280x720, `scripts/resident.mjs`):

| Preset | All | Painted, unpacked | Render targets, shadows | Compressed files | PNG, WebP unpacked | Rest |
|---|---|---|---|---|---|---|
| Phone (iPhone 15 screen, touch) | 217 MB | 59 | 71 | 37 | 28 | 22 |
| Phone, after eight places | 260 MB | 85 | 71 | 45 | 35 | 24 |
| Balanced | 490 MB | 290 | 85 | 33 | 60 | 22 |
| Balanced, prototype | 463 MB | 290 | 85 | 38 | 28 | 22 |
| High | 706 MB | 434 | 134 | 42 | 72 | 24 |
| Ultra | 1,711 MB | 411 | 690 | 555 | 31 | 24 |

**The phone, agreed with session 9:** about 240 MB at the start and 255 to 260 after travelling (iPhone 15 screen with touch, WebGL2; by session 9's counter on WebGPU 230, and 242 after three places). The 483 to 490 of session 9 were MiB in a window without touch, which keeps the computer's large painted sheets (`main.js:380` halves them on touch only) and its PNGs. My first 219 had touch settings but the wrong screen. The table's 217 was taken 25 s after the card, before everything had arrived. All of it is Chromium pretending to be a phone, not Safari (`raw/phone-*.json`).

Counted 25 s after the card went. The figure still grows as things arrive: an earlier Balanced run on a busier machine had 413 MB at the same moment.

**Ultra** adds 150.6 MB of files to the wait before the first frame (at 20 Mbit about 60 s, estimate). It holds 31 pictures twice, 221 MB, because the kit, the walls and the road each keep their own copy of a set. 690 MB is render targets: it always draws at 3840x2160.

## The ways, compared

| Way | Verdict | Why |
|---|---|---|
| Small first, swap up | **Do; prototyped** | 99 textures at 128 px are one file of 1.09 MB (all sharp: 11.8). WebGPU needs `dispose()`, fill, then `needsUpdate` on the chunk's bundle; tested on both backends |
| Drop what is wasted | **Do; prototyped** | 18.8 MB; no picture lost once five sets are encoded better |
| A pack a district | Do next | the only way that lets quality grow with the map. 6 MB comes down in 5 s on 4G (estimate), 120 m of road |
| Fetch along the road | Part of the packs | the streamer already knows the way ahead. One or two chunks ahead is too short on 4G; 40 s is enough |
| Packs the player chooses | Do after memory | Ultra as it is: 150.6 MB before the first frame. A pack of the 14 smaller sets: 34 MB for 4 times the texels a metre |
| Meshopt for Regent Street | Second best | 11.3 -> 5.6-6.8 MB, but opening takes 1.7 times as long and building it costs nothing to fetch |
| One packed file against many small | **Only for small files** | 297 kit files on 4G: 7.2 s eight at a time, 1.2 s all at once, 0.9 s as one file. 99 textures: no difference |
| HTTP Range into a pack | Not needed | Pages answers it (206); as fast as single files, but the worker does not cache pieces |
| Cache Storage | Keep, one of them | what the service worker reads |
| OPFS | Not now | same allowance, deleted together with it; its fast access is for workers only. Worth it if packs must be read in pieces |
| Names with a content hash | Do | today each deploy empties everything; then a returning player pays for what changed |
| GPU formats | Already right | KTX2 becomes BC7, ASTC or ETC2 on each device; one file for all. The painted sheets are what is missing |

**What must stay in the first download:** code (1.5 MB), the district file (0.1), the small textures (1.1), trees (2.5, a candidate for a small version), the street kit near the start (0.8), your car (drawn in code), fonts and picture (0.3).

**Keeping packs** (sources read 23 December 2026)
- Safari 17 and later: an origin may use up to 60% of the disk in a browser, 15% inside another app; whole origins are thrown out, least recently used first ([WebKit, 10 August 2023](https://webkit.org/blog/14403/updates-to-storage-policy/)).
- Safari also deletes everything a site stored after **seven days of use of Safari without a visit**, the service worker included; a game on the Home Screen counts its own days ([WebKit, 24 March 2020](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/); still listed by [MDN, 5 January 2026](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)). So the first visit must always be good, and packs must be able to come again.
- Rule: one cache for the base and one a pack; each file under its hash; throw out what is not on the new list; past the cap, the pack least recently used goes first. Ask `navigator.storage.persist()` when a pack is chosen; today only SAVE OFFLINE asks.

**Hosting.** Pages: a site of at most 1 GB, 100 GB of traffic a month (soft), deploys within 10 minutes ([GitHub](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)). No limit per file is given there. At 42.8 MB a visit that is about 2,300 first visits a month, at 23 MB about 4,300, with Ultra about 520 (estimates). Cloudflare serves static files free, with no limit on requests ([Cloudflare, 12 November 2026](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)), 25 MB a file ([limits](https://developers.cloudflare.com/pages/platform/limits)). An account and a move are the owner's decision.

## Budgets in place of one number (background only)

The owner decided on 24 December 2026 to keep today's budgets until real devices justify a change. What to do within them is in `PLAN.md`.

| Budget | Today | Proposed | What it allows |
|---|---|---|---|
| Loading card may wait for | 25 MB written, 32 MB real | **8 MB** | prototype uses 6.0; 2 MB spare = small versions of about 60 more material sets |
| First visit, all told | 42.8 MB real | **25 MB** (the old number, now true) | what is there today, complete; the prototype ended at 23.3 with phone settings |
| Each district, on the way | none | **6 MB** | 8 new material sets at 512 px, one at 2048 and 2 bodies. Eight districts: 33 -> about 105 sets |
| A pack the player chooses | 155 MB (Ultra) | **35 MB** "Sharp surfaces"; Ultra stays 155 | 14 sets at 2048 |
| Textures on the card, phone | none | **256 MB** | 217 held at the spawn, 260 after eight places; after 14-P06 room for about 90 sets at 512 |
| ... laptop with a shared GPU | 512 MB | **512 MB, unchanged** | 22 MB free today = 20 sets at 512; after 14-P06 about 240 MB = 225 sets, or 19 at 2048 |
| ... High / Ultra | 512 MB / 1.5 GB | unchanged | High is over today (706) and comes to about 380 after 14-P06; Ultra is over as counted here with its render targets |
| Browser storage | none | **100 MB** by itself, 400 MB with packs | base, eight districts (48 MB), and one release's leftovers |

*Set* = colour, normal and ORM. 512 px: 0.36 MB to fetch, 1.05 MB on the card. 2048 px: 2.5 and 12.6. A body with clothes: about 0.4 MB. (Sizes counted from our files; "allows" is an estimate from them.)

## Order

14-P01 (before the next release) -> P02 -> P03 and P04 -> P10 (count it in CI) -> P06 (memory) -> P08 -> P05 (districts) -> P07 (packs) -> P09 when traffic asks. P01 to P04 cost no picture and need no new asset.

## Where the directive or the notes are wrong

- "Within existing 25 MB budget": it is exceeded by half. BUDGETS.md's "~7 MB" and "~80 MB" are far out of date.
- `ultraTextures.js`: "never swapped in later: three does not re-create a texture". It does after `dispose()`.
- CLAUDE.md calls the compact city the default and quotes 36 and 41 MB at boot. The public build loads the full map.

## What could not be checked

- **Any real GPU:** frame rate, hitches when a texture is swapped, true memory, WebGPU in the whole game (the swap itself was tested on WebGPU's software adapter).
- **How the prototype looks:** one spot was drawn in full on Low by the software renderer, today's build and the prototype after 35 swaps (`shots/`). They look alike. The soft first half minute was not looked at, nor other places.
- **Real phones and Safari.** The phone rows are phone settings on this machine's processor.
- **The line** has no slow start, no loss and no priorities; real first seconds are a little worse.
- The ten-minute drive ran at 4-5 frames a second, so some chunks may have been skipped. Each speed was run once or twice.
- Read whole: assetCache, offline, sw, streamPlan, ultraTextures, cityPack. In part: districtWorld, catalogue, main. `npm test` was not run: no game code changed.

Scripts in `scripts/`, results in `raw/`. `scripts/prototype.patch` is the prototype, against a23e3a4; it is not meant to be merged.

## Added on 24 December
- **14-17 (P2):** the start-up warm-up runs on after the loading card and draws the shadow map again between frames: 35 times in the first 43 s on High, WebGPU (counted, software renderer). It is not the loading of blocks. Proposal 14-P12.
- Independent checks: `check-00-counters.md` (pass), `check-13-suite.md` (pass at 211094c).
- `check-batch-1.md` (570c9d9, the parts together): **unfinished**, stopped on request; nothing failed so far, three things open.
