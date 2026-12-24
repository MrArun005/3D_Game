# Movement and vehicles

Code: `main` at a23e3a499d14946fe640531d6e19a2651a273ee8. 61 files, all read whole.
29 findings: 0 P0, 8 P1, 21 P2. Numbers come from the game's own code run in node.
In the protocol's labels they are `counted`: the same on every machine. There is no `real GPU` and no `software renderer` number here.
Repeat them with the scripts in `repro/`. What to do about it: `proposals.json`, 11 entries, whose costs are `estimate`.
Nothing here was seen on a screen or felt in the hand.

## How it works

- `vehicle/dynamics.js` steps the car at 1/120 s: engine, gears, four tyres, four springs. `config.js`
  holds the numbers and a profile per car. A driving aid (`HANDLING.gta`) sits on top: traction control,
  a steering lock limited by grip, a yaw brake.
- `vehicle/collision.js` pushes eight hull points out of building boxes and three circles off other cars.
- `game/onfoot.js` moves you on foot, one step a drawn frame; `cycling.js`, `swim.js` and the railway are
  sub-modes of it. Tank and helicopter have small models of their own.
- `main.js` joins it all: input, steps, collision lists, damage, sound, camera. Traffic, police, missions,
  the garage and the maps read `car.x/z/yaw/speed`.

## Every car, measured

Default aid, flat dry road. Slide = degrees of body slip. "Back" = seconds to straighten after the handbrake.

| car | 0-100 s | top km/h | 100-0 m | g at 50 / 80 / 120 | roll deg | handbrake slide at 60, back | power slide | lift-off slide |
|---|---|---|---|---|---|---|---|---|
| riva-6 (default) | 4.32 | 224 | 28.5 | 1.36 / 1.45 / 1.73 | 1.8 | 52, 0.27 | 4 | 1 |
| kestrel-r | 3.60 | 253 | 26.1 | 1.42 / 1.59 / 1.98 | 1.4 | 61, 0.23 | 5 | 1 |
| lumen-t | 4.78 | 214 | 30.2 | 1.31 / 1.38 / 1.64 | 1.6 | 48, 0.29 | 4 | 1 |
| alpine-rs | 4.51 | 220 | 29.0 | 1.35 / 1.43 / 1.70 | 1.7 | 51, 0.27 | 4 | 1 |
| alpine-s | 4.42 | 225 | 29.6 | 1.32 / 1.39 / 1.65 | 1.8 | 49, 0.28 | 4 | 1 |
| vela-gt | 5.63 | 198 | 32.8 | 1.19 / 1.25 / 1.51 | 1.4 | 46, 0.36 | 4 | 2 |
| bracken | 5.23 | 178 | 29.0 | 1.31 / 1.38 / 1.65 | 3.3 | 44, 0.26 | 5 | 1 |
| drayman | 5.31 | 215 | 32.5 | 1.10 / 1.17 / 1.41 | 2.6 | 41, 0.38 | 3 | 4 |
| morrow-v8 | 4.28 | 246 | 29.8 | 1.26 / 1.26 / 1.61 | 1.7 | 56, 0.36 | 4 | 12 |
| h-saloon | 7.91 | 191 | 41.0 | 0.86 / 0.98 / 1.18 | 1.6 | 41, 0.42 | 4 | 2 |
| h-hatch | 9.47 | 178 | 41.8 | 0.93 / 1.01 / 1.18 | 1.7 | 39, 0.43 | 5 | 2 |
| h-estate | 8.17 | 190 | 41.3 | 0.84 / 0.97 / 1.16 | 1.6 | 40, 0.41 | 4 | 1 |
| h-suv | 8.30 | 187 | 43.4 | 0.76 / 0.90 / 1.09 | 2.7 | 39, 0.41 | 3 | 2 |
| h-van | 12.66 | 155 | 47.1 | 0.66 / 0.79 / 0.96 | 2.8 | 37, 0.42 | 5 | 2 |
| h-taxi | 10.09 | 173 | 42.3 | 0.81 / 0.94 / 1.13 | 1.6 | 40, 0.42 | 3 | 2 |
| h-police | 6.32 | 214 | 35.1 | 1.09 / 1.16 / 1.37 | 1.6 | 43, 0.37 | 4 | 1 |
| l-cab | 14.53 | 142 | 44.4 | 0.68 / 0.83 / 1.02 | 2.6 | 38, 0.41 | 3 | 2 |

**Do they feel different?** By speed, brakes and grip, yes: the van needs 47 m to stop, the race car 26. By
character, no: power and lift-off do next to nothing in 16 of 17, with the aids or without (`repro/aids.mjs`). The
profiles are too alike, above all at the rear tyres. RIVA, LUMEN, RS SIX and S8 are nearly one car in four bodies. No front wheel locks under full braking in any of them.

**Surfaces** (RIVA SIX; 0-60 km/h, 60-0, g at 50): road 2.3 s, 12 m, 1.36. Wet road 3.5, 16, 0.91. Pavement
4.6, 18, 0.73. Lot 4.7, 18, 0.73. Yard 5.0, 19, 0.69. Park 6.5, 21, 0.57. Rough ground 9.7, 23, 0.49. This
works. Sand, puddles and paint have no grip of their own.

**Same result at any frame rate?** Car: yes. Nine seconds of the same driving end within 1.4 m over 169 m at 30
and at 120. Below 15 frames a second it runs in slow motion. Tank and helicopter: yes. On foot: nearly (6-15).

**Steering**, half a second of full input at 80 km/h, RIVA SIX: key 12 degrees, stick 16, thumb 16; half
stick 8, half thumb 6. Straight again 0.18 s after letting go in all three. Sound. No real pad or thumb was used.

**Tunnelling and getting stuck**: none found. Walls of 0.1 to 1 m, posts and parked cars stop the car at
every speed tried from 60 to 400 km/h. The robot's default run (7.6 km driven, 15.4 km walked, 81 doors, 10
swims) had no confirmed trap. The full 20 minute run was not repeated.

## Against the directive

| Section 8, vehicles | State | Missing |
|---|---|---|
| Vehicle-specific handling | partial | character (6-09), hull and track per car (6-10) |
| Collision feedback | partial | sparks, hit-stop, sound, rumble are there; the other car never moves (6-06) |
| Progressive damage | partial | dents, soot and late flat tyres; hardly any effect on driving (6-05) |
| Surface traction | exists | sand, puddles |
| Engine and gearbox sound | partial | one engine model with a pitch per car, a click for a shift; not listened to |
| Camera | exists | steady at any frame rate by reading; nitrous kick is dead (6-19) |
| Interiors | partial | one cabin for all (6-23) |
| Traffic to traffic, AI driving | - | another slice |
| Keyboard, pad, touch | exists | real hands |

| Movement | State | Missing |
|---|---|---|
| Walk, run, crouch, jump | exists | frame rate (6-15), fall damage (6-16) |
| Vault and climb | partial | three car bodies only; mantling only out of water (6-17) |
| Swimming | partial | works in and out; no breath, tiredness or diving |
| Bicycles | exists | cars ignore ramps (6-12); parked ones do not slow a car |
| Helicopter | partial | crash damage, sliding along walls (6-18) |
| Tank | broken | does nothing to cars (6-07, 6-08) |
| Trains | exists | sound by reading; tests and the robot pass every door |

**Bodies' cost**: a worn car is 29,900 to 37,100 triangles and 38 to 49 draws, inside its budget.

## The five that matter most

1. **6-01** Nitrous takes a van to 394 km/h. A small fix that gives every other number its meaning back.
2. **6-06** Cars you hit do not move. The biggest missing piece of crash feel.
3. **6-05** Damage does not touch the driving.
4. **6-02, 6-28** The body sinks 15 cm on every pavement, and in the full bay jumps 7 m up under the expressway. One line.
5. **6-04** Nothing on the raceway is solid.

Next: 6-07 (the tank) and 6-09 (cars with a character).

## Keep the model

Nothing measured speaks against the tyre, spring, drivetrain or engine model. It is steady, does not depend on
the frame rate and does not tunnel. What makes the cars alike is their profiles. The aid comes second:
once a car is given a loose tail, the shared traction cut would hide it on power.

## Where the notes are right or wrong

- "A car drives through the ramps" and "officers are not solid": both still true.
- The 0-100 and top speeds given for the street cars: true to the digit.
- "Default body is muscle" (config.js, handling.mjs) is wrong: it is `riva-6`, and that profile name cannot
  be asked for any more (6-26).
- The triangle counts in the header of bikeModel.js differ from those in CLAUDE.md.
- The car drawn on the wrong level under the expressway: never in the compact city, at 18 roads in the full bay (6-28).
  I had looked only at the compact one and said it was fine. I also expected vaulting to be nearly dead: 430 of 1,128 parked cars work.

## Not checked, and why

- How any of it looks, sounds or feels: no GPU, no speakers, no pad, no phone. No frame rate is given.
- The cost of the raceway lamps (6-03), and the misplaced body on a screen.
- The public edition opens the whole bay; the first round's node runs used the compact map. Repeated there: vaulting (1,479 of 4,239 parked cars), raceway walls (none).
- `npm test` passes (1,173 of 1,173). None of the P1 findings has a failing test, so none is pinned.

## Second round: slice 5, city and story
All 12 P1 findings checked, in `cross-5-city-and-story.json`: 8 confirmed, 4 partly, none wrong. My runs: `repro/cross5-*.mjs`.
- Graded up: 5-03 to P0 (after one raceway race the first job cannot go on until a reload). Graded down to P2: 5-06, 5-10, 5-11.
- No contradiction with this slice. They meet at the raceway (6-04, no solids there), the engine sound (5-08) and money (5-16 with 6-21).
- What slice 5 missed: G pressed in the middle of a story job takes its marker for good; and the traffic jam at 26 and 36 cars
  has more causes than cars face to face, so ignoring oncoming cars alone does not cure it.

## Third round: slice 4's check of this slice
Their two corrections and their addition hold. 6-03 is P2 now: the lamps are mostly left out of the shader. 6-09 has a new cause.
6-28 is new. Two details differ from theirs: without any aid BRACKEN slides 10 degrees, not 3 to 5; and the traction cut does
flatten a car once its tail is loose, so both have to change. On 11-14: the wheel size is shared, the wheelbase is not (the
eight street cars have their own), and it hardly moves the slide.

## Fourth round: slice 8, tools, documents and licences
All 3 P0 and 7 P1 checked, in `cross-8-tools-docs-licences.json`: 7 confirmed, 3 partly, none wrong, no grade changed. My runs: `repro/cross8-*`.
- First load, counted again (`software renderer`, text gzipped): 49.4 MB on High, 48.1 Balanced, 48.0 Low, 41.2 on a phone.
- Partly: the two CC-BY characters are not wardrobe choices (8-02); 24 doubled textures on Balanced, not 30 (8-08);
  `ingest -- --only <name>` is safe (8-09).
- What they missed: a push to **any** branch makes Cloudflare, and Vercel until its limit, build and publish a preview, train included.
  This audit's branches did that too. No contradiction with this slice.

## Added later: others under a deck
6-29 (P2) with 6-P12: officers, pedestrians and the tank have the fault of 6-28. An officer and a pedestrian were seen on the deck
in the public edition (`software renderer`), at places I chose. P2 because it needs a stop under the expressway; for police it is close to P1.

## Added later: from the check of the lift bridge (CHECK-T10-lift-bridge.md)
6-30 (P1): dozens of people walk over the water at the harbour. 6-31 (P1): police cars drive across the river. 6-32, 6-33 (P2): police can ram
you through a thin wall, eight lamps stand in the road. Proposals 6-P13 to 6-P16.
1-22 of the engine slice checked in `cross-1-engine.json`: confirmed, P1; the raceway part is repaired. My run: `repro/cross1-travel.mjs`. New from it: 6-34 (P1), DELIVER brings no car.
