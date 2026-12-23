# T8, finding 1-03: the city follows you, not the car you left

**Cause.** `main.js` gave the block streamer, the sky dome, the sun's shadow, the rain and the far traffic the position of the *vehicle*. On foot that is the parked car.
**Repair.** `src/game/player.js playerNow()` is one answer a frame, position and speed, and all of them use it. In a car, tank or helicopter it returns that vehicle itself, the same object. On foot it is your feet (on a bicycle they carry its speed); aboard a train the train's speed is added, because the railway moves you without your feet knowing. Three more `world.update` calls (raceway start, `/tp`, film) move only the car, so on foot they no longer throw away the blocks round you. `weather.js`: feet throw up no tyre spray. `districtWorld.js` and `streamPlan.js` needed no change.

First commit on the branch: what the check of T2 left open. The bundle rule stands at `forgetDraws`; a record freed before three set it up no longer costs its neighbours their buffers (session 1's `t2-torture.cjs`: that case now right on both backends; breaking the rule on purpose still throws on WebGPU, as documented); two tests run three's own `RenderObjects` and `Bindings`, so `record._bindings`, `bindGroups` and `_bindings` are covered.

## Acceptance, on the built public edition
`VITE_HOSTED=1`, whole bay, Low, people, traffic, bicycles and railway on. `software renderer`, WebGL; "before" is the build with T2 only. `node tools/on-foot-check.mjs <dist> webgl|webgpu`. Yes/no and `counted`; seconds are seconds of the game.

| | before | after |
|---|---|---|
| on foot 773 m from the car, 20 s later | your block missing, 0 walls | your block stands, 18 walls |
| running at a wall there for 5 s | there is none | stopped 0.57 m from its middle line |
| back at the car | not moved, drawn, solid (1.40 m) | the same |
| bicycle at 8 m/s: row beyond asked for before you cross | no; the second block you enter is missing | yes; the block you enter stands (one line crossed in the time given, before: two) |
| train (local), two lines crossed | no, no; second block missing | yes, yes |
| metro, two lines crossed | yes, no | yes, yes |
| helicopter at 30 m/s | yes, yes | yes, yes |
| fixed drive, 2.3 km, 27 blocks | order written down | the same 27 in the same order |
| blocks standing | 9 | 9 |

WebGPU, `software renderer`, after only: the same answers in every row, the same order of blocks, no graphics error. The one console error in all three runs is a missing file (404), also in the old build.

- The fixed drive puts the car down every 16 m and goes on when nothing is left to build: that compares the order, not the speed.
- For bicycle, train and helicopter the harness holds the speed or puts you aboard; getting on the bicycle and into the helicopter is done with F.
- Budgets: the same 9 blocks at a time as when you drive and the same 2 ms build budget a frame (`BUILD_MS`). In node the block you stand in is there after 4 updates and all nine after 48; the longest single update took 8.7 ms on this machine (props not included). New is that walking, cycling and the train now cause building at all.
- Tests: `test/onFootStreaming.test.js` (5), `test/drawRecords.test.js` (5). `npm test`: 1,185 of 1,185.

## Not checked
Real GPU, phone, frame rate; pictures; a whole ride to the beach in the browser (one or two lines crossed per vehicle); presets above Low.
Read, not tried: the block round your parked car now goes when you walk far and is built anew when you return. A lamp or bin you had knocked over and parked on would then stand again, inside the car.
`/tp` on foot still moves only the car, as before.
