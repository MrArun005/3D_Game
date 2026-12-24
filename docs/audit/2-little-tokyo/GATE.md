# The entrance gate of Little Tokyo: what to build

Arun has approved the repair of this gate for the next batch. All other skyline landmarks stay off. This is the plan on paper; no game code has changed.
The code read is a23e3a4. Labels: **counted**, **software renderer**, **estimate**. Distances were measured in node on the city as built, on the public map (whole bay) and
on the small one, with the same result: `measure/gate.mjs`, `measure/street.mjs`. No frame rate has been measured.

**In short.** The old gate was made for a street 27 m wide. That street is 18 m wide now, so both posts stand inside buildings. Moving parts will not fix that: build a
new, narrower gate in the same place, on the kerb line, and delete the old one.

## 1. What is wrong

| Fault | Evidence |
|---|---|
| Both posts stand inside buildings | Post middles 13.5 m from the middle of the street, walls at 13.8 and 12.7 m, kerbs at 9.0 m. Each post middle is inside a building's collision box, one 38 m tall and one 10 m (counted). |
| The roof bar runs into the buildings | It is 32.5 m long; from wall to wall there are 26.5 m (counted). |
| The lettering is cut off at both ends | `skyline.jpg` on `audit/3-world`, picture "tokyo_arch near": one Japanese character is left of the four on each side (software renderer). Font 86 px on a sheet 1,024 px wide, never measured (`landmarks.js:608-610`). |
| The sign names real places | 新宿通り and 歌舞伎町 (Shinjuku Street, Kabukicho) are in Tokyo. |
| It mixes two things | Its shape is that of a shrine gate, which marks holy ground. A shopping street has a sign arch. |
| The posts are not solid | It adds no collision box (`landmarks.js:539-655`). Only the walls round the posts stop you today. |
| It costs too much | 18 meshes, 676 triangles, 19 draws (counted by session 3, Balanced, WebGL). |
| It ignores the time of day | Sign and lanterns have a fixed glow (3.2 and 2.4); nothing dims them by day (`landmarks.js:617-644`). |
| The public never sees it | The public edition builds no landmarks at all (`main.js:1835`). |

SKYLINE.md says you can drive through the posts. That is true of the part that sticks out of the wall, about a metre.

## 2. How a real one is built
From general knowledge, not from a picture or a model. Everything is made by us in code: no download, no licence.

- **Two steel posts** just behind the kerb, square, on a concrete foot with a steel plate and bolts. A hatch at knee height for the wiring.
- **One beam** across the street: two rails with diagonal steel between them, bolted to the posts. Cladding covers the front, the steel shows from below and from the side.
- **A name board** in the middle, the same on both faces, with raised letters lit from inside or behind.
- **Small things that make it real:** a lamp on each post, a cable down one of them, a plate with the street association's name, brackets for seasonal flags, rust at the bolts, dirt on the lowest metre.
- **Colour:** red posts and beam keep the link to the old gate; dark steel for the truss, cream for the board.

**Lettering.** Towards people coming in: `リトル東京` large, `LITTLE TOKYO` below it. That is the district's own name in the game, so nothing is borrowed.
Towards people leaving: `またどうぞ` with `SEE YOU AGAIN`. Someone who reads Japanese should check both before release.

## 3. Where it stands
The same street, 26 m south of the crossroads at (2357, 1348), across the middle of the street at (2356.3, 1374). The old one was 4 m further on.

| Part | Place and size |
|---|---|
| Posts | (2346.8, 1374) and (2365.8, 1374), 9.5 m from the middle. 0.35 m square, foot 0.6 m square |
| Underside of the beam and of anything that hangs | 5.5 m or more above the road |
| Beam | 19.4 m long, about 1.4 m high. It touches no building |
| Name board | about 8 x 1.6 m |
| Top | about 8 m |

**What it must not block** (distances counted, whole-bay map):

| | Room there is | Rule |
|---|---|---|
| Traffic | 18 m between the kerbs; post face 0.28 m behind the kerb | Nothing in the road. A bus is 4.43 m high: 1 m to spare |
| Traffic lights | Highest lamp about 4 m; stop line 20 m from the crossroads, gate at 26 m | The gate must not hide a lamp from the driver's seat or from the camera behind the car |
| People | Behind the posts 4.0 m (west) and 2.9 m (east) to the wall. Walkers keep 2.4 m from the kerb, 1.6 m clear of the foot | They need no new code. The yellow line for blind people stays free |
| Street furniture | Nearest solid 3.1 m, nearest prop 6.3 m, nearest bicycle 3.2 m | Reserve the two feet, so nothing is put there later |
| Shop doors | Not measured at the two posts | Check at build time; move the gate up to 2 m along the street if a door is in line |
| Camera | Behind the car it is well below 5.5 m | Only the posts get collision boxes, never the beam: walkers' wall test ignores height, so a box over the road would turn them round |
| Missions | Three steps end at (2350, 1350) with a radius of 25 to 28 m, so the ring reaches the gate. The phone puts you at (2351.5, 1356), facing it | Nothing solid between the kerbs. All three steps must still finish |
| Helicopter, bullets | | They pass through the beam and are stopped by the posts. Accepted |

**You start behind it.** The game begins at (2354, 1408) looking the other way, towards the scramble. The gate is then 34 m at your back and is not in the first picture. You see
it when you come in from the north or turn round. I would keep it there: in front of the start it would stand before the screens of the scramble.

## 4. How the public edition gets it alone
- **Own file**, `src/world/tokyoGate.js`: a function that returns geometry and the two boxes, and can be tested without a browser.
- **One list instead of a switch.** The lift bridge branch lets the public edition build only the bridge (`bridgeOnly`). Replace that with a list of names. Public: `lift_bridge`, `tokyo_gate`. Local: all.
  The race run gets none. No list may fetch a model for these two.
- **Boxes** go into `world.extraSolids` before the first block is built, as the bridge's do. The garage, base and stores add theirs after it, so all must still be there.
- **Night:** through the district's own night setting (`setTokyoNight`), so it comes on with the signs around it.
- **Delete** `#buildTokyoArch` everywhere, so there are never two gates. `?nogate` switches the new one off for comparison.
- **Needs first:** the lift bridge branch (it brings landmarks to the public edition). Effort: S to M.

## 5. Budget

| | Old | New, at most |
|---|---|---|
| Draws, shadow included | 19 (counted) | **4**: frame, lettering, and their shadow |
| Triangles, without the shadow pass | 676 (counted) | **2,000** |
| Texture | 1,024 x 256 | one 1,024 x 512 sheet for both faces, about 2.8 MB in memory (estimate) |
| Download | 0 | **0** |
| Lights added | 0 | **0**: it glows, it does not light the street |
| New shaders while driving | | **0**: the frame uses the Tokyo material, the sign is warmed up at the start |

In the public edition the gate is all new cost, because no gate is there today. The rule asks what pays for it. For draws and triangles nothing is paid yet: it must
fit under 1,400 draws and 4.0 million triangles at the worst spot near it. Session 10 counts 508 to 581 draws and 2.6 to 2.8 million triangles in six views of the district (Balanced), so there is room.
Count again at the gate. If it does not fit, the bolts, brackets and diagonals go beyond 60 m.

## 6. When it is good enough

**By numbers** (a new `test/tokyoGate.test.js`, plus counts on the public build)
1. Posts at least 0.25 m behind the kerb and at least 2.5 m from any wall; 2 m or more of free pavement behind each. Both maps.
2. Nothing lower than 5.5 m between the kerbs. Exactly two boxes, both on the pavement.
3. Every line of lettering, measured, fits its board with 5% free at each end.
4. The public list builds exactly the bridge and this gate, and fetches no model.
5. The budget of section 5. Every face has real UVs and points outwards.
6. The scene before and after, same camera: draws and triangles written down. Frame time on Arun's computer (real GPU), gate on and off.

**By eye** (Arun decides; 15:30, 19:15 and 22:00, the last also in the rain)
1. Driving in from the crossroads, 40 m before the gate, from the camera behind the car. The name must be readable.
2. On foot on the east pavement, 6 m from a post, looking up: foot, bolts, steel and board.
3. From the start point, turned round: the gate against the street and the sky.
4. Straight under the beam, looking up.
5. From the driver's seat at the stop line, going north: the traffic lights are clear.

Pictures from the software renderer show shape and lettering. Colour and glow are judged on a real screen.

**In play**
1. Drive through both ways, and in each lane, at 30 and at 120 km/h: no touch, no jerk of the camera.
2. Hit each post at 40 km/h: the car stops, the post stays. Walk into it, cycle into it: it stops you. Stand behind it: it stops a bullet.
3. Watch ten minutes of traffic, a bus included: no car stops at the gate without a reason.
4. Watch twenty people go by on each pavement: nobody walks through a post, turns round at it or steps into the road.
5. Finish the three jobs that end at (2350, 1350). Lead a chase with three stars through it.

## 7. The streets round it
Arun asks for "dense urban streets, alleys, crossings and believable sidewalks". Counted on the public map unless marked.

| | There | Missing |
|---|---|---|
| **Streets** | 87 pieces, 9.3 km. 23 of them narrowed from 26 to 18 m. Solid white centre line, stop lines on 199 of 203 approaches | Much too wide still: 18 m for one lane each way. A real side street has 8 to 10 m. Widths: `STANDARD.md` |
| **Alleys** | 53 lanes, 3.5 km, 4.2 to 7.4 m wide, 419 lane houses, poles and wires, green edge strips, 止まれ at the mouths | Nobody walks in them. Clutter is plain boxes strewn at random (2-28). House corners are square where Tokyo cuts them |
| **Crossings** | The space for them, and lights for walkers | **The paint: 0 of 203 approaches, and none at the scramble (2-31).** **Nobody ever crosses** (4-04, 10-05). The walkers' lamps hang beside their mast (10-10). No lowered kerb was found in the code |
| **Pavements** | 4.3 m from kerb to wall in the middle case, under 2 m almost nowhere. Kerbs, white rails, a yellow line for blind people, 449 bicycles | 10 of 20 place signs stand in the road (2-05). A vending machine blocks 39 of 83 walk-up doors (2-07). The yellow line is only on the narrowed streets and has no dotted plates at the kerb |

**The gate's own street first.** Arun does not want every road changed at once. So do these together, on the 108 m between the two crossroads, and judge them in one visit:
1. The gate.
2. Crossings at both ends (2-P13): four zebras at each, and at the scramble two diagonals as well. **Arun has put the paint with the traffic and pedestrian work.** If that comes later, the gate goes first and the crossings follow.
3. Lowered kerbs and dotted yellow plates where those crossings meet the pavement.
4. Signs out of the road and machines away from doors, across the district (2-P02).
5. Later: people in the lanes, then clutter with a reason for being there.

Before and after each step: traffic, police routes, walkers, collisions and the jobs on this street.

**Corrected on 24 December:** the first version said people cross on green and that these streets have two lanes each way. Both were wrong. It also used an older triangle count (3.96 million), probably from the game's own counter, which counts streets twice on WebGL (13-06).

## 8. For Arun
1. **A sign arch in red, or the shrine shape again?** I suggest the arch: it is what stands over a shopping street, and it fits 18 m.
2. **The lettering of section 2**, yes or no.
3. **Real Tokyo names elsewhere.** They are also on shop signs, on four map markers and on the phone's Little Tokyo card (`signs.js:54-70`, `district.js:61-65`, `phone.js:322, 346`). Changing them is separate work and not part of this approval.
