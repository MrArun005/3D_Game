# The order of the work: slices 1, 3 and the rendering of 11

Covers every P0 and P1 proposal of slices 1 and 3 and the rendering proposals of 11, at a23e3a4. Other slices are not in here. `S M L XL` is effort. Nothing goes live without the owner's yes.

**One item, several names. Build it once.**

| Item | Proposals |
|---|---|
| Measuring | 1-P09, 11-P01 |
| Temporal AA | 1-P11, 11-P02, second half of 3-P06 |
| Textures once | 3-P08, 11-P12 |
| Local light | 3-P07, 11-P04 |
| Chunk work in the worker | 3-P03, 11-P13 |
| Saves | 1-P02, 11-P10 |

## What must come before what
- **1-P01 before any change to the plan, the manifest, the texture library or a model.** Returning players would otherwise run new code on old files.
- **1-P03 and 3-P02 belong together for a walker.** They are separate changes; only both give a full street on foot. The Swim button (`fix/find-the-features`) waits for 1-P03.
- **3-P04 before 3-P02.** The first frees up to 317,000 shadow triangles; the second adds props.
- **3-P02 before 3-P03.** It changes what a chunk builds, so slicing it first would be done twice.
- **The bundle work (3-P04, 3-P10, 3-P02) before judging temporal AA.** Temporal AA does not need it to run, but it refreshes every bundled object each frame, so its cost must be measured on the final bundles.
- **3-25 (the broken reflection call) before SSR in any preset**, and temporal AA before SSR in its noisy mode.
- **1-P02 before 1-P07**, which saves at the moment of the loss. **1-P04 after all small fixes to `main.js`.**

## The steps
Files are the main ones. "New" means the test must be written with the change.

| Step | Do | Effort | Needs | Touches | Proof |
|---|---|---|---|---|---|
| **1. Safe to release** | 1-P01 one cache, emptied by each build | S | | `core/assetCache.js`, `public/sw.js`, `district.js`, `catalogue.js` | `assetCache.test.js` rewritten; `1-engine/repro/stale-cache.cjs` shows B after B |
| | 1-P02 saves that never throw (P0) | M | | new `core/saves.js`, about 24 files that read storage | New: boot with storage blocked; old save in, same progress out |
| | 1-P08 pin three, patches in one place | S | | `package.json`, `renderer.js`, `grade.js`, `cityInstances.js`, `localLights.js` | New: a missing private name is reported; `tools/webgpu-check.mjs` |
| **2. What players notice** | 1-P03 one player position | S | | `main.js` | New: 700 m from the car, your chunk and walls are there; `repro/cross-1-03-river.mjs` |
| | 3-P01 lift bridge on the live site | M | | `landmarks.js`, `liftBridge.js`, `spans.js`, `main.js` | `liftBridge.test.js`, `repro/hosted-bridge.mjs --hosted`: 11 of 150 open at most; a picture |
| | 3-P04 shadows from your chunk only | S | | `districtWorld.js` | `repro/shadow-casters.mjs`: one caster; a street picture before and after |
| | 3-P10 cull by true bounds | S | | `districtWorld.js` | `repro/outer-ring-cull.mjs`: 0 of 6,050 |
| | 3-P13 free a chunk's materials | S | | `districtWorld.js`, `glare.js` | `repro/material-leak.mjs`: no growth |
| | 3-P02 a chunk builds its own stretch | M | 3-P04 | `districtWorld.js`, `dressing.js` | `repro/road-owner-full.mjs`: 0 points; same placements in total |
| | 1-P05 pad aim, single crash damage | S | | `main.js`, `shooting.js`, `damage.js` | New cases in `shooting.test.js`, `contact.test.js` |
| | 1-P07 survive a lost graphics device | S | 1-P02 | `frameGate.js`, `main.js` | Force a loss on both backends; wrap `renderer.onDeviceLost` |
| **3. Measure** | 1-P09 GPU time per pass, fixed benchmark | M | | `bench.js`, `ui/`, `renderer.js` | Two runs within 5% on the owner's computer |
| | 3-P06 first half: plain AA on Low and Balanced | S | | `quality.js`, `grade.js` | `quality.test.js`; a drive past wires, by eye |
| | 3-P08 each texture once | M | 1-P01 | `pbrTexture.js`, `catalogue.js`, `ultraTextures.js` | No library PNG asked for on a computer; look at road, brick, paint from 1 m |
| **4. Smooth and in order** | 3-P03 chunk building within budget | L | 3-P02 | `districtWorld.js`, `geometryQueue.js` | `repro/build-steps.mjs`; no real frame over 25 ms at ten chunk lines |
| | 1-P04 split `main.js` | L | 1-P02, 1-P03, 1-P05, 1-P07 | `main.js` | All tests, smoke boot and equal draw counts after each stage |
| **5. The look** | 3-P07 / 11-P04 baked light, sky visibility first | L | 1-P01, 3-P03, step 3 | new bake tool, `sky.js`, a lighting node | Underpass darker than street; no leaks at ten places |
| | 11-P05 clustered lamps | L | step 3 | `localLights.js`, `lighting.js` | 48 lamps on High within 1 ms of today |
| | 11-P02 temporal AA, one street first | XL | step 3, 3-P02, 3-P10 | `grade.js`, 13 files with a `positionNode` | `repro/cross-11-temporal.mjs`; no trails behind people and cars |
| | 3-P05, 11-P03 wet streets: repair 3-25, puddles in the road, signs by calculation, then SSR | M | 3-P04, step 3; SSR after temporal AA | `grade.js`, `puddles.js`, `textures.js` | `repro/cross-11-game-ssr.mjs`: floor turns redder; night picture |
| **6. Later** | 1-P06 replay | XL | 1-P04 | many | A 60 s drive ends within 1 mm |

## What can go side by side
- **Step 1:** all three; 1-P01 and 1-P08 are far apart from 1-P02.
- **Step 2, two lanes.** `districtWorld.js`: 3-P04, 3-P10, 3-P13, 3-P02, one after another. `main.js`: 1-P03, 1-P05, 1-P07, one after another. 3-P01 beside both, with a small edit in `main.js`.
- **Step 3:** all three.
- **Step 4:** both, as the two files differ. While `main.js` is being split, nobody else changes it.
- **Step 5:** light and lamps meet in the lighting code, temporal AA and SSR in `grade.js`. One session for each pair.

## What only a real graphics card can decide
Until 1-P09 has run on the owner's computer, these stay behind a switch:
- whether temporal AA pays for itself, and whether High may give up MSAA for it;
- SSR and ambient occlusion in any preset, and which;
- clustered lamps: how many, and on which presets;
- the cost of baked light a pixel, and of plain AA on Balanced;
- whether 3-P02 stays under the frame time (its draws and triangles can be counted here);
- whether any chunk still causes a visible jolt.

## What only the owner can decide
- Fog, and rain (3-11, 3-P09).
- More lamps on Balanced: a note in `quality.js` says the owner had them reduced.
- How it looks. Every step with a picture as its proof waits for that yes.
