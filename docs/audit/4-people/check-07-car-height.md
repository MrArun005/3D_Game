# Check of review/07-car-height (e335249)

**PASS for what it repairs, 6-02 and 6-28.** Your car is now drawn where it really is: on pavements, on bridges and under them. I could not break it.

**It is not all of item 7 as worded.** Police officers on foot, pedestrians, the tank and effects under a deck are still put on top of it (6-29), tyre smoke on a deck still rises from the street below (6-22), and film mode still films from below the road (6-25). This branch does not touch them.

![Under the expressway at (2893, 2518): left without the repair, right with it](shots/car-height-under-deck.jpg)

Left without the repair: four wheels, the body 7 m up. Right with it. Public edition, WebGL, `software renderer`.

## Merging

| With | Clean? | npm test on the result |
|---|---|---|
| review/batch-1 at 1315d36 | yes | 1208 of 1208 pass |
| review/06-streaming at 761cf0a | yes | 1193 of 1193 pass |
| both together | yes | only `test/carPose.test.js` run: 8 of 8 pass |
| the branch alone | | 1187 of 1187 pass |

## What was tried

**Driven at random in node** (`counted`): the real car, walls and props of the whole bay, five kinds of start, 60 game minutes in three seeds with batch-1, about 168,000 pictures at uneven intervals. `probe-carpose.mjs`, run from the root of the code under test.

| Start | Furthest the body was from where the physics has it, before | With the repair |
|---|---|---|
| Streets, raceway included | 0.19 m | 0.00 |
| On bridges, ramps and the expressway | 7.15 m | 0.00 |
| Under a deck (3,732 places, 6 m apart) | 7.01 m | 0.00 |
| Off the road | 7.00 m | 0.00 |
| Thrown off a deck, up to 180 km/h | 7.03 m | 0.00 |

The body never jumped further than the physics moved it. The ground under the car (shadow and lamps) was never more than 0.15 m, one kerb, from its nearest wheel.

**In the built public edition** (VITE_HOSTED=1, with batch-1, `software renderer`), body against physics:

| Case | Without | With |
|---|---|---|
| Standing on a pavement | 15 cm too low | right |
| Standing under the deck, two places | 7 m too high | right |
| View from the driver's seat under the deck | eye at 8.1 m, on the deck | 1.1 m |
| Getting out and in: pavement | works, body 15 cm too low | right |
| Getting out and in: under the deck, on the expressway | not run through to the end | right, and your feet are on the same level as the car |
| A car you left under the deck, after swapping | left standing 7 m up | right |
| The same car after you were 1.2 km away and came back | still 7 m up | right |
| Raceway, a point on the lift bridge's ramp, garage, base | 15 cm too low at garage and base | right |
| Driving off a kerb, hitting a wall at 9.4 m/s | not compared | right, before, during and after |
| R, put back on the road | right | right |

No page errors.

## What must not change

The branch changes four places in `main.js`, all in the drawing of your car, and adds `carPose.js`. Physics, walls, car data and everything in `src/game` are the same files, so handling, lap times, damage and saves cannot differ. I read this from the code and did not time a lap.

## Its tests

| Changed on purpose | Tests that fail |
|---|---|
| The old line back in `main.js` | 1 of 8 |
| Own height left out | 4 of 8 |
| Body height taken from `car.heave` | 5 of 8 |
| **No smoothing between two physics steps** | **none** |

The last one is a small gap: without that smoothing the body would move in steps on a fast screen and no test would say so. Worth one more line in the test; no reason to hold the branch.

## Seen on the way, not from this branch

- **Other players' cars float.** `multiplayer.js:142` sends `car.y`, which is 0.62 m above the ground, and `apply()` puts the car's origin there, while traffic puts the same shape on the ground. So they should hang 62 cm in the air. Read from the code, not seen: no online room could be opened here.
- **No dents on a high deck.** `damage.js:249` looks for the dent at 0.78 m above sea level, so 7 m up it finds nothing to bend. Damage still counts. Read, not seen.
- **`/tp expressway` puts you under the expressway**, with and without the repair.

## Not checked

- Tank and helicopter: the tank did not come when I called it in the browser. The branch does not touch either; your car is hidden while you are in one.
- Bullets and grenades from above and below, and traffic and police cars: their code is unchanged and was not run for this.
- The mountain road (`?pass`), the WebGPU picture, frame rate.
- There are no multi-storey car parks to drive in, so nothing to test there.
