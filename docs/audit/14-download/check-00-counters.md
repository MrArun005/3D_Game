# Check of review/00-counters (T3), by session 14

**Interim, on db3b693. Session 13 has one more commit to come; the whole check is repeated on it before any PASS.**

| Question | Answer so far |
|---|---|
| Draws and triangles | **Pass.** Equal to mine in the frames of the game itself |
| Texture memory | **Fails.** Late files and multisampled buffers are missing: on High 93 of 748 MiB on WebGL |
| Shader programs | **Fails.** Always 0 |
| Longest build step | **Fails.** Always 0, here and in the benchmark suite |
| What counting costs | **Pass.** 2 to 4 millionths of a second a frame in node, no garbage |
| `npm test` | **Pass.** 1,199 of 1,199 with `--expose-gc` |

## How
The branch was built as the public edition (`VITE_HOSTED=1`). `scripts/counters-check.mjs` counts each draw, texture and buffer at the browser's own graphics calls, and compares every frame with `stats.snapshot`. It shares no code with the branch or its test. Software renderer; draws are counted and then dropped. Numbers are *counted*, none is a frame rate. Raw: `raw/counters-db3b693/`.

## Draws and triangles
Low, Balanced, High and the phone preset; both backends (Low on both, phone on WebGPU only); 960x540, 1299x731 and an iPhone 15 screen; in the car, driving, on foot, walking, with F3 open, after the menu, in eight far places and back. In a typical run every frame is equal, to the triangle.

The frames that differ have one cause, traced on High with WebGPU: three's `compileAsync` draws the shadow map *between* frames, and three clears its counter before the game reads it. At the spawn that was 23 of 41 frames, about 232 draws and 0.8 million triangles each. The figure is right as "this frame"; it is not all the chip did. A note belongs beside `sample()`. It is older than this branch, and is finding 14-17: mostly the start-up warm-up that runs on after the loading card, not the loading of blocks, as I first wrote.

## Texture memory

| MiB, at the spawn | Counted, textures | Counted, multisampled | The game says | Missing |
|---|---|---|---|---|
| High, WebGL, 1299x731 | 675.4 | 72.4 | 655.3 | 92.5 |
| High, WebGPU, 1299x731 | 720.2 | 58.0 | 700.1 | 78.1 |
| Balanced, WebGL, 960x540 | 426.9 | 0 | 424.2 | 2.7 |
| Balanced, WebGPU, 960x540 | 399.3 | 0 | 394.6 | 4.7, of which 2.0 is the test's own canvas |
| Phone, WebGPU | 213.8 | 0 | 207.0 | 6.8, all of it the test's own canvas |

- **Late files (new).** A texture used before its file has arrived is booked as one pixel and never again (three, `Textures.js:382-392`). On High, 15 textures: 20.0 MiB. It depends on the order of arrival, so two runs of the same game can differ. Compressed files too: 1 MiB on a phone run with slowed files.
- **Multisampled buffers.** Known to session 13, who is adding them.
- F3 writes MB but counts in units of 1,048,576; the suite counts in millions. The same memory reads 5% apart.

**Do the numbers come down?** Shapes and programs do: 504 shapes on foot, 392 to 578 later on WebGL. Textures do not: 424 at the start, 542 after eight places and still 542 back at the spawn, by the game's count and by mine alike. So that is the game keeping its surfaces, not a fault of the counter. After a change from High to Low, 405.5 against my 405.6. On WebGPU the game reads 394 at the start and 520 after the round.

## Two readings that are always 0
Both are older than this branch.
- **Programs:** `stats.js` reads `renderer.info.programs`; three r185 has only `info.memory.programs` (491 at that moment). So a hitch caused by building a shader is never named as such.
- **Longest step:** `districtWorld.js:743` hands over the total only, and `main.js:1917` would drop a second value. F3, `photo.line()` and the suite's `worstBuildMs` (`app.js:157`) say 0. In the owner's device runs that would read as "no hitch from building".

## Who reads the new fields
F3 and `photo.line()` were read in the running game and agree. `/perf`, the banner and `tools/car-shots.mjs` were read in the code only: right. The suite does not count chunks twice on this branch: the old field is gone, and it takes its reading after the frame's own. `districtWorld.bundleStats()` has no caller left.

## Not checked
A real graphics chip; Safari; Medium and Ultra; WebGL on the phone preset; the suite run as a whole against this branch.
