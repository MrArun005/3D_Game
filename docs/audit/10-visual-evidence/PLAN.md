# Implementation plan for the visual findings

Second revision, after the check by session 4 (`plan-check.md` on `audit/4-people`).

A proposal for the owner and for the lead session, which keeps the only tracker. **Nothing here is started or approved.** Made from `tasks.json` by `plan.mjs`. Game commit: a23e3a4.

## Rules for every task
- One `review/<task>` branch from `review/batch-1`; nothing to `main`, nothing deployed, without the owner's yes for that release.
- A test that fails before and passes after. The named pictures made again with `remake.mjs`. A check by a session that did not write it.
- Pictures and films from the software renderer prove how something **looks and moves**. They prove **nothing about speed**. Draws and triangles are counted and carry over; frame times count only from the owner's own machines (hardware suite, T4). Until then a task's cost is written "frame time not measured".
- Ceilings that stay: 1,400 draws, 4.0 million triangles in any counted view. Highest today: 765 draws, 3.55 million (wall-ashmoor), so that view has 0.45 million triangles left for V08, V09 and V10 together.
- **All three kinds of criteria must pass**: numbers, what must be seen, and play. A number alone never passes a task.
- "Seen" means the before and after pictures side by side, from the same place and hour, looked at by a second person. Films for anything that moves. The author never judges.
- Wave B starts when wave A is in `review/batch-1`. Wave C starts when Arun says that Little Tokyo meets the standard. I found no written pass mark for that standard in the tracker; it needs one. Tasks that share a file go one after the other.

## Starting numbers (counted, no graphics card needed)
| What | Today | Goal | How |
|---|---|---|---|
| Widest tear in the bonnet, 1 hit / 6 hits at 12 m/s | up to 139 mm / 851 mm | 1 mm | `measure-bonnet.mjs` |
| People within 30 m of the big crossing, balanced | 5 to 6 on average | 18 | `measure-crossing.mjs` |
| People who cross in 120 s | 0 | 20 | `measure-crossing.mjs` |
| Mean width of ordinary streets, Little Tokyo | 23.5 m | 18 m or less | `measure-city.mjs` |
| Skin away from the lamps and doors it touched, 1 hit / 6 hits | about 160 mm / 628 mm | 10 mm | `probe-dent.mjs`, session 4 |
| Empty blocks in Little Tokyo that are not parks | 4 of 24 | 0 | `measure-city.mjs` |
| Empty blocks in the whole bay that are not parks | 125 of 506 | 25, later | `measure-city.mjs` |

Goals are proposals, not standards.

## Order
- **Wave A, small repairs, the opening crossing, the gate, your cars:** V01, V02, V05, V24, V11, V13, V14, V06, V16, V19
- **Wave B, Little Tokyo to the standard: roads, people, drivers, empty blocks:** V03, V10, V12, V25, V09, V17, V04
- **Wave C, only when Arun has said that Little Tokyo meets the standard:** V10, V09, V08, V07, V15, V18, V20, V23
- **Wave D, only after a measurement on real hardware:** V21, V22

The order follows the owner's priorities, Little Tokyo first. Where it departs from them: roads (V10) come before empty blocks (V09), because moving a kerb moves every plot beside it; people (V12) need the repaired walking rules (4-P01, 4-P02) and the painted crossings (V11); the harbour (V15) is deferred by the owner.

| Task | Area | Priority | Wave | Size | Finding | Needs |
|---|---|---|---|---|---|---|
| V01 The car you take stays the same car | vehicle consistency | 1 | A | M | 10-19 (P1) | - |
| V02 Bent metal that stays one piece | vehicle consistency | 1 | A | M | 10-20 (P1) | - |
| V05 A back for the glowing screen at the opening crossing | city density | 1 | A | S | 10-06 (P1) | - |
| V24 Repair the Little Tokyo entrance gate | city density | 1 | A | M | 3-P14 (SKYLINE.md)  | V14 |
| V11 Zebra stripes at the crossings | road proportions | 1 | A | S | 10-09 (P2) | T2, T8 merged (districtWorld.js), 5-01, by the order below |
| V13 Pedestrian lamps in a housing | pedestrian activity | 2 | A | S | 10-10 (P2) | V11, T2, T8 merged (districtWorld.js) |
| V14 The lift bridge on the public site | harbour construction | 1 | A | S | 10-01 (P1) | T10, T7 to T9 merged (main.js) |
| V06 Lettering in shop rooms the right way round | city density | 2 | A | S | 10-11 (P2) | - |
| V16 The shoulder bag off the arm | character consistency | 3 | A | S | 10-22 (P2) | - |
| V19 Muzzle flash and smoke | visual effects | 1 | A | S | 10-21 (P2) | - |
| V03 The driver you see is the driver who gets out (one task with 4-P06) | vehicle consistency | 2 | B | M | 10-18 (P2) | V01, 4-P01 |
| V10 Roads that fit their district | road proportions | 1 | B then C | L | 10-04 (P1) | V03 (shares traffic.js), T2, T8 merged (districtWorld.js), T5 merged (district.js), 4-P02 merged (traffic.js) |
| V12 People where people gather, at the crossings | pedestrian activity | 1 | B | M | 10-05 (P1) | 4-P01, 5-01, V11 (is 2-31), 4-P02 |
| V25 People in the lanes of Little Tokyo | pedestrian activity | 2 | B | M | 10-05, second part  | V12 |
| V09 Every empty block gets a purpose, Little Tokyo first | city density | 1 | B then C | L | 10-03 (P1) | V10 for the same district, in wave C also V07 and V08 (share dressing.js), T5, T2, T8 merged |
| V17 Shoppers who are not cut-outs | character consistency | 2 | B | S | 10-12 (P2) | V06 |
| V04 Tyres that look like tyres | vehicle consistency | 3 | B | S | 10-16 (P2) | V01 |
| V08 Ground floors with doors, shops and light | city density | 2 | C | M | 10-25 (P2) | V06, V10 for the same district |
| V07 Real adverts on the big wall boards | city density | 2 | C | S | 10-24 (P2) | - |
| V15 Harbour: repair what is broken, nothing new | harbour construction | 3 | C | S | 10-02 (P2) | V09 in wave C (shares districtWorld.js), T2, T8 merged |
| V18 A softer fringe for marcus, raj and kenji | character consistency | 3 | C | M | 10-17 (P2) | V16 (shares humanParts.js) |
| V20 Water without straight rays | visual effects | 2 | C | M | 10-23 (P2) | - |
| V23 Palms, sea, clouds and far rock | visual effects | 3 | C | M | 10-15 (P2) | V20 |
| V21 Smooth edges on the balanced preset | visual effects | 2 | D | M | 10-13 (P2) | 3-P06, T4, decision D4 |
| V22 Rain good enough to switch on | visual effects | 3 | D | M | 10-08 (P2) | 3-P05, T4, decision D3 |

Priority 1 is what a player meets first or most often; size is S, M or L. No dates are given: nobody has measured how long such tasks take here.

## The owner's decisions, 24 December 2026
Given in the lead session and passed on by it; kept word for word in its tracker.
- **Harbour:** deferred until Little Tokyo meets the standard. Broken things may be repaired, no expansion. So V15 is a repair list, and `port.js` stays off.
- **Roads:** by district, never all at once. Traffic, navigation, collisions and missions checked each time.
- **Skyline:** other landmarks stay off. The Little Tokyo gate is approved for the next batch: V24.
- **Criteria:** numbers only together with what is seen and what is played.

Order that must hold: 4-P01 and 5-01, then V11, then 4-P02, then V12, then V25. V16 before V18. V03 before V10. In wave C: V07, V08, V09, V15 one after the other.

Still open: **D1** the old port runs and is about 58,000 triangles, but has no solids; is switching it on repair or expansion? It stays off until answered. **D5** the plain yellow or white drum at the opening crossing is meant to be plain; keep it, or give it an advert? **D3** rain stays off until Arun has seen it repaired. **D4** V21 and V22 need a run of the hardware suite on the M2 Air.

## Roads by district (V10)
Width is kerb to kerb, averaged by length, counted with `measure-city.mjs`. The goal and the split into commercial, residential and industrial are my proposal for Arun; the first two columns are counted.

| Step | District | Ordinary streets today | Arterials today | Goal for ordinary streets | What the street should be |
|---|---|---|---|---|---|
| 1, trial | Little Tokyo | 23.5 m | 32.6 m | 12 to 18 m; lanes 3 to 6 m | Dense and lively: narrow carriageway, crossings, pavements at least 3 m wide, alleys |
| 2 | Old Quarter | **14.0 m** | 29.5 m | 9 to 14 m, some shared by people and cars | Already narrow, so the work is houses that close the street, squares, trees, and the arterials brought down to about 20 m |
| 3 | Vellery Row, Marrow Hill, Ashmoor | 18.0 / 19.0 / 20.0 m | 30.2 / 26.0 / 28.0 m | 12 to 16 m | Homes: parking on one or both sides, front gardens, trees |
| 4 | The Flats | 22.0 m | 32.0 m | 14 to 18 m | Homes and small shops, bus stops, a planted strip |
| 5 | Kingsway, commercial | not counted alone | not counted alone | wide where traffic needs it, else 18 to 20 m | Parking bays, a planted median, taxi ranks, bus lanes |
| 6 | Northline | 30.0 m | 30.4 m | to be decided with Arun: homes or business | Its buildings are gabled houses, its roads those of an industrial estate |
| 7 | Steelgate, Harbour Point | 28.0 / 29.4 m | 32.0 / 31.7 m | stay 22 to 28 m | Industrial: room for lorries to turn, rough edges, few trees. Harbour Point only after the harbour is taken up again |

**Correction:** my first plan named the Old Quarter as the trial for narrowing. Its ordinary streets are already 14 m; what looks too wide there are the arterials and the empty plots.

## Tasks
### Vehicle consistency

#### V01 The car you take stays the same car
Finding 10-19: Rims, lamps and shine of a taken car change in one frame.
Priority 1, wave A, size M. Files: `src/game/garage.js`, `src/world/vendorCars.js`, `src/vehicle/bodies.js`, `src/game/takeCar.js`. Needs: nothing.

The bodies have the same size already. Give both the same rim pieces, the same lamp state and the same paint shine, and find the one greenish frame. Within 6 m of the lens a street car, parked ones included, shows the detail you will drive off in: parked cars are always the middle level today.

**Numbers**
- [ ] Both cars drawn in the same light and view, part by part (rim, lamp, grille, paint, glass): mean difference 6 of 255 or less per part. Fails today; today's values are written down first.
- [ ] Same rim pieces and spokes in both, for all 7 street cars, driving and parked.
- [ ] Lamps on or off as they were; no frame in another colour.
- [ ] Length, width, height and wheel radius still agree to 1 mm (they do today; police bar 20 mm).

**What must be seen**
- [ ] carjack.mp4, before beside after: a second person who is not told the moment cannot point to the frame of the swap.
- [ ] The parked car and the car you drive off in look like one car from the front, the side and the back.

**In play**
- [ ] Walk up, open, driver out, sit, drive: no step gets longer, and the car starts where it stood.
- [ ] The car still drives by its own numbers (test/streetCars.test.js); the car you left keeps its paint, plate and dents and can be taken back.

Judged by: another session, side by side. Never by the author.

Checked by: probe-swap.mjs of session 4 extended by the part-by-part picture test, which must fail on a23e3a4; carjack.mp4 made again and read frame by frame.
Before: [carjack.mp4](films/carjack.mp4)

#### V02 Bent metal that stays one piece
Finding 10-20: Crash damage tears the skin into loose triangles and pulls it off the lamps and doors.
Priority 1, wave A, size M. Files: `src/game/damage.js`. Needs: nothing.

Points that share a place move together, and lamps, grille, glass and doors move with the skin they touch. Renew the normals per crease. Broken lamps and a hanging plate are a later step (6-P05).

**Numbers**
- [ ] Points of the skin that share a place stay within 1 mm after 1, 2, 4 and 6 hits at 12 m/s (today up to 139 mm after one, 851 mm after six).
- [ ] No skin point that touched a lamp, grille, glass or door is more than 10 mm from it after 1, 2, 4 and 6 hits (today about 160 mm after one, 519 to 628 mm after six).
- [ ] Both on **all 11 built cars**.
- [ ] The deepest dent is still at least 60% as deep as today.
- [ ] Draws and triangles unchanged.

**What must be seen**
- [ ] damage.jpg: bent and creased metal, no black gap and no loose triangle from any side.
- [ ] collision.mp4: a light knock and a hard crash leave clearly different marks, at the place that was hit.
- [ ] Lamps, grille and doors sit in the bent metal, not in front of it or in the air.

**In play**
- [ ] You can tell from the driver's view and from behind that the car is worse off after each hard crash, up to the limit of dents.
- [ ] Repair makes the car whole again; a car you left keeps its dents; damage value and cost of repair do not change.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: measure-bonnet.mjs widened to 11 cars together with probe-dent.mjs of session 4, kept as a test; damage.jpg and collision.mp4 made again.
Before: [damage.jpg](stills/damage.jpg), [collision.mp4](films/collision.mp4)

#### V03 The driver you see is the driver who gets out (one task with 4-P06)
Finding 10-18: Drivers are faceless dummies, and somebody else gets out. Overlaps: 4-11; replaces 4-P06.
Priority 2, wave B, size M. Files: `src/game/traffic.js`, `src/vehicle/bodies.js`, `src/game/roadRage.js`, `src/game/takeCar.js`. Needs: V01, 4-P01.

Cars within about 25 m carry a body of the street crowd in the seat; the same body steps out. Farther cars keep the simple figure, with skin and hair colour of that same person.

**Numbers**
- [ ] In 50 of 50 scripted exits (carjack and road rage) the look of the person outside equals the look of the driver before.
- [ ] No driver without a face within 15 m of the lens, police included.
- [ ] At most 1 draw and 25,000 triangles more in the views carjack and police-close.

**What must be seen**
- [ ] driver-rage.mp4: the face, hair and coat at the wheel are those of the person who steps out.
- [ ] police-close.jpg: an officer with a face sits in the cruiser, hands at the wheel, nothing through roof or glass.

**In play**
- [ ] Take a car, then look back: the person you threw out is the one you saw, and reacts as before (shouts, runs, fights or calls the police).
- [ ] A car whose driver has left stays empty; nobody appears at the wheel while you watch.

Judged by: another session, side by side. Never by the author.

Checked by: Node test over 50 seeds; driver-rage.mp4 and police-close.jpg made again.
Before: [driver-rage.mp4](films/driver-rage.mp4), [police-close.jpg](stills/police-close.jpg)

#### V04 Tyres that look like tyres
Finding 10-16: Tyres are flat black discs.
Priority 3, wave B, size S. Files: `src/vehicle/bodies.js`, `src/vehicle/streetArt.js`. Needs: V01.

Sidewall lettering ring, shoulder and tread pattern on the shared sheet and as relief on your own car.

**Numbers**
- [ ] In car-wheel.jpg the tyre shows a sidewall ring and tread: brightness inside the tyre varies by at least 12 of 255 (standard deviation, today's value taken first).
- [ ] No draw added; at most 1,500 triangles more on your own car.
- [ ] No white tyre edge at dusk (test/carLook.test.js still passes).

**What must be seen**
- [ ] car-wheel.jpg: a tyre with a shoulder, a sidewall ring and tread, still black rubber in low sun.

**In play**
- [ ] Spin, steering and a flat tyre still show on the wheel.

Judged by: Arun, for the look. Never by the author.

Checked by: car-wheel.jpg made again; carLook test.
Before: [car-wheel.jpg](stills/car-wheel.jpg)

### City density

#### V05 A back for the glowing screen at the opening crossing
Finding 10-06: A blank glowing panel stands at the opening crossing, beside a plain drum.
Priority 1, wave A, size S. Files: `src/world/tokyoTypes.js`. Needs: nothing.

A dull casing with vents on the back of the screen. The drum is plain on purpose, so it stays until Arun has answered D5.

**Numbers**
- [ ] Rule a script can read: on the four corners of the big crossing no lit face larger than 2 m2 that carries neither a tile of the sign atlas nor a screen. The drum is listed as the one known exception.
- [ ] No draw added; at most 500 triangles more.

**What must be seen**
- [ ] wall-blank-sign.jpg and tokyo-crossing-night.jpg: a stranger says that this is the back of a screen.

**In play**
- [ ] From the start of the game, turning once round at the crossing shows no blank lit face, the drum apart.
- [ ] The buildings keep their solids: walking and driving along them is as before.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: Node test over the corner buildings; wall-blank-sign.jpg and tokyo-crossing-night.jpg made again.
Before: [wall-blank-sign.jpg](stills/wall-blank-sign.jpg), [tokyo-crossing-night.jpg](stills/tokyo-crossing-night.jpg)

#### V24 Repair the Little Tokyo entrance gate
Finding 3-P14 (SKYLINE.md). Overlaps: 3-P14, step 2.
Priority 1, wave A, size M. Files: `src/world/landmarks.js`, `src/main.js`. Needs: V14.

Approved by the owner for the next batch. Fit the lettering, give the gate an invented name in place of two real Tokyo places, join its 18 meshes, add solids for the posts, add wear and small detail for a close look, then show it on the public site. All other landmarks stay off.

**Numbers**
- [ ] The whole name is on the sign, both ends, from both sides.
- [ ] At most 4 draws in place of 19; at most 3,000 triangles.
- [ ] Both posts stop a car and a walker; the opening is free of solids over the full road.
- [ ] The public build shows the lift bridge and this gate, and no other landmark.

**What must be seen**
- [ ] Near, far and at night: a gate you would photograph, that belongs to this street; the name can be read from the car.
- [ ] From 3 m the posts look like painted, worn wood or steel, not plain colour.

**In play**
- [ ] It tells you that you are entering Little Tokyo.
- [ ] Traffic, buses, police and people pass through it without stopping; you cannot drive through its posts.
- [ ] It still spans the road if V10 narrows that street.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: Node test on lettering width, solids and the list of landmarks; pictures near, far, by day and at night, from the hosted build.
Before: [skyline.jpg](https://github.com/MrArun005/nightfall-drive/blob/audit/3-world/docs/audit/3-world/skyline.jpg)

#### V06 Lettering in shop rooms the right way round
Finding 10-11: Lettering inside shop rooms is mirror-written on some panes.
Priority 2, wave A, size S. Files: `src/world/tokyo.js`, `src/world/shopRooms.js`. Needs: nothing.

Flip the picture coordinate by the side the pane faces.

**Numbers**
- [ ] For panes facing all four ways, and on back and side walls, letters run left to right as seen from the street: 8 of 8 cases in a test.
- [ ] No draw, texture or pass added.

**What must be seen**
- [ ] wall-tokyo-ground.jpg and tokyo-street-day.jpg: every sign inside a room reads the right way round.

**In play**
- [ ] Walking past a window, the room still shifts with you and never slides the wrong way.

Judged by: another session, side by side. Never by the author.

Checked by: Node test on the coordinate; wall-tokyo-ground.jpg and tokyo-street-day.jpg made again.
Before: [wall-tokyo-ground.jpg](stills/wall-tokyo-ground.jpg), [tokyo-street-day.jpg](stills/tokyo-street-day.jpg)

#### V09 Every empty block gets a purpose, Little Tokyo first
Finding 10-03: A quarter of the blocks are empty.
Priority 1, wave B then C, size L. Files: `src/world/district.js`, `src/world/districtWorld.js`, `src/world/dressing.js`. Needs: V10 for the same district, in wave C also V07 and V08 (share dressing.js), T5, T2, T8 merged.

First the four empty blocks of Little Tokyo, one by one, each designed as a place. The other districts only after Little Tokyo meets the standard. No filling with copies: a block that has no good idea stays open and is planted.

**Numbers**
- [ ] **What counts as filled:** at least 75% of the points of a 4 m grid over the block lie within 8 m of something that stands or grows there, it has an entrance, and its use is written in the table. A car park, allotment or playground can be filled; bare paving cannot. Today's share is counted per block first.
- [ ] Little Tokyo: all 4 empty blocks filled by this rule, or named on a list with a reason.
- [ ] Other districts later, one at a time. **The number alone never passes the task.**
- [ ] Built share of at least 0.35 for row and mid blocks only, not for whole districts.
- [ ] No building kit or plan used more than twice within 150 m.
- [ ] No solid on a road; tools/inspect.mjs and tools/robot.mjs find nothing new.
- [ ] Every counted view stays under 1,400 draws and 4.0 million triangles.

**What must be seen**
- [ ] One picture per filled block, from the street and from above: a stranger says what the place is.
- [ ] In one view no two filled blocks and no two buildings beside each other are alike; at least 4 kinds of use in a district.
- [ ] Ground, edge and entrance are finished: kerb, fence or hedge, a way in, wear where people walk.

**In play**
- [ ] You can walk into the open ones (market, car park, playground) and find something to do or watch: a car to take, a seller, people at rest.
- [ ] Cars and people get in and out by a real entrance; nobody spawns inside a wall; no mission place is built over.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: Count from the plan in node; inspector and robot; mountain-from-city.jpg and wall-oldquarter.jpg made again.
Before: [mountain-from-city.jpg](stills/mountain-from-city.jpg), [wall-oldquarter.jpg](stills/wall-oldquarter.jpg)

#### V08 Ground floors with doors, shops and light
Finding 10-25: Ground floors in Vellery Row and Ashmoor are blank. Overlaps: needs 2-P10 (English rooms) or does it.
Priority 2, wave C, size M. Files: `src/world/dressing.js`, `src/world/shopRooms.js`. Needs: V06, V10 for the same district.

Use the painted shop rooms with English signs in Vellery Row, Ashmoor and the Old Quarter; doors and porches where people live.

**Numbers**
- [ ] On street-facing ground floors in Vellery Row and Ashmoor, no blank stretch longer than 8 m, and a door on every building.
- [ ] No Japanese lettering in these districts.
- [ ] At most 6 draws and 60,000 triangles more in the views wall-vellery-close and wall-ashmoor-close.

**What must be seen**
- [ ] wall-vellery-close.jpg and wall-ashmoor-close.jpg, by day and at 22:00: homes, corner shops and small workshops can be told apart.
- [ ] In one view no two neighbouring ground floors are alike, and no shop name appears twice in a street.

**In play**
- [ ] Doors look shut unless you can go in, so nobody tries a painted door as if it were a shop you can rob.
- [ ] Walls stop you where they are drawn.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: Count over built facades in node; both stills made again.
Before: [wall-vellery-close.jpg](stills/wall-vellery-close.jpg), [wall-ashmoor-close.jpg](stills/wall-ashmoor-close.jpg)

#### V07 Real adverts on the big wall boards
Finding 10-24: Large wall boards show a made-up print repeated every metre.
Priority 2, wave C, size S. Files: `src/world/dressing.js`. Needs: nothing.

Take the large boards from the sign atlas; keep the old surface for small plastic parts.

**Numbers**
- [ ] No face larger than 1.5 m2 in the whole bay wears plastic_signage: counted, 0.
- [ ] At least 12 different adverts in use, and no two boards within 60 m alike.
- [ ] At most 1 draw more in wall-ashmoor-close.

**What must be seen**
- [ ] wall-ashmoor-close.jpg: readable adverts that suit the district, some old and worn; no two alike in one view.

**In play**
- [ ] A board can be read from the car at 50 km/h on the near lane.
- [ ] Boards stand clear of doors, windows and pavements.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: Count over all built blocks in node; wall-ashmoor-close.jpg made again.
Before: [wall-ashmoor-close.jpg](stills/wall-ashmoor-close.jpg)

### Road proportions

#### V11 Zebra stripes at the crossings
Finding 10-09: (Same as 2-31.) The big crossing has no zebra stripes. Overlaps: 2-31, 2-P13.
Priority 1, wave A, size S. Files: `src/world/districtWorld.js`. Needs: T2, T8 merged (districtWorld.js), 5-01, by the order below.

Paint them at signalled junctions, with the two diagonals at the big crossing. The owner has already decided that crossings come back with the traffic and pedestrian work.

**Numbers**
- [ ] Big crossing: 4 crossings and 2 diagonals. Every other signalled approach with a pavement on both sides: 1 crossing.
- [ ] Stripes 0.45 to 0.5 m wide, between the stop line and the junction, none on a pavement.
- [ ] No draw added.

**What must be seen**
- [ ] tokyo-crossing-day.jpg and tokyo-crossing-night.jpg: a stranger recognises the big scramble crossing at once; stripes are worn where tyres run.

**In play**
- [ ] Cars wait behind the line. People use the stripes only once 4-P02 is in: until then the crossings are painted and empty, and that is expected.
- [ ] Grip and sound on the stripes are those of the road.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: Node test on the painted geometry in place of the one that checks its own formula (7-17); tokyo-crossing-day.jpg made again.
Before: [tokyo-crossing-day.jpg](stills/tokyo-crossing-day.jpg)

#### V10 Roads that fit their district
Finding 10-04: Many roads are far too wide.
Priority 1, wave B then C, size L. Files: `src/world/district.js`, `src/world/districtWorld.js`, `src/game/traffic.js`. Needs: V03 (shares traffic.js), T2, T8 merged (districtWorld.js), T5 merged (district.js), 4-P02 merged (traffic.js).

One district at a time, by the table below. The trial is Little Tokyo. The next district starts only when traffic, navigation, collisions and missions have passed for the one before.

**Numbers**
- [ ] Widths by district as in the table, measured by length with measure-city.mjs.
- [ ] The road graph stays one connected piece, with the same start, garage, shops and mission places.
- [ ] Streets not on the list of the current district do not move by a centimetre.
- [ ] Arterials that stay wide have a planted median or trees on at least 60% of their length. Parked cars do not count: 285 of 571 stretches would pass with them alone.
- [ ] Hard braking with nothing ahead (over 4 m/s2, no car, person or red light within 30 m): a script counts it over 30 simulated minutes; not more often than before the change.

**What must be seen**
- [ ] The same three places per district before and after: the street fits its district in the table, and the houses close it in.
- [ ] Pavements look walkable: at least two people pass side by side beside lamps and trees.

**In play**
- [ ] **Traffic:** 30 minutes simulated, no more jams or blocked junctions than before; buses and lorries turn without crossing a kerb.
- [ ] **Navigation:** the route line and both maps follow the new road; police reach you as fast as before, within 10%.
- [ ] **Collisions:** robot over every metre of the changed streets, nothing new stuck; parked cars stand in bays, not in the lane.
- [ ] **Missions:** every job, race, story and train step that starts, ends or passes there can still be reached (campaign, story, first train, jobs and findTheStory tests, and one played through by hand).
- [ ] Driving at 80 km/h through a changed street is still fun and not a squeeze.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: measure-city.mjs; tools/robot.mjs and tools/inspect.mjs; the mission tests; stills made again. Everything repeated for each district.
Before: [tokyo-street-day.jpg](stills/tokyo-street-day.jpg), [wall-kingsway.jpg](stills/wall-kingsway.jpg), [wall-ashmoor.jpg](stills/wall-ashmoor.jpg), [wall-oldquarter.jpg](stills/wall-oldquarter.jpg)

### Pedestrian activity

#### V13 Pedestrian lamps in a housing
Finding 10-10: Pedestrian signal lamps float beside the mast.
Priority 2, wave A, size S. Files: `src/world/districtWorld.js`. Needs: V11, T2, T8 merged (districtWorld.js).

A housing and a bracket on the mast, in the material the mast already has.

**Numbers**
- [ ] Every pedestrian lamp in Little Tokyo touches its housing, and the housing its mast: largest gap 10 mm.
- [ ] No draw added; at most 60 triangles a lamp.

**What must be seen**
- [ ] tokyo-crossing-day.jpg: a lamp box on a mast, red or green man readable from across the road.

**In play**
- [ ] The lamp shows what the people do: green when they may go, on every crossing.
- [ ] Masts stop a car as they do today.

Judged by: another session, side by side. Never by the author.

Checked by: Node test on placements; tokyo-crossing-day.jpg made again.
Before: [tokyo-crossing-day.jpg](stills/tokyo-crossing-day.jpg)

#### V12 People where people gather, at the crossings
Finding 10-05: Crowded streets are not crowded. Overlaps: 4-04, 4-P02.
Priority 1, wave B, size M. Files: `src/game/crowd.js`, `src/core/quality.js`. Needs: 4-P01, 5-01, V11 (is 2-31), 4-P02.

Spawn by weight: crossings, station stairs and shop fronts first. Groups wait at red and cross on green, on top of the repaired walking rules. Lanes are V25.

**Numbers**
- [ ] Balanced (80 people): at least 18 on average within 30 m of the middle of the big crossing by day and evening, three seeds (today 5 to 6). **The number alone never passes the task.**
- [ ] At least 20 people cross in 120 s, and **nobody starts on red**: the script reads the light.
- [ ] No car drives through a person in 120 s with traffic running.
- [ ] Other streets keep at least 70% of the people they have now.
- [ ] At 04:00 clearly fewer than at 18:00.
- [ ] The number of people does not rise, so neither does the most the crowd can draw.

**What must be seen**
- [ ] crowd-crossing.jpg and a new 30 s film of one full light: people wait at the kerb in loose groups, look at the light, a phone or each other, start at slightly different moments and spread out as they cross.
- [ ] No two alike side by side; ages, clothes and pace differ; nobody slides, shakes, walks on the spot or passes through another person.

**In play**
- [ ] **Wait:** at red they stop at the kerb, not in the road, and shift their weight.
- [ ] **Look:** some glance at traffic before stepping off, and at you when you come close.
- [ ] **Avoid:** they step round each other, you and a car that blocks the stripes; nobody gets stuck longer than 5 s.
- [ ] **Group:** pairs and friends keep together and wait for each other.
- [ ] **React:** a horn, a near miss, a gun or a crash changes what those nearby do, and they calm down later.
- [ ] The crowd is there by itself: it does not pop up in view, and you can still walk through it without shoving.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: measure-crossing.mjs widened by the light, buildings and traffic; crowd-crossing.jpg, crowd-walk.mp4 and the new film.
Before: [crowd-crossing.jpg](stills/crowd-crossing.jpg), [crowd-walk.mp4](films/crowd-walk.mp4)

#### V25 People in the lanes of Little Tokyo
Finding 10-05, second part.
Priority 2, wave B, size M. Files: `src/game/crowd.js`, `src/world/tokyoPlan.js`. Needs: V12.

The crowd walks along the road graph, and lanes are not in it, so nobody can walk in a lane today. Give the crowd a set of walking lines for the lanes, joined to the pavements.

**Numbers**
- [ ] At least 3 people on average in a lane you stand in, over 5 lanes and three seeds (today 0 can walk there; count first).
- [ ] People enter and leave a lane at its mouth; nobody is put down in view.
- [ ] No one inside a wall, pole, stall or parked bicycle: 0 in 120 s.
- [ ] The number of people does not rise.

**What must be seen**
- [ ] A lane that somebody uses: one reads a menu, one passes, two talk at a door; more in the evening than at noon. No two alike side by side.

**In play**
- [ ] They make room for you, and squeeze past each other without sliding or getting stuck longer than 5 s.
- [ ] A gun or a fight in a lane sends them out at both ends.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: Node test over the lanes; tokyo-lane-day.jpg and tokyo-lane-night.jpg made again, and a 30 s film in one lane.
Before: [tokyo-lane-day.jpg](stills/tokyo-lane-day.jpg), [tokyo-lane-night.jpg](stills/tokyo-lane-night.jpg)

### Harbour construction

#### V14 The lift bridge on the public site
Finding 10-01: (Same as 3-01.) The public site builds no landmarks, so the signature lift bridge is missing. Overlaps: 3-01, T10.
Priority 1, wave A, size S. Files: `src/world/landmarks.js`, `src/main.js`. Needs: T10, T7 to T9 merged (main.js).

Already made as T10 on review/08-lift-bridge and waiting for its check. Nothing new is written here.

**Numbers**
- [ ] In the hosted build both towers and the span are drawn in harbour-view and liftbridge.
- [ ] Exactly one bridge; you can drive over it both ways.
- [ ] Views stay under 1,400 draws and 4.0 million triangles.

**What must be seen**
- [ ] harbour-view.jpg and liftbridge.jpg: the bridge can be recognised from the quay, by day and at night.

**In play**
- [ ] Drive over it both ways, with traffic, without a jolt or a gap.
- [ ] No other landmark appears with it (owner: the rest of the skyline stays off).

Judged by: another session, side by side. Never by the author.

Checked by: harbour-view.jpg and liftbridge.jpg made again from the hosted build of the review branch.
Before: [harbour-view.jpg](stills/harbour-view.jpg), [liftbridge.jpg](stills/liftbridge.jpg)

#### V15 Harbour: repair what is broken, nothing new
Finding 10-02: Harbour Point has no harbour.
Priority 3, wave C, size S. Files: `src/world/beach.js`, `src/world/districtWorld.js`, `src/world/waterEdge.js`. Needs: V09 in wave C (shares districtWorld.js), T2, T8 merged.

Owner: deferred until Little Tokyo meets the standard; broken things may be repaired, no expansion. First list the faults with a picture each. Known so far: the 264 m quay gets neither port nor sand, because beach.js leaves it out for a port nobody builds. Repair only that list, with a plain quay edge. The old port (src/world/port.js) stays off until Arun answers D1: it runs, but it has no solids.

**Numbers**
- [ ] Every listed fault is closed, with a test or a pair of pictures; the 264 m of shore have a finished edge.
- [ ] No new building, crane, ship or container: triangles in harbour-view and harbour-quay rise by 1% at most (today 0.72 and 1.38 million).
- [ ] buildPort still has no caller.

**What must be seen**
- [ ] harbour-view.jpg and harbour-quay.jpg: no hole, floating piece or missing surface. The place does not look bigger or fuller than before.

**In play**
- [ ] You can drive and walk along the whole quay, and get out of the water again.
- [ ] Jobs and story steps that use Harbour Point can be finished.

Judged by: another session, side by side. Never by the author.

Checked by: The list, item by item; robot and inspector over Harbour Point; both stills made again.
Before: [harbour-view.jpg](stills/harbour-view.jpg), [harbour-quay.jpg](stills/harbour-quay.jpg)

### Character consistency

#### V16 The shoulder bag off the arm
Finding 10-22: The shoulder bag lies on the right forearm.
Priority 3, wave A, size S. Files: `src/world/humanParts.js`. Needs: nothing.

Hang the bag behind the hip or lower, so that the arm swings free. Repair shoulderBag, not the sleeves.

**Numbers**
- [ ] All 12 bodies, in idle, walk and jog, 20 moments of each clip: no point of the bag inside the arm (0 points), and none over it when seen from the front.
- [ ] The strap still touches the shoulder; triangles unchanged.

**What must be seen**
- [ ] The ten-body sheet, front and side: a bag that hangs from a shoulder, both arms free.

**In play**
- [ ] People with a bag walk, run, sit and fight as before; the bag does not cut through seats or the coat.

Judged by: another session, side by side. Never by the author.

Checked by: Node test on the posed bodies, which must fail on a23e3a4; the ten-body sheet of cross-10.jpg and crowd-walk.mp4 made again.
Before: [crowd-walk.mp4](films/crowd-walk.mp4)

#### V17 Shoppers who are not cut-outs
Finding 10-12: Shoppers behind glass are flat cut-outs.
Priority 2, wave B, size S. Files: `src/world/shopRooms.js`. Needs: V06.

Move the painted people from the front card to the back of the room, in softer light. Do not just remove them.

**Numbers**
- [ ] No painted person within 1.5 m of the glass in any of the 8 rooms.
- [ ] No draw or texture added.
- [ ] At least one figure is still seen in 4 of the 8 rooms, so shops are not simply emptied.

**What must be seen**
- [ ] painted-shop.jpg: a shop that looks open and deep, with people in it, and nobody flat behind the glass.

**In play**
- [ ] Walking past at 1 m, nothing in the window gives itself away as a picture.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: Check on the room table; painted-shop.jpg made again.
Before: [painted-shop.jpg](stills/painted-shop.jpg)

#### V18 A softer fringe for marcus, raj and kenji
Finding 10-17: The fringe of three men ends in one hard line, like a cap.
Priority 3, wave C, size M. Files: `src/world/humanLook.js`, `src/world/humanParts.js`. Needs: V16 (shares humanParts.js).

Break the hard fringe line on these three. The other heads stay as they are.

**Numbers**
- [ ] The fringe line is broken over at least half its width on marcus, raj and kenji, measured on the front view of the head sheets.
- [ ] The other heads: pictures unchanged.
- [ ] All 12: no bald spot, no hole.
- [ ] At most 1,200 triangles more for a person within 11 m; no draw added.

**What must be seen**
- [ ] Head sheets of the three, by day and at night: hair that looks grown, no cap edge. Face-player too.

**In play**
- [ ] Hair stays right under hats, in rain and while the person fights or falls.

Judged by: Arun, for the look. Never by the author.

Checked by: Preview sheets before and after; face-marcus.jpg and face-player.jpg made again.
Before: [face-marcus.jpg](stills/face-marcus.jpg), [face-player.jpg](stills/face-player.jpg)

### Visual effects

#### V19 Muzzle flash and smoke
Finding 10-21: Muzzle flash and smoke are plain balls.
Priority 1, wave A, size S. Files: `src/game/weapon.js`, `src/world/puffs.js`, `src/core/spriteCloud.js`. Needs: nothing.

A star-shaped flash picture for one or two frames, turned at random; four drawn smoke shapes that grow, turn and fade.

**Numbers**
- [ ] The flash lasts 50 ms at most and is never wider than 0.6 m for a pistol.
- [ ] Smoke: 4 shapes or more, each puff at its own angle, opacity at the edge of its quad 0.
- [ ] No draw added; one texture of 512 x 512 at most.

**What must be seen**
- [ ] shooting.mp4 frame by frame: a short, uneven burst at the muzzle, different each shot, then thin smoke that drifts.
- [ ] collision.mp4: engine smoke rises as one plume, no row of discs.

**In play**
- [ ] The target stays visible while you fire.
- [ ] Each of the five guns has its own size of flash; police guns show it too, so you can tell where shots come from.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: Node test on timing and size; shooting.mp4 and collision.mp4 made again.
Before: [shooting.mp4](films/shooting.mp4), [collision.mp4](films/collision.mp4)

#### V20 Water without straight rays
Finding 10-23: Straight white rays lie on the shallow water.
Priority 2, wave C, size M. Files: `src/world/water.js`. Needs: nothing.

First find the cause by switching parts off (the line named in the finding is a suspicion). Then break the pattern with noise and fade it with distance.

**Numbers**
- [ ] The cause is proven: rays gone with one named part switched off.
- [ ] In swim.mp4 and sea.mp4 no pale straight line longer than 5 m on the water.
- [ ] No pass or draw added; at most 1 texture read more a pixel.

**What must be seen**
- [ ] swim.mp4 and sea.mp4: water that moves in irregular patches; foam only where waves break.

**In play**
- [ ] Swimming, rings and splashes stay visible on the new water; the shore line you see is where you start to wade.

Judged by: another session, side by side; then Arun, for the look. Never by the author.

Checked by: swim.mp4 and sea.mp4 made again and read by a second reviewer.
Before: [swim.mp4](films/swim.mp4), [sea.mp4](films/sea.mp4)

#### V23 Palms, sea, clouds and far rock
Finding 10-15: Palms, water, clouds and distant rock look unfinished.
Priority 3, wave C, size M. Files: `src/world/props.js`, `src/world/water.js`, `src/world/textures.js`. Needs: V20.

Four separate pieces, one at a time: palm fronds, finer waves, sharper clouds, rock with layers.

**Numbers**
- [ ] A second reviewer who is not told which is which prefers the new picture in each of beach, liftbridge and mountain-from-city.
- [ ] At most 5 draws and 80,000 triangles more in each of the three views; at most 4 MB more texture memory.

**What must be seen**
- [ ] beach.jpg, liftbridge.jpg and mountain-from-city.jpg, one piece at a time.

**In play**
- [ ] No pop when you come closer; palms still stop a car.

Judged by: Arun, for the look. Never by the author.

Checked by: The three stills made again.
Before: [beach.jpg](stills/beach.jpg), [liftbridge.jpg](stills/liftbridge.jpg), [mountain-from-city.jpg](stills/mountain-from-city.jpg)

#### V21 Smooth edges on the balanced preset
Finding 10-13: No edge smoothing on the balanced preset. Overlaps: 3-06.
Priority 2, wave D, size M. Files: `src/core/grade.js`, `src/core/quality.js`. Needs: 3-P06, T4, decision D4.

Follow 3-P06. Try the cheapest pass first. It goes in only after a measurement on a real graphics card.

**Numbers**
- [ ] On the M2 Air the frame time rises by 1.0 ms or less (middle and 95th percentile), measured with the hardware suite.
- [ ] Wires in tokyo-crossing-day break into half as many dashes or fewer (today's number counted first).
- [ ] Off again by one switch.

**What must be seen**
- [ ] tokyo-crossing-day.jpg and a slow camera move: wires hold together and do not crawl; signs stay sharp.

**In play**
- [ ] No smear behind cars or people when you turn quickly; words on the screen stay crisp.

Judged by: Arun, for the look. Never by the author.

Checked by: Hardware suite on the owner's Mac; tokyo-crossing-day.jpg made again. The software renderer decides nothing about speed here.
Before: [tokyo-crossing-day.jpg](stills/tokyo-crossing-day.jpg)

#### V22 Rain good enough to switch on
Finding 10-08: When rain is switched on it looks like soft blobs and the night road carries no reflections. Overlaps: 3-P05, 3-P09, 11-03.
Priority 3, wave D, size M. Files: `src/world/weather.js`, `src/game/daylight.js`, `src/main.js`. Needs: 3-P05, T4, decision D3.

Thin long streaks, a grey sky by day, street reflections on wet tarmac (3-P05). Rain stays off until the owner has seen it.

**Numbers**
- [ ] A drop at 5 m is drawn 3 cm wide or less and at least 10 times as long as wide.
- [ ] No blue sky at noon while it rains.
- [ ] At night at least 5 signs or lamps show a stretched reflection on the road in tokyo-street-rain.
- [ ] On the M2 Air the frame time rises by 1.5 ms or less over dry, measured.

**What must be seen**
- [ ] tokyo-street-rain.jpg, tokyo-street-rainday.jpg and a film: rain, not snow or bubbles; the street mirrors its own signs.

**In play**
- [ ] Rain comes and goes by itself in minutes, not at once; roads get slippery and people open umbrellas and hurry.
- [ ] No rain under a roof, a bridge or in a train.

Judged by: Arun, for the look. Never by the author.

Checked by: rain stills made again; hardware suite.
Before: [tokyo-street-rain.jpg](stills/tokyo-street-rain.jpg), [tokyo-street-rainday.jpg](stills/tokyo-street-rainday.jpg)
