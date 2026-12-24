# The visual plan, all 24 tasks, checked by slice 4

Checked: `PLAN.md` and `tasks.json` at 9ca9992 (`audit/10-visual-evidence`), against the code at a23e3a4 and the whole bay, which is what the public site opens.
Numbers are counted in node unless marked. No frame rate, no WebGPU, no real graphics card. "Seen" means I looked at session 10's pictures (software renderer), or made my own.
Repeat: `probe-widths`, `probe-empty`, `probe-swap`, `probe-dent`, `probe-sleeves`, `probe-roads` (.mjs, this folder).

**Correction to my first check (3382e05).** I wrote that 285 of 571 wide road stretches already met V10's 60% rule with parked cars alone. Wrong: I had counted lamps and bins as cars.
With cars only it is **1 of 571**, and 17% of the length. The rule could fail. The revised plan no longer has it.

## Stop and change before work starts

1. **V09: three of the four "empty" Little Tokyo blocks are in use.**

   | Block | What is there today |
   |---|---|
   | 313 | The Halstead Garage (30 solids). The place where you take and buy cars |
   | 292 | The shop KINGSWAY WINES, the way down to a metro hall, a bicycle ramp |
   | 297 | The shop NIGHT OWL 24, which a story job robs, and two bicycle ramps |
   | 309 | No building. Truly open |

   The script counts blocks without a building in the plan file; garage, shops and stations are not in that file. All four also carry about 100 small solid things (crates, fence, lamps), scattered by chance.
   So the trial is **one open block (309) and the leftover ground round two shops (292, 297)**. 313 comes off the list. Add: garage, both shops, metro stairs, ramps and the getaway place stay where they are and can be reached.
   "0 of 4 without a purpose" is nearly met today by a list with reasons. The named pictures (mountain-from-city, wall-oldquarter) show other districts: take one of each of the three blocks.

2. **V10: the average hides what is already done.** Both of session 10's numbers hold. My second method (walking out from the middle until the tarmac ends) gives the Old Quarter 14.4 m and Little Tokyo 23.1 m, against 14.0 and 23.5.
   But where Little Tokyo stands on **both** sides, 2,450 of 3,135 m are 18 m wide already (mean 19.7 m). What is left:

   | Still 26 m | Length | Why |
   |---|---|---|
   | Little Tokyo on both sides | 685 m | 495 m of it is the street of the railway viaduct, kept wide on purpose: its legs stand on that kerb (`district.js #narrowTokyo`) |
   | Little Tokyo on one side, no planned block on the other | 4,205 m | Kept wide on purpose, so the houses opposite keep their line |

   An average of 18 m cannot be reached without moving the houses opposite or the viaduct's legs. Name the streets in the trial one by one, or take the edge streets out and give them their own goal. Pavements of 3 m are already there: the narrowed streets left 4 m.

3. **V16 repairs something that is not broken.** The white block is a shoulder bag, not a sleeve (`cross-10.jpg`). Both forearms are jacket on every body, so the numbers pass today, and "both sleeves match" passes today too. File: `humanParts.js`, `shoulderBag`.
   Criterion: on all 12 bodies in idle, walk and jog the bag does not cut into or cover the forearm. Priority 3.

4. **V11 and V13 can never finish wave A.** Their play criteria need people who cross and wait, which is V12 in wave B, and wave B waits for wave A. Move those lines to V12.

5. **V24 does not match the gate's own plan** (`GATE.md`, `audit/2-little-tokyo`). That one builds a new, narrower gate, because the old posts stand inside buildings now that the street is 18 m wide. V24 says repair and join, "wood or steel", 3,000 triangles; GATE.md says new file `tokyoGate.js`, steel, 2,000. Make GATE.md the task.

6. **Wave C has no gate.** It starts when Little Tokyo "meets the standard", and nobody has written that standard down. Proposal: every "seen" and "in play" line of waves A and B passed on the public build, all four named views under budget, and Arun's yes.

## Could it pass and still be bad?

"Real" means the fault is in the game today. "Trap" is a poor result that would meet every line. "Catch" is the line to add.

| Task | Real? Number right? | Trap | Catch |
|---|---|---|---|
| **V01** same car | Real. Size already agrees to 1 mm on all 7 (police bar 20 mm), so that line passes today | Both cars are made equally plain, so nothing changes at the swap | Your car keeps at least today's detail close up. Say first what differs: rims, lit lamps, shine |
| **V02** bent metal | Real, 139 / 851 mm right for 3 cars | A closed skin sinks while lamps, grille and doors hang in the air: up to 160 mm after one hit, 519 to 628 mm after six, on all 11 cars. "No black gap" may not show it | No skin point that touched another part ends more than 10 mm from it. All 11 cars |
| **V03** drivers | Real, seen. Same as 4-P06; needs 4-P01 | The match is perfect because everybody drives as the same few people; the person thrown out is a pedestrian taken from view | Ten carjacks give at least five bodies; nobody in view vanishes. Doors shut through no arm or knee |
| **V04** tyres | Real, seen. No starting number given | Any noise raises the spread of brightness | Take today's number first. Ring and tread stay still on the tyre as it turns, no shimmer at 60 km/h |
| **V05** panel, drum | Real, seen. No count of blank faces today | A lit advert that is blurred, mirrored or cut off | Lettering whole and the right way round from the street. Count today's faces first |
| **V06** lettering | Real, seen | Letters right, but the room behind flips, and light comes from the wrong side | Good otherwise. Add the same check for shops round a corner, two panes one room |
| **V07** adverts | Real, seen. No count given | Twelve adverts, all shouting, on people's houses | At most one large board a house front in the home districts. Count today's boards first |
| **V08** ground floors | Real, seen. No count given | The same door every 8 m | "No two neighbours alike" covers it. Add: doors stand at pavement height with a step, none behind a tree, lamp or parked car |
| **V09** empty blocks | See 1 | Good lines on variety. Trap: a finished-looking place where nobody ever is | At least 3 people use each open place by day, and one thing in it changes between day and night |
| **V10** roads | See 2 | A narrow street with the old wide-street traffic, so it only jams; or tarmac painted over as pavement | Good lines on traffic and missions. Take today's jam count first, on the same seed, or "no more than before" has no meaning. Kerb moved, not painted |
| **V11** stripes | Real: 0 painted. The plan's table says P2; the finding it repeats (2-31) is P1 | Fresh white bars on every junction, or stripes that flicker far away | Worn stripes are there. Add: no flicker from 80 m in a slow film |
| **V12** people | Real, 5 to 6 and 0 right. Best criteria of the plan | 18 people who stand still; the other streets emptied to pay for it; 5% walking on red | Nobody **starts** on red (4-P02). Other streets keep 70% of their people. No person hit in 120 s by traffic. Use slice 4's own probes for shaking and sliding feet, so "nobody slides" is a number |
| **V13** lamps | Real, seen | Correct lamp, wrong colour against the traffic | The line on colour covers it. It says "every crossing", but only Little Tokyo has these lamps |
| **V14** bridge | Real, checked before (3-01) | Two towers with a hole in the pavement or railing | Walk it too, both sides |
| **V15** harbour | Real. The task has no list of faults yet, so it cannot be judged | The list is short because nobody looked hard | Someone other than the author makes the list |
| **V16** sleeves | See 3 | | |
| **V17** shoppers | Real, seen | Remove everybody: the shops look closed | A figure still seen in at least 4 of 8 rooms, away from the glass, in softer light |
| **V18** hair | Partly: marcus, raj, kenji. Walter and amara are fine | A softer edge that shimmers when the head moves, or bald temples at 11 m | A slow film of a turning head. The change at 11 m cannot be seen |
| **V19** flash | Real, seen. **The numbers nearly pass today**: the ball is 0.52 m wide (limit 0.6) and lasts 55 ms (limit 50) | A small star that glow still turns into a white disc over half the picture | Measure it in the picture: bright area at most 3% of the frame from behind the shoulder. Police flashes are in `traffic.js`, which the task does not list |
| **V20** water rays | Real, seen. Cause not proven, and the task says so | The rays go because all the foam went | Surf at the edge and foam round piers stay as strong as before |
| **V21** smooth edges | Not judged here: the picture was drawn at one pixel per pixel, a real screen draws more | Smooth and soft | Lettering at 40 m as readable as before. Take the picture at the pixels the Mac really draws |
| **V22** rain | Real, but no player sees it: rain only falls with `?rain` | A good still, but a curtain that moves with the camera | Film while driving at 100 and while turning. Slippery roads change the car: the handling tests must cover it |
| **V23** palms and rest | Real, seen | One person's taste | "One piece at a time" is not something to see. Give each of the four a line: fronds bend and overlap; no brick pattern in the sea; clouds have an edge and a shaded side; rock shows layers, not a blurred photo |
| **V24** gate | See 5. Faults confirmed in the code | A handsome gate nobody sees: you start with your back to it | Judge it from the car, driving in from the north |

## Still missing between tasks

- V03 needs 4-P01 and 4-P06. V12 needs 5-01 and 2-31 as well (4-P02 does).
- V12 also asks that 04:00 has fewer people than 18:00. I found nothing in `crowd.js` that reads the hour, so this is a new feature, not a side effect. Nobody can walk in a lane today, because lanes are not in the road graph. Both should be tasks of their own.
- Same wave, same file, no order given: V03 and V10 (`traffic.js`), V03 and V04 (`bodies.js`), V07, V08 and V09 (`dressing.js`), V15 with V09 and V10 (`districtWorld.js`). The rule "one after the other" is in the text; the table should say which goes first.
- V19 must be in before V03 and V10 if it touches `traffic.js`.
- Against the tracker: T2 and T8 (`districtWorld.js`, `main.js`), T5 (`district.js`), T10 (`landmarks.js`), 4-P01 and 4-P02 (`crowd.js`).

## Not checked

How any of this looks once built. The jam count, the police's time to reach you and the mission run-through that V10 compares against: nobody has taken them yet. Kingsway's own road widths.
