# Check of T7, the raceway race (`review/05-race`, 1f6e91d, against 5fdf56e)

**Now, at e65a08d: pass, with named limits.** See [the second check](#second-check-e65a08d-pass-with-named-limits) at the end. What follows first is the check of 1f6e91d.

**Verdict: fail, for one reason.** A race started on foot beside your car is now always called off before you can drive. On 5fdf56e the same start gave you a race. Everything else asked for holds, with the limits below.

Nothing was repaired here. Public edition (`VITE_HOSTED=1`), software renderer, Low, no traffic or crowd, on the game clock of the branch's own `tools/race-check.mjs`. No hand, phone or graphics card has driven it, and no frame rate was measured.

## The reason: START on foot

`startCircuitRace` (main.js:811) allows for this case: on foot, it gets you into the car and moves the car to the grid. Getting in takes about 7 s, because you walk up to 6 s (takeCar.js:109) towards a car that has already gone to the grid. All that time the race sees you standing in the city, and the new rule ends it after 6 s off the raceway.

| Seconds after START, on foot beside the car | 5fdf56e | 1f6e91d |
|---|---|---|
| 4 | racing, you are on foot | racing, you are on foot |
| 7 | racing | **idle** |
| 8 | racing, you are in the car on the grid, 6th | idle, you are in the car on the grid |

- The screen says "OFF THE RACEWAY · GO BACK", "GO!" and "RACE OVER · YOU LEFT THE RACEWAY" before you have arrived.
- The same happens after a death, because you wake up on foot beside the car: on 5fdf56e the next race ran to the flag, on 1f6e91d it was over 2 s after the green light.
- The way out: you end up in the car on the grid, and pressing G there starts a good race.
- The existing tests and `race-check.mjs` always start from the car, so they cannot see it.

Repeat: `node docs/audit/7-tests/check-05-race/endings.mjs <checkout> <dist> BGI`. For the old build, pass the 1f6e91d checkout and the 5fdf56e dist.

## What was asked, one by one

| Question | Result | How |
|---|---|---|
| Place against the true order, normal driving, stopping, standing on the line | right on every frame compared | ran, `order.mjs` |
| Driving backwards | the place stays too good for up to 16 s, by up to 3 places, because it never drops below your last gate less 4 path points | ran |
| Missing a gate | you are held at that gate, up to 5 places down, until you come round to it again; nothing on the screen says so | ran; the silence is read, raceCircuit.js `#updateRacing` |
| Cutting across | every gate must still be taken; the shortest line through them all is 2,017 m of a 2,337 m lap (86%), partly off the tarmac | calculated |
| Purse paid once | yes: $12,000, also when killed or arrested straight after the flag (the $500 hospital fee is separate) | ran |
| Second and third race straight after | right place, paid once each, five cars made in all | ran |
| Leaving on foot or by helicopter | over between 3 and 15 s after you reach the city, ring back | ran |
| Leaving in another car | not run. The race follows whatever vehicle you are in (read, main.js:3563) | read |
| Reload in lap 1 | idle, no money, ring there; the next race runs and pays | ran |
| Ring and S after each ending | the ring was back after leaving on foot and by air, death, arrest and reload. 12 s after a flag, still parked at the track, it was not yet back; I did not wait longer. The S on the map, the first job and the calls were not run again | ran |
| Rival cars used again: shot, burning, stolen, taken by traffic | cannot happen: the five are never in `traffic.cars`, the list that shooting, theft and traffic use. They were ghosts before T7 too | read |

## Is the session's driver an honest stand-in?

Fair for steady driving, but kind to the player in ways its write-up does not say: no walls, no grass, no reaction time, analogue steering and pedals, and a worked-out racing line. `keyboard.mjs` drives the same car and physics with those taken away one at a time (KESTREL, 32 m/s rivals; places by run):

| Driver | careful, 9 | good, 13 | hard, 20 |
|---|---|---|---|
| theirs | 4 | 2 | 1 |
| theirs, middle of the road | 4 | 2 | 1 |
| 0.25 s late, misjudging bends by up to 8% | 4 4 4 | 2 2 2 | 1 1 1 |
| keys only, 0.15 s late, racing line | 2 2 2 2 2 | 1 1 1 1 1 | 5 1 1 1 1 |
| keys only, 0.25 s late, 4 m of the road | 2 6 6 6 3 | 1 6 1 6 1 | 6 6 5 6 6 |

So "good" is a reasonable middle, and the race can be won with keys. The last row's 6th places go with much longer times (246 s and up) and up to 82 s off the tarmac, which costs nothing in either model. **My keyboard driver is a guess at a person, not a measurement of one.** I changed its steering once: the first version could not finish a race at all. Only Arun driving it settles the 32 m/s.

## Tests

- `npm test` on 1f6e91d: 1,186 of 1,186 pass, none skipped.
- The new test file on 5fdf56e: 6 of 7 fail. That agrees with the write-up: five, plus the KESTREL test, which fails with rivals at 37.

## Limits to name if it passes after the repair

1. The place is too good while you drive backwards.
2. A missed gate is not announced.
3. Standing about on the raceway, on foot or in the car, keeps the race open without end: on foot it was still racing after 4 more minutes. The story waits all that time.
4. Started from a helicopter or 40 m from the car, the race is called off after 6 s and your car is left on the grid. On 5fdf56e it would have stayed open instead (read, not run).

## Second check, e65a08d: PASS, with named limits

Checked: what changed since 1f6e91d and what it can disturb. Hosted build, headless Chromium, software renderer, Low, the game's own clock stepped at 30 frames a second. No player's frame rate can be read from this. `npm test`: 1,189 of 1,189, none skipped. Of the ten tests in `test/raceEnds.test.js`, nine fail on 5fdf56e.

**The fault of the first check is repaired.** START on foot, beside the car or 40 m off, puts you in the car on the grid; the race runs (`endings.mjs`, scenes B, C, I).

| START pressed (`starts.mjs`, ran) | What happened |
|---|---|
| in a helicopter on the ground | car on the grid, race runs; the helicopter stays put and its rotor runs down |
| in a helicopter 2.5 m and 80 m up | LAND FIRST, no race, you keep flying |
| in a tank | car on the grid, race runs; the tank stays where you left it |
| riding a bicycle | car on the grid, race runs; the bicycle lies where you were |
| swimming | car on the grid, race runs |
| inside a shop | refused, and says so |
| on a platform, in the metro hall, in a train | refused, says nothing (as before). `rail.at` was set by hand; no real ride |
| dead, 0.2 to 3 s after | nothing; you wake up at the hospital as usual |
| three stars, one officer arresting you | race runs; stars gone within 29 s |
| half way into somebody's car (1, 2.5, 4 s) | race runs, controls answer |
| during a story job | race runs to the flag, $12,000 once; the job is still on and its next step still works |
| during a street job | race runs, the street job stays on |
| while a story character is talking | scene ends, race runs, job still on |

Each "race runs" was tried with W held for 3 s after the lights: the car moved 35 or 36 m.

- **New player.** FIRST TRAIN OUT is on; G in the city gives a street job, G at the raceway a race. After the flag the first job goes on to its next step.
- **G asks where you are.** On foot at the track, car in the city: race. On foot in the city, car at the track: no race.
- **Place** (`order.mjs`): right on every frame when driving steadily, when stopping and when driving backwards. Standing on the line ends the race after two minutes.
- **Money and endings** (`endings.mjs` A, E, F, G, H): killed or arrested at the flag, reloaded, left by helicopter, races back to back: paid once each, five rival cars made in all.

### Limits

1. **Going round again for a missed gate is not safe for a slow player** (`turnback.mjs`, ran on the race code alone, constant speeds). The write-up says there is time at 20 m/s. There is not: the two minutes count from the gate BEFORE the missed one, so it is more than a lap. At 12, 15, 18 and 20 m/s the race is called off; at 21 m/s and above it is not. The warning at 90 s does not say which gate was missed. Turning back after 200 m works at every speed tried, from 12 to 33 m/s. A longer `NO_GATE_S` would cover it.
2. **A missed gate still holds your place** until you come back through it (up to five places), as the write-up says.
3. **START is a way out of an arrest.** With an officer arresting you on foot, START took you off and all three stars were gone within 29 s. With $900 of takings and 2.4 stars, the money was banked as a clean getaway while the race ran. The write-up names the escape, not the money. It worked from the car before; from on foot it is new. A choice for the owner, not a crash.
4. **On the railway START refuses without a word.**

Not checked: a real GPU, WebGPU, a phone, a pad, a real train ride, how any of it looks or sounds.

Mistakes of ours on the way: the first bicycle runs were on foot (`nocrowd` also leaves out the player's own body, and without it there is no riding), so they were thrown away; `endings.mjs` had to be told about the new layout of `tools/race-check.mjs`.

Again: `TMPDIR=<scratch> node starts.mjs <checkout> <dist> [letters]`, the same for `endings.mjs`, `node turnback.mjs <checkout>`, `node order.mjs <checkout>`.
