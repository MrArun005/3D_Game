# T2, blocks you leave stay in memory: independent check

Branch `review/09-leak`. Checked at b73d79f; fff1668 changes only `docs/review/09-leak.md` and `tools/leak-check.mjs` (git diff). Unrepaired side: `review/batch-1`.

**Verdict: pass, with the limits named at the end.** Nothing was repaired here.

All counts: `counted`, on a `software renderer`, Low preset, 96x60, `VITE_HOSTED=1` build, whole bay, people, bicycles, traffic and railway ON. Milliseconds are this machine's processor (two runs at a time) and only compare the two builds. No frame rate is claimed.

## 1. Do the uniform buffers level off, and whose are they?

Four places far apart, 36 blocks a lap. Release queue empty and garbage collected before each count.

| | lap 1 | 2 | 3 | 4 | 5 | 6 | unrepaired |
|---|---|---|---|---|---|---|---|
| WebGL buffers | 1,127 | 1,154 | 1,415 | 1,557 | 1,557 | 1,559 | 3,051, lap 2: 5,044 |
| WebGL programs | 304 | 304 | 354 | 368 | 368 | 368 | 739, lap 2: 1,165 |
| WebGL page memory, MB | 631 | 652 | 673 | 676 | 680 | 682 | 721, lap 2: 890 |
| WebGPU buffers | 1,177 | 1,539 | 1,753 | 1,779 | 1,805 | - | 3,631 |
| WebGPU programs | 171 | 200 | 210 | 210 | 210 | - | 184 |
| WebGPU page memory, MB | 612 | 633 | 636 | 638 | 639 | - | 842 |

- WebGL: level from lap 4 (216 blocks). WebGPU: nearly level; still +26 a lap (1.5%) at lap 5 (180 blocks). It was not run longer.
- Owners of the rise, lap 1 to last: things drawn for the first time (raceway, beach and its balustrade, railway, riverside) and blocks now standing. In the repaired build no block that is gone is among the twelve largest owners; in the unrepaired build they are nearly all of them.
- Driving instead of jumping, 4 m a frame. WebGL, 1.6 km: 1,136 buffers / 535 MB after, unrepaired 7,143 / 932 MB (after fewer laps). WebGPU, 0.8 km: 1,314 / 428 MB, unrepaired 5,238 / 943 MB (after fewer laps).

## 2. First visit to Little Tokyo

It is not the repair. WebGL, 480x300, everything that moves hidden, clock running. Share of pixels that differ (more than 24 of 255), left 300 columns only: the screen on the right changes its picture every 8 s.

| frames after arriving | 6 | 30 | 120 | 240 | second visit, 120 |
|---|---|---|---|---|---|
| repaired / old | 0.02% | 0.02% | 0.01% | 0.02% | 0.02% |
| repaired / old, second run | 0.00% | 0.02% | 0.02% | 0.02% | 0.01% |
| old / old, second run | 0.02% | 0.01% | 0.02% | 0.01% | 0.00% |

- Each build differs from its own later pictures: 0.7% between 6 and 240 frames, 2.1% between first and second visit, the same in all three runs. That belongs to the game.
- My first try showed 6.0% between the builds and 0.02% between two old runs. The difference was only the light on the left side of the street. That try stopped the clock two frames after arriving, so nothing could settle and its four "waits" were one picture. The likely reason is lamp light caught part-way; the lights were not logged in that try, so this is not proven. It did not come back with the clock running.
- Not repeated on WebGPU by me (session 3 reports 0.00 to 0.16% there).

## 3. Cost of releasing, page thread, per frame in which something waits in the queue

| | mean | worst |
|---|---|---|
| WebGL repaired, laps 1 to 6 | 0.50 to 0.61 ms | 2.9 ms |
| WebGL unrepaired, laps 1 and 2 | 0.22 to 0.24 ms | 1.4 ms |
| WebGL drive, repaired / unrepaired | 0.43 / 0.29 ms | 1.2 / 2.5 ms |
| WebGPU repaired, laps 1 to 5 | 0.80 to 1.45 ms | 20.3 ms (lap 1), then 4.5 to 10.4 |
| WebGPU unrepaired, lap 1 | 1.16 ms | 18.4 ms |
| WebGPU drive, repaired / unrepaired | 0.65 / 1.75 ms | 3.0 / 20.4 ms |

About +0.3 ms a frame on WebGL while blocks are being let go; nothing measurable on WebGPU. The step aims at 0.7 ms but one single release may overrun it. That was so before the repair. Not in this table: the forest frees its records at once, outside the queue; that was not timed. Shader builds per lap are the same in both builds, so freeing does not cause extra compiling here.

## 4. Graphics errors

None in the four game runs. After the device was lost on purpose (WebGL context lost, WebGPU device destroyed) and the city moved on, the queue emptied and nothing was thrown.

## 5. npm test

1,179 of 1,179 at b73d79f.

## Trying to break `src/core/drawRecords.js` (`repro/t2-torture.cjs`, plain colours, both backends)

| case | result |
|---|---|
| neighbour goes, shared material stays, 20 times | right |
| last user of a material goes and comes back, 20 times | right |
| everything goes, all comes back, 20 times | right, 0 buffers and 0 programs left |
| freed, then the same mesh drawn again, bundle recorded again | right |
| gone while `compileAsync` runs (in a bundle, and straight in the scene) | right; a few buffers stay (24 against 8 in the case where nothing is caught mid-build) |
| **freed, but its bundle still stands and is not recorded again** | WebGL right, **WebGPU throws** |
| **record made, never set up, then freed** (three patched by hand to get there) | **WebGL loses the neighbours' picture, WebGPU throws** |

All cases draw with shadows on, so shadow pass and main pass are both in them. The last two were not reached by anything the game does: blocks are freed together with their bundle, and the forest's meshes are not in one.

## Limits

1. **Rule for later code:** call `forgetDraws` only for a mesh that leaves with its bundle, or mark that bundle `needsUpdate`. It is not written at the function.
2. **three's private parts.** The test covers the version number, the argument order and `onDispose`. It does not cover `record._bindings`, `_textures.get(t).bindGroups`, `renderer._bindings.has`. If one of the first two is renamed inside r185, texture lists fill up again without a sound. `package-lock.json` holds 0.185.1 and the publish job uses `npm ci`, so this waits for an upgrade.
3. On any other three version the wrapper switches itself off with a console warning and the leak is back. The version test fails then, which is the guard.
4. Not checked: a real graphics card, a phone, presets above Low, an hour of driving, WebGPU past 180 blocks.

Run: `repro/t2-game.mjs`, `repro/t2-pictures.mjs` with `repro/t2-compare.py`, `repro/t2-torture.cjs`. Output: `repro/t2-logs/`.
