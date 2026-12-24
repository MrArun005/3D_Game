# Check of review/00-counters (T3), by session 14

**PASS at 391c436** (software renderer, counted; no real graphics chip has seen it).

| Question | Answer |
|---|---|
| Draws and triangles | **Pass.** Equal to mine in every frame of the game itself, on both backends |
| Texture memory and picture buffers | **Pass.** Within 0.02% of mine, Ultra included |
| Shader programs | **Pass.** A true figure now; what it counts is explained below |
| Longest build step | **Pass.** Seen in the running game, and equal to my own timer |
| What counting costs | **Pass.** About 5 millionths of a second more a frame in node, no garbage |
| `npm test` | **Pass.** 1,205 pass, 0 fail, 1 skipped |

What had failed on the way, all repaired by session 13: late files, multisampled buffers, programs and longest step (db3b693); Ultra's textures 506 MiB short (7c30579).

## How
The branch was built as the public edition (`VITE_HOSTED=1`). `scripts/counters-check.mjs` counts each draw, texture and buffer at the browser's own graphics calls, and compares every frame with `stats.snapshot`. It shares no code with the branch or its test. Software renderer; draws are counted and then dropped. Numbers are *counted*, none is a frame rate. Raw: `raw/counters-391c436/` (final), `raw/counters-7c30579/`, `raw/counters-aeb8be9/`, `raw/counters-db3b693/`.

## What was run
- **391c436:** Balanced, High and Ultra on both backends; window 960x540, then 1800x1000 and 700x500. Far places and back on Balanced and High. The WebGPU Ultra run ended after "driving": the browser closed.
- **7c30579** (differs only in how Ultra's sizes are booked): Balanced, High and the iPhone 15 screen on both backends; Medium on WebGPU; change of preset from Balanced to High and to Low; files slowed by 6 and 12 seconds.
- **aeb8be9:** Medium on both backends, change from High to Low, files slowed by 12 seconds.
- In the car, driving, on foot, walking, F3 open, after the menu.

## Draws and triangles
Every frame is equal, to the triangle, except those in which three draws the shadow map *between* frames and clears its counter before the game reads it. Of 124 such frames in fourteen runs, 122 were traced to three's `compileAsync`; the other two were not traced. The figure is right as "this frame"; it is not all the chip did. The branch now says so beside `sample()`. It is older than the branch: finding 14-17. The branch's note blames the loading of blocks, as I first wrote; it is mostly the start-up warm-up that runs on after the loading card. One word to change, no reason to wait.

## Memory

| MiB, at the spawn | Counted: textures + picture buffers | The game says |
|---|---|---|
| Ultra, WebGL, 3840x2160 | 1,642.7 + 632.8 | 1,642.6 + 632.8 |
| Ultra, WebGPU, 3840x2160 | 1,670.5 + 474.6 | 1,670.4 + 474.6 |
| High, WebGL, 960x540 | 644.1 + 39.6 | 644.0 + 39.6 |
| High, WebGPU, 960x540 | 690.9 + 29.7 | 690.8 + 29.7 |
| Balanced, WebGL | 437.6 | 437.5 |
| Balanced, WebGPU | 394.6 | 394.6 |

One reading on 7c30579 was 0.7% apart while files were arriving, and equal in the next. On WebGPU the test's own canvas is taken out, and one sample of the depth picture is counted under textures, as the game does.

**Do the numbers come down?** Shapes and programs do when blocks are let go. Textures do not (Balanced, WebGL: 438 at the start, 532 back at the spawn), by the game's count and by mine alike: the game keeps its surfaces. After High to Low they fall from 659.3 to 382.7, mine 382.8 (WebGL, aeb8be9).

F3 writes MB and counts in units of 1,048,576; the suite counts in millions. The same memory reads 5% apart. The suite's README says so.

## Programs and the longest step
- **Programs** are the shader stages three holds now. The browser may hold more: on WebGL three r185 forgets a program without deleting it (`WebGLBackend.js:1484`), and it goes when the browser clears up. On Balanced 530 were held of 1,077 made. Do not read the figure as "compiled so far".
- **Longest step:** 6 to 85 ms while new blocks loaded here. My own timer round every step gave the same figure in all but one view, where a block was still unfinished: a step is reported when its block is done. This machine is slow and was busy, so these are not times for a player.

## Who reads the new fields
F3 was read in the running game and agrees. `/perf`, the banner and `tools/car-shots.mjs` were read in the code only. The benchmark suite does not count twice on this branch (checked in the running game): see `check-13-suite.md`.

## Not checked
A real graphics chip; Safari; Ultra on WebGPU after a long drive.
