# Implementation plan for the 23 visual findings

A proposal for the owner and for the lead session, which keeps the only tracker. **Nothing here is started or approved.** Made from `tasks.json` by `plan.mjs`. Game commit: a23e3a4.

## Rules for every task
- One `review/<task>` branch from `review/batch-1`; nothing to `main`, nothing deployed, without the owner's yes for that release.
- A test that fails before and passes after. The named pictures made again with `remake.mjs`. A check by a session that did not write it.
- Pictures and films from the software renderer prove how something **looks and moves**. They prove **nothing about speed**. Draws and triangles are counted and carry over; frame times count only from the owner's own machines (hardware suite, T4). Until then a task's cost is written "frame time not measured".
- Ceilings that stay: 1,400 draws, 4.0 million triangles in any counted view. Highest today: 765 draws, 3.55 million (wall-ashmoor), so that view has 0.45 million triangles left for V08, V09 and V10 together.
- A wave starts when the one before is in `review/batch-1`. Tasks that share a file go one after the other.

## Starting numbers (counted, no graphics card needed)
| What | Today | Goal | How |
|---|---|---|---|
| Widest tear in the bonnet, 1 hit / 6 hits at 12 m/s | up to 139 mm / 851 mm | 1 mm | `measure-bonnet.mjs` |
| People within 30 m of the big crossing, balanced | 5 to 6 on average | 18 | `measure-crossing.mjs` |
| People who cross in 120 s | 0 | 20 | `measure-crossing.mjs` |
| Mean width of ordinary streets | 21.9 m | 18 m | `measure-city.mjs` |
| Ordinary streets 26 m or wider, by length | 32% | 5% | `measure-city.mjs` |
| Empty blocks that are not parks | 125 of 506 | 25 | `measure-city.mjs` |

Goals are choices, not standards: 18 people and 18 m are my proposals, the second after the streets already narrowed in Little Tokyo.

## Order
- **Wave A, small repairs that need no decision:** V01, V02, V05, V06, V07, V11, V13, V14, V16, V19
- **Wave B, people, roads and drivers:** V03, V10, V12, V17, V20
- **Wave C, filling the city and the harbour:** V04, V08, V09, V15, V18, V23
- **Wave D, only after a measurement on real hardware:** V21, V22

The areas follow the owner's order. Two things cannot: roads (V10) come before empty blocks (V09) and the harbour (V15), because moving a kerb moves every plot beside it; and people (V12) need the repaired walking rules (4-P01, 4-P02) and the painted crossings (V11) first.

| Task | Area | Priority | Wave | Size | Finding | Needs |
|---|---|---|---|---|---|---|
| V01 The car you take stays the same car | vehicle consistency | 1 | A | M | 10-19 (P1) | - |
| V02 Bent metal, not shards | vehicle consistency | 1 | A | M | 10-20 (P1) | - |
| V03 The driver you see is the driver who gets out | vehicle consistency | 2 | B | M | 10-18 (P2) | V01 |
| V04 Tyres that look like tyres | vehicle consistency | 3 | C | S | 10-16 (P2) | V01 |
| V05 Finish the opening crossing: blank panel and drum | city density | 1 | A | S | 10-06 (P1) | - |
| V06 Lettering in shop rooms the right way round | city density | 2 | A | S | 10-11 (P2) | - |
| V07 Real adverts on the big wall boards | city density | 2 | A | S | 10-24 (P2) | - |
| V08 Ground floors with doors, shops and light | city density | 2 | C | M | 10-25 (P2) | V06, V10 |
| V09 Every empty block gets a purpose | city density | 1 | C | L | 10-03 (P1) | V10 |
| V10 Roads the right width | road proportions | 1 | B | L | 10-04 (P1) | decision D2 |
| V11 Zebra stripes at the crossings | road proportions | 1 | A | S | 10-09 (P2) | - |
| V12 People where people gather | pedestrian activity | 1 | B | M | 10-05 (P1) | V11, 4-P01, 4-P02 |
| V13 Pedestrian lamps in a housing | pedestrian activity | 2 | A | S | 10-10 (P2) | V11 |
| V14 The lift bridge on the public site | harbour construction | 1 | A | S | 10-01 (P1) | T10 |
| V15 A working harbour | harbour construction | 2 | C | M | 10-02 (P1) | V14, V10, decision D1 |
| V16 No odd sleeves | character consistency | 1 | A | S | 10-22 (P2) | - |
| V17 No cut-out shoppers | character consistency | 2 | B | S | 10-12 (P2) | V06 |
| V18 Hair with a soft edge | character consistency | 3 | C | M | 10-17 (P2) | V16 |
| V19 Muzzle flash and smoke | visual effects | 1 | A | S | 10-21 (P2) | - |
| V20 Water without straight rays | visual effects | 2 | B | M | 10-23 (P2) | - |
| V21 Smooth edges on the balanced preset | visual effects | 2 | D | M | 10-13 (P2) | 3-P06, T4, decision D4 |
| V22 Rain good enough to switch on | visual effects | 3 | D | M | 10-08 (P1) | 3-P05, T4, decision D3 |
| V23 Palms, sea, clouds and far rock | visual effects | 3 | C | M | 10-15 (P2) | V20 |

Priority 1 is what a player meets first or most often; size is S, M or L. No dates are given: nobody has measured how long such tasks take here.

## Decisions for the owner
- **D1 Harbour.** The tracker says no new world until Little Tokyo meets the standard. The harbour is now on the owner's list. Proposed: repair it in wave C, after the roads. It does not touch the opening street.
- **D2 Roads.** Narrow ordinary streets in the plan (proposed), or keep the width and fill it with parking, trees and cycle lanes. Narrowing looks better and is more work: kerbs, traffic and plots all move. A trial in the Old Quarter comes first.
- **D3 Rain.** It is off by choice. Proposed: repair it, show it, then decide.
- **D4 Smooth edges.** Needs a run of the hardware suite on the M2 Air. Without it V21 and V22 cannot be accepted.

## Tasks
### Vehicle consistency

#### V01 The car you take stays the same car
Finding 10-19: A taken car turns into a different one in front of you.
Priority 1, wave A, size M. Files: `src/game/garage.js`, `src/world/vendorCars.js`, `src/vehicle/bodies.js`, `src/game/takeCar.js`. Needs: nothing.

Compare the street body and the worn body of all seven drawn street cars, list every difference, then build both from one description. Set paint, finish and plate before the first frame. Keep the level of detail from jumping while the lens is within 6 m.

Accepted when:
- [ ] For all 7 street cars: wheel radius, hub places, body height above the road and lamp outlines differ by 10 mm or less before and after the swap.
- [ ] Rim style and grille are the same piece in both; plate text is equal.
- [ ] Paint in the frame before and the frame after differs by 2 of 255 or less per channel, with no frame in another colour.

Checked by: A new node test measures all seven and must fail on a23e3a4; carjack.mp4 made again and read frame by frame round the swap.
Before: [carjack.mp4](films/carjack.mp4)

#### V02 Bent metal, not shards
Finding 10-20: Crash damage breaks the bonnet into loose triangles.
Priority 1, wave A, size M. Files: `src/game/damage.js`. Needs: nothing.

Push all points that share a place along one common direction, then renew the normals per crease. Keep the depth limits. Breaking lamps, glass and a hanging plate are a second step (6-P05).

Accepted when:
- [ ] Points that share a place stay within 1 mm of each other after 1, 2, 4 and 6 hits at 12 m/s, on every built car. Today up to 139 mm after one hit and 851 mm after six.
- [ ] The deepest dent is still at least 60% as deep as today, so the damage has not been hidden.
- [ ] Draws and triangles unchanged.

Checked by: measure-bonnet.mjs, kept as a test; damage.jpg and collision.mp4 made again.
Before: [damage.jpg](stills/damage.jpg), [collision.mp4](films/collision.mp4)

#### V03 The driver you see is the driver who gets out
Finding 10-18: Drivers are faceless dummies, and somebody else gets out. Overlaps: touches 4-11.
Priority 2, wave B, size M. Files: `src/game/traffic.js`, `src/vehicle/bodies.js`, `src/game/roadRage.js`, `src/game/takeCar.js`. Needs: V01.

Cars within about 25 m carry a body of the street crowd in the seat; the same body steps out. Farther cars keep the simple figure, with skin and hair colour of that same person.

Accepted when:
- [ ] In 50 of 50 scripted exits (carjack and road rage) the look of the person outside equals the look of the driver before.
- [ ] No driver without a face within 15 m of the lens, police included.
- [ ] At most 1 draw and 25,000 triangles more in the views carjack and police-close.

Checked by: Node test over 50 seeds; driver-rage.mp4 and police-close.jpg made again.
Before: [driver-rage.mp4](films/driver-rage.mp4), [police-close.jpg](stills/police-close.jpg)

#### V04 Tyres that look like tyres
Finding 10-16: Tyres are flat black discs.
Priority 3, wave C, size S. Files: `src/vehicle/bodies.js`, `src/vehicle/streetArt.js`. Needs: V01.

Sidewall lettering ring, shoulder and tread pattern on the shared sheet and as relief on your own car.

Accepted when:
- [ ] In car-wheel.jpg the tyre shows a sidewall ring and tread: brightness inside the tyre varies by at least 12 of 255 (standard deviation, today's value taken first).
- [ ] No draw added; at most 1,500 triangles more on your own car.
- [ ] No white tyre edge at dusk (test/carLook.test.js still passes).

Checked by: car-wheel.jpg made again; carLook test.
Before: [car-wheel.jpg](stills/car-wheel.jpg)

### City density

#### V05 Finish the opening crossing: blank panel and drum
Finding 10-06: A blank glowing panel and a blank yellow drum stand at the opening crossing.
Priority 1, wave A, size S. Files: `src/world/tokyoTypes.js`. Needs: nothing.

A dull casing with vents on the back of the screen, a real advertisement on the drum.

Accepted when:
- [ ] No lit face without a picture over 2 m2 on the four corners of the big crossing: counted over the built geometry, 0.
- [ ] No draw added; at most 500 triangles more.

Checked by: Node test over the corner buildings; wall-blank-sign.jpg and tokyo-crossing-night.jpg made again.
Before: [wall-blank-sign.jpg](stills/wall-blank-sign.jpg), [tokyo-crossing-night.jpg](stills/tokyo-crossing-night.jpg)

#### V06 Lettering in shop rooms the right way round
Finding 10-11: Lettering inside shop rooms is mirror-written on some panes.
Priority 2, wave A, size S. Files: `src/world/tokyo.js`, `src/world/shopRooms.js`. Needs: nothing.

Flip the picture coordinate by the side the pane faces.

Accepted when:
- [ ] For panes facing all four ways, and on back and side walls, letters run left to right as seen from the street: 8 of 8 cases in a test.
- [ ] No draw, texture or pass added.

Checked by: Node test on the coordinate; wall-tokyo-ground.jpg and tokyo-street-day.jpg made again.
Before: [wall-tokyo-ground.jpg](stills/wall-tokyo-ground.jpg), [tokyo-street-day.jpg](stills/tokyo-street-day.jpg)

#### V07 Real adverts on the big wall boards
Finding 10-24: Large wall boards show a made-up print repeated every metre.
Priority 2, wave A, size S. Files: `src/world/dressing.js`. Needs: nothing.

Take the large boards from the sign atlas; keep the old surface for small plastic parts.

Accepted when:
- [ ] No face larger than 1.5 m2 in the whole bay wears plastic_signage: counted, 0.
- [ ] At least 12 different adverts in use, and no two boards within 60 m alike.
- [ ] At most 1 draw more in wall-ashmoor-close.

Checked by: Count over all built blocks in node; wall-ashmoor-close.jpg made again.
Before: [wall-ashmoor-close.jpg](stills/wall-ashmoor-close.jpg)

#### V08 Ground floors with doors, shops and light
Finding 10-25: Ground floors in Vellery Row and Ashmoor are blank. Overlaps: needs 2-P10 (English rooms) or does it.
Priority 2, wave C, size M. Files: `src/world/dressing.js`, `src/world/shopRooms.js`. Needs: V06, V10.

Use the painted shop rooms with English signs in Vellery Row, Ashmoor and the Old Quarter; doors and porches where people live.

Accepted when:
- [ ] On street-facing ground floors in Vellery Row and Ashmoor, no blank stretch longer than 8 m, and a door on every building.
- [ ] No Japanese lettering in these districts.
- [ ] At most 6 draws and 60,000 triangles more in the views wall-vellery-close and wall-ashmoor-close.

Checked by: Count over built facades in node; both stills made again.
Before: [wall-vellery-close.jpg](stills/wall-vellery-close.jpg), [wall-ashmoor-close.jpg](stills/wall-ashmoor-close.jpg)

#### V09 Every empty block gets a purpose
Finding 10-03: A third of the blocks have no building.
Priority 1, wave C, size L. Files: `src/world/district.js`, `src/world/districtWorld.js`, `src/world/dressing.js`. Needs: V10.

A table by district: car park with cars, works yard, market, allotments, low row of houses, playground. Parks get paths, benches and people. One district at a time, Old Quarter first, then Northline.

Accepted when:
- [ ] Blocks with nothing on them (vacant, lot, yard, no building): today 125 of 506. After the first district (Old Quarter): 0 of its 13. At the end: 25 or fewer, each named on a list with a reason.
- [ ] Built share of land in each outer district at least 0.35 (today 0.15 to 0.29 in Northline, The Flats, Marrow Hill, Old Quarter, Vellery Row, Ashmoor).
- [ ] No solid on a road; tools/inspect.mjs and tools/robot.mjs find nothing new.
- [ ] Every counted view stays under 1,400 draws and 4.0 million triangles.

Checked by: Count from the plan in node; inspector and robot; mountain-from-city.jpg and wall-oldquarter.jpg made again.
Before: [mountain-from-city.jpg](stills/mountain-from-city.jpg), [wall-oldquarter.jpg](stills/wall-oldquarter.jpg)

### Road proportions

#### V10 Roads the right width
Finding 10-04: Roads are far too wide outside Little Tokyo.
Priority 1, wave B, size L. Files: `src/world/district.js`, `src/world/districtWorld.js`, `src/game/traffic.js`. Needs: decision D2.

Ordinary streets narrowed in the plan, as was done for 23 streets in Little Tokyo; arterials keep their width but get a planted median, parking and a cycle lane. First one district as a trial (Old Quarter), then the rest.

Accepted when:
- [ ] Road class "street": average width 18 m or less by length (today 21.9 m); share 26 m or wider 5% or less (today 32%).
- [ ] Every road still 26 m or wider has a median, parking or trees on at least 60% of its length.
- [ ] The road graph still has 1,781 nodes and 2,915 edges.
- [ ] tools/robot.mjs --full: cars get stuck in no more places than before; traffic never brakes for a wall.

Checked by: Count from the plan in node; robot; wall-kingsway.jpg, wall-ashmoor.jpg and wall-oldquarter.jpg made again.
Before: [wall-kingsway.jpg](stills/wall-kingsway.jpg), [wall-ashmoor.jpg](stills/wall-ashmoor.jpg), [wall-oldquarter.jpg](stills/wall-oldquarter.jpg)

#### V11 Zebra stripes at the crossings
Finding 10-09: (Same as 2-31.) The big crossing has no zebra stripes. Overlaps: 2-31, 2-P13.
Priority 1, wave A, size S. Files: `src/world/districtWorld.js`. Needs: nothing.

Paint them at signalled junctions, with the two diagonals at the big crossing. The owner has already decided that crossings come back with the traffic and pedestrian work.

Accepted when:
- [ ] Big crossing: 4 crossings and 2 diagonals. Every other signalled approach with a pavement on both sides: 1 crossing.
- [ ] Stripes 0.45 to 0.5 m wide, between the stop line and the junction, none on a pavement.
- [ ] No draw added.

Checked by: Node test on the painted geometry in place of the one that checks its own formula (7-17); tokyo-crossing-day.jpg made again.
Before: [tokyo-crossing-day.jpg](stills/tokyo-crossing-day.jpg)

### Pedestrian activity

#### V12 People where people gather
Finding 10-05: Crowded streets are not crowded. Overlaps: 4-04, 4-P02.
Priority 1, wave B, size M. Files: `src/game/crowd.js`, `src/core/quality.js`. Needs: V11, 4-P01, 4-P02.

Spawn by weight: crossings, station stairs, shop fronts and lanes first. Groups wait at red and cross on green, on top of the repaired walking rules.

Accepted when:
- [ ] Balanced (80 people): at least 18 on average within 30 m of the middle of the big crossing by day and evening, three seeds (today 5 to 6).
- [ ] At least 20 people cross in 120 s, 95% of them on green (today 0).
- [ ] At least 3 people on average in a Little Tokyo lane you stand in (count today's value first).
- [ ] The number of people does not rise, so neither does the most the crowd can draw.

Checked by: measure-crossing.mjs; crowd-crossing.jpg and crowd-walk.mp4 made again.
Before: [crowd-crossing.jpg](stills/crowd-crossing.jpg), [crowd-walk.mp4](films/crowd-walk.mp4)

#### V13 Pedestrian lamps in a housing
Finding 10-10: Pedestrian signal lamps float beside the mast.
Priority 2, wave A, size S. Files: `src/world/districtWorld.js`. Needs: V11.

A housing and a bracket on the mast, in the material the mast already has.

Accepted when:
- [ ] Every pedestrian lamp in Little Tokyo touches its housing, and the housing its mast: largest gap 10 mm.
- [ ] No draw added; at most 60 triangles a lamp.

Checked by: Node test on placements; tokyo-crossing-day.jpg made again.
Before: [tokyo-crossing-day.jpg](stills/tokyo-crossing-day.jpg)

### Harbour construction

#### V14 The lift bridge on the public site
Finding 10-01: (Same as 3-01.) The public site builds no landmarks, so the signature lift bridge is missing. Overlaps: 3-01, T10.
Priority 1, wave A, size S. Files: `src/world/landmarks.js`, `src/main.js`. Needs: T10.

Already made as T10 on review/08-lift-bridge and waiting for its check. Nothing new is written here.

Accepted when:
- [ ] In the hosted build both towers and the span are drawn in harbour-view and liftbridge.
- [ ] Exactly one bridge; you can drive over it both ways.
- [ ] Views stay under 1,400 draws and 4.0 million triangles.

Checked by: harbour-view.jpg and liftbridge.jpg made again from the hosted build of the review branch.
Before: [harbour-view.jpg](stills/harbour-view.jpg), [liftbridge.jpg](stills/liftbridge.jpg)

#### V15 A working harbour
Finding 10-02: Harbour Point has no harbour.
Priority 2, wave C, size M. Files: `src/world/port.js`, `src/main.js`, `src/world/districtWorld.js`. Needs: V14, V10, decision D1.

Start from src/world/port.js: read and repair it (cranes, quay, containers, ship, sheds), give it solids, load it by distance. Then fill the bare lots behind it, with workers, forklifts and lamps.

Accepted when:
- [ ] From harbour-quay you see at least 3 cranes, 1 ship and 60 containers; no bare paving wider than 40 m along the 400 m next to the quay.
- [ ] Every crane leg, container stack and shed stops a car and a walker: robot, 0 passes through.
- [ ] Nothing on a road (tarmacDepth above 0.5 m for every solid).
- [ ] At most 30 draws and 350,000 triangles more in harbour-view and harbour-quay (today 256 and 405 draws, 0.72 and 1.38 million triangles). Nothing built or drawn at the opening street.

Checked by: Node test on placements; robot in Harbour Point; both stills made again, by day and at night.
Before: [harbour-view.jpg](stills/harbour-view.jpg), [harbour-quay.jpg](stills/harbour-quay.jpg)

### Character consistency

#### V16 No odd sleeves
Finding 10-22: One forearm of a suit is painted as shirt.
Priority 1, wave A, size S. Files: `src/world/humanLook.js`, `src/world/looks.js`. Needs: nothing.

Find the body whose sleeve is read as skin or shirt on one side; cover it with a check over all bodies and tops.

Accepted when:
- [ ] All 12 bodies in every long-sleeved top: left and right forearm have the same cloth colour, difference 6 of 255 or less.
- [ ] Skin shows on a forearm only where the look says short sleeves.

Checked by: Contact sheet from tools/humans/preview.mjs, read by a script; crowd-walk.mp4 made again.
Before: [crowd-walk.mp4](films/crowd-walk.mp4)

#### V17 No cut-out shoppers
Finding 10-12: Shoppers behind glass are flat cut-outs.
Priority 2, wave B, size S. Files: `src/world/shopRooms.js`. Needs: V06.

Take the painted people off the front card of the shop rooms, or move them to the back wall in softer light.

Accepted when:
- [ ] No painted person within 1.5 m of the glass in any of the 8 rooms.
- [ ] No draw or texture added.

Checked by: Check on the room table; painted-shop.jpg made again.
Before: [painted-shop.jpg](stills/painted-shop.jpg)

#### V18 Hair with a soft edge
Finding 10-17: Hair reads as a carved helmet.
Priority 3, wave C, size M. Files: `src/world/humanLook.js`, `src/world/humanParts.js`. Needs: V16.

Broken hairline, strands at the edge, softer shine. Within 11 m only.

Accepted when:
- [ ] All 12 heads: no bald spot and no hole in the sheets heads-<body>.
- [ ] A second reviewer who is not told which is which prefers the new picture for at least 9 of 12 heads.
- [ ] At most 1,200 triangles more for a person within 11 m; no draw added.

Checked by: Preview sheets before and after; face-marcus.jpg and face-player.jpg made again.
Before: [face-marcus.jpg](stills/face-marcus.jpg), [face-player.jpg](stills/face-player.jpg)

### Visual effects

#### V19 Muzzle flash and smoke
Finding 10-21: Muzzle flash and smoke are plain balls.
Priority 1, wave A, size S. Files: `src/game/weapon.js`, `src/world/puffs.js`, `src/core/spriteCloud.js`. Needs: nothing.

A star-shaped flash picture for one or two frames, turned at random; four drawn smoke shapes that grow, turn and fade.

Accepted when:
- [ ] The flash lasts 50 ms at most and is never wider than 0.6 m for a pistol.
- [ ] Smoke: 4 shapes or more, each puff at its own angle, opacity at the edge of its quad 0.
- [ ] No draw added; one texture of 512 x 512 at most.

Checked by: Node test on timing and size; shooting.mp4 and collision.mp4 made again.
Before: [shooting.mp4](films/shooting.mp4), [collision.mp4](films/collision.mp4)

#### V20 Water without straight rays
Finding 10-23: Straight white rays lie on the shallow water.
Priority 2, wave B, size M. Files: `src/world/water.js`. Needs: nothing.

First find the cause by switching parts off (the line named in the finding is a suspicion). Then break the pattern with noise and fade it with distance.

Accepted when:
- [ ] The cause is proven: rays gone with one named part switched off.
- [ ] In swim.mp4 and sea.mp4 no pale straight line longer than 5 m on the water.
- [ ] No pass or draw added; at most 1 texture read more a pixel.

Checked by: swim.mp4 and sea.mp4 made again and read by a second reviewer.
Before: [swim.mp4](films/swim.mp4), [sea.mp4](films/sea.mp4)

#### V21 Smooth edges on the balanced preset
Finding 10-13: No edge smoothing on the balanced preset. Overlaps: 3-06.
Priority 2, wave D, size M. Files: `src/core/grade.js`, `src/core/quality.js`. Needs: 3-P06, T4, decision D4.

Follow 3-P06. Try the cheapest pass first. It goes in only after a measurement on a real graphics card.

Accepted when:
- [ ] On the M2 Air the frame time rises by 1.0 ms or less (middle and 95th percentile), measured with the hardware suite.
- [ ] Wires in tokyo-crossing-day break into half as many dashes or fewer (today's number counted first).
- [ ] Off again by one switch.

Checked by: Hardware suite on the owner's Mac; tokyo-crossing-day.jpg made again. The software renderer decides nothing about speed here.
Before: [tokyo-crossing-day.jpg](stills/tokyo-crossing-day.jpg)

#### V22 Rain good enough to switch on
Finding 10-08: When rain is switched on it looks like soft blobs and the night road carries no reflections. Overlaps: 3-P05, 3-P09, 11-03.
Priority 3, wave D, size M. Files: `src/world/weather.js`, `src/game/daylight.js`, `src/main.js`. Needs: 3-P05, T4, decision D3.

Thin long streaks, a grey sky by day, street reflections on wet tarmac (3-P05). Rain stays off until the owner has seen it.

Accepted when:
- [ ] A drop at 5 m is drawn 3 cm wide or less and at least 10 times as long as wide.
- [ ] No blue sky at noon while it rains.
- [ ] At night at least 5 signs or lamps show a stretched reflection on the road in tokyo-street-rain.
- [ ] On the M2 Air the frame time rises by 1.5 ms or less over dry, measured.

Checked by: rain stills made again; hardware suite.
Before: [tokyo-street-rain.jpg](stills/tokyo-street-rain.jpg), [tokyo-street-rainday.jpg](stills/tokyo-street-rainday.jpg)

#### V23 Palms, sea, clouds and far rock
Finding 10-15: Palms, water, clouds and distant rock look unfinished.
Priority 3, wave C, size M. Files: `src/world/props.js`, `src/world/water.js`, `src/world/textures.js`. Needs: V20.

Four separate pieces, one at a time: palm fronds, finer waves, sharper clouds, rock with layers.

Accepted when:
- [ ] A second reviewer who is not told which is which prefers the new picture in each of beach, liftbridge and mountain-from-city.
- [ ] At most 5 draws and 80,000 triangles more in each of the three views; at most 4 MB more texture memory.

Checked by: The three stills made again.
Before: [beach.jpg](stills/beach.jpg), [liftbridge.jpg](stills/liftbridge.jpg), [mountain-from-city.jpg](stills/mountain-from-city.jpg)
