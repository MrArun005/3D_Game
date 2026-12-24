# Do shader programs pile up while the city streams?

Asked by the lead, 24 December 2026. Compared: `a23e3a4` and `review/batch-1` at `1315d36` (with the leak repair, T2). Public edition, Low, a software renderer with the draws dropped. Everything is **counted at the graphics calls**; milliseconds are this machine's processor and only compare two builds.

**Answer: with T2 they level off on both backends. No second leak. But WebGL still builds new shaders for almost every new block: 13 programs a block over the first 156, 6 over the whole drive. One condition in `src/main.js:1805` cures most of that.**

## The drive

80 steps across the whole bay and the same way back: over 510 blocks built. Garbage collected before each count.

| | Blocks | Made | `deleteProgram` calls | **Alive at the end** | Alive on the way | Page memory at the end |
|---|---|---|---|---|---|---|
| WebGL, a23e3a4 | 513 | 3,391 | 0 | **3,391** | only up | 1,061 MB |
| WebGL, 1315d36 | 513 | 3,440 | 0 | **404** | 260 to 431 | 507 MB |
| WebGPU, a23e3a4 | 531 | 228 | none exists | **228** | nearly level after 54 blocks | 2,667 MB |
| WebGPU, 1315d36 | 532 | 378 | none exists | **214** | 214 to 237 | 513 MB |

The number alive on WebGL goes up and down with the place you stand in (260 five times, the last at block 462); it does not grow with the blocks.

**The empty `destroyProgram` is not a leak.** three never calls `gl.deleteProgram`, but once nothing holds a program the browser frees it when it collects garbage. Tested by itself (`repro/program-freed.cjs`), growth of Chromium's graphics process after 700, 1,400 and 2,100 programs: held 82 / 144 / 206 MB; let go without deleting 82 / 15 / 15; deleted 6 / 7 / 7. So it comes back late, not never. My note at 9-02 ("the program itself has to be deleted") was wrong. Chromium only; Safari and Firefox not tested.

## Why a WebGL program is almost never found again

three finds a program by its whole text. An InstancedMesh whose matrices fit the uniform block limit puts them in a uniform block, and that block's text holds two things that differ from mesh to mesh (`three.webgpu.js:18323`, `66025-66033`, `65168-65171`):
- the node's own number: `NodeBuffer_1234`, `buffer1234`;
- the number of copies: `mat4 name[37]`.

Of the 3,440 programs 3,408 had a text never seen before. With only the node numbers taken out, 818 different ones remain.

On WebGPU the game already avoids this: `core/cityInstances.js` gives each block's matrices as named vertex attributes, so the text is the same in every block. `src/main.js:1805` switches it on for WebGPU only.

## The smallest repair (tried in a scratch copy, not pushed)

In `src/main.js:1805` drop `renderer.backend.isWebGPUBackend &&`. WebGL, Low:

| | 1315d36 | with that change |
|---|---|---|
| Programs made after 54 blocks | 1,134 | 210 |
| after 105 blocks | 1,734 | 238 |
| after 156 blocks | 2,307 | **247** |
| Alive after 54 blocks | 321 | 191 |
| Processor time for the frames of those 54 blocks, both run side by side, once | 71.4 s | 14.5 s |
| Graphics buffers after 54 blocks | 113.5 MB | 115.4 MB |
| Draws, three views | 389, 421, 367 | the same; triangles too, but for 56 of 1.6M in one view |

Pictures of three places by day: 0.2 to 2.5% of the pixels differ, where two runs of the same build differ by 0.05% at most. Looked at for the two with the larger difference: it is the advertising screens, which change every 8 s, and small signs. Roads, buildings and trees are the same. No WebGL error was logged. The `ownedGeometry`, `forest` and `drawRecords` tests pass with it (9 of 9).

Why it matters: building shaders while driving can stop a WebGL game for a moment at a new block. How long on a real computer: **not measured**.

Before it goes in: the full `npm test`, night and rain pictures, Medium and High, a phone (it adds four or five vertex attributes a mesh, and WebGL2 promises only 16), and a real GPU.

What stays after it: a few programs still come and go, mostly sprites and materials whose last block left. On WebGPU T2 costs 150 rebuilt pipelines over 532 blocks for the same reason. Small; leave it.

## 9-05: which download figure

**38 MB** (Low, Balanced, Medium), 39 on High, 31 on a phone: files asked for before you can drive, first visit, compressed as GitHub Pages sends them. Slice 14 counts that. Slice 9's 49 MB is High from a test server that does not compress `.glb` and `.bin`; add that and its own server gives 39.1 on High and 37.7 on Balanced. BUDGETS and the tracker should carry **38 MB against 25**, with "Balanced, first visit, as sent" beside it. The phone figure is slice 14's; not repeated.

## Not covered
Jumps of 250 m, not a steady drive. Traffic and people on; no night, no rain. Low only. Real GPUs, Safari, Firefox: not run.

Repeat: `repro/programs.mjs`, `repro/program-freed.cjs`, `repro/programs-picture.mjs`; numbers in `repro/log.txt`.
