# T7, findings 5-02 and 5-03: the raceway race gives your true place, and it ends

**Causes.** You and the rivals were scored on different counts (22 gates a lap against 176 path points), so you were 6th whatever you did. And nothing set the race back to `idle`, which the story waits for.
**Repair.** `raceCircuit.js`: everybody's place is metres along the track; you are never counted past a gate you have not driven through. The race ends 10 s after the flag, 6 s after you leave the raceway (with a warning first), and on arrest or death. The five rival cars are made once and used again; before, every race made five more. `main.js`: arrest and death call `endRace()`, the race is told where you are on foot too, and an outdated comment is gone.

## Open: a real driver still cannot win (needs a decision)
The accepted test, a steady 45 m/s, wins. But no car can hold 45 m/s through the bends. `node tools/sim/raceway.mjs` drives the game's own car physics with a simple driver:

| KESTREL, the race's car | time | place today |
|---|---|---|
| careful, corners at 9 m/s2 | 209 s | 6 |
| good, 13 m/s2 | 192 s | 5 |
| at the car's limit, 20 m/s2 | 177 s | 3 |

The rivals are home after 167, 174, 183, 192 and 202 s. They do not obey car physics, and today's pace was never felt because the place was always 6.
**Proposal:** `37` -> `32` in `rival.topSpeed` (`raceCircuit.js`): then 192, 201, 210, 221 and 233 s, so careful is 3rd, and good is level with the leader. Not changed here: the task says today's rivals. My driver is a simple one, and a person may be faster or slower.

## State log, public edition (`VITE_HOSTED=1`), before and after
`node tools/race-check.mjs <built dist> [folder]`: software renderer, Low, 30 game frames a second on a clock of its own, car held to the track at 45 m/s; no traffic or crowd.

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
`test/raceEnds.test.js`, five tests; all five fail on 5fdf56e. One measures every rival's way round from outside and compares the place on every frame of a race with passing both ways. A steady 40 m/s is 3rd, 37 is 4th, 25 is 6th. All 1,184 tests pass.

## Limits
- Nobody has driven it by hand. No real graphics card, no phone, WebGL only. Frame rate not measured; no draws added.
- The flag still falls at the last gate, about 85 m before the line, as before. So lap 1 is short, and a best lap can come from it.
- The rivals disappear when the race ends, in view if you stay by the track.
- R during a race puts you at the nearest junction, as before. If that is off the raceway, the race now ends.
