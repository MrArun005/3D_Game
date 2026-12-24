# T7, findings 5-02 and 5-03: the raceway race gives your true place, and it ends

**Causes.** You and the rivals were scored on different counts (22 gates a lap against 176 path points), so you were 6th whatever you did. And nothing set the race back to `idle`, which the story waits for.
**Repair.** `raceCircuit.js`: everybody's place is metres along the track; you are never counted past a gate you have not driven through. The race ends 10 s after the flag, 6 s after you leave the raceway (with a warning first), and on arrest or death. The five rival cars are made once and used again; before, every race made five more. `main.js`: arrest and death call `endRace()`, the race is told where you are on foot too, and an outdated comment is gone.

## Repaired after session 7's check (docs/audit/7-tests/check-05-race)
- **Started on foot, the race was always called off.** You walked up to a car that had already gone to the grid. `startCircuitRace` now puts you in it, from wherever you stand, also out of a tank or a helicopter on the ground. In the air it says LAND FIRST, inside a shop it refuses.
- **Time off the raceway counts only once you have been there.** Until then the lights wait; after 20 s without you the race is called off.
- **Standing about ends it.** No gate for 120 s and the race is over, with a warning at 90 s. A lap at 20 m/s takes 117 s, so somebody who goes round again for a missed gate has time.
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
`test/raceEnds.test.js`, ten tests. For the repair three are new and one is longer; those four fail on 1f6e91d. Of the first seven, five fail on 5fdf56e; the one with the KESTREL fails with the rivals at 37; the one on the rivals passing one another guards what was already so. One measures every rival's way round from outside and compares the place on every frame of a race with passing both ways. All 1,189 tests pass.

## Limits
- Nobody has driven it by hand. No real graphics card, no phone, WebGL only. Frame rate not measured; no draws added.
- The flag still falls at the last gate, about 85 m before the line, as before. So lap 1 is short, and a best lap can come from it (finding 5-32).
- The rivals disappear when the race ends, in view if you stay by the track (finding 5-33).
- Miss a gate and you are held at it, up to five places down, until you come round again; nothing on the screen says so.
- A race started with police after you takes you away from them, as it did in the car before.
- R during a race puts you at the nearest junction, as before. If that is off the raceway, the race now ends.
