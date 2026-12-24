# When is Little Tokyo good enough? A pass mark for Arun to approve

Arun's rule: "Only after Little Tokyo meets the agreed quality requirements should development expand". Nobody has written down what was agreed. This is a proposal; it counts once Arun says yes.

**How it works.** Twelve lines, and all twelve must pass on the edition players get, on Arun's own machines. A number alone never passes a line. The author of a change never judges it.
For the look, Arun judges in play and from fixed pictures by day, at sunset, at night, in a shop and in a crowd. A session that did not write the code checks the rest.
Words in "quotes" are Arun's, from the directive or the tracker. **Everything else, all numbers in lines 1 to 9 and 11 included, is my proposal.** Codes such as 2-08 are audit findings.

| | What you see or play | How it is checked, and who judges | Today |
|---|---|---|---|
| **1. Fronts close to** | "Believable architectural variation" and "surface wear, dirt, cracks and decals". From 3 m a wall looks like tile, concrete or metal, and it is worn where water runs or people touch it. | Ten fronts at 3 m, day and night. At most 1 in 10 neighbours alike. **Arun** | **No.** 36% of neighbours alike (2-02, 2-03); flat walls without metal or wear (2-08, 2-09) |
| **2. Ground floors and rooms** | "Detailed building entrances and storefronts", "accessible interiors". Every door looks as if it opens; nothing stands in front of it. Eight shops besides those you can rob can be entered. | Robot in and out of every room; no door blocked, no mirrored lettering. **Arun** | **Partly.** Painted rooms look good. None of 822 generated buildings opens (2-01); 39 of 83 walk-up doors blocked (2-07); mirrored text, flat shoppers (10-11, 10-12) |
| **3. Signs** | Every sign can be read, fits its building and has something on it. No real Tokyo names. The entrance gate stands. | Test on the built city: none too wide, blank, or in the road. Someone who reads Japanese checks the words. **Arun** for the look | **No.** The street signs are the district's best part, but roof names are too wide (2-04), place signs stand in the road and show the wrong picture (2-05, 2-06), a panel and a drum are blank (10-06). Gate: planned |
| **4. Streets, pavements, crossings, alleys** | "Dense urban streets, alleys, crossings and believable sidewalks". You know the scramble at once by its stripes. Two people pass each other on every pavement. | Every signalled approach painted; 2.5 m of free pavement; widths as below; no empty block without a purpose. Traffic, routes, collisions and missions tested. **Arun** | **No.** Pavements are wide enough (middle value 4.3 m) and 53 lanes exist. 0 of 203 approaches painted (2-31); streets too wide (10-04); 4 of 24 blocks empty (10-03) |
| **5. Street furniture** | "Street furniture and environmental clutter" with a reason for being there: crates behind the bar, bicycles by the station. | Nothing floats, overlaps or blocks a door; a stranger can say why ten chosen things stand there. **Arun** | **Partly.** Plenty there, but strewn at random (2-28); lamps for walkers hang in the air (10-10) |
| **6. People** | "The city must feel alive even when the player does nothing". People wait at red, cross on green, walk the lanes, step round you. No "clipping, floating feet, sliding feet". | One full light on film: 18 people near the scramble, 20 across in two minutes. Ten minutes watched: nobody shakes or passes through a wall. **Arun** | **No.** 5 to 6 people, 0 cross (10-05, 4-04); they shake, slide and go through walls (4-02, 4-03, 4-05, 4-06) |
| **7. Traffic** | Cars flow, brake for people and give way. The driver you see is the one who gets out, and the car you take stays that car. | 30 minutes standing still, every preset: no car stuck for over a minute without a cause. The checking session plays it; **Arun** drives | **No.** 21 of 26 cars stood still after 15 minutes (5-01); the car changes when taken (10-19), drivers have no face (10-18) |
| **8. Light by day and night** | Shade is dark but not black. By night signs light the street and wet ground reflects them. Things stand on the ground, edges do not crawl. | The same six places at 15:30, 19:15 and 22:00, plus a slow drive on film. Rain only after Arun has seen it repaired. **Arun** | **Partly.** Night and sunset have character. No scene reflections or soft contact shade (3-05); rough edges (3-06, 10-13); rain weak (10-08); haze is Arun's to choose (12-01) |
| **9. Sound** | With your eyes shut you can tell street, lane, shop and platform apart. Steps change with the ground. No click, no sudden jump in loudness. | Five minutes with headphones and five on the phone. **Arun** | **Unknown.** Nobody has listened. All made in code (5-08); 26 finished sounds are never played (5-24) |
| **10. Speed** | MacBook Air M2: "stable 60 FPS". iPhone 15: "stable 30 FPS minimum". "No noticeable traversal stutter", no leak in 60 minutes. | The hardware suite on both, ten minutes each, one hour on the Mac. Arun runs it, **the numbers decide**. Within 1,400 draws, 4 million triangles, 512 MB of textures, 25 MB first download | **Unknown on his machines.** Counted, Balanced: 508 to 581 draws and 2.6 to 2.8 million triangles in six views; textures 490 MB (14-06). **Download fails: 38 MB** (14-02) |
| **11. Play** | Every job, race start, shop and train step in the district can be finished, by keyboard, controller and touch. An arrest, a death or a reload does not cost you the job. | Each played through once by hand; the robot over every metre. A checking session, then **Arun** on both machines | **No.** Most jobs start again (5-05); one can begin at an empty till (5-04); a race can switch the story off (5-03) |
| **12. Faults** | "No critical visual or gameplay defects". | No open P0 or P1 that a player can meet here, unless Arun has accepted it by name. All tests green, WebGPU and WebGL without errors. A checking session | **No.** 12 P1 in this slice alone, more in others. Repairs of batch 1 are not counted as done here |

Today no line passes. Three are partly there (2, 5, 8), two cannot be judged yet (9, 10).

## How wide should the streets be?
Session 10 counts 23.5 m on average for the ordinary streets. That average mixes two kinds (counted, `measure/widths.mjs`):

| Street | Today, kerb to kerb | I propose | Why |
|---|---|---|---|
| Inner streets, 2.8 km | 18 m | **12 m** | They carry **one** lane each way, so each car has 9 m. Two lanes of 3.5 m, parking or loading on one side and a margin need about 10 to 12 |
| The street from the gate to the scramble | 18 m | **stay 18 m** | The main street: start, buses, chases, screens, and the new gate made to fit |
| Other 26 m streets, 8.6 km, most of them on the edge | 26 m | **18 m**, except where the railway or Regent Street's fronts need the width | Also one lane each way. The other side belongs to another district, so this comes last |
| Lanes | 4.2 to 7.4 m | stay | Already like the real ones |

With a pavement of 4 m on each side the inner street is about 20 m from wall to wall, 26 today. Our reference measured 22.6 m for main streets in Shibuya and 8 m for small ones. I would not go to 8 m: a bus, a chase and the camera behind the car need room.

Done in full, the average falls from 23.5 to about 17 m (estimate). The inner streets alone bring it only to about 22 m, so **judge the street, not the average**.
**Try one street first**, with its crossings. Continue only if traffic, routes, collisions and missions pass and Arun likes driving it. The traffic jams (5-01) must be repaired before, or a narrower street makes them worse.

## Not asked for in this pass mark
These are in the directive but belong to later phases: homes, jobs and memories for people; faces with expressions; moving fingers; recorded voices. Reflections, probes and smoother edges are means to line 8, not lines of their own. Arun can move any of them in.

## For Arun: yes or no
1. The twelve lines. Strike or change any of them.
2. The widths: 12 m inside, 18 m for the main street and the edges.
3. Must the later things above wait, or does one belong here? I would add faces first: people are seen close to from the first minute.
