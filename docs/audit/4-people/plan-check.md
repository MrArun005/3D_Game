# Slice 10's plan, checked by slice 4

Code at a23e3a4. All counts here are made in node (counted), none is a frame rate. Repeat with
`node docs/audit/4-people/probe-roads.mjs`, `probe-swap.mjs`, `probe-dent.mjs`, `probe-sleeves.mjs`.

## Starting numbers

All three scripts give the plan's numbers again, on the whole bay, which is what the public site opens:
bonnet 139 / 810 mm, crossing 5 to 6 people and nobody crossing, 125 of 506 blocks, streets 21.9 m and 32%.
`measure-crossing` leaves out buildings and traffic.

## Must change before work starts

| Task | What is wrong | Write instead |
|---|---|---|
| **V16** sleeves | **It passes today.** Both forearms are jacket on every body. The white block is a shoulder bag (`cross-10.jpg`). | Repair `shoulderBag` in `humanParts.js`. Criterion: on all 12 bodies, in idle, walk and jog, no point of the bag is inside the arm or over it from the front. Priority 3, not 1. |
| **V02** bent metal | Welding the skin meets it, while the skin still moves about 160 mm away from the lamps, grille and doors after one hit. | Add: no skin point that touched a lamp, grille, glass or door is more than 10 mm from it after 1, 2, 4 and 6 hits. Today 519 to 628 mm after six, on all 11 built cars. The script tests 3 of the 11. |
| **V01** same car | The size half passes today: length, width, height and wheel radius agree to 1 mm (police bar 20 mm). A test of that alone would not fail on a23e3a4, as the plan asks. | Lead with what does differ: rim pieces, lamps that are lit, paint shine. Compare both cars drawn in the same light, the same view, part by part. Count parked cars too: they are always the middle level. |
| **V10** road widths | The 60% rule half passes already: 285 of 571 stretches reach it with parked cars alone, trees not counted. "Traffic never brakes for a wall" names no measurement. | Drop parking from the rule for arterials: a median or trees on 60%. Give the braking a script and a number. |
| **V09** empty blocks | It counts blocks without a building, but proposes car parks, allotments and playgrounds. Those stay "empty" for ever, and pull against the built share of 0.35. | Count a block as filled when things stand on a stated share of it. Keep the 0.35 for the row and mid blocks only. |
| **V12** people gather | "95% on green" is weaker than 4-P02, where nobody starts on red. The script counts crossings, not the light. Nobody can walk in a lane today: lanes are not in the road graph the crowd uses. | Nobody starts on red; the script reads the light. No car drives through a person in 120 s. Split the lanes off as a task of their own, size M. Other streets keep at least 70% of the people they have now. |

## Smaller

- **V03** "Look equals look" is good and fails today. It is 4-P06 again: make them one task.
- **V05** "Without a picture" needs a rule a script can read, for example the material tile. The plain drum is written as intended: ask the owner.
- **V15** The old port is 264 m long, so "400 m next to the quay" cannot come from it. It runs as it is: 8 meshes, 689 container pieces, about 58,000 triangles, none on a road or in a wall. It has no solids. "Workers" need crowd bodies, which the task does not count.
- **V17** Can fail, but would pass with nobody in the shops at all. Add: at least one figure still seen in 4 of the 8 rooms.
- **V18** Rests on one person's taste. Add a number: the fringe line broken over at least half its width on marcus, raj and kenji.
- **V11** Good. Painted crossings with nobody on them are the result until 4-P02 is in.

## Dependencies missing

- V03 needs 4-P01 and 4-P06.
- V12 needs 5-01 and 2-31 too (4-P02 needs both). V11 is 2-31. The order is 4-P01 and 5-01, V11, 4-P02, V12.
- V18 and the new V16 both change `humanParts.js`; V18 already waits for V16.

## Tasks of one wave that share a file, with no order between them

- Wave A: none found.
- Wave B: V03 and V10, `traffic.js`.
- Wave C: V08 and V09, `dressing.js`. V09 and V15, `districtWorld.js`.
- Against the tracker: T2 and T8 change `districtWorld.js` (V09, V10, V11, V13, V15); T5 changes `district.js` (V09, V10); T7 to T10 change `main.js` (V14, V15, V22); 4-P01 and 4-P02 change `crowd.js` (V12), and 4-P02 `traffic.js` (V03, V10).

Tasks in different waves are safe only if a wave starts from the merged result of the one before, as the plan says.

## Not checked

V04, V06, V07, V08, V14, V19 to V21 and V23 only for shared files and order. No frame rate, no WebGPU, nothing on a real graphics card. How the body sits on its springs after the swap was not measured in the running game.
