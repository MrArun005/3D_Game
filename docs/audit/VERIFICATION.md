# Verification log (audit lead)
Checked by the lead at a23e3a4 by reading the code, apart from the cross-check files of the sessions.

| Finding | Verdict | Evidence |
|---|---|---|
| 1-01 old city plan, manifest, library and models kept for ever after a deploy | confirmed | `src/core/assetCache.js:13` one cache name without a version; `:28` a hit is returned without asking the network; `clearAssetCache` has no caller; `public/sw.js` empties only its own cache. Used by `district.js:1596`, `catalogue.js:182,183,404`. New code does arrive (page is network first, bundles are hashed), so a returning player can run new code on old data. Corrects the lead's earlier word to the owner that an old version is unlikely after a refresh |
| 1-03 the city streams round the parked car while you walk | confirmed | `src/main.js:3903-3909`: x and z come from photo mode or `currentVehicle`, never `onFoot` (the lamps five lines above do use `onFoot`) |
| 6-01 nitrous adds about 90 m/s | confirmed (arithmetic) | `src/game/garage.js:334`: 26 m/s2 until the gauge is empty at 0.28 a second = 3.57 s, no limit by speed or power |
| 6-06 a car you hit does not move | confirmed for the shared solver | `src/vehicle/collision.js:198` all of the correction goes to the player; callers still to be checked by session 4 |
| 3-01 the live game has no lift bridge, only a bare road over the river | confirmed by reading; the edge counts are session 3's | `src/main.js:1835` Landmarks is null when HOSTED; `landmarks.js:6` is the only importer of `liftBridge.js`; `spans.js:735-` still says somebody else builds it; the live site is built with `VITE_HOSTED=1` (`pages.yml:34`) |
| 3-05 (part), 3-11 reflections, contact shadows and rain are off for every player | confirmed | `src/main.js:174,400,401` they come on only with `?rain`, `?ssr`, `?ao` in the address |
| 11-01 the preset Auto gives an M2 Air has no anti-aliasing | confirmed by reading | `src/core/quality.js:71-82` balanced: `msaa: false`, `aa: false`, 960 x 573 pixels stretched to the window; `:188` Auto picks it on an integrated GPU, and its comment names the M2 Air |
| 11-12 desktops load the texture library as PNG | partly wrong, sent back | `src/world/catalogue.js:240-275` loads the KTX2 twin on every device, PNG only if that fails. Only the second path, `src/core/pbrTexture.js:29`, is PNG on desktops: 23 files, 6.2 MB by that file's own comment. The saving is that, not 11.8 MB |
| 5-03 one raceway race blocks the first story job until a reload | confirmed, **P0** | `src/game/raceCircuit.js:281` leaves the state at `finished`; the only way back to `idle` is `endRace()` (`:168`), called when the next race starts; `src/main.js:963` counts the player as free only at `idle`. Session 6 agrees and adds that other phone jobs do still run |
| 5-01 traffic jams | partly (session 6 ran it) | real, up to 36 of 36 cars; it clears when the player drives off; the heading check alone does not cure it at 26 or 36 cars |
| 5-02 raceway race cannot be won | confirmed (session 6 ran it) | a rival's score grows 276,000 a lap, the player's 122,000 |
| 5-06, 5-10 | partly (session 6), down to P2 | the game does announce the choice; a shotgun head shot does put an officer down |
| 5-11 | confirmed (session 6), down to P2 | only peers in a shared room |
| 6-01, 02, 04, 05, 06, 07 | confirmed (session 4) | `audit/4-people`, `cross-6-movement-and-vehicles.json` |
| 6-03 eight raceway floodlights always on | partly, down to P2 | always on, but `src/core/localLights.js:15` drops a lamp whose reach is outside the picture |
| 6-09 cars feel alike | effect confirmed, **cause wrong** | with the aids off all 17 still slide only 3 to 5 degrees on power (session 4 ran it): the sameness is in the profiles and the base model, so turning the aids down is not the cure |
| new, found by session 4: under an expressway the car is drawn 7 m up, on the deck | confirmed, P1 | `src/main.js:3462` asks `elevationAt(x, z)` without the car's own height, the third argument that `:1425` and `:2361` do pass; the lead ran session 4's probe: 18 places, 17 of them underpasses |
| 8-02, 8-01 the files' own records say CC-BY-4.0, authors restore50 and Desant_Art | confirmed, P0 (release gate) | the lead read `asset.extras` in `cowboy.glb`, `navy_jacket.glb` and `train_ride.glb` at the pin; `THIRD_PARTY.md:16` calls the characters folder CC0 and `:21` the train unrecorded. The source pages themselves have not been checked |
| 1-02 the game cannot start when site storage is blocked | confirmed, **P0** (a boot that fails) | `src/main.js:410` reads `localStorage` at the top level without a guard |
| slice 3: 8 confirmed, 3 partly, none wrong | session 1, `cross-3-world.json` | 3-08 down to P2 (Ultra has its own 1.5 GB limit, `docs/BUDGETS.md:75`); 3-11 down to P2, a question for the owner; 3-16 materials left behind by every chunk up to P1, size not measured |
| slice 1: 7 confirmed, 3 partly, none wrong | session 3, `cross-1-engine.json` | 1-05: the separate writes of a purchase run in one turn, so a closed tab does not normally split them; the missing version and two tabs stand. 1-09: WebGL does listen for a lost context, the game is not told. 1-06 and 1-10 down to P2. 1-02: Settings, ScreenPixels and Coach throw too |
| 1-03 at the river, 660 m from the car, within 120 m | counted (session 3) | round the car: 0 walls, 0 props, 15 stand-in buildings you can walk through; round the player: 119 walls, about 200 props, 52 parked cars |
| 6-03, 6-09, 6-28 | session 6 agrees and rewrote them | order for 6-09: profiles first, then the traction cut for each car; the aids do hold back a car once it is set up to slide |
| 11-14 every car has the same wheelbase | partly (session 6) | true for the nine garage cars; the eight street cars set their own (`dynamics.js:127`). Wheel size stands |
| 11-12 | withdrawn by session 11, down to P2 | its own request log: 87 KTX2 files and 23 PNG second copies (6.24 MB) on a desktop boot |
| slice 11 against the others | `contradictions.json`: 8 contradictions, the other slice right in 7 | 4-18 is the exception: the ragdoll's only importer is `streetCast.js` |
| slice 4: 8 confirmed, 4 partly (4-02, 4-03, 4-08, 4-09), none wrong | session 5, `cross-4-people.json` | 4-02: about a third of those who ran shake after one real gunshot, not most; 4-05: the cause is `crowd.js:188`, the second of a pair is placed without a wall or road check; 4-09: `humanMotion.js:379` also blocks the turn clip; 4-04 needs cars that brake for people, after 5-01 |
| 5-01 at the real car counts | rerun by session 5 | standing after 15 simulated minutes: 6 of 8, 11 of 14, 21 of 26, 36 of 36, 39 of 40 |

**Rulings:** 5-02 stays P1 (the race can be finished, not won) and goes in the first batch. 4-30, no emergency services, goes up to P1: the directive asks for them.
| slice 11, rendering | session 3, `cross-11.json`, three r185 run in Chromium with a software renderer | 11-01, 11-03 confirmed; 11-02, 11-04, 11-05 partly; temporal AA works on both backends if bundled objects refresh every frame, people write their own last position, and High gives up MSAA |
| 3-25 (new) `?ssr` darkens wet road and reflects nothing | run by session 3, not yet repeated by another | `src/core/grade.js:396`: stochastic mode without an environment map |
| 2-02 to 2-07 | counts repeated by the lead with session 2's own scripts, and seen in its pictures; session 8 checks them independently | 822 buildings: lane 419, street 215, pencil 98, walkup 83, 7 others; signs over the roof, a machine across a door and a place sign in the road are in `audit/2-little-tokyo` pictures |
| 7-01, 7-03 | confirmed by reading | `.github/workflows/pages.yml`: push to main, `npm ci`, `npm test`, build, publish; no approval step, the built game is never opened; it is the only workflow. The repository's own settings could not be read |
| 11-01, 11-05, 11-08 | now run by session 11 (`repro/log.txt`), software renderer, counts only | Balanced makes no multisampled buffer and loads no SMAA table, High does both; at 22:00 2 street lamps on Balanced, 6 on High; 24 hits from 8 sides at 3 speeds all play `fall_back` |
| PNG second copies: 23, 29 or 30 files | settled | by preset: 23 (6.24 MB) on Balanced, 29 or 30 (7.60 to 8.03 MB) on High |
| slice 8: 7 confirmed, 3 partly, none wrong | session 6, `cross-8-tools-docs-licences.json` | 8-02: the two characters load only with `?me=` or `?statues`; 8-09: `--only <name>` keeps all 136 |
| MISSED-1 every branch push publishes a public preview | confirmed by the lead, **P0** | Cloudflare's check on 864974c names a preview address that answers 200 without a login; the Workers and Vercel production addresses still serve main's bundle. Vercel did the same until it was rate limited |
| 3-25 | confirmed by session 11 on both backends (`repro/render.mjs`) | a green sign gives no green on the floor, wet floor falls from 42.6 to 29.1 of 255; behind it a second fault, 11-19, not checked by another slice |
| clustered lamps on WebGL2 | fail with 8 and 48 lamps, no error (session 11); right on WebGPU | WebGL needs a table filled on the CPU |
| 5-01, the 30 s respawn alone cures the jam | **wrong**, corrected by session 5 | if it waits until nobody looks, 18 and 33 of 36 cars still stood at two of five places; it is a safety net, the junction rules are the repair |
| 1-21 (new, P1) memory grows with every chunk built | measured by session 1 (WebGL, software renderer, Low); session 3 is repeating it | 72 chunks: shader programs 411 to 1,127, uniform buffers 1,595 to 4,860, page memory 451 to 706 MB; freeing three's render objects brings it to 536 MB, so about a third has another cause. 3-16 goes back to P2 |
| slice 7: 11 confirmed, 3 partly (7-01, 7-03, 7-10), none wrong | session 2, `cross-7-tests.json` | main is also released by Vercel and Cloudflare, without tests; the proposed boot and WebGPU checks **pass on a game whose frame does nothing**, so they must also check frames, draws, the picture and that the car moves; nine save keys renamed left all 1,173 tests green |

**Rulings:** 7-12 (licences) and 7-13 (results from people) go up to P0, mandatory gates that cannot be met today. 7-09 stays P1: it has to go before main.js is split.
| 2-31 (new, P1) no pedestrian crossing is painted anywhere | the lead read 93028eb (2026-12-22, author MrArun005), which takes the approach zebras and the scramble's diagonals out of `districtWorld.js` and gives no reason | session 2 counted 0 of 203 approaches in Little Tokyo |
| 11-07, 11-08, 11-09 | session 4: 1 confirmed, 2 partly (`cross-11.json`, commit bf84ab4, not pushed yet) | 212 hits all play `fall_back`; the turn in one frame is for cars only (over 90 degrees in 60 of 126), a shot turns nobody (`main.js:1343` passes no direction), so somebody shot from behind falls towards you; 0 of 24 street people were the same after going 260 m away and back, while railway and story people do persist |
| 11-06, 11-11, 5-31, 5-09 | session 5 (`cross-11.json`, commit ae963a1, not pushed yet) | no audio file in the repository and three speech calls; no reverb or occlusion; 97 sounds and mixes rendered: the loudest peaks at -5.1 dB, so clipping was **not** found. 5-31 and 5-09 go down to P2: the marker goes, the route on the map stays (`main.js:4106`) |
| 12-01 to 12-05 (fog) | the lead looked at both comparison sheets and read the places named | no fog by the owner's instruction (`renderer.js:394`, d7837c3); `?haze` leaves the sky and mountain belt out by its own comment (`haze.js`); the game's `src` is untouched on the branch. Costs are estimates; no option was run in the city on WebGPU |
| 13, the hardware suite | the lead ran `start.command` from a clean download of e958a07 on Linux | built in 10 s, two short scenes finished, report saved, labelled software. All eight scenes at normal length, a real Mac and a real iPhone: not run |
| Pushes after the hold | sessions 8, 12 and 13 confirm pushing after it, having not read it; 9, 10 and 14 were told again | Vercel refused each of the six pushes looked at (rate limit); whether Cloudflare built them is not known, except 25d43cd, which was skipped |

**Rulings on duplicates:** every crowd fall uses one clip (11-08, 4-18) is one finding, P1. Saves without a version (1-05, 5-28, 11-10) is one finding, P1, owned by slice 1.

**Ruling on severity:** restarting the one job in hand after an arrest, a death or a reload (5-05) is P1 for every slice: money and finished jobs stay. P0 is for losing something already saved, or not being able to go on.

## Consequence for fix/find-the-features (864974c)
"Swim in the river" puts the player about 640 m from the car, so 1-03 applies: near buildings and walls there are not loaded. The fix should not be released before 1-03 is.

## Corrections by the lead
- **Where the MIT licence came from.** The lead told the owner that a Claude session added `LICENSE` in 784561a. That was wrong: the lead's clone was shallow, and 784561a was only its oldest commit. The full history has b330d09, 2026-10-28, "chore: MIT license", author name Arun Mallikarjuna, no Claude line. A git name can be set by anybody, so only the owner can confirm it. `UNLICENSED` in `package.json` came from a Claude session (0fdc089, 2026-09-09).
- 438 of the 831 commits are by a second person, Varun M (2026-08-31 to 2026-09-23). No terms for that work are written down in the repository.
- `fix/find-the-features` no longer changes `package.json` to MIT (put back in 864974c).
- **Previews.** The lead said that pushing branches publishes nothing. Wrong: Cloudflare builds a public preview of every pushed branch, `fix/find-the-features` among them. Pushes are on hold until the owner has switched branch builds off.
