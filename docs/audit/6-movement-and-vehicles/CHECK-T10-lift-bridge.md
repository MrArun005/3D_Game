# T10: the lift bridge in the public game

Independent check of `review/08-lift-bridge` at `ca3b9d1`, by session 6, 2026-12-24.
Compared with the branch it was cut from, `761cf0a`. Public edition, whole bay (`?fullmap`).
Only the bridge commits are judged. No game code was changed.

## Verdict: PASS, with named limits

Nothing I tried got a car, a tank, a bicycle or a walker off the bridge or through its walls.
`npm test`: 1,194 of 1,194 pass.

The limits, none of which this branch causes:

1. **The river beside and under the deck can be stood on.** The game treats a strip about 2.5 m
   beyond each edge, and everything under the deck, as dry ground at 0.1 m, although water is drawn
   there. Swimmers climb out onto it, pedestrians walk on it, police cars and officers stand on it.
   A grey sheet (the ground) shows under the deck. The branch before has the same fault.
   Cause: `district.inWater` calls the band under the lift bridge dry.
2. **Police cars cross the river to reach you.** At four stars, cruisers off the road drive over the water
   beside the bridge and wait there. Same in the branch before.
3. **A shove by a very large vehicle is not settled.** See "Pushed" below.
4. **Not seen here:** a real graphics card, so no frame rate; and the High preset's count was not repeated.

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
| Swimming under it: 507 runs | node | nobody passes under; they climb out at the edge (limit 1). 16 were still swimming against a tower after 45 s |
| Police at four stars, player standing at each wall for 90 s, put back there after each arrest | game | player never beyond 20.1 m of 22.2 m; 4 cruisers on the deck, always at its height |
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

### Pushed

My first test forced a bus-sized body into the wall itself, over and over, and the car came out on the
other side in 236 of 372 runs. No vehicle in the game can be in that position: this is a fault of the
test, not a result. In the game, police and traffic pushed for three minutes and nothing gave way.
By estimate, a bus in its outermost lane overlaps the car by 0.6 m and 0.76 m would be needed. That
margin is thin and I did not produce the case in the game. If it ever happens it would come from
the general collision rule, not from this bridge.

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
- `T10/below.jpg`: rows 1 to 3 are the same view before (left) and after (right). Row 4: a police car
  over the river, and a pedestrian on the water (limits 1 and 2).

## Doing it again

Scripts are in `T10/`. `attack.mjs`, `swim2.mjs`, `walls.mjs` and `ghost.mjs` take the folder of a checked-out branch;
`game.mjs` takes a built public edition and `--only=police,streets,stream,blast,mile,counts,pictures,below`.
