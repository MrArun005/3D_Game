# T8, the city follows you: independent check

Branch `review/06-streaming` at 761cf0a, against `review/batch-1` at 5fdf56e ("old"). Nothing was repaired here.

**Verdict: pass, with named limits. Limit 1 is something this change broke; it should be repaired before a release.**

`VITE_HOSTED=1`, whole bay, Low, people, traffic, bicycles and railway on. `software renderer`, WebGL unless stated. Yes/no and `counted`; seconds are seconds of the game; no frame rate is claimed. My harness (`repro/t8-game.mjs`) writes down every frame: where you are, where the city was asked for, whether the block you stand in is there.

## 1. The moment of change

Frames without your own block. In every new row the city was asked for exactly where you were, except while photo mode was open.

| | old | new |
|---|---|---|
| getting out, getting in | 0, 0 | 0, 0 |
| dying on foot 773 m from the car | 73 | 11, all right after the jump to the hospital |
| arrested there | 13 | 13, all in the first 0.7 s (you are put beside a car 1 km on) |
| raceway from the phone, on foot, car beside you | 148 of 348 | 6 of 335 |
| raceway from the phone, on foot, car far off | 222 of 222 | 0 of 223 |
| phone travel (bridge card), on foot | 225 of 226 | 0 of 240 |
| photo mode far away, closed again | 275 of 275 | 5 of 262 |
| out of the helicopter, 1.2 km from the car | 249 of 250 | 0 of 229 |

No block was built twice within any of these. "No frame without ground or walls" is therefore not met after a jump (death, arrest, raceway, photo mode), for up to 0.7 s after it. That is the streamer's build budget, it was so before, and it is better now.

## 2. Whole rides, new build

| | frames | without your block | built / let go, twice |
|---|---|---|---|
| train, Little Tokyo to the Sands, 112 s | 2,622 | 0 | 27 / 27, none |
| train back, 115 s | 2,639 | 0 | 27 / 27, none |
| metro out, from Kingsway, 100 s | 2,354 | 0 | 28 / 28, none |
| metro back to Little Tokyo, 155 s | 3,500 | 0 | 33 / 31, none |
| bicycle at 8 m/s along the streets, 1,286 m | 1,659 | 0 | 19 / 19, none |
| bicycle to and fro over one line, 45 s | 1,050 | 0 | 3 / 0, none |

Put aboard while the doors were open; F got you off at the far end each time. On the bicycle the harness steers, and other cars were kept away: on the first try one of them threw me off after 9 s. The first to-and-fro run ended in an arrest and was done again without police.

## 3. The car you left

- 40 s away, its block gone for 1,040 frames, then back: moved 2 mm, up or down 0.000 m, no knock, no damage, still drawn, still solid (nearest 1.40 m, the author's tool, repeated by me).
- Traffic near it while its block was gone: 3 car-frames within 60 m in all. Police: none. Nobody can take it: every way in needs you beside it.
- **The author's guess is right:** a lamp you knocked down and parked on stands again when you return, inside the car. The car is pushed aside 0.33 m in one case measured; by the arithmetic up to 1.27 m. No knock, no damage, no star. In the old build the lamp stays down (4 of 4), because the block never went.

## 4. Memory: six laps on foot, four places far apart, the car left behind

| | lap 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| draw records | 784 | 789 | 799 | 799 | 799 | 799 |
| uniform buffers | 1,834 | 1,844 | 1,864 | 1,864 | 1,864 | 1,864 |
| programs | 402 | 402 | 403 | 403 | 403 | 403 |
| page, MB | 629 | 626 | 628 | 638 | 641 | 640 |

Level. Nine blocks at every reading.

## 5. The shared object, and driving

- Nobody keeps `me`. Its takers (`clock.js`, `weather.js`, the dome, the far traffic, `world.update`) read numbers in the same frame (read).
- In a vehicle the very same object goes to the same places as before, and `districtWorld.js` and `streamPlan.js` are untouched (git diff). So driving is the same by construction.
- The write-up's fixed drive is not a sharp proof. It gave 27 blocks in the author's order on WebGL and WebGPU, and 24 on a loaded machine **with the same build**; the old build gave 24 as well. The last step of one leg lies so near a line that a little speed lost decides about a row of three. The order of the other 24 was the same every time.

## 6. The first commit: my T2 leftovers

Closed, all three. The rule stands at `forgetDraws`. A record freed before it was set up now costs its neighbours nothing: `t2-torture.cjs` right on both backends (before: wrong on both). Breaking the bundle rule on purpose still throws on WebGPU, as documented. The tests now run three's own `RenderObjects` and `Bindings`.

Do the tests notice? I broke the code six ways, one at a time, and at least one test failed each time: the rule for records never set up removed; the texture lists not cleaned; `_bindings` renamed; `bindGroups` renamed; the train's speed left out; the old `main.js` put back.

## 7. WebGPU and npm test

The author's tool on WebGPU, `software renderer`: every answer yes, no error. My own harness was not run on WebGPU. A first WebGPU run died when this machine ran out of memory with four games open; alone it went through. `npm test`: 1,185 of 1,185.

## Limits

1. **Broken by this change: the film (Shift+P) started on foot.** `startFilm` moves the car and lets the autopilot drive it, but you stay "on foot", so the city stays round your feet and the film runs through the far stand-in city. Started beside the car: the filmed car's block missing in 1,350 of 3,033 frames, old 0 of 2,985. Started 773 m away: 3,372 of 3,372, old 0 of 2,813. The benchmark (F9) goes through the same function on foot (read, not run): it would measure an empty city. `playerNow` needs to answer with the car while a film runs, or the film has to put you in the car.
2. The lamp that stands again inside your car (section 3).
3. **Not covered by this change, and as before** (read, except where marked):
   - The raceway from the phone while you are on foot and out of reach of the car moves the car to the grid and leaves you where you are (ran, both builds).
   - G starts the raceway when the *car* stands there, wherever you are.
   - After death or arrest the hospital and the police station are the ones nearest the *car*. The map has one hospital near both places I tried, so no wrong choice was seen.
   - In the helicopter or the tank the crowd still lives round the car, not round you.
   - In a multiplayer room others see you where your car is.
   - Phone travel and `/tp` on foot move only the car (ran).
   Sound, traffic, police, minimap, first job, lamps and bathers already asked where you are.
4. **Found on the way, older than this change:** `collision.js resolveObstacles`. When a hull circle and a solid share one centre to within 0.1 mm, the push is 10,000 times too long: the car flies 12,699 m (`repro/t8-same-spot.mjs`; 1 mm apart it is 1.27 m). `d = 1e-4` is meant to avoid a division by zero, but the direction is then divided by it. It happened three times in my lamp test, because I set the car down exactly on the lamp. In play it is very unlikely.
5. Not checked: a real graphics card, a phone, frame rate, pictures, presets above Low, hitches in milliseconds, a death or arrest with police really doing it (both were called by hand).

Run: `node repro/t8-game.mjs <dist> moments,heli,rides,bike,car,film,lamp,memory`. Output: `repro/t8-logs/`.

## Second look, 2026-12-24: limits 1 and 2, repaired at 3ea4371

**Verdict: both closed. Pass.** Only these two points were looked at. Hosted edition, whole bay, Low, `software renderer`, `counted`.

| | 761cf0a | 3ea4371 |
|---|---|---|
| film from on foot, 773 m from the car (my harness): frames without the filmed car's block | 3,372 of 3,372 | 0 of 1,866 (its first part) |
| the same, to its end (the author's tool), WebGL / WebGPU | - | 0 of 2,648 / 0 of 1,933 |
| film from on foot beside the car (my harness) | 1,350 of 3,033 | 0 of 2,643 |
| F9 at the wheel, beside the car, 773 m off (WebGL) | not run | 0 of 856, 0 of 1,055, 0 of 401; lens at most 6.5 m from the car |
| film from aboard the train, the metro (WebGL) | not run | 0 of 824, 0 of 735; back aboard the same car |
| lamp knocked down, parked on, left, come back to: three lamps and a sign | stands again, car pushed 0.33 m | 4 of 4 stay down, no solid, car moved 0.00 m, no knock, damage or star |

- Tried besides (WebGL): a film begun while getting into the car (you end up at the wheel), three films on and off quickly (you stand where you stood). Pictures at 480 x 300 before, during and after: your body is there, not there, there again; the filmed street is whole.
- The three new tests fail on 761cf0a. The one that reads `main.js` fails there too: it was updated with it. `npm test`: 1,200 of 1,200.
- **Small, left open:** if you die during a film, the film goes on after you are put on your feet at the hospital, and the city stays round the filmed car until it ends (your block missing meanwhile; there again after). Forced by hand through the debug hook, not seen in play. Ending the film on death would do.
- The lamp was not run on WebGPU, F9 neither. Limit 3 is now finding 1-22 (phone travel and `/tp`; the raceway part is already repaired on review/batch-1), limit 4 is finding 1-23. The rest of limit 3 is findings 1-24 to 1-27; a film that goes on after a death is 1-28.

Output: `repro/t8-logs/again-*.log`.
