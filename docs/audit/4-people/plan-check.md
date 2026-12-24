> Later the same day: the plan at 9df3a13 has taken in everything below. V00, V10 and V25 are ready too. V10 now has no parking at the kerb of the trial street and leaves the houses where they are; it waits for the owner's yes (D7), V24 for D6.

# Visual plan e199cba: last look, 2026-12-24

Only checked: are my points in, and is anything new wrong. **Nothing new is wrong.** This version was made before its author had my check of be0debf (below). 24 of 27 tasks are ready (V09, V16 and V19 have become so); V00 and V25 need one line changed, V10 is not ready.

| Task | What is missing |
|---|---|
| V00 | "Before" must be taken on the commit V10 starts from, not just any time after 5-01. Figures for a23e3a4: `V00-BEFORE.md`. |
| V10 | Not ready. The parked cars move with the kerb: the gap to a passing saloon falls from about 1.5 m to 4 cm, and a bus no longer fits. Needs a line "at least 0.6 m between moving and parked". The houses do not move and stay 27.5 m apart, so "the houses close it in" cannot pass; the owner has to choose between moving houses and filling the pavement. |
| V19 | Ready. One wording: "one or two frames" should be 30 to 60 ms, and at least one drawn frame. |
| V24 | Ready as text, but waits for the owner's decision D6. |
| V25 | "More people in the evening than at noon" belongs to V26. |

---

# The visual plan, third revision: last look

Checked by slice 4: `PLAN.md` and `tasks.json` at **be0debf** (`audit/10-visual-evidence`), 27 tasks. Code at a23e3a4, whole bay. Read, counted in node, and their two new scripts run again. No picture of anything built, no frame rate, no real graphics card.

**21 ready. 4 need one line changed (V00, V16, V19, V25). 2 are not ready: V10 and V09.**
Earlier verdicts, for 4a93620 and 9ca9992, are below and are history where this part says otherwise.

## Not ready

### V10, the trial street
The place is well chosen. I searched all of `src/` for places within 150 m: no shop, no story step, no race start. The three crossroads on it can be drawn by chance for a courier, fare or race job (`jobs.js:50`), so play one of each through it.
But 12 m on paper does not give the street in the picture. I set the width to 12 m in a scratch copy and built the city (`probe-trial.mjs`):

| | Today, 18 m | At 12 m |
|---|---|---|
| Wall to wall, middle value | 27.5 m | **27.5 m**, no house moves |
| Pavement on each side | 4.75 m | 7.75 m |
| Middle of the driving lane, from the middle of the street | 4.5 m | 3.0 m |
| Middle of the 8 parked cars | 7.8 m | 4.8 m |
| Gap between a passing saloon and a parked one | 1.5 m | **4 cm** |
| Gap for two SUVs | 1.4 m | **6 cm overlap** |
| Gap for a bus past a saloon | 1.1 m | **36 cm overlap** |

1. **A bus and the larger cars would drive into the parked cars.** (Worked out from the car widths in the code; not driven.) Parking moves with the kerb. Take parking off this street, or cut bays into the wider pavement. New line: at least 0.6 m between moving traffic, bus included, and anything parked.
2. **"The houses close it in" cannot pass.** The street stays 27.5 m wide between the walls, with very broad pavements. And the southern half has no houses: open block 309 on one side, the park 310 on the other. `STANDARD.md` counts on about 20 m from wall to wall, so it needs the houses to move forward. The plan says nothing about that. Decide: move the building line (more work, `tokyoPlan.js` joins the files), or fill the pavement with stalls, trees and bicycles and change the line to that.
3. V09 waits for V10, and the southern half of V10 is judged by what V09 puts on 309. Judge the northern half after V10 and the whole street after V09.
4. The table still offers the edge streets at 18 m "last". `STANDARD.md` now says they stay, because the houses opposite are Regent Street's kind. Use one answer in both papers.

### V09, open ground
`measure-blocks.mjs` runs and gives the same figures here: 121 open of 125 without a building, in Little Tokyo only 309. The rule for "in use" is sound.
The 75% rule is still there, and bare paving with one lamp every 16 m still passes it. Use these three lines instead:
- No open stretch of plain ground larger than 12 x 12 m, unless it is the use itself (pitch, lawn, parking bay). Lamps, bins and bollards do not break up a stretch.
- At least three kinds of thing that belong to the use, one of them taller than 2.5 m.
- At least three people use it by day (already in).

## One line to change

| Task | Change |
|---|---|
| **V00** figures first | Right idea. But "again after 5-01" is too early: V19, 4-P02, V03, V11 and V12 may all change traffic before V10 starts. Take the "before" on the very commit V10 starts from. Add the width of the gap to parked cars |
| **V16** bag | "None over the arm when seen from the front" fails a good bag whenever the arm swings behind it. Keep "no point inside the arm" and the picture |
| **V19** flash | Their picture script gives 7.7 to 9.1% here too; 3% is a fair goal. "One or two frames" is 8 ms on a fast screen and 66 ms on a slow phone. Say 30 to 60 ms, and always at least one drawn frame |
| **V25** lanes | "More in the evening than at noon" cannot pass before V26, which comes later. Move that line to V26 |

## The queue
No task waits for itself. The file table settles every pair that shares a file in the same wave. V26 comes after V12 and V25, right.
Two of V09's needs (V07, V08) belong to wave C only; the text says so, and a script that reads `needs` will see a loop of waves there.
V24 stands in wave A but waits for Arun's answer D6. If that is late, it must not hold up wave A.

## Ready
V01, V02, V03, V04, V05, V06, V07, V08, V11, V12, V13, V14, V15 (step one, the list of faults), V17, V18, V20, V21, V22, V23, V24 (after D6), V26.
V08's figures differ from mine (131 of 474 against 149 of 491 in Vellery Row): they count only houses on a street, I count all. Both are right.

---

# Second revision (4a93620): one verdict for each of the 25 tasks

Checked by slice 4: `PLAN.md` and `tasks.json` at **4a93620** (`audit/10-visual-evidence`), against the code at a23e3a4, whole bay as on the public site. The check of the version before (9ca9992) is below; its list of ways to pass badly still explains the "missing" column.
Counted in node, or measured in session 10's own pictures (software renderer). No frame rate and no real graphics card. New numbers: `probe-plan3.mjs`, `probe-empty.mjs`, `probe-widths.mjs`.

**7 ready, 17 ready after a small change to the text, 1 to rewrite (V24).**

| Task | Verdict | What is missing |
|---|---|---|
| V01 same car | small change | The limit of 6 of 255 is a guess with no value for today, and a mean over a whole part hides a wrong rim. Take today's value for all 7 cars first; keep "same rim pieces" as the hard line. Add: your car loses no detail |
| V02 bent metal | **ready** | |
| V03 drivers | small change | Ten carjacks give at least five different bodies. Nobody in view vanishes. Order with V04 (`bodies.js`) |
| V04 tyres | small change | Today's number is now taken: brightness 1 of 255, spread 1.6 (lower half of the tyre in car-wheel.jpg). The target of 12 fails today, good. Add: no shimmer when it turns, or noise passes |
| V05 screen back | **ready** | |
| V06 lettering | **ready** | |
| V07 adverts | small change | See below: the rule also hits 4,765 shop fronts and the playground slides |
| V08 ground floors | small change | Today's number: 149 of 491 buildings in Vellery Row and 173 of 850 in Ashmoor have no ground-floor piece at all. The 8 m rule still needs its own count. Add: doors not behind a lamp, tree or parked car |
| V09 empty blocks | small change, important | See below: bare paving passes the new rule |
| V10 roads | small change, important | Still quotes my wrong "285 of 571"; it is 1 of 571. Name the streets in the trial: where Little Tokyo is on both sides, 2,450 of 3,135 m are 18 m already, and the rest is wide on purpose. "Hard braking with nothing ahead" is a good line, but a car slowing for a bend must not count; say so, and take today's number on the same seeds. Kerb moved, not painted |
| V11 stripes | small change | Drop "people use the stripes" from this task altogether, it belongs to V12. Add: no flicker from 80 m |
| V12 people | small change | "No car drives through a person" and "nobody starts on red" are right. "At 04:00 fewer" is a new feature: say so, or split it off. "Nobody slides" needs a number: use slice 4's probe |
| V13 lamps | small change | "Every crossing" should read "every crossing in Little Tokyo"; other districts have no such lamps |
| V14 bridge | **ready** | Walk it on both sides too |
| V15 harbour | small change | The list of faults does not exist yet, so nobody can judge the task. Make the list first, by someone other than the author |
| V16 bag | small change | "Nothing over the arm seen from the front" can fail on a good bag when the arm swings behind it. Keep "no point inside the arm" and the picture |
| V17 shoppers | **ready** | |
| V18 hair | **ready** | |
| V19 flash | small change | See below: the size rule is nearly met today and would leave the white ball |
| V20 water | small change | Can pass by removing all foam. Add: surf at the edge and foam at the piers as strong as before |
| V21 smooth edges | small change | Take the wire picture at the pixels the Mac really draws, or the fault may not be there. Needs the owner's Mac |
| V22 rain | small change | Film while driving at 100 and while turning. Handling tests must cover the wet road |
| V23 palms and rest | small change | "Prefers the new picture" is the only test, and V18 has already dropped that one. Give each piece a line: fronds bend; no brick pattern in the sea; clouds have a shaded side; rock shows layers |
| V24 gate | **rewrite** | Unchanged, and against the gate's own plan. See below |
| V25 lanes | **ready** | Good that it is its own task |

## The answers in detail

**V09: yes, bare paving with a few lamps passes.** On a block of 112 x 82 m:

| One lamp every | Points within 8 m of something |
|---|---|
| 12 m | 100% |
| 14 m | 90% |
| 16 m | 75% |
| 18 m | 64% |

About 35 lamps on empty paving are enough. And 15 of the 125 empty blocks pass today with yard clutter. Little Tokyo's four stand at 57 to 68%.
The text says bare paving cannot count, but the number does not see it. Replace the number by three lines:
1. No open stretch of plain ground larger than 12 x 12 m, unless it is the use itself (a pitch, a parking bay, a lawn). Lamps, bins and bollards do not break up a stretch.
2. At least three kinds of thing that belong to the use, and one of them taller than 2.5 m.
3. At least three people use it by day.

Also still wrong: "all 4 empty blocks". 313 is the Halstead Garage, 292 and 297 have a shop you can rob, and 292 a way down to the metro. Only 309 is open.

**V07: the rule catches too much.** Faces over 1.5 m2 in `plastic_signage` today:

| Piece | Largest face | Placed in the bay |
|---|---|---|
| `billboard_wall` (the fault) | 17.4 m2 | 885 |
| `sign_wall_box` | 1.8 m2 | 796 |
| `hoarding` (building sites) | 1.6 m2 | 363 |
| Three shop fronts (`ground_shopfront`, with awning, `ground_cafe`) | 2.2 m2 | 4,765 |
| Slide, climbing frame, basketball hoop | 1.9 to 2.6 m2 | 23 each |

Say: 0 of the 885 wall boards wear it. Decide on the shop fronts apart. And 885 boards with 12 adverts means each is seen about 74 times, so also: at most one board a house front, fewer where people live.

**V19: measure the picture, not the ball.** In shooting.mp4 a shot turns 6.9% of the picture white (above 200 of 255, 9 shots); between shots it is 0.3%. The ball itself is 0.52 m wide and lasts 55 ms, against limits of 0.6 m and 50 ms.
Add: from behind the shoulder a shot whitens at most 2% of the picture. Add `src/game/traffic.js` to the files: police flashes are made there.

**V24: take `GATE.md` as the task** (`audit/2-little-tokyo`, 6a2b60d). The street is 18 m wide now and the old posts stand inside buildings. With V24's text, somebody gives those posts solids and all number lines pass.
GATE.md has the right place for the posts, 5.5 m of clear height, 2,000 triangles instead of 3,000, its own file and its own play test. It leaves two questions to the owner: an arch or the shrine shape, and the lettering.

## Order, still open
- V03 and V04 share `bodies.js`. V25 and V12 share `crowd.js` (ordered). 4-P01 and 4-P02 come before both.
- V19 goes before V03 and V10 once `traffic.js` is in its list.
- Wave C waits for a standard nobody has written. Proposal: every "seen" and "in play" line of waves A and B passed on the public build, the named views under budget, and the owner's yes.

---

# The version before (9ca9992): how each task could pass badly

**Correction to my first check (3382e05).** I wrote that 285 of 571 wide road stretches already met V10's 60% rule with parked cars alone. Wrong: I had counted lamps and bins as cars.
With cars only it is **1 of 571**, and 17% of the length. The rule could fail. The revised plan no longer has it.

## Stop and change before work starts (9ca9992)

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

## Not checked (both versions)

How any of this looks once built. The jam count, the police's time to reach you and the mission run-through that V10 compares against: nobody has taken them yet. Kingsway's own road widths.
