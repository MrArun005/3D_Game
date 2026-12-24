# 4 People: bodies, faces, animation, crowd, habits

43 files, all read whole. 219 tests of this slice run, all pass. 34 findings: no P0, 16 P1, 18 P2.
4-31 to 4-34 (online cars float and look like toys, no dents on decks, /tp expressway) were added on 24 December, outside this slice's files, and are not cross-checked.
Checked by session 5: 8 confirmed, 4 partly, none wrong; all its points accepted (`crosscheck` in `findings.json`).
Numbers come from node scripts in this folder (`probe-*.mjs`) that run the game's own code in the real
compact city. No frame rate was measured: this machine has no GPU. Code: a23e3a4. Proposals: `proposals.json`.

**What kind of number:** slides, jumps, crossings, stuck people, triangles are `counted` (same result on any machine).
Microseconds a person are timed on this container's processor and do not carry over to a player's.
Pictures are from the `software renderer`. Nothing here is from a `real GPU`; costs of proposals are `estimate`.

## How it works

- **Bodies.** `world/humans.js` is one fleet for everybody: street, player, police, clerks, passengers.
  Twelve MakeHuman meshes, three levels (7.1-8.1k, 2.1-2.5k, 0.9-1.0k triangles before hair and bags), one
  draw a level. 24 joints (22 and one finger hinge a hand) and 12 helper bones. The processor samples two
  clips a person and writes the bones into a texture; the vertex stage does the rest.
- **Looks.** `looks.js`, `humanParts.js`, `humanLook.js`: hair, hats, bags and clothes by seed, in the same draw.
- **Movement.** `humanMotion.js` chooses and blends 53 captured clips by distance walked, so feet keep step.
  Hooks lay things over the clip: habits, talking hands, gun arms, swimming, cycling, hands up.
- **Who is where.** `crowd.js` puts 30 to 320 people on pavements near you and walks them; `streetPeople.js`
  gives them bodies; `streetActs.js` and `roadRage.js` borrow them for scenes; `railPeople.js` and `customers.js`
  have their own people on borrowed bodies.
- **Depends on it:** traffic (drivers, officers), stores, railway, beach, story cast, bicycles, player.

The body, clothes and clip half is good work. The crowd half is where it breaks: the walking rules
contradict each other, and nobody had watched them for longer than a few seconds.

## The five things that matter most

1. **People get stuck shaking on the spot (4-01, 4-02, 4-05).** One rule turns a person round when the next
   step is not allowed. When both ways are not allowed they flip every frame for good. It happens to the driver
   of every car you take on a normal road (20 s of 20), to about a third of those who run from a shot (45 of 121),
   and to one or two people in the first street with nothing going on: the second of a pair, put into a wall.
2. **Nobody crosses a road (4-04).** 1,318 person-minutes at eight places: no crossing. The rule needs a person
   within 7 m of the middle of the junction, and 219 of 221 junctions have no pavement that near. Cars do not brake for people, so that comes with it,
   after the traffic jams (5-01).
3. **There is no person behind a pedestrian (4-10).** No name, home, work, day or memory, and the hour changes
   nothing. Directive section 7 needs a table of citizens underneath the crowd. The railway already works that way.
4. **The foot and hip corrections are not in the game (4-07, 4-08, 4-09).** `HumanPose` does foot planting,
   leaning, breathing and turning the hips for diagonals. Only its tests use it. So aiming and moving on a
   diagonal slides 36-54 cm a step, feet ignore kerbs and stairs, and everybody pivots like a turntable.
   The turn clips are also shut off in every stand but the normal one.
5. **Faces are calm whatever happens (4-12).** They blink and their lips move with the words, but there is no
   fear, anger or pain, and the eyes never turn.

## Foot sliding, measured

How far a planted foot moves over the ground in one step. Twelve bodies, the pose path the game uses.

| Movement | cm a step |
|---|---|
| Straight, 0.8 to 6 m/s | 0.3 to 0.7 (worst body 1.4) |
| Straight, 0.5 m/s | 1.0 |
| Exactly sideways or backwards, 1.2 m/s (sideways at 2.4: 72, by session 5) | 0.2 |
| Same walk, body drawn 5% smaller or larger | 3.1 / 3.3 |
| After a half-turn on the pavement | 14 to 22, one in ten 39 to 66 |
| Going round a bench, or you | 58 (26 in the city run) |
| 30, 45, 60, 135 degrees off facing | 36, 54, 19, 24 |

Jumps in one frame: umbrella up 41 cm at the hand; passenger from walking to falling 41 cm at the foot. On the
street the blends are smooth: 10 cm at the most walking, stopping, running, and 15 cm from talk into flight.

## Directive section 6: characters

| Asked for | State | Where, and what is missing |
|---|---|---|
| Facial blend shapes | absent | Face shapes, jaw and lips are arithmetic in `humanLook.js`. Real blend shapes exist only on the developer avatars |
| Facial expressions | absent | 4-12 |
| Lip synchronisation | partial | `speech.js`, `humanMouth.js`: from the text, not the voice; street and cast only, 11 m, 8 people (4-13) |
| Eye tracking and blinking | partial | Blink yes, near only. Heads turn to you (`eyeContact.js`); eyes do not |
| Finger articulation | partial | One hinge a hand (4-14) |
| Foot and hand IK | partial | Hands: guns, habits, till, handlebars. Feet: pedals only (4-08) |
| Natural locomotion blending | exists | `humanMotion.js`; straight walking is excellent. Diagonals broken (4-07) |
| Turning, stopping, acceleration | partial | Start and stop yes; turn clips ship, are never asked for, and are blocked in guard, crouch and talk (4-09) |
| Contextual gestures | exists | 47 in `habits.js`, seven of talking, scenes in `streetActs.js` |
| Vehicle entry and exit | partial | Door, sit, shut, starter in `takeCar.js`; hand not on the handle, no captured sit (4-24). Bicycles good |
| Object interaction | partial | Till, shelves, benches. No phone, cup or door handle in a hand |
| Combat and injury reactions | partial | Fists, guard, stagger, one fall; no limp, no direction, no ragdoll (4-18, the same as 11-08) |
| Clothing, hair, materials | exists | `cast.jpg`, `heads.jpg`; cloth does not fold with the limb, sleeve edge shows above the elbow on some |
| Cinematic dialogue | partial | `storyCast.js`: bars, cuts, face light. Faces do not act |
| No clipping, floating, sliding, pops | partial | Table above; 4-06, 4-07, 4-08, 4-15, 4-16, 4-17 |

## Directive section 7: living city

| Asked for | State | Where, and what is missing |
|---|---|---|
| Stable identities | absent | A slot reused every 200 m (4-10). The look by seed is steady and can carry one |
| Personalities | partial | Temper in fights and stores, own pace and habits; tied to the slot |
| Homes and workplaces | absent | Shops and buildings have doors on the plan; nobody uses them |
| Daily schedules | absent | No line of the crowd reads the hour |
| Needs and motivations | absent | Customers follow a list: browse, queue, pay, leave |
| Relationships | absent | Pairs and "friends" last as long as the scene |
| Memory of events | absent | Seconds only (4-10); the story keeps its own |
| Contextual conversations | partial | Lines chosen by scene, not by who, where or when |
| Reactions to weather, traffic, emergencies | partial | Umbrellas, faster in rain, jump back, flee, watch a row. No crossing, no emergencies |
| Believable responses to you | partial | Fights, hands up, witnesses. Then 4-01 to 4-03 |
| Perception | partial | Distance checks; sight lines for police only |
| Utility-based decisions | absent | Timers and dice |
| Navigation | partial | Path grid in stores, on platforms and for officers. Street: a straight line and a turn |
| Simulation LOD | partial | Drawing has three levels; behaviour is full to 200 m and nothing after (4-19) |
| Spatial partitioning | partial | Walls and props by cell; people are found by going through all of them |
| No LLM per person | exists | None is used |
| Traffic interactions | partial | Road rage is good; drivers and walkers never meet at a crossing |
| Civilian reactions | partial | As above |
| Emergency responses | absent | Police only (4-30, 4-P12) |
| Police coordination | exists | Outside this slice; officers' bodies and arms are here |
| Persistent consequences | absent | Nothing about a person outlives the street |
| Alive when you do nothing | partial | Up to 5 scenes and 10 people, only within 38 m, none with two stars |

**What an identity can hang on:** `crowdLook(body, seed)` gives the same person for the same seed; `railPeople.js`
keeps people as records and lends bodies to the near ones; `streetPeople.arrive()` is the one place a slot
becomes somebody. A table of citizens needs a look to be set there (`fleet` can already dress a slot again).

## Where the directive and the notes are wrong

- VISION.md "static faces" and "fingers": half out of date. Lips, blink and one finger hinge exist.
- CLAUDE.md: people "cross in waves" (they do not); "30 movements" (47); "chatter speaks every dispatch line"
  (4-26); `placePerson` as the way to place the cast (4-21).
- The tests that say feet hold on kerbs and slopes test `HumanPose`, which the game never makes.

## Not checked, and why

- **Frame rate, and anything on WebGPU or a phone:** no GPU here. The 2.6 us a person is this processor's.
- **The running game in a browser.** Crowd findings are from the game's own code under node; stills are from
  `tools/humans/preview.mjs` on software WebGL. How bad the shaking looks at 60 fps nobody has seen here.
- **Animated meshes for skin through cloth:** I looked at stills of the cast, one body's hair, and Mika
  talking, not at all twelve in motion.
- **Sound and voices:** cannot be heard here.
- **Customers and rail passengers over a long time:** read, not run beyond their tests.
- **Cars, tank, helicopter, birds, bus and cab** are on this slice: read, tests pass, nothing found but stale notes.
