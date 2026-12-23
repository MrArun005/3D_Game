# Techniques that could carry Nightfall Drive further

Audit slice 11, part B. three.js r185 (0.185.1) as installed in `node_modules`. Written 2026-12-23 (IST).

**Cost labels.** `measured by others` has a link and names the machine. `estimate` says from what. Nobody has measured any of this in this game, and this machine has no GPU.
Where I found no trustworthy number, it says so.

## The ground everything stands on

Support from [MDN's browser-compat-data](https://github.com/mdn/browser-compat-data) 8.1.14, dated **2026-12-17**; WebGPU cross-checked with the [gpuweb status page](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status).
Current releases that day: Chrome 159, Firefox 162, Safari 27.3 (Mac and iPhone).

| | Chrome desktop | Chrome Android | Safari Mac / iPhone | Firefox |
|---|---|---|---|---|
| WebGPU, compute, indirect draws | 113; 144 for wider coverage | 121 | 26 / 26 | Windows 141; Apple-silicon Mac 145 to 147; **no** Linux, Intel Mac or Android |
| Subgroups | 134 | 134 | 27.3 | no |
| GPU timestamps | 121 | 121 | 26 | no |
| Multi-draw indirect | behind an experimental flag only | no | no | no |
| OffscreenCanvas | 69 | 69 | 16.4 | 105 |
| OPFS | 86 | 109 | 15.2 | 111 |
| SharedArrayBuffer (needs page isolation) | 68 | 89 | 15.2 | 79 |
| WebAssembly SIMD / threads | 91 / 74 | 91 / 88 | 16.4 / 15.2 | 89 / 79 |
| Convolution, HRTF panning | all | all | all | all |

What follows:

- **WebGL must stay a real version of the game**: Firefox on Linux, older iPhones, blocked GPUs.
- three r185 runs compute on WebGL through transform feedback (`node_modules/three/src/renderers/webgl-fallback/WebGLBackend.js:862`): simple per-element work only. No indirect draws, no atomics.
- **SharedArrayBuffer is shut** where the game is hosted. It needs two response headers; none are set (`public/_headers`, `vercel.json`), and GitHub Pages cannot set them ([open request](https://github.com/orgs/community/discussions/13309)). A [service-worker workaround](https://github.com/gzuidhof/coi-serviceworker) exists, reloads the first visit and would have to be merged into the game's own worker.

## Verdicts

| # | Technique | For this game | Effort | Verdict |
|---|---|---|---|---|
| 1 | Compute: skinning, particles, crowds | small | M | wait (particles: prototype) |
| 2 | Compute: culling with indirect draws | unknown until measured | L | prototype |
| 3 | Clustered lighting | large, at night | M | **prototype, then ship** |
| 4 | Probes and baked indirect light | large, always | L | **do now** |
| 5 | Temporal AA and upscaling | large, always | L | **prototype first of all** |
| 6 | Screen-space reflections | medium, on High | M | prototype, after 5 |
| 7 | Screen-space indirect light | small | S | wait |
| 8 | Compressed and streamed textures | small: mostly done already | S / L | **remove the second copies**; streaming wait |
| 9 | Virtual textures | none | XL | no |
| 10 | Meshlets | none | XL | no |
| 11 | Impostors | medium | M | prototype |
| 12 | Bindless-like tricks | medium | M | prototype (arrays) |
| 13 | WASM threads and SIMD | small | L | no (threads); wait (SIMD) |
| 14 | Workers and OffscreenCanvas | medium: load and hitches | M | **do now** (workers); whole renderer: wait |
| 15 | OPFS | small | S | no |
| 16 | Convolution and acoustics | large, always | S to M | **do now** |
| 17 | Procedural animation; motion matching | large, near you | M / L | **do now**; prototype |

---

## 1. Compute shaders: skinning, particles, crowds

- **In three r185:** yes, `Fn().compute()`, with a sort in `examples/jsm/gpgpu/BitonicSort.js`.
- **On WebGL:** transform feedback handles skinning and simple particles; anything that appends or counts does not work.
- **Cost.** `measured by others`: ten million particles at about 63 fps on a GTX 1060 ([TU Wien thesis, 2023](https://www.cg.tuwien.ac.at/research/publications/2023/PETER-2023-PSW/PETER-2023-PSW-.pdf)). That is three orders of magnitude beyond what a street needs.
- **For this game.** People are already skinned on the GPU, in the vertex stage (`src/world/humanLook.js:57`), about 90 at a time. Compute would skin once and share the result between the picture and the shadow passes. `estimate`: a small saving, because only eight people use the full mesh (`src/world/humans.js:78`). One real side benefit: it would keep last frame's positions, which section 5 needs. Moving the crowd's *decisions* to the GPU would be a mistake: they are few and need the map.
- **Effort** M. **Verdict: wait**, except particles, where a rain and spray system that collides with the road is a contained prototype.

## 2. Compute culling with indirect draws

- **In three r185:** indirect drawing is there (`node_modules/three/src/renderers/webgpu/WebGPUBackend.js:1850`), one call per entry since browsers have no multi-draw. The game already holds a dormant path waiting for it (`src/world/catalogue.js:191`). At present only an [experimental Chrome flag](https://web3dsurvey.com/webgpu/features/chromium-experimental-multi-draw-indirect) offers it.
- **On WebGL:** none. Today's CPU culling stays.
- **Cost.** `measured by others`, native engine, not a browser: 50,000 instances, submit 48 to 2.3 ms ([ParadiseEngine](https://github.com/ParadiseEngine/ParadiseEngine/pull/464)). Another team measured about 25% less preparation at 22,400 instances, a loss in ordinary scenes, and did not adopt it ([render-engine](https://github.com/moritzbrantner/render-engine/pull/76)).
- **For this game.** The city is replayed from render bundles, whole 256 m chunks at a time (`src/world/districtWorld.js:731`), so preparing it is already cheap. What culling by building could save is *triangles* behind you and behind walls. The notes give about 3 to 4 million a frame; how many are hidden is not known.
- **Effort** L. **Verdict: prototype**, and only after counting hidden triangles. If fewer than a third are hidden, drop it. A cheaper first step is splitting each chunk's bundle into four.

## 3. Clustered lighting

- **In three r185:** yes, `examples/jsm/tsl/lighting/ClusteredLightsNode.js`: up to 1,024 lights, 32-pixel tiles, 24 slices, 64 lights a cell. **Point lights without shadows only** (`:218`): headlamps, which are spots, stay outside it. It fills its cells with compute. `Ran` on WebGPU (`repro/render.mjs`): 1, 8 and 48 lamps give the same picture as plain three, also together with the game's own lamp table.
- **On WebGL:** it compiles, without an error, and **the lamps are missing**: 8 lamps, mean brightness 0.9 in place of 2.0; 48 lamps, 0.9 in place of 8.6. (Slice 3 saw one lamp work in a smaller scene; I could not repeat that with a lamp on a street-sized floor.) Read: each compute step writes to places it chooses (`node_modules/three/examples/jsm/tsl/lighting/ClusteredLightsNode.js:558`), which transform feedback cannot do. So build the same table on the CPU and pass it as a texture. The game already packs its lights into one table (`src/core/localLights.js:8`), so this is a step, not a rewrite; mend 11-20 first. It could serve both.
- **Cost.** `measured by others`: 1,024 lights, 50 to 80 fps looping over all of them, 240 (screen limit) with clusters, on an RTX 4090 ([three.js forum](https://discourse.threejs.org/t/clustered-rendering-on-webgpu/81042)). `estimate` here: what matters is lights per pixel. A lane with 48 lights, four or five reaching any pixel, should cost near what the present six do; dense corners more.
- **For this game.** Two to six street lamps are lent out today (`src/core/quality.js:72`), and eight raceway floodlights burn in every material of every game wherever you are (`src/world/raceTrack.js:550`, slice 6): clusters would skip those, once spots are supported; until then they should be switched off. With 48 to 64, each lit sign, lamp and shopfront can light its own pavement. `docs/BUDGETS.md` already allows for 48.
- **Effort** M. **Verdict: prototype, then ship** on Medium and up.

## 4. Light probes and baked indirect light

- **In three r185:** a probe grid exists for the **old WebGL renderer only**; the file says a WebGPU version "will be added at a later point" (`node_modules/three/examples/jsm/lighting/LightProbeGrid.js:58`). So the runtime part is our own: a 3D texture and a few lines of TSL. 3D textures work on WebGL2 and WebGPU alike.
- **On WebGL:** the same. This is its great merit.
- **Cost.** Live updating with ray tracing: 1 to 2 ms on an RTX 2080 Ti ([DDGI authors](https://morgan3d.github.io/articles/2019-04-01-ddgi/overview.html)); out of reach here. Baked: three or four texture reads per pixel. `estimate`: well under 1 ms at 2.6 megapixels on an integrated GPU. Size, `estimate`: 1.5 km² at 4 m spacing, 8 levels, is about 750,000 cells; at 8 bytes, 6 MB for sky and bounce, as much again for night signs. Only cells near the street need keeping.
- **For this game.** Shade under the viaduct, light in lanes, colour beside signs. With 20 to 40 small baked reflection cubes at corners, glass and paint would show *this* street in place of one painted one. The plan is seeded and the same every load, so it can be baked by a tool. An offline ray caster on the CPU will do: the inspector already builds the whole city in node (`tools/inspect-world.mjs`).
- **Risk.** Light leaking through thin walls, and the bake going stale when the city changes: tie it to a hash of the plan.
- **Effort** L. **Verdict: do now.** Start with sky visibility alone, which is most of the gain for a quarter of the work.

## 5. Temporal anti-aliasing and upscaling

- **In three r185:** `TRAANode.js` (same size), `TAAUNode.js` (draws small, rebuilds large), and spatial `FSR1Node.js`. Both temporal ones need motion vectors and **MSAA off**.
- **On WebGL:** both build and draw there as on WebGPU (run by slice 3, `cross-11-temporal.mjs`; picture quality judged by nobody). Otherwise SMAA.
- **Cost.** `measured by others`: AMD's FSR 2, a heavier relative, takes 2.3 ms to build 2560 x 1440 on an RX 590 and 0.9 ms on an RX 6700 XT, in DX12 ([AMD's table](https://github.com/GPUOpen-Effects/FidelityFX-FSR2/blob/master/README.md)). `estimate` for a laptop with an M2: 2 to 4 ms at 2.6 megapixels, by its share of an RX 590's power. The project's notes record 16.6 ms at 0.78 MP and 40.6 ms at 8.29 MP, so about 3.2 ms per megapixel: drawing 1.15 MP in place of 2.6 would save about 4.6 ms. **So it may just pay for itself, and the steadier picture is the profit.** Only a real machine can say.
- **For this game.** The cure for crawling wires, rails and window grids, on the preset that has no smoothing at all (`src/core/quality.js:72`). It also cleans up noise, so sections 6 and 7 depend on it.
- **Obstacles.** Slice 3 ran three r185 against this list; accepted, and the second point repeated here:
  1. *Bundles.* With a velocity target, bundled objects do get right vectors, but three refreshes every object every frame, 200 of 200 in slice 3's test where 1 was before (`node_modules/three/src/materials/nodes/manager/NodeMaterialObserver.js:166`), which eats into what bundles save. Way round: take camera motion from depth for the static city, and draw vectors only for what moves.
  2. *People, wheels, bicycles, trees.* They move in the vertex stage. three replaces the current position there but not the previous one (`node_modules/three/src/materials/nodes/NodeMaterial.js:804`, `node_modules/three/src/nodes/accessors/Position.js:54`), so the vector holds the *whole* offset from the rest pose: even somebody standing still gets a false one (`ran`: 0.1732 where 0 is right). The cure is one assignment to `positionPrevious` in each such material, plus last frame's pose (`ran`: 0).
  3. *Rain, glass, sparks, screens.* No vectors at all: they need a mask that trusts the new frame.
  4. *High and Medium lose MSAA* before they gain anything. The comparison to win is against MSAA, not against nothing.
  5. *Neon.* Bloom reads its own glow target (`src/core/grade.js:265`), which the temporal pass does not steady, so signs may still flicker. Steady that target too, or take the glow from the finished picture.
- **Effort** L. **Verdict: prototype first of all**, in one street, judged by eye and by GPU time on the owner's laptop. Until then, SMAA on Balanced.

## 6. Screen-space reflections

- **As shipped, `?ssr` is broken twice.** `Ran` (`repro/render.mjs`, both backends): it reflects nothing and darkens wet ground by a third, because the random mode needs an environment map with its pixels in memory and gets none (3-25, confirmed). Given one, it does reflect, but `src/core/grade.js:402` then uses the ray's *length* as strength, and rays that miss carry 10,000 (11-19).
- **In three r185:** `SSRNode.js`. Its random mode expects a denoiser; `TemporalReprojectNode.js` and `RecurrentDenoiseNode.js` are there and not used.
- **On WebGL:** the random mode runs, with that map. The plain mirror mode does not compile there (run by slice 3); it does on WebGPU. Off on Balanced and below in any case.
- **Cost.** I found no trustworthy figure for a comparable GPU. `estimate`: 1 to 3 ms at half resolution on an integrated GPU. The effect also asks for a normal target.
- **For this game.** Wet streets on High. It reaches 13 m and sees only what is on screen, so signs above the frame vanish from the road: the wrong half of the picture for a neon street. Hence the order: probes (4), signs worked out in the road's own shader, then this for cars and people.
- **Effort** M, after two small repairs (3-25, 11-19). **Verdict: prototype, after 5.** Alone and undenoised, it should stay off.

## 7. Screen-space indirect light and ambient occlusion

- **In three r185:** `SSGINode.js`, `GTAONode.js` (behind `?ao`, `src/main.js:401`).
- **On WebGL:** render targets; Low and Balanced do without.
- **Cost.** `measured by others`: Intel's XeGTAO at full resolution, 1080p, high quality: 2.39 ms on i7-1195G7 graphics, 0.56 ms on an RTX 2060 ([Intel](https://github.com/GameTechDev/XeGTAO)). Half resolution would be `estimate` 0.8 to 1 ms on that laptop. No figure found for SSGI; it is dearer.
- **For this game.** Baked light does the large scale better and steadier. Small contact shade on High is worth having.
- **Effort** S. **Verdict: SSGI wait. AO:** measure it on High.

## 8. Compressed and streamed textures

- **In three r185:** `KTX2Loader`, already used by the catalogue on every machine (`src/world/catalogue.js:242`), by the people and by ULTRA.
- **Where:** the loader picks a format each device has. Works on WebGL and WebGPU.
- **Cost.** `counted` in a headless desktop boot on Medium: 87 compressed files (9.8 MB) and 23 PNGs (6.2 MB). High fetches 29 PNGs (7.6 MB). Every one is a second copy of a compressed file already fetched. On the card, `estimate` from size and format: about 32 MB for the PNG copies.
- **For this game.** A few files load through `src/core/pbrTexture.js:28`, which is given the compressed loader on handhelds only (`src/main.js:413`). Give it to everybody, and share the texture object, not just the file. Look at road and brick side by side first.
- *Corrected:* the first version said desktops load the whole library as PNG. That was wrong; see `contradictions.json`.
- **Streaming mips by distance** needs textures that can change size without breaking bundles; three does not rebuild one whose size changes. Effort L, and with a library this small there is no need.
- **Effort** S. **Verdict: remove the second copies; streaming wait.**

## 9. Virtual textures

- **In three r185:** no. On WebGL: possible by reading a feedback picture back, with delay.
- **For this game.** They pay when there are gigabytes of unique surface. Here there are 26 million texels, tiled.
- **Effort** XL. **Verdict: no.**

## 10. Meshlets and automatic level of detail

- **In three r185:** no pipeline; only meshoptimizer's cluster builder.
- **Elsewhere:** [nanite-webgpu](https://github.com/Scthe/nanite-webgpu) runs in Chrome; its author lists what WebGPU lacks for it (64-bit atomics, early depth) and no streaming. On WebGL: none.
- **For this game.** The city is simple shapes with much repetition, 3 to 4 million triangles. Meshlets answer a question it does not ask. The useful part is offline: simplify catalogue assets better, which `tools/ingest.mjs` can do.
- **Effort** XL. **Verdict: no.**

## 11. Impostors

- **In three r185:** none. Community work exists: [200,000 trees with octahedral impostors beyond 100 m](https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735), without published timings; overdraw is the noted cost.
- **On WebGL:** the same; it is only textures.
- **Cost.** `estimate`: a tree becomes 2 to 4 triangles and a few texture reads; an atlas is 1 to 4 MB.
- **For this game.** Trees thin out at 45 and 110 m (`src/world/forest.js:7`), and far buildings are boxes. Impostors made from the real models would remove the visible change of detail down long streets. With temporal AA the swap can be hidden by a dither; without it, it shows.
- **Effort** M. **Verdict: prototype** for trees; for the far city, bake the near facades into the far boxes' texture.

## 12. Bindless-like tricks

- **Where.** True bindless is still being specified: the [group's 2026 activity](https://www.w3.org/groups/wg/gpu/activity/2026/) lists many open `[bindless]` issues. **Texture arrays** and atlases work everywhere, WebGL2 included.
- **In three r185:** array textures and `BatchedMesh`, yes.
- **Cost.** `estimate`: no extra per pixel; memory the same. Every layer must share size and format, which holds: all 99 library textures are 512 x 512.
- **For this game.** Props are merged per material per chunk (`src/world/districtWorld.js:2535`). One array for the whole library, with the layer as a vertex number, lets one mesh a chunk hold what today takes one per material. Fewer draws and shorter build. Needs one shader for unlike materials: glass and emissive stay apart.
- **Effort** M. **Verdict: prototype**, after section 8, since it wants compressed layers.

## 13. WebAssembly threads and SIMD

- **Where:** everywhere (table), but threads need page isolation, which the present hosting does not give. In three: only inside its decoders.
- **Cost.** `measured by others`: SIMD 1.7 to 4.5 times plain WebAssembly and threads 1.8 to 2.9 times more, in machine learning ([TensorFlow.js](https://blog.tensorflow.org/2020/09/supercharging-tensorflowjs-webassembly.html)); 1.5 to 2 times in a physics test ([Godot](https://godotengine.org/article/upcoming-serious-web-performance-boost/)).
- **For this game.** The notes put all game code at a few milliseconds a frame, the rest being draw submission. There is no large block of arithmetic to hand over: one car with full physics, 80 to 320 people. A second language in the build is a lasting cost.
- **Effort** L. **Verdict: threads no; SIMD wait** until something measured needs it.

## 14. Workers and OffscreenCanvas

- **Where:** everywhere since Safari 16.4. WebGPU in a worker too, where WebGPU is. Workers need no isolation if data is *transferred*.
- **In three r185:** a renderer accepts an OffscreenCanvas; input and page access become messages.
- **Cost.** `estimate`: a copied message costs well under a millisecond for a few hundred kilobytes; transferring costs nothing by size.
- **For this game.** One worker merges geometry (`src/world/geometryQueue.js:19`). Two more jobs suit workers: painting the canvases made in code at boot (59 places in `src/` create one, `counted`; facades, shop rooms, signs), and planning a chunk's placements, now cut into 2 ms slices on the main thread (`src/core/budgets.js:15`). Shorter boot, fewer hitches. Fonts drawn into those canvases must be loaded in the worker as well.
- **Whole renderer in a worker:** `main.js` is 4,310 lines that mix page, input, audio and drawing. Not before it is taken apart.
- **Effort** M. **Verdict: do now** for canvases and chunk plans; **wait** for the renderer.

## 15. OPFS

- **Where:** everywhere. three has nothing to do with it.
- **Cost.** `measured by others`: median project load from 21 to 7 seconds for data over a gigabyte ([Lumafield](https://barndoors.lumafield.com/3x-faster-project-loads-with-the-origin-private-file-system/)), against no cache of that kind.
- **For this game.** Its files are small and already kept by Cache Storage and the service worker (`src/core/assetCache.js`, `public/sw.js`). OPFS shines with large files read in pieces. For the **save**, one small record, IndexedDB with a copy is simpler.
- **Effort** S. **Verdict: no.** Look again if there is ever a bank of recorded sound.

## 16. Web Audio: convolution and acoustics

- **Where:** everywhere, for years. Independent of the graphics backend, so WebGL players get it in full.
- **Cost.** A Firefox audio engineer's [notes](https://padenot.github.io/web-audio-perf/) call the convolver "very expensive", growing with the length of the reverb, partly on a background thread; HRTF panning runs up to four convolutions a source while it moves. No figure for phones found. `estimate`: two convolvers of 1 to 1.5 seconds are safe on a laptop. Phones: one short one, or a network of delays.
- **For this game.** Today: left and right, one echo, no limiter (`src/game/audio.js:57`, `src/game/audio.js:270`).
  1. A limiter and buses for speech, engine, city and effects.
  2. Eight rays against the building boxes the game already has, four times a second, plus one upwards: how enclosed, how near, how covered.
  3. Two always-running reverbs, a tight one and a wide one, cross-faded by those rays; their impulse responses are noise shaped in code, so nothing to download or license.
  4. A low-pass on what stands behind a building.
  5. HRTF only for the two or three sounds that matter, such as a siren behind you.
- **Effort** S for 1 to 3, M for all. **Verdict: do now.** The most felt per day of work in this document. Somebody has to listen to it.

## 17. Procedural animation and motion matching

- **Where:** plain code; every browser, both backends. three has two-bone and chain solvers; the game has its own.
- **Cost.** `measured by others`: for a walking set, motion matching took 52 MB and 90 µs per search, or 9 µs a frame since it searches every tenth ([Holden and others, 2020](https://www.theorangeduck.com/media/uploads/other_stuff/Learned_Motion_Matching.pdf)). `estimate` here: 3,413 frames (`counted`) at 27 numbers each is 0.4 MB, and a search over so few should take under 0.1 ms in JavaScript.
- **For this game, procedural (do now).** Directional flinches; a fall that begins with the push and passes into the ragdoll in `src/game/fall.js:16`, which today only the fallback people use; hips and feet that lean into a turn; hands that meet a door, a till, a wall.
- **For this game, motion matching (prototype).** The search is trivial; the *data* is the matter. 53 clips in tidy loops leave it nothing to choose from. It needs long unscripted takes with starts, stops and turns: the CMU library is free and has some. Player first; strangers never need it. The learned version saves memory that we are not short of: no.
- **Effort** M; L with the data. **Verdict: procedural do now; motion matching prototype.**

---

## The five worth the most here

1. **Acoustics** (16): cheapest, for every player on every browser.
2. **Baked light and reflection probes** (4): makes light belong to the place, by day and night, WebGL included.
3. **Temporal AA with upscaling** (5): the steadier picture, and the door to the rest. The riskiest; hence a prototype before any promise.
4. **Clustered lighting** (3): a night street lit by its own signs.
5. **Procedural reactions** (17): what happens to a body when you touch it.

Beside them, two chores that should simply be done: no texture loaded twice (8), and canvas painting in a worker (14).

**In what order.** GPU timestamps on the owner's laptop come first: Chrome and Safari give them, and without them every cost above stays an estimate. Then 16 and 8, which depend on nothing. Then 4 and 3. The prototype of 5 runs beside them.

## What I could not check
- No GPU here: nothing was timed, and none of three's temporal, clustered or reflection nodes was run in this game.
- No published timings found for three's TRAA, TAAU, SSR or SSGI on a laptop GPU.
- Firefox: the compatibility data has no entry for several optional WebGPU features (such as texture compression). "No" there may mean "not recorded"; ask the device at run time.
- Links to github.com pages other than this project are refused from this container, so I could not re-open them at the end. The FSR 2 and XeGTAO tables were read from the raw files; the ParadiseEngine, render-engine, nanite-webgpu and coi-serviceworker lines rest on search extracts.
