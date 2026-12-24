# Check of T7, the raceway race (`review/05-race`, 1f6e91d, against 5fdf56e)

**Now, at 3b570ae (no race while wanted; 248abb9 too): pass, with named limits** ([fourth check](#fourth-check-no-race-while-wanted-248abb9-pass-with-named-limits)). Before that, **at a2824a3: pass, with named limits** ([third check](#third-check-the-follow-up-a2824a3-review05-race-2-on-204c806-pass-with-named-limits)). At e65a08d also a pass: see [the second check](#second-check-e65a08d-pass-with-named-limits) at the end. What follows first is the check of 1f6e91d.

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

## Third check, the follow-up a2824a3 (`review/05-race-2`, on 204c806): PASS, with named limits

Hosted build, software renderer, Low, the game's own clock. `npm test`: 1,191 of 1,191, none skipped. The diff was read in full.

- **A race started on foot** in the city runs to the flag in the public edition and pays $12,000 once (`endings.mjs` J). Nothing about a missed gate was said.
- **Leaving (the harness moved the car to the city), arrest, death in lap 1** (J): each ends the race, pays nothing, and the story's ring is back. Arrest and death at the flag, and leaving by helicopter, too (A, E, H).
- **Railway**: START says NOT FROM THE RAILWAY (`starts.mjs` C; `rail.at` set by hand, no real ride).
- **`order.mjs`**: right on every frame, except while a missed gate holds you, as before.
- **Time to go round again** (`turnback.mjs`): enough from 11 m/s, not at 10, as the write-up says. Limit 1 of the second check is repaired. Limit 4 too.

**GATE MISSED for somebody who drives badly** (`badly.mjs`, the race code alone; a false alarm is one while the gate is still ahead of you on the track):

| Driver | Runs | With a false alarm |
|---|---|---|
| weaves 9, 15, 20, 25 or 35 m off the middle, 15 to 45 m/s | 60 | 0 |
| spins, slides off up to 22 m, rolls back | 20 | 0 |
| turns after a gate, drives 60 or 150 m the wrong way | 84 | 0 |
| the same, 300 m | 42 | 5 |
| the same, 600 m | 42 | 11 |
| the same, 1,200 m | 42 | 16 |
| 20 s over the grass, up to 60 m away, back to the same spot | 105 | 2 |
| the same, 120 m | 105 | 8 |
| the same, 200 m | 105 | 20 |

The KESTREL on the game's own physics, taking bends too fast, was never told while it kept taking the gates, even with 22 s off the track.

Limits:

1. **False alarms for a long way backwards or across the infield.** The message then names a gate you have not reached. It costs nothing: place, money and the race are untouched, and taking the gate ends it. Until then it comes back every 15 s. The cause: only the stretch from 6 path points before the gate to 24 after it is searched, so from anywhere else the nearest piece of THAT stretch counts, and it can lie beyond the gate.
2. **A big short cut is not announced.** With 5 gates left out, 6 of 15 runs were not told within the next 1,030 m; with 8 left out, 7 of 12. With 2 or 3 left out all were told, the latest 15 s after joining the track again. The cause: 200 m past the gate the check stops looking. The place is still held, and the warning at 210 s still comes.
3. Limits 2 and 3 of the second check stand: a missed gate holds your place, and START is a way out of an arrest.

Not checked: a real GPU, WebGPU, a phone, a pad, how the message looks.

## Fourth check, no race while wanted (248abb9): PASS, with named limits

`review/05-race-3` at 248abb9, on 71c506f. The owner's words: "START must refuse race entry while the player is actively wanted. Display a clear explanation. Verify that losing the police restores race eligibility and that existing missions remain functional."

Repeat: `TMPDIR=<scratch> node wanted.mjs <checkout> <dist built with VITE_HOSTED=1> [letters] [folder for pictures]`. The built game, software renderer, Low, our own clock of 30 game frames a second. Ran unless it says read. `npm test` there: 1,199 of 1,199, none skipped.

| Tried with stars | Result |
|---|---|
| Shift+T, RACE NOW, CHECKPOINT RUN, MIDNIGHT TOKYO CIRCUIT, `/track`; in the car, on foot, riding a bicycle, in the tank, in the helicopter | 25 of 25 refused, each with the line |
| `/mile`, Shift+R in the ordinary city and with `?fullmap` (the Halstead Mile itself) | refused; the Mile starts with no stars |
| G and pad Options at the raceway, in the car and on foot | 4 of 4 refused; the pad starts it with no stars. The pad was a faked `navigator.getGamepads` |
| A phone, 740 x 360, real taps on PHONE, the tab and the card | 3 of 3 refused; RACE NOW starts it with no stars |
| 0.01 stars, 5 stars, and 0.0005 (no star left on the screen) | refused |
| START on every frame while the last star drains | 23 refusals, then the race, never with a star left |
| Shift+T during a race, 2 stars | refused, the race goes on |
| In the shop with $570 of loot, THE CREW I on | refused, loot, stars and step untouched |

"Refused" compares before and after: race state, on foot or not, bicycle, vehicle, the car worn, cash, loot, the run, the job and its step, the street job, gun and ammunition, and the places of you, the car and the vehicle. Nothing moved, was paid or was lost by a refusal.

**The online room** (two pages of the real game, joined over WebRTC; the relay between them was ours, not the public ones): wanted, your G starts nothing for either. If the other one starts while you are wanted, they race, you get the line and stay where you are; losing the police halfway does not pull you in, and their finish did not end the job you took meanwhile. With nobody wanted, G starts it for both.

**Losing the police, by the game's own rules** (the car was moved along the roads at 30 m/s by the harness, no star was cleared by a command):
- HEIST I from its phone card: depot, 2 stars, Shift+T refused, stars gone after 15 s of driving, the other two steps, +$7,500, then Shift+T races.
- THE CREW I: into BAY MART, the till with F, $570, 2.4 stars, refused, away in 20 s, "CLEAN GETAWAY", stars came back once on the way to Mika and the drop stayed locked until they went, +$1,500, then a race. The harness put the player at the till and back into the car; it did not walk.
- An arrest also makes you eligible again.

**The line.** "NO RACE WHILE YOU ARE WANTED · LOSE THE POLICE FIRST" is clear. It stands 3 s at the top centre and is repeated in the chat. Looked at: at 1440 x 860 nothing touches it; at 1280 x 720 the widest chat row can reach 44 px under its first word, only when the log is full to the top, and the log then carries the same words; at 740 x 360 it wraps to two lines and is free. Small white letters without a plate: over a white shop front it is weak, as every line there is.

Limits and small things, none a reason to hold it:
1. **With two police lines already waiting, ours came 4.5 s after the key** at the top of the screen (the queue of `hud.flash`). The chat shows it at once.
2. **After an arrest is broken off, up to 5 s without a star on the screen still count as wanted** (`bustT` runs down; set to 5 by hand: 5.1 s). It clears by itself, no lock-out.
3. A star that comes in the countdown or in the race does not stop the race. The owner's words are about entry; as written.
4. The raceway's panel still says "Press [G] or /track to Race" while you are wanted.
5. **Not from this change** (the line is the same on 71c506f, read): CHECKPOINT RUN with a street job on takes the job's marker away and leaves the job running, without a refusal and without a race. Seen with a courier job.

**G in the city while wanted**: 160 presses with 2 stars gave courier, fare or getaway, never the street race. That is right: the owner's sentence is about races, a getaway is about being chased, and the others already cost 20% a star.

Not checked: a real pad, phone or thumb; the public relays; sound; frame rate; WebGPU; a job walked by hand.

### Again at 3b570ae, the version to take: PASS, with named limits

One commit on 248abb9, display only (read in full): the raceway's panel gives the reason while you are wanted, and the chat log is narrower in small windows. `npm test` 1,200 of 1,200, none skipped. All scenes above except H ran again on a fresh build, with the same results.

- **Limit 4 is gone.** The panel says "NO RACE WHILE YOU ARE WANTED / LOSE THE POLICE FIRST" with stars and gives the key again when they go. Scene J, five screens: 1920x1080, 1280x720, 1024x768, 960x540 and a 740x360 phone. Whole on the screen on all five.
- **The chat no longer touches the line** on any of the five, with the log filled on purpose. At 960 to 1280 px the gap is 6 px. Below 1,380 px the log is narrower, so its messages take more lines.
- **New, small:** on a phone the longer panel lies over part of the DRIFT button, 30 of 69 points tried at 740x360 and 5 of 69 at 844x390. All 69 still reach the button, so it is only looks. The write-up names it for the 667 px phone only.
- Limits 1, 2, 3 and 5 stand.

Two runs were thrown away and repeated alone, because six browsers at once ran out of memory: the Mile's page crashed, and the two pages of the room never met.
