# 3-world: district, streaming, water, weather, landmarks

All 51 files were read whole. Code under audit: `main` at a23e3a4. 28 findings: no P0, 9 P1, 19 P2; 16 proposals (3-26 to 3-28 were added on 24 Dec, the first two seen while repairing the lift bridge; `rail-and-disc.jpg`). Slice 1 cross-checked the P1 findings; its corrections are in.
Scripts that repeat the numbers are in `repro/`. Triangles, points and bytes are **counted**; costs marked estimate are estimates; nothing here is real GPU.
Timings come from a container processor in node with no GPU. Read them as proportions, never as a player's frame rate.

## How it works, and what depends on it
- `district.js` turns the district file into roads, plots, water and heights. Physics, traffic, police, maps and missions all ask it.
- `districtWorld.js` builds the city in 256 m chunks round you: 3x3 on most presets, 5x5 on High and Ultra. A chunk is built in steps for about 2 ms a frame, and drawn as one recorded bundle.
- Outside the ring one simple box stands for each building (the "stand-ins"), with one flat mesh of all roads.
- `catalogue.js` loads the authored assets and merges them per chunk, partly in a worker. `cityPack.js` fetches finished Regent Street cells.
- Water, beach, port, hills, mountain road, army base and landmarks are built once, or near you, beside the chunks.
- The live site is the "hosted" edition: it plays the **full map** and leaves out everything in `landmarks.js`. An ordinary local build plays the compact city with them.

## What is sound
- Late work never lands in a released chunk: every await in the merge path checks for it. GPU buffers are freed over several frames.
- Trees have three levels and cast shadows from hidden simpler copies. Distant traffic, lamp glare and streaks are one draw each.
- Road wear and paint are worked out in the shader. The army base is built in small steps and is the model for the rest.
- `npm test`: 1,173 passed, none failed. None of the nine P1 findings is covered by a test.

## The five things that matter most
1. **The live site's lift bridge is missing (3-01).** A bare road crosses the river with no walls for most of its length; a car can leave it sideways.
2. **Long roads lose their furniture (3-02, 3-19).** A whole road belongs to the chunk at its middle. On the full map 21% of road points have that chunk outside the ring of the common presets, so lamps, trees and parked cars beside you are absent. On High and Ultra they also vanish as you turn the camera.
3. **Chunk building breaks its own time budget (3-03).** Over a third of building frames took more than 4 ms against a budget of 2, the worst about 60 (container processor).
4. **What makes a wet city look modern is written but off (3-05, 3-06, 3-07, 3-11).** Puddles, reflections, ambient occlusion and rain are behind address flags on every preset, and the reflection switch does not work even when set (3-25).
5. **Materials are never freed (3-16).** Every chunk leaves some behind. A leak is a release gate in the directive; its size is still to be measured. (Ultra's double textures, 3-08, are now P2: that preset has its own limit.)

## The Rendering list of directive section 5
Costs to add are estimates from the code and from what three.js r185 ships. All are **estimates**; none was timed on a GPU.

| Item | Today | On in which presets | Cost to add or finish |
|---|---|---|---|
| Physically based materials | Yes: standard materials with colour, normal and roughness maps. Matt parts and the mountain plants are not | All | Small: light the plants (3-20) |
| Stable shadows | Yes. Up to 3 cascades on WebGPU; one plain map on WebGL | Near only (160 m) on Balanced and Medium; all on High and Ultra; **none on Low and Mobile** | 3-04 pays some back |
| Contact shadows | A dark patch painted under your car; no screen-space pass | All | `SSSNode` ships with three: one pass plus depth. Medium |
| Screen-space reflections, with fallback | `?ssr` only, and **broken**: it darkens the road and reflects nothing (3-25). Cars mirror a small painted street | **None** | Repair first, then one pass plus a normal target; needs a GPU measurement |
| Reflection and irradiance probes | One map for the world, noon or night | One map, all | One cube probe a district is moderate; `LightProbeGrid` ships but memory and leaking need a trial. Large |
| Baked indirect lighting | No | None | Sky visibility per vertex at chunk build: no draw, no texture, more build time. Medium |
| Ambient occlusion | GTAO at half resolution, `?ao` only. Baked occlusion in the kit's own maps | **None** (kit maps: all) | Two passes plus a normal target. Small to switch on, unmeasured |
| Atmospheric scattering | No: a painted gradient by hour | Gradient, all | A small lookup table a few times an hour. Medium |
| Volumetric or approximated fog | Height haze, `?haze` only | **None** | No extra pass. `GodraysNode` ships: one pass |
| Temporal anti-aliasing | No. MSAA on Medium, High, Ultra; SMAA on High, Ultra | Neither on Mobile, Low, Balanced | `TRAANode` ran on both backends in a test page, and chunks in bundles gave right motion vectors. The work is last frame's position for people, trees and tracks. Large |
| Adaptive exposure | No: one fixed number | None | Reads the smallest bloom level. Medium |
| Cinematic grading | Yes: per hour, plus six named looks | All, unless `?nopost` | Done |
| Wet roads | A smoother, more reflective tarmac after dark in Little Tokyo | All | Needs reflections to pay off |
| Puddles | Built, `?puddles` only: 120 fixed spots, 7 of them under a raised deck, and 26 of 120 inside the compact city | **None** | Better drawn in the road material than as separate planes. Medium |
| GPU particles | No: moved on the processor | None | Vertex-stage motion works on both backends; compute is WebGPU only. Medium |
| Weather changes | Rain and storms exist, `?rain` only, switched off at the owner's request | **None** | Medium, after a decision (3-11) |
| Time of day | Yes: one table, smooth | All | Reflections still jump between two states (3-07) |

## Fog and download: what the code holds (sessions 12-fog and 14-download compare)
- **Fog:** `renderer.js` records the owner's instruction of 2026-09-13, no fog anywhere; the directive now lists fog. The owner decides. `core/haze.js` is a finished height haze behind `?haze`: starts at 260 m, covers 55% at most, thins with height, leaves the sky alone, adds no pass. It changes every material's shader, so it is a boot-time choice.
- **What haze would hide:** the holes of 3-15 begin at about 260 m, just where it starts. Fix them, do not cover them.
- **Download (counted):** `textures/ktx2` 11.8 MB, `textures/ultra` 150.6 MB, `models` 70.0 MB on disk, not all fetched. Second copies as PNG 8.6 MB (3-09). The Himalaya range is 1.4 MB, fetched at boot on the full map.
- **Streaming:** the chunk key follows the car, not you on foot (1-03, main.js:3903). 3-02 makes that worse: both must be fixed for a walker to see a full street.

## Other directive items that touch this slice
- **Surface wear, cracks, decals:** exist, on all presets. Puddles and decals use the same depth offset and would fight where they meet.
- **Vegetation and terrain:** exist. The mountain plants are unlit.
- **Culling and bounds:** chunks are culled whole. The right bounds are computed, and one test ignores them (3-19).
- **Compression:** KTX2 exists for the kit; computers still load PNGs as well (3-09).
- **Leaks:** two materials a chunk (3-16) and one a burst (3-17). Geometry is freed.
- **Adaptive resolution:** exists (`core/screenPixels.js`). `autoResolution` in `renderer.js` is no longer called by anything.

## Where the directive or the notes are wrong
- `CLAUDE.md` describes puddles that come and dry, and slower traffic in rain. No player gets either.
- `main.js:2273` says rain comes in night spells; line 3865 turns that off.
- `districtWorld.js:647` says a late chunk is invisible; it is a hole (3-15). Line 2575 says shadows come only from your own chunk; they come from nine (3-04).
- `budgets.js` says it holds the only copy of the build budget; `districtWorld.js:49` has another.

## What could not be checked
- **Frame rate, GPU time and real GPU memory:** no GPU here. Texture sizes are added up from file dimensions.
- **How any of it looks:** no browser was run. 3-15, 3-19 and 3-20 need a look on a real screen.
- **The 60-minute leak test:** only 12 chunk rebuilds were followed.
- **Chunk times with real props:** prop merging was stubbed, and the baked Regent cells are made only at deploy.
- **WebGPU pipelines and buffer copies:** read, not run. Shared shapes such as parked cars seem to get their own GPU buffers in every chunk (`core/cityInstances.js`); the bytes were not measured, so it is not a finding.
