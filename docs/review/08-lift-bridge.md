# T10, findings 3-01 and 3-10: the lift bridge in the public game

**Cause.** `main.js` built no `Landmarks` in the public edition, and only `Landmarks` builds the bridge. `spans.js` leaves this bridge to it everywhere, so the road ran over the river without walls. The other editions had two bridges: an older one stood inside the new one.
**Repair.** `Landmarks` takes `bridgeOnly`; `main.js` sets it to `HOSTED`. Then it builds the four bridge meshes, their solids and lamps, and nothing else; it asks for no file. `#buildHalsteadLiftBridge` (the older bridge, 260 lines) is gone.
**Found on the way** (`spans.js`): a street leaving the deck at a slant had about 7 m of its wall standing in the deck, end on to the traffic; a car close to the kerb was stopped dead there. No wall of another road stands on the deck now. `waterEdge.js` uses the same test for "on the deck" instead of its own copy.

## The span does not open
"Opens and closes as the game means it to" cannot be ticked as written: the game means it to stay down. `liftBridge.js` says so in its header: the traffic graph and the ground under the wheels take the road for unbroken, and a raised span would be a 74 m hole. Nothing in `src/` raises it, before or after this branch. So nobody can fall through or get stuck on a moving span, because there is none. A span that opens needs barriers, a stop for traffic, police and routes, and moving ground: a task of its own, for the owner to want or not.

## Acceptance
Public edition (`VITE_HOSTED=1`), whole bay. "Before" is the build of T8.

| | before | after | how |
|---|---|---|---|
| bridge objects | 0 | 4, once | built game |
| places along the edge without a wall | 136 of 150 (audit) | at most 11 of 150, each in DOCK ROAD's opening | node, the city's own solids |
| car driven at the wall at 79 km/h, both sides | one side in the river, the other left the deck | stays on, 19.6 m from the middle of a 22.2 m half deck | built game, WebGL and WebGPU |
| car along the deck, seven lines, both ways, 30 and 90 km/h | not run | arrives every time | node, real car |
| on foot along both walls and the middle; run at the walls every 10 m | not run | arrives; the walls hold | node |
| traffic | not comparable: the test car had left the deck | WebGL: 7 cars on the deck, 4 over the span; WebGPU: 4 and 3. At the deck's height, none in the water | built game |
| Halstead Mile | not run | its leg over the deck and back to DOCK ROAD is driven | node; the mission itself was not played |
| the ordinary edition | two bridges (audit) | one | node |

**Budgets**, `counted` on the graphics API (session 9's way: a multi-draw is one draw), six views, day and night. Limits 1,400 draws, 4.0M triangles.

| heaviest view, over the river | draws | triangles |
|---|---|---|
| Balanced, WebGL, before | 667 | 1.40M |
| Balanced, WebGL, after | 675 | 1.42M |
| High, WebGL, after | 986 | 2.61M |
| Low, WebGPU, after | 730 | 1.43M |

The bridge costs 4 to 13 draws and 10 to 30 thousand triangles a view, shadows included, on Balanced. Traffic moves between the runs, so single views carry some noise. The bridge itself is 9,528 triangles.

**Memory**, coming to the bridge and leaving it nine times (225 blocks built), Low, WebGL, `software renderer`, garbage collected:

| after lap | 1 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|
| page memory, MB | 478 | 483 | 489 | 491 | 490 | 488 | 488 |
| draw records | 447 | 477 | 577 | 578 | 578 | 578 | 568 |

Level from lap 5 on. The step at lap 5 is not the bridge and not blocks: `--records` names the shops, the garage, the hotels and the sea railing, drawn there for the first time. An earlier run of five laps showed the same step (484 to 490 MB). The bridge stands for the whole session and is built once. WebGPU memory was not run for this route.

**Pictures**, before and after, day and night: `08-lift-bridge.jpg` (Balanced, WebGL, `software renderer`).

**Tests**: `test/liftBridgePublic.test.js` (9). `npm test`: 1,194 of 1,194. Without the `spans.js` repair two of the nine fail.
**Repeat**: `node tools/lift-bridge-check.mjs <dist> webgl|webgpu [folder] [--quality=]`, `node tools/leak-check.mjs <dist> webgl 9 --lift --records`.

## Licences
The bridge loads no model and no picture; steel and concrete are the materials the city already has. None of the files in `QUARANTINE.md` is asked for.

## Not checked, and seen
- No real GPU, phone or frame rate. The one console error is the same missing file (404) as before.
- The rest of the skyline stays off in public; its proposal with counted cost and file rights is not written yet.

## Doubled lamps, repaired afterwards
The lead saw lamp posts twice in the after-pictures. That was so. The bridge has six lamps on its parapet; the two roads on its deck also got the city's kerb row, which knew nothing of the bridge: 11 street lamps and a street sign at or past the parapet (22.1 to 24.1 m across; half the deck is 22.2 m), where there is no footway. Four or five of them stood close to a lamp of the bridge.
- The city puts no kerb row beside this deck any more, nor the far glare lights that go with it (`spans.js offLiftDeck`, `dressing.js`). The approach roads keep theirs.
- The city's lamps had also cast the pools of light on the road. The bridge's six lamps now cast one each, in the batch each block already has.
- Pictures: `08-lift-bridge-lamps.jpg` (Balanced, WebGL, software renderer). Draws in six views, before and after: 362/357, 537/539, 506/506, 493/491, 520/521, 507/511; triangles the same to 0.01M. Traffic moves between the runs.
- Test: "its lamps are its own" fails on the version before. `npm test`: 1,219 of 1,219.
- To know: between the towers and up to them, 112 to 244 m along the deck, the bridge has no road lamp, by its own design (the lift span). Until now five to six city lamps stood there, so that stretch is darker at night.
- Not checked: WebGPU, real GPU, and the driving, traffic and memory checks of the bridge again in the browser after this change.
