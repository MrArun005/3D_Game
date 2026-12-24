# T2, finding 1-21: blocks you leave stay in memory

**Cause.** three keeps its drawing state for a mesh until the mesh's *material* is disposed. The city shares its materials and never disposes them. Shared textures also list every bind group that ever read them.
**Repair.** `src/core/drawRecords.js` notes each piece of drawing state as three makes it. When a block goes, `districtWorld.js #releaseChunk` queues it in the existing `BlockRetirement`: first the blocks still standing are marked to be recorded again, then the state is freed, then the buffers. Also: one lens material for all signals, the lamp glare's own material goes with its block (3-16), and `forest.js` lets go when it makes a tree batch bigger. `main.js`: one word (`renderer`).

## Counted on the public edition (the acceptance run)
`VITE_HOSTED=1`, whole bay, with the packs of `tools/bake-city.mjs`, as `pages.yml` builds it. Software renderer, Low, 96x60, four places round and round: Kingsway and three outside the compact map, 36 blocks a lap, 144 blocks from lap 1 to lap 5. Release queue empty, garbage collected before each count. `node tools/leak-check.mjs <dist> webgpu|webgl 5 --bay`

| lap 1 -> lap 5 | unrepaired | repaired | repaired, band |
|---|---|---|---|
| WebGPU page memory | 874 -> 2,916 MB | 470 -> 474 MB | 470 to 474 |
| WebGPU uniform buffers | 4,322 -> 20,460 | 1,135 -> 1,525 | 1,135 to 1,525; from lap 2: 1,426 to 1,525 |
| WebGPU programs | 167 -> 192 | 155 -> 183 | 155 to 183; from lap 2: 181 to 183 |
| WebGL page memory | 652 -> 1,376 MB | 506 -> 513 MB | 506 to 513 |
| WebGL uniform buffers | 3,471 -> 14,148 | 1,113 -> 1,424 | 1,113 to 1,424; from lap 3: 1,380 to 1,424 |
| WebGL programs | 862 -> 3,341 | 301 -> 356 | 301 to 356; from lap 3: 349 to 356 |

**The step up in buffers and programs is not blocks** (`--records`, WebGPU): after every lap, nothing was held for a block that is gone. What came on top was things drawn for the first time: shops, the garage, the hotels, the sea railing, new tree batches, cars.
**Pictures on the public edition**, WebGPU, three places, same visit in both builds: 0.00 to 0.16 % of pixels differ. No graphics error in any run.

## Counted on the compact map (second case)
Built game, software renderer, Low, compact map, 96x60, four places driven round and round, release queue empty, garbage collected. `node tools/leak-check.mjs <dist> webgpu|webgl 6 <folder> --classes`

| | after lap 1 (29 blocks) | after lap 6 (174) | band over those 145 blocks |
|---|---|---|---|
| WebGPU page memory | 333 MB | 338 MB | 333 to 340 |
| WebGPU uniform buffers | 1,471 | 1,611 | 1,471 to 1,611 |
| WebGPU programs | 156 | 165 | 156 to 165 |
| WebGL page memory | 355 MB | 360 MB | 355 to 360 |
| WebGL uniform buffers | 1,406 | 1,575 | 1,406 to 1,575 |
| WebGL programs | 349 | 343 | 339 to 349 |

Before, lap 1 to lap 2 alone (29 blocks): WebGPU 464 -> 644 MB, buffers 3,101 -> 4,940; WebGL 434 -> 558 MB, buffers 2,752 -> 4,287, programs 647 -> 988.
The small rise in buffers is what the public run above explains: things drawn for the first time.

**The remaining 1 MB a block** was the textures' lists of dead bind groups (31 a block), the glare materials, and counts taken while the release queue was still full. With all three dealt with, page memory rises about 0.03 MB a block.

**Graphics errors:** none in any run with the repair, WebGPU validation included.
**Pictures** (`09-leak.jpg`: rows are WebGPU before, after, WebGL before, after): kingsway-corner, little-tokyo at night, kingsway-ave; same lens, clock stopped, vehicles hidden. Second visit, pixels that differ by more than 24 of 255: 0.00 to 0.16 %; two pictures of one build differ as much. The first visit to little-tokyo differs more (2.0 and 6.3 %), and so do two visits in the old build (7.3 %).

## Tests
`test/drawRecords.test.js`: the real city, three laps, nothing held for a block that is gone; fails without the repair. It names three r185 and reads the private call's arguments. On another three version nothing is wrapped, the game runs, the leak is back and the console says so. All 1,179 tests pass.

## Limits
- No real graphics card, no phone, no hour-long drive. 174 and 180 blocks, Low only, with people, bicycles and railway off.
- What a release costs in time was not measured. It uses the existing 0.7 ms a frame, so the queue takes more frames to empty than before.
- Leaks outside the blocks (traffic, people, effects) were not looked for.
