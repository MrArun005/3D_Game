# T10: the lift bridge in the public game

Independent check of `review/08-lift-bridge` at `ca3b9d1`, by session 6, 2026-12-24.
Compared with the branch it was cut from, `761cf0a`. Public edition, whole bay (`?fullmap`).
Only the bridge commits are judged. No game code was changed.

## Verdict: PASS, with named limits

Driving, riding, walking, jumping and swimming got nobody off the bridge or through its walls.
**One thing did: a police car ramming a slow car.** It pushed the car through the wall 2 times in 35 minutes of
game time (limit 1). The branch before has no wall there and lost the car 9 times in 5 minutes, so the
bridge makes this better, not worse.

*Corrected on 2026-12-24 after the first upload (37866f6). That version said police and traffic had pushed and nothing
gave way, and that no vehicle could reach the position needed. Both were wrong: the first police test never pressed
the car against the wall.*

`npm test`: 1,194 of 1,194 pass.

The limits. 1 to 4 are not caused by this branch; 5 is.

1. **Police can ram you through the wall.** Seen twice, at about 22 km/h. The collision code pushes a car out of a wall
   towards the side its body points are on (`collision.js`, `resolveBoxes`). Once the car's centre is past the wall's middle,
   that is the far side. Every thin wall in the game uses this rule, so a repair belongs there, not in the bridge.
2. **The river beside and under the deck can be stood on.** The game treats a strip about 2.5 m beyond each edge, and
   everything under the deck, as dry ground at 0.1 m, although water is drawn there. Swimmers climb out onto it,
   pedestrians walk on it, police cars and officers stand on it. A grey sheet (the ground) shows under the deck.
   Causes: `district.inWater` calls the band under the lift bridge dry; the crowd never asks about water at all. Same in the branch before.
3. **Police cars cross the river to reach you.** Cruisers off the road drive over the water beside the
   bridge and wait there; at three stars too, and in a moving chase. Same in the branch before.
4. **Eight small lamp posts stand in the carriageway** and have no body: you drive through them. See "Lamps". Same in the
   branch before.
5. **Lamps stand in pairs.** The bridge brings 6 lamps of its own, and 4 of them stand within 6 m of a street lamp. See "Lamps".

Filed as findings: limit 1 is 6-32, limit 2 is 6-30, limit 3 is 6-31 (P1), limits 4 and 5 are 6-33.

Not seen here: a real graphics card, so no frame rate; and the High preset's count was not repeated.

## What was tried

Label `node` = the game's own physics and city without a picture. Label `game` = the built public
game in a browser, software renderer. All figures are counted.

| Attempt | Where | Result |
|---|---|---|
| Car at the walls: 1,440 runs, 4 handling profiles, 20-330 km/h, 8-140 degrees, both sides | node | 0 left the deck |
| Tank: 153 runs at 10, 45 and 90 degrees | node | 0 left the deck |
| Bicycle: 2,664 runs, 3 kinds, 4-13 m/s, with and without hops | node | 0 left; 1,393 threw the rider, as designed |
| On foot: 96 random runs, 20.8 km, sprinting and jumping, at 60, 20 and 15 steps a second | node | 0 left, 0 fell through |
| Every spot a walker can reach from the deck, on a 0.2 m grid (844,568 spots) | node | no way through the bridge's walls. Water is reached at 6 spots on an open bank 22-25 m from the deck; the same 6 before |
| Swimming under it: 507 runs | node | nobody passes under; they climb out at the edge (limit 2). 16 were still swimming against a tower after 45 s |
| Police at four stars, player standing at each wall for 90 s, put back there after each arrest | game | 4 cruisers on the deck, always at its height. Says nothing about the wall: the parked car was never pressed against it |
| Police ramming a car that drives along the wall: 6 speeds (22-86 km/h, 58 km/h twice), both sides, 150 s each | game | **through the wall 2 times, both at 22 km/h**; 0 times at the other speeds. Branch before, 40 km/h only: 9 times over the edge, against 0 here |
| 30 forced breakages of street furniture beside the car at the wall | game | all 90 wall pieces still there |
| Traffic for 2 minutes | game | 8 cars crossed, 0 off its height, 0 in the water |
| Block taken away and rebuilt under a car, standing and driving at the wall | game | walls back after 5 frames; car stayed on the deck, height moved 0.00 m |
| Warped back from across the city, moving at the wall at 43 km/h | game | stayed on the deck |
| THE HALSTEAD MILE, started with `/mile` | game | all 7 marks taken, finished in 295 s of game time; 4 of the rivals came over the deck |

How to read three of these:

- **The Mile** was driven by a script that sets the car's speed and heading, not by a person. It was lifted
  past a jam 3 times, none of them on the bridge. The road-graph line alone does not pass through every
  ring (it misses HARBOUR POINT by 56 m and THE PROMENADE by 142 m), so the script steered to each mark.
- **The block test** released the blocks by force. In ordinary play a block you stand on is not released.
  It was done in a car, not on foot.
- **No pedestrian** walked onto the deck in the 2 minutes watched.

The player cannot drive a bus, and there is no motorbike. By reading: grenades and explosions do not
push the player's car (`main.js:1028-1075`); vaulting only works over parked cars and refuses to end
in a solid or in water (`traversal.js`).

## Lamps and other doubles

Three sets of lamps stand along the deck, counted in node. "Before" had the first two.

| Set | On or beside the deck | Solid? |
|---|---|---|
| The street's tall lamps, just outside the deck edge | 11 | yes, each has a body that stops a car, but the bridge's wall is in front of it |
| Small dark lamps from the ordinary bridge builder (`spans.js`) | 12: 4 at the east edge, **8 in the carriageway** | no |
| The bridge's own lamps, on its wall | 6 | no body of their own; they stand on the solid wall |

The 8 in the carriageway stand 79, 110, 114, 166, 218, 270, 322 and 329 m along the deck. `spans.js` puts lamps on the edges
of each road, and here those edges lie inside the wide deck. A note in that file says it should not dress this bridge.

Closer than 7 m on the same side:

| Along the deck | Which | Apart | New with this branch? |
|---|---|---|---|
| 24 m, west | bridge + street | 2.2 m | yes |
| 68-73 m, east | bridge + street | 5.8 m | yes |
| 140 m, east | small + street | 2.5 m | no |
| 244 m, east | **all three**: bridge + small 0.4 m, bridge + street 2.0 m, small + street 1.7 m | 0.4 m | bridge's one is new |
| 284-288 m, west | bridge + street | 3.8 m | yes |

Other doubles: near the slanting side street (317 and 347 m along, west) a street railing runs 0.7-0.8 m outside the bridge's own.
At DOCK ROAD the street's railings start 1-3 m outside the edge. I found no railing inside the bridge's railing, and
no second kerb or sign on the deck; one street sign stands 1.2 m outside it.

## The changed walls (`spans.js`)

All walls of the whole bay were listed before and after: 9 pieces are gone and 7 shorter ones are new.
Every one is beside the lift deck, at DOCK ROAD and at the slanting side street. No other road, no other
bridge and not the raceway changed. The compact map changed nowhere.

The repair is needed: with the old `spans.js` rule put back, 2 of the 9 new tests fail (a foreign wall
stands on the deck, and the car cannot cross in every lane).

## Does the ground formula of T9 agree?

Yes. At 16,720 points the drawn deck and the physics ground differ by 0.0000 m; the kerb is the only step
(0.150 m). Over 8,160 driven frames the car's body never moved more than 0.109 m in one frame.

## Cost

Counted on the graphics interface itself, Balanced preset, 320 x 180, six views by day and night
with session 3's tool. Limits: 1,400 draws, 4.0M triangles.

| | Before | After |
|---|---|---|
| WebGL, heaviest view (over the river, night) | 662 draws, 1.39M | 669 draws, 1.41M |
| WebGL, all 12 views | | 5 to 10 draws more, at most 0.03M triangles more |
| WebGPU, heaviest view (over the river, night) | not counted | 887 draws, 1.59M |

My own wider scan (after only, WebGL, 160 views: 5 places along the bridge, 2 heights, 8 directions, day and night,
12 frames each) found nothing heavier: at most 571 draws and 1.26M triangles in any single frame.

**Memory on WebGPU**, seven laps to the bridge and away (`tools/leak-check.mjs`, low picture size):

| Lap | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Programs | 158 | 158 | 184 | 184 | 184 | 184 | 183 |
| Geometries | 508 | 520 | 668 | 674 | 674 | 674 | 639 |
| Textures | 180 | 181 | 205 | 205 | 205 | 205 | 206 |
| Page memory, MB | 446 | 448 | 452 | 453 | 455 | 456 | 452 |

It rises until lap 4 as shops, garage and trees load for the first time, then stands still. No leak seen.
No WebGPU errors in either run. The only error in any browser run was one missing file (404); which file
was not traced.

## Pictures

- `T10/day-night.jpg`: four views, day left, night right.
- `T10/lamps.jpg`: the lamps, before (left) and after (right). Row 1 is 24 m along, row 2 the three at 244 m, row 3 is 286 m.
- `T10/below.jpg`: rows 1 to 3 are the same view before (left) and after (right). Row 4: a police car
  over the river, and a pedestrian on the water (limits 2 and 3).

## Doing it again

Scripts are in `T10/`. `attack.mjs`, `swim2.mjs`, `walls.mjs` and `ghost.mjs`, `lamps3.mjs`, `doubles2.mjs` and `thin.mjs` take the folder of a checked-out branch;
`game.mjs` takes a built public edition and `--only=police,ram,streets,stream,blast,mile,counts,pictures,below`.

## Second look: the lamp and railing repair (08192a1 against b273b33, 2026-12-24)

**Verdict: the bridge, the ramps and the other streets PASS. One thing to change first: the lamp posts on the raceway island.**

**To change: 35 posts beside the race track now stop a car dead.** They stood there before without a body; now they are solid and cannot be broken, 0.8 m outside the track edge, with nothing else solid on that side of the straight. Counted in node (`T10/island.mjs`, car sent down the straight at 180 km/h): with its middle 8.5 m from the centre line, still half a metre inside the edge, it stops at the first post it meets, at x 3584. The version before drives on at 166 km/h. Up to 8.0 m from the centre line both versions are the same. Suggestion: set the posts some metres back from the track, or let them break like the city's lamps, or leave these 35 out. The old state (no body) is the smaller harm in a race.

| Looked at | Result | How |
|---|---|---|
| Small bridge lamps in the whole bay | 241 -> 208; without a body 57 -> 0; on tarmac without a body 22 -> 0 | counted from the drawn columns, not from the builder's list |
| Same in the compact city | 160 -> 144; without a body 46 -> 0 | counted |
| New places | 35 on the island, one at (3068,777) that moved to the other parapet | counted |
| City kit pieces | 11 lamps and one street sign gone, all beside the lift bridge; nothing else | counted, 87,343 -> 87,331 |
| Walls and other bodies | 3 short walls gone and one 0.2 m shorter, all beside the lift deck at 58 and 317-355 m; 35 new posts; nothing else in the bay changed | counted, 10,689 -> 10,721 |
| Way off the bridge | none: car 1,440 runs, tank 153, bicycle 2,664, on foot 96 runs and the flood fill, which reaches the same 6 places on the bank as before | node |
| Pictures | 19 views and 5 retakes, before and after: lift bridge, expressway ramps, Marrow, Old Quarter, embankment, south bridge, island. No lamp left in a lane, none in the air, no street left dark | software renderer, Balanced, WebGL |
| Tests | 1,221 of 1,221 | node |

Pictures, each pair before then after: `T10/lamps-after.jpg`.

Not checked: WebGPU, a real GPU, frame rate, traffic and memory again. No race was run in the browser; the posts were tested with the game's own car physics in node.

## Third look: the posts repaired (deceb24, game code as in 5eef753), and the open points

| Looked at | Result | How |
|---|---|---|
| The 35 posts beside the race track | now 3 m outside the edge, no body. The car on the straight at 0 to 12 m from the middle never falls below 164 km/h, the same digits as before the repair | node, `T10/island.mjs` |
| The guard rail in front of them | it is only drawn, as it always was: a car drives through rail and lamp without a jolt. Nothing on the island holds you on the track | node |
| Whole races, 18 (three cars, six drivers from careful to wild) | place and time equal to the second with solid posts at 08192a1 and without; the tidy drivers never came nearer than 9.8 m to a post. A control car pushed to the edge did hit one | node, `T10/racenode.mjs` |
| Rivals | they follow a fixed line and meet no walls at all; nearest to a post at the old place 8.6 m, so never in the way | node |
| One whole race in the browser, before (b273b33) and after | the same: laps begin at 4, 70 and 138 s, 3rd at 206 s, no hit, none in the water, no rival stuck | software renderer, Low, WebGL, driven by script |
| The side streets where a railing went (58, 317-355 m) | 369 cars sent at the four places from every side: none in the water, none over a drop, the same 5 steps up on to the deck's kerb before and after. On foot the same ways to water and drops as before | node, `T10/sides.mjs` |
| Traffic on the bridge in the browser | 7 cars in two minutes, none off its height or in the water, before and after | software renderer, WebGL |
| Bodies in the whole bay | 10,689 -> 10,686: only the 3 short doubled walls beside the deck | counted |
| Tests | 1,223 of 1,223 | node |
| The bridge on WebGPU, before and after, five places, day and night | drawn completely, 0 WebGPU errors, no device lost; no post in the lane, and light on the road where it was dark (`T10/bridge-webgpu.jpg`) | software renderer, Low |

**Verdict for the bridge, its lamps and railings on review/08-lift-bridge at deceb24: PASS.** The branch also carries the T8 streaming repairs and batch 1, merged in at 55d5798 and b273b33: I ran the tests with them in, but did not review those two. Finding 6-33 is closed by it, once it is merged. 6-30, 6-31 and 6-32 are older than the branch and stay open.

Limits: no real GPU, no frame rate. The two minutes of traffic ran on 08192a1, whose bridge code is the same as deceb24. On WebGPU only a few dozen frames a place were drawn, so no traffic was seen there; it was on WebGL. The browser race was driven by a script down the middle of the track. My first WebGPU tries stopped with a lost device on every version, also the one from before the branch: a fault of my script (no canvas surface without a screen), not of the game.

Every build in this check, before and after, was the public edition (VITE_HOSTED=1), so the browser runs, the race among them, were in the whole bay. The race and the bridge in node were the whole bay too.
