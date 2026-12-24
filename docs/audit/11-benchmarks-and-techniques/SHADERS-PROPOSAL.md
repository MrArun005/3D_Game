# Proposal 11-P-shaders: WebGL finds its shaders again instead of building them for every block

**Not approved, not in any game branch.** For Arun to decide. Measured on `1315d36` (`review/batch-1`) with and without the patch, public edition, WebGL. Software renderer: counts and pictures carry over to a player, milliseconds do not.

**In short:** one condition goes. Over the same 513 blocks the game makes 335 shader programs instead of 3,578. The picture stays the same, all tests pass, memory does not rise. On this machine it spends about a quarter of the time on shaders at each new block. Nobody has seen it on a real graphics card yet.

## The nine points

1. **Today.** The city's repeated things (parked cars, signs, windows, road paint, trees) are drawn as instanced meshes. On WebGPU `core/cityInstances.js` gives their positions to the shader in a form that is the same in every block. `src/main.js:1805` switches that on for WebGPU only.
2. **Verified limitation.** On WebGL three.js writes a running number and the number of copies into the shader's text, so almost no text is ever met twice: 3,551 different texts among 3,578 programs over 513 blocks. The page then waits for the driver at new blocks (`PROGRAMS.md`).
3. **Solution.** Use the same form on WebGL. The whole change (`shaders-webgl.patch`; applies to `1315d36`, and to `review/batch-1` as it is now, `b0072b8`; not to the old `a23e3a4`):

```diff
-    cityInstances: renderer.backend.isWebGPUBackend && !new URLSearchParams(location.search).has('legacyinstances') && installCityInstances(),
+    cityInstances: !new URLSearchParams(location.search).has('legacyinstances') && installCityInstances(),
```

   `?legacyinstances` still turns it off, now on both backends, so a problem can be ruled in or out by an address.
4. **Expected quality.** The same picture. Fewer and shorter stops when new streets appear, for players on WebGL: Firefox or Safari without WebGPU, older machines. WebGPU players notice nothing.
5. **Performance cost.** Draws and triangles: identical in all compared views on Low (4 of 5 to the triangle) and the phone preset. On Medium and High up to 8 draws and 21,000 triangles fewer (see "Draws" below); no saving is claimed. Page memory after 513 blocks 477 MB against 498; graphics buffers 149.1 MB against 149.2 (counted). Download: nothing.
6. **Complexity.** S: one line. The code it switches on has run on WebGPU since before the audit.
7. **Needs first.** The leak repair T2 (in `review/batch-1`). Not tested without it.
8. **Accepted when.** `programs.mjs` on WebGL, Low, makes fewer than 400 programs over the whole bay and back; no program fails to link; `npm test` passes; and on one real computer with `?webgl` a two-minute drive shows no new visual fault and no more long frames than before.
9. **Verified by.** The checks below, then a person on a real GPU and a real phone. That last part is open.

## The checks

**Tests.** Full `npm test` on the patched copy: 1,200 of 1,200.

**Vertex attributes** (the worry was WebGL2's guaranteed 16). Counted in the driver for every program, on five presets, by day, sunset, night and rain: **at most 9**. 26 kinds of instanced material; five use 9 (parked cars, wear decals, the shadow material, one unnamed standard material, and the far stand-in fronts, which the patch does not touch), eight use 8, the rest fewer. The highest before the patch was also 9. The test device itself offers exactly 16, so every run here *was* the "only 16" case: 0 failed links. The game has no check of its own for this limit; at 9 it does not need one.

**Pictures**, before and after, 640x360, clock, shader time and random numbers frozen, people off. Share of pixels that differ visibly (more than 24 of 255):

| Preset | Views and light | Largest difference | Two runs of the old build |
|---|---|---|---|
| Low | Tokyo day, sunset, night, rain; Regent Street day | 0.001% | 0.000% |
| Medium | Tokyo, Regent Street, trees, city from above; each day, sunset, night, rain | 0.13% | 0.21%, and 8% for rain from above |
| High | Tokyo x4, city from above by day, trees at sunset | 0.11% | 0.007% (Tokyo only) |
| Ultra, each run alone | Tokyo day, night | 0.000% | not run |
| Phone preset, touch page | Tokyo x4, Regent Street day, city from above by day | 0.000% | not run |

The three with the most difference among the views without a like-for-like control were looked at: birds, a bus, raindrops, single pixels. **Shadows and the far stand-in buildings are the same.**

**Draws.** Medium in Tokyo by day drew 4 draws and 20,650 triangles fewer with the patch. Traced object by object: one train car, its shadow, and two pieces of country beside the railway, to the triangle. The railway builds itself and runs by the time since the start, and the old build takes about a minute longer to start on this machine. None of it goes through the patch, and none was in the picture. The other small differences were not traced; two runs of one build also differ by a few draws.

**A false alarm, for the record.** Ultra went black twice with the patch: the graphics context was lost and 180 programs failed. Both times two Ultra games ran side by side and the 16 GB of this machine ran out. Alone, it runs without an error; the graphics process peaks at 6.2 GB with the patch and 6.7 GB without (software renderer, so that is no player's figure).

**The same 513 blocks**, Low, whole bay and back in jumps:

| | without | with |
|---|---|---|
| Programs made | 3,578 | **335** |
| Alive at the end | 260 | 181 |
| Shader texts written by three | 3,588 | 518 |
| Page memory | 498 MB | 477 MB |
| Graphics buffers | 149.2 MB | 149.1 MB |

**Steady drive**, 1.5 km at 30 m/s, 10 new blocks, both builds side by side. **This machine only.** Mean, and lowest to highest run:

| | without | with |
|---|---|---|
| Low, 5 runs: shader work a block | 930 ms (766 to 1,182) | **212 ms** (162 to 273) |
| Low: all time above the usual frame, a block | 1,958 ms (1,624 to 2,350) | 1,047 ms (828 to 1,255) |
| Low: frames over 100 ms, of 3,000 | 24 (22 to 27) | 14 (11 to 17) |
| Medium, 3 runs: programs made | 368 to 388 | 44 to 48 |
| Medium: longest single stop | **33 to 44 s** | 0.8 to 1.1 s |

The long stop on Medium came once in every run without the patch and never with it. In a fourth pair it was caught: 34.8 s inside one `getProgramParameter` call, 21 frames after the measuring began, where the page waits for shaders the driver still has in its queue. How many seconds is this machine's slow software compiler; a real driver is far faster. Apart from that one stop, Medium's time above the usual frame is about the same in both builds; it is the shader work that falls.

## Not checked
A real graphics card, a real phone, Safari, Firefox. Little Tokyo, Regent Street, the river and a view from above were seen; other districts only counted. Sunset, rain and the far view on Ultra; sunset and rain from above on High and the phone. People and traffic were off in the pictures and on in the drives.

Repeat: `repro/shaders-picture.mjs`, `repro/shaders-compare.py`, `repro/programs.mjs`, `repro/shaders-drive.mjs`; numbers in `repro/log.txt`.
