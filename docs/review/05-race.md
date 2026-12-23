# T7, findings 5-02 and 5-03: the raceway race gives your true place, and it ends

**Causes.** You and the rivals were scored on different counts (22 gates a lap against 176 path points), so you were 6th whatever you did. And nothing set the race back to `idle`, which the story waits for.
**Repair.** `raceCircuit.js`: everybody's place is metres along the track; you are never counted past a gate you have not driven through. The race ends 10 s after the flag, 6 s after you leave the raceway (with a warning first), and on arrest or death. The five rival cars are made once and used again; before, every race made five more. `main.js`: arrest and death call `endRace()`, the race is told where you are on foot too, and an outdated comment is gone.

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
`test/raceEnds.test.js`, seven tests. Five fail on 5fdf56e; the one with the KESTREL fails with the rivals at 37; the one on the rivals passing one another guards what was already so. One measures every rival's way round from outside and compares the place on every frame of a race with passing both ways. All 1,186 tests pass.

## Limits
- Nobody has driven it by hand. No real graphics card, no phone, WebGL only. Frame rate not measured; no draws added.
- The flag still falls at the last gate, about 85 m before the line, as before. So lap 1 is short, and a best lap can come from it (finding 5-32).
- The rivals disappear when the race ends, in view if you stay by the track (finding 5-33).
- R during a race puts you at the nearest junction, as before. If that is off the raceway, the race now ends.
