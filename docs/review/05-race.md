# T7, findings 5-02 and 5-03: the raceway race gives your true place, and it ends

**Causes.** You and the rivals were scored on different counts (22 gates a lap against 176 path points), so you were 6th whatever you did. And nothing set the race back to `idle`, which the story waits for.
**Repair.** `raceCircuit.js`: everybody's place is metres along the track; you are never counted past a gate you have not driven through. The race ends 10 s after the flag, 6 s after you leave the raceway (with a warning first), and on arrest or death. The five rival cars are made once and used again; before, every race made five more. `main.js`: arrest and death call `endRace()`, the race is told where you are on foot too, and an outdated comment is gone.

## Repaired after session 7's check (docs/audit/7-tests/check-05-race)
- **Started on foot, the race was always called off.** You walked up to a car that had already gone to the grid. `startCircuitRace` now puts you in it, from wherever you stand, also out of a tank or a helicopter on the ground. In the air it says LAND FIRST, inside a shop it refuses.
- **Time off the raceway counts only once you have been there.** Until then the lights wait; after 20 s without you the race is called off.
- **Standing about ends it.** No gate for 240 s and the race is over, with a warning 30 s before. It was 120 s first, and this note said that left time to go round again for a missed gate: wrong, the clock runs from the gate before it, and at 12 to 20 m/s the race was called off. Now there is time from 11 m/s (40 km/h) for every gate that can be missed; at 10 m/s there is not. The price: somebody who parks on the raceway waits four minutes for the story, not two.
- **The place while driving backwards is right.** It is followed on from where you were. Session 7's `order.mjs`: wrong for 0.0% of the frames in every run but the missed gate.
- **G asks where you are,** not where the car stands. With the car left at the raceway, G anywhere started a race.

| Public edition, `race-check.mjs`, scenes 4 to 6 | result |
|---|---|
| start on foot beside the car; 300 m from it; after a death; in the car | in the car on the grid, race run to the flag, $12,000 once; ring and S 15 s after the flag while still at the track, call in the city |
| new player starts on foot, then stands on the grid | called off, first job goes on to "rob" |
| standing about, in the car and on foot | warning, called off, ring, S and call back |
| leaving in a street car | over, ring, S and call back. The harness put the car there; traffic carried it to the city during the theft |
| leaving in a tank | over, ring and S back; G there starts no race; START from the tank puts you on the grid |
| `?mode=race` | race starts, as before |

Not run: START from a helicopter, in the air or landed.

## Follow-up (`review/05-race-2`)
- **A missed gate is announced:** "GATE MISSED · 160 m FROM YOU · GO BACK OR ROUND AGAIN", about a second after you are clear of it, and every 15 s until you take it (`05-race-missed.jpg`). Run for gates 1 to 20 at 15 and 45 m/s: told 49 to 120 m past, each time. The last gate cannot be missed by 32 m to the side, so it was not tried. Never said to anybody who takes every gate: 10, 30 and 50 m/s, in the middle and 12 m to either side, and the KESTREL driver.
- **START on a platform or a train** says NOT FROM THE RAILWAY. Before, nothing happened.
- **Four minutes, not two,** for standing about: see above.
- In the public edition: scene 7 of `race-check.mjs` for the first two, scenes 1, 4 and 5 again. The platform was set by the harness, not walked to.
- Tests: two new, two longer. Three fail on 204c806; the fourth, that nobody who takes every gate is told off, guards against false alarms.

## No race while you are wanted (`review/05-race-3`, decided 24 December 2026)
**Wanted** means `traffic.wanted > 0` or an arrest under way (`bustT > 0`): `policeAfter` in `policeAi.js`. It is the number the stars on the screen are drawn from. So the last sliver of a star, and stars that only cool down while they search, still count. A patrol driving by does not. It ends in the frame the last star goes, by losing them, arrest, death or the spray shop.
**The screen says** NO RACE WHILE YOU ARE WANTED · LOSE THE POLICE FIRST (`05-race-wanted.jpg`), and nothing else happens.

| way into a race | while wanted |
|---|---|
| raceway: G there, Shift+T, RACE NOW on the phone, `/track`, `?mode=race` | refused. `?mode=race` itself starts without stars, so only asking again can be refused |
| THE HALSTEAD MILE: Shift+R, `/mile` (whole bay only) | refused |
| CHECKPOINT RUN on the phone | refused; a run under way can still be abandoned |
| MIDNIGHT TOKYO CIRCUIT, and any phone job of type `race` | refused; the job you are on goes on |
| G in the city, a job at random | no street race among them; courier, fare and getaway as before, so there is nothing to explain |
| online room, started by you or by somebody else | refused; if somebody else started it, they race without you |

- The chat no longer says "Staging 3-lap race" when START refused, for whatever reason.
- Stars earned during a race change nothing. START pressed again then is refused, and the race goes on (without stars it starts afresh, as before).
- Public edition, scene 8 of `race-check.mjs`: six ways in, in the car and on foot, and G at the raceway: nothing moved, paid or lost. HEIST I got its two stars, Shift+T was refused, the game itself drained them after the harness moved the car away from the cruisers, the job paid $7,500, and Shift+T then started a race without a reload.
- No story or campaign step starts a race or goes to the raceway. The jobs without a robbery are played to their end in the new test; the crew's, the campaign and the first job in the tests they had.
- `test/noRaceWanted.test.js`, nine tests; seven fail on 71c506f, the other two guard what was so. All 1,200 tests pass.
- Not tried in a browser: the Mile, an online room, a real phone, a pad.
- **The raceway's panel** gives the same reason in place of "Press G to Race", and the key again when the stars are gone.
- **Readable whole**, measured in scene 8 with the chat full of dispatch lines: 1280x720 and 960x540 (chat now ends before the middle line: at most half the window less 250 px, `chat.js`), and emulated phones of 844x390 (one line) and 667x375 (two lines). Nothing lies over it. At 1920x1080 the check caught the place name on the line instead; there the chat ends 418 px before the middle.
- On small phones the panel lies over part of the DRIFT button (667, 740 and 844 px wide; session 7 tried 69 points: 30 covered at 740x360, 5 at 844x390). It takes no taps: all of them reach the button.

## The rivals are slower, so that a real car can win
With the right place shown, the race still could not be won: no car holds 45 m/s through the bends. `rival.topSpeed` in `raceCircuit.js` is now 32 m/s times the rival's skill, not 37 (104 to 127 km/h, was 120 to 147). Nothing else reads that number: no HUD text, story or police.
`node tools/sim/raceway.mjs [rivals' top speed]` drives the KESTREL, the race's own car, on the game's own physics with a simple driver:

| KESTREL | time | place at 37 | place at 32 | at 32, in front for |
|---|---|---|---|---|
| careful, corners at 9 m/s2 | 209 s | 6 | 4 | 17% of the race |
| good, 13 m/s2 | 192 s | 5 | 2 | 80%, passed near the end |
| hard, 20 m/s2 | 177 s | 3 | 1 | 98% |

The RIVA SIX, a slower car, needs hard driving to win. At 31 good driving wins outright; at 33 careful and good come out the same as at 32.
Steady speeds at 32: 25 m/s is 6th, 30 is 5th, 34 is 3rd, 37 and up is 1st.
The five still pass one another: each pair changes order once, ten passes, the same as at 37, because the slowest start in front. From the grid they spread to about 1,170 m after three minutes. So the pack thins out; nobody comes back at you.
My driver is a simple one. A person may be faster or slower.

## State log, public edition (`VITE_HOSTED=1`), before and after
`node tools/race-check.mjs <built dist> [folder]`: software renderer, Low, 30 game frames a second on a clock of its own, car held to the track at 45 m/s; no traffic or crowd. Run again with the slower rivals: the same results.

| | before | after |
|---|---|---|
| place on the screen, every 15 s | 2 6 6 6 6 6 6 6 6 6 6 | 1 1 1 1 1 1 1 1 1 1 1 |
| purse, one race | $2,000 | $12,000, once |
| 15 s after the flag | `finished` | `idle` |
| 30 s back in the city: ring, S on the map, call | none, race panel still up | all three (ACT I: GOOD BONES) |
| new player, first job after a race, at BAY MART | stays at "drive" | goes on to "rob" |
| left the raceway in lap 1, 15 s | `racing`, no ring | `idle`, ring |
| arrested in lap 1, 15 s | `racing`, no ring | `idle`, ring |
| killed in lap 1, 15 s | `racing`, no ring | `idle`, ring |

Pictures, `05-race.jpg` (left before, right after): at the flag, and back in the city. Drawn at a quarter of the resolution.
No page errors in either build.

## Tests
`test/raceEnds.test.js`, twelve tests. For the repair three are new and one is longer; those four fail on 1f6e91d. Of the first seven, five fail on 5fdf56e; the one with the KESTREL fails with the rivals at 37; the one on the rivals passing one another guards what was already so. One measures every rival's way round from outside and compares the place on every frame of a race with passing both ways. All 1,191 tests pass.

## Limits
- Nobody has driven it by hand. No real graphics card, no phone, WebGL only. Frame rate not measured; no draws added.
- The flag still falls at the last gate, about 85 m before the line, as before. So lap 1 is short, and a best lap can come from it (finding 5-32).
- The rivals disappear when the race ends, in view if you stay by the track (finding 5-33).
- Miss a gate and you are held at it, up to five places down, until you come round again; the screen says so (below). It names the distance, not the way, and the gate is not on the map.
- R during a race puts you at the nearest junction, as before. If that is off the raceway, the race now ends.
