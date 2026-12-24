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

## Lamps, posts and the second railing, repaired afterwards
Found by the lead (doubled lamps) and session 6 (CHECK-T10, "Lamps and other doubles"). Three builders each hung lamps on this deck.
- **The city's kerb row** (`dressing.js`): 11 lamps and a street sign at or past the parapet, where there is no footway. It leaves this deck alone, with its far glare lights (`offLiftDeck`). The approach roads keep theirs.
- **The ordinary bridge builder** (`spans.js`): small posts at the edge of each road, whether or not it had built a parapet there; here those edges lie inside the deck, so posts stood in the lanes without a body. **The cause was not special to this bridge.** Of its 241 lamps in the bay 61 had no parapet under them: 10 on the lift deck, 1 on its approach, 2 beside it, 10 on the expressway and its ramps (around 3111,770; 3058-3094,752-774; 3184-3228,1339-1573; 3040-3052,2317-2333), 38 on the raceway island (35 along z 2451, 3 at 3818-3845,2998). Now a lamp stands only on a parapet that is solid; if its side has none, on the other side; on the island, which has no parapets, 3 m outside the track, behind the drawn guard rail. No body there: the first version (08192a1) had solid posts 0.8 m from the edge, and session 6 found that they stopped a car dead that was still on the track; at 4 and 6 m they still stopped one that slid off. Nothing else beside that track is solid, the rail included. 208 lamps are left.
- It also hung lamps within 5 m of the same street's own lamp, on other bridges too: near (1602,1268), (1537,1118), (1518,1141), (1664,1679), (1712,1639), (1747,1795), (2175,3011), (2201,2988). The street's lamp stays, the small one goes.
- **The bridge's own row** (`liftBridge.js`): 15 lamps in place of 6, every 22 m on alternate sides, over the lift span too (6.5 m high there, under the bracing). The one gap is DOCK ROAD's junction. They stand on the solid wall, and each casts a pool of light on the road; only the city's lamps did before. The model is 10,104 triangles of its 14,000, still four draws.
- **The second railing** at 317 and 344-355 m belonged to two streets that leave the deck: they build no wall within 2.2 m outside the bridge's, unless there is open water under it. Two walls by the water (58 and 279 m) stay for that reason.

Pictures: `08-lift-bridge-lamps.jpg`, same places before and after, day and night (Balanced, WebGL, software renderer). Draws, before/after: day 507/507, 428/427, 456/456, 468/468; night 514/513, 419/417, 460/459, 488/489. Triangles the same to 0.01M.
Tests: three new ones in `test/liftBridgePublic.test.js` (the row, every lamp in the bay, one railing); all three fail on the version before; a fourth holds the race track's lamps clear of it and fails on 08192a1. A fifth drives all 220 sections of the track (2.3 km) at 180 km/h, both ways, 8.5, 9 and 10 m either side of the middle: 2,640 runs, no stop; 174 on 08192a1. `npm test`: 1,223 of 1,223.
Not checked: WebGPU, real GPU; pictures of the other bridges, the expressway and the island (counted in node only); traffic and memory on the bridge again in the browser. Driving and walking over it: in node, by the tests above.

**Not darker than before.** Light that falls on the deck itself, worked out in node from the pools on the ground (each pool's area with a straight fall-off to its rim; a comparison, not a brightness on screen): whole deck 341 before (55d5798, with the city's lamps), 841 now; 112 to 244 m, the lift span and up to it, 198 before, 337 now. Half of the old light fell on the water. Single spots change both ways, because the lamps stand elsewhere. Night pictures from four more places, one of them the middle of the span: `08-lift-bridge-night.jpg`.

**Race track, after the repair**: `08-raceway-lamps.jpg` (day and night, two places). Session 6's `island.mjs`: at 0 to 12 m from the middle the car never falls below 164 km/h.
Seen there and left alone, all older: the guard rail's band does not show from the track, only its posts; at night an orange disc hangs round the lamp nearest the camera (also on the bridge, before and after).
The last test leaves out the city's ordinary street lamps on the road past the south curve (five runs at 10 m meet one): in the game they tear off at that speed, in node nothing breaks.
**In the browser again** (Low, WebGL, software renderer, same source as 5eef753): the bridge's walls hold at both sides, traffic goes over the whole deck (382 m), none in the water or off its height.
