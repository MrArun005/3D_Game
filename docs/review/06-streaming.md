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
`/tp` on foot still moves only the car, as before.

# Repairs after session 1's check (check-10-streaming.md)

**1. The film (Shift+P) and F9, started on foot.** The city stayed with your feet while the film drove your car away. Now you are put in the car for as long as they run (`game/player.js boardForFilm`, `backFromFilm`), so city, traffic, lamps, sky and camera are those of a film started at the wheel. On F9 the lens itself was wrong as well: on foot it never went behind the car (read in `main.js`: the chase camera only ran when you were not on foot), so an F9 result taken on foot before this measured a picture that stood still. The jump there and back builds the blocks at once, as at the start of the game (`districtWorld.bring`), not one by one. Afterwards you stand where you stood, on your bicycle, seat or train. F does nothing during a film.

**2. A lamp you knocked down and parked on.** `breakables.js` remembers what lies down in a block that goes (`down`). When the block returns, whatever has a car on its place (yours, one you left, a tank or helicopter) stays down: its solid is taken out before a car can touch it, then the picture and the light pool. No noise, damage or star a second time. Everything else stands again, as before, and is forgotten.

`node tools/film-on-foot-check.mjs <dist>`, built public edition, whole bay, Low, WebGL, `software renderer`, `counted`:

| | 761cf0a (session 1) | now |
|---|---|---|
| film, 773 m from the car: frames without the filmed block | 3,372 of 3,372 | 0 of 5,238 |
| F9 at the wheel | not run | 0 of 2,355, lens at most 6.6 m from the car |
| F9 on foot beside the car | not run | 0 of 3,895, lens at most 6.6 m |
| F9 on foot, 773 m off | not run | 0 of 2,291, lens at most 6.6 m |
| 15 s later | - | you where you stood, your block and its walls there |
| film from aboard the train, the metro | not run | 0 of 1,533, 0 of 1,433; back aboard the same car |

The cut takes one long frame: 83 to 102 ms on this machine's processor, 932 ms once while the test suite ran beside it. For F9 it falls into the warm-up, which is not counted.

Knocked down, parked on, walked away from (block gone), come back to, in the built game: three arterial lamps, a street sign (session 1's own `lamp` part), a side-street lamp, a hydrant, a bin, crates. None stands again, no solid, car moved 0.00 to 0.01 m, no knock, damage or star (761cf0a: moved 0.33 m). A post box was tried too, but the car had been pushed 1.6 m aside by its neighbour before the walk, so that run says little; the test in node covers it.

Found while proving it: in WebGL the kit is drawn as instances, and a block that went from far to near switched all of them on again, the felled ones too, also without leaving the block's range. They now stay off (`catalogue.setBatchedVisible`); in the built game 0 of 3 parts of the lamp and 0 of 2 of the hydrant are drawn. The runs in the table are from the build just before this last change, which touches nothing they use.

Tests: `test/onFootStreaming.test.js`, three new (film; the switched-on lamp; and all 16 or more kinds of breakable thing in the Old Quarter, each knocked down, parked on, left, come back to, and once more without the car); all three were run on 761cf0a and fail there. `npm test`: 1,200 of 1,200.

Not checked: real GPU, WebGPU for these two repairs, pictures by eye. Started from a tank or helicopter, film and F9 do not work: the car does not drive then, as before (read, not run). Seen on the way, not touched: bullets and officers' lines of sight read a cached list (`nearbyParked`) in which a felled lamp stays until a block changes. Limits 3 and 4 of the check stay open.
